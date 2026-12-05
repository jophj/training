---
phase: 03-volume-to-beat-rest-timer
reviewed: 2026-12-05T00:00:00Z
depth: standard
files_reviewed: 43
files_reviewed_list:
  - android/app/src/main/AndroidManifest.xml
  - src/app/commands/bodyweight.ts
  - src/app/commands/setLoadType.ts
  - src/app/rest/restService.ts
  - src/db/comparisonRepo.ts
  - src/db/schema.ts
  - src/db/settingsRepo.ts
  - src/domain/session/gridRows.ts
  - src/domain/session/restTimer.ts
  - src/domain/stats/bodyweight.ts
  - src/domain/stats/e1rm.ts
  - src/domain/stats/exerciseComparison.ts
  - src/domain/stats/volume.ts
  - src/platform/haptics.ts
  - src/platform/keepAwake.ts
  - src/platform/restAlerts.ts
  - src/ui/App.tsx
  - src/ui/components/icons.tsx
  - src/ui/copy/bodyweight.ts
  - src/ui/copy/logging.ts
  - src/ui/copy/rest.ts
  - src/ui/copy/session.ts
  - src/ui/copy/settings.ts
  - src/ui/copy/volume.ts
  - src/ui/hooks/useExerciseComparison.ts
  - src/ui/hooks/useRestAlertStatus.ts
  - src/ui/hooks/useRestTimer.ts
  - src/ui/hooks/useSessionComparison.ts
  - src/ui/screens/Session.tsx
  - src/ui/screens/Settings.tsx
  - src/ui/session/BodyweightSheet.tsx
  - src/ui/session/ExerciseCard.tsx
  - src/ui/session/ExerciseComparison.tsx
  - src/ui/session/LogSetSheet.tsx
  - src/ui/session/RestBar.tsx
  - src/ui/session/RestOffer.tsx
  - src/ui/session/SessionHeader.tsx
  - src/ui/session/SessionRuntime.tsx
  - src/ui/session/SessionVolumeCard.tsx
  - src/ui/session/SetRow.tsx
  - src/ui/session/VolumeBar.tsx
  - src/ui/settings/BodyweightSection.tsx
  - src/ui/settings/SessionSettingsSection.tsx
findings:
  critical: 0
  warning: 2
  info: 3
  total: 5
  necessity: 0
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-05
**Depth:** standard
**Files Reviewed:** 43
**Status:** issues_found

## Summary

Reviewed the Phase 3 source (volume to beat, e1RM, bodyweight, rest timer and alerts, keep-awake). The domain math (centikg integer volume, Epley in tenths, bar geometry, rest phase and tick alignment) traced cleanly through the edge cases checked: zero or unknown bodyweight, warm-up-only baselines, a rest adjusted to exactly now, imported junk in `settings` and `meta`, and out-of-range bodyweight text. Dexie index usage matches the version(1) schema. The native plugin adapters with web fallbacks (plan 03-11 pending) were treated as by design and are not findings. The review found no security issues and no data-loss risks. There are two robustness defects in the platform adapters and three minor items.

No structural findings were provided for this run.

## Warnings

### WR-01: Android `schedule()` returns early without cancelling the pending alert, so a shortened rest leaves a stale alert

**File:** `src/platform/restAlerts.ts:157-158` (caller: `src/app/rest/restService.ts:130-134`)
**Issue:** `schedule` is documented as "Replaces the pending alert", but its early exits (`endsAt <= now() + MIN_LEAD_MS`, notification permission not granted, and any throw before the cancel call) return `'none'` without cancelling the alert that is already pending. The user can reach this through `adjust(-30s)`. When the remaining time is between 30.0 s and 31.0 s, `adjustEnd` returns a new end 0 to 1 s away, which is not `<= at`. `restService.adjust` therefore calls `setAlert(next)` instead of `dropAlert()`. The adapter then refuses to schedule because the lead is under 1 s and leaves the old alert pending at the old, later end. That alert fires as "Rest over" 30 s after the in-app rest already ended. `mode` is also set to `'none'`, so the app vibrates itself on top of the stale notification. The same stale alert remains if `checkPermissions` or `checkExactNotificationSetting` rejects after a successful earlier schedule. `reconcile` happens to cancel first and is not affected; `adjust` and `start` are.
**Fix:** Make cancel the first step of every Android `schedule`, before any early return:
```ts
async schedule(endsAt, title, body) {
  if (!available()) return 'none';
  await native.cancel({ notifications: [{ id: REST_ALERT_ID }] }).catch(reportOnce);
  if (endsAt <= now() + MIN_LEAD_MS) return 'none';
  try {
    if ((await native.checkPermissions()).display !== 'granted') return 'none';
    // ...unchanged, minus the later cancel call
```

### WR-02: Concurrent `acquire()` calls can leak a web wake lock past the end of the session

**File:** `src/platform/keepAwake.ts:60-77` (callers: `src/ui/session/SessionRuntime.tsx:19-48`)
**Issue:** `acquireWeb` guards with `if (sentinel && !sentinel.released) return;`. `sentinel` is only assigned after `await lock.request('screen')`, so two `acquire()` calls that overlap both pass the guard and both request a lock. The second assignment overwrites `sentinel`, and the first lock is never released: `release()` only releases the current `sentinel`, and the `epoch` check only catches a `release()` that ran in between. A leaked lock keeps the screen on after the session ends or after the user turns the setting off, until the page is hidden. Overlap is realistic wherever two triggers fire for one resume. In `useKeepAwake` on native, both the `document` `visibilitychange` listener and the Capacitor `appStateChange` listener call `sync(true)`, and until plugin 03-11 lands `nativeAvailable()` is false on Android, so both go through `acquireWeb`. The same applies later if `native.keepAwake()` rejects and falls through to the web path. The header comment ("One sentinel at a time") promises an invariant the code does not enforce.
**Fix:** Track the in-flight request so overlapping calls share it:
```ts
let pending: Promise<void> | null = null;
async function acquireWeb() {
  const lock = webLock();
  if (!lock) return;
  if (sentinel && !sentinel.released) return;
  if (pending) return pending;
  const startedAt = epoch;
  pending = (async () => {
    try {
      const granted = await lock.request('screen');
      if (startedAt !== epoch) { await granted.release().catch(reportOnce); return; }
      sentinel = granted;
    } catch (error) { sentinel = null; reportOnce(error); }
    finally { pending = null; }
  })();
  return pending;
}
```

## Info

### IN-01: A failed or missing load-type change gives the user no feedback

**File:** `src/ui/session/ExerciseCard.tsx:83-91`
**Issue:** `toggleBodyweight` only acts on `'updated'`. On `'failed'` or `'not_found'` nothing happens: the menu closes, the checkbox stays as it was, and no message is shown. The user cannot tell whether the tap registered, and the volume and e1RM figures keep using the old load type. Every other command in the phase (bodyweight save, delete, Finish) surfaces a failure.
**Fix:** Announce or show a short failure line for the two non-`updated` outcomes, for example reuse the card's `aria-live` region plus a visible `role="alert"` text with a new `sessionCopy.card.loadTypeFailed` string.

### IN-02: A bodyweight exercise with no bodyweight entry shows "0.0" e1RM and "0 kg" volume

**File:** `src/ui/session/ExerciseComparison.tsx:66-86` (inputs: `src/domain/stats/bodyweight.ts:44-47`, `src/domain/stats/e1rm.ts:20-23`)
**Issue:** When no bodyweight entry exists, `bodyweightOnOrBefore` returns `weightCentikg: 0, known: false`. For a bodyweight exercise logged at "BW" (added load 0) the effective load is 0. Each set passes `e1rmEligible`, so `topE1rmTenths` is 0 and the card renders "Top set e1RM 0.0 / 0.0 kg". The volume line also reads "0 kg" when there is no history. `bodyweight.ts` says the point of `known: false` is that the UI says "not set" instead of "a silent zero". The card does show "Bodyweight not set" a few lines below, so this is mitigated but still contradicts that intent.
**Fix:** In `ExerciseComparison`, when `data.loadType === 'bodyweight' && !data.bodyweight.known`, render the dash (`copy.missing`) for e1RM sides computed from a zero effective load, or skip the e1RM line.

### IN-03: Duplicated constant and formatter that can drift

**File:** `src/app/rest/restService.ts:46` and `src/platform/restAlerts.ts:26`; `src/ui/copy/settings.ts:10-11` and `src/domain/session/restTimer.ts:65-70`
**Issue:** `MIN_LEAD_MS = 1000` is defined twice, with a comment saying it "matches the port". The two copies decide independently whether an alert is scheduled, and WR-01 shows the decisions interact. `settingsCopy.session.restOption` also re-implements the `m:ss` formatting that `formatMmSs` already provides.
**Fix:** Export `MIN_LEAD_MS` from `restAlerts.ts` (or `restTimer.ts`) and import it in `restService.ts`. Have `restOption` call `formatMmSs`.

---

_Reviewed: 2026-12-05_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
