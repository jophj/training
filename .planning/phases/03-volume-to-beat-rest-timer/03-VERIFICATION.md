---
phase: 03-volume-to-beat-rest-timer
verified: 2026-12-05T04:05:00Z
status: human_needed
score: 3/5 must-haves verified
covered_files:
  - ".planning/phases/03-volume-to-beat-rest-timer/03-01-PLAN.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-01-SUMMARY.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-02-PLAN.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-02-SUMMARY.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-03-PLAN.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-03-SUMMARY.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-04-PLAN.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-04-SUMMARY.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-05-PLAN.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-05-SUMMARY.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-06-PLAN.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-06-SUMMARY.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-07-PLAN.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-07-SUMMARY.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-08-PLAN.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-08-SUMMARY.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-09-PLAN.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-09-SUMMARY.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-10-PLAN.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-10-SUMMARY.md"
  - ".planning/phases/03-volume-to-beat-rest-timer/03-11-PLAN.md"
  - "android/app/src/main/AndroidManifest.xml"
  - "src/app/rest/restService.ts"
  - "src/db/comparisonRepo.ts"
  - "src/domain/session/restTimer.ts"
  - "src/domain/stats/bodyweight.ts"
  - "src/domain/stats/e1rm.ts"
  - "src/domain/stats/exerciseComparison.ts"
  - "src/domain/stats/volume.ts"
  - "src/platform/haptics.ts"
  - "src/platform/keepAwake.ts"
  - "src/platform/restAlerts.ts"
  - "src/ui/session/ExerciseComparison.tsx"
  - "src/ui/session/RestBar.tsx"
  - "src/ui/session/SessionRuntime.tsx"
  - "src/ui/session/SessionVolumeCard.tsx"
covered_digest: "v4:sha256:a51a7f282594ab5fdaeb5df56211003cd84d543ca55ad7b5f1454b98153fb56b"
behavior_unverified: 1
overrides_applied: 0
behavior_unverified_items:
  - truth: "Logging a set schedules, and every later action (Skip, Finish, Discard, early next set, shortened rest) cancels, a native rest alert that reaches a locked phone, and a delivered 'Rest over' notification is removed"
    test: "03-MANUAL-TESTS.md items (a), (b), (c), (h) on the signed APK built after plan 03-11"
    expected: "Heads-up 'Rest over' with vibration and no sound on the lock screen at the rest end, one alert per rest, no alert at an old end time, delivered alerts removed, arrival within seconds in Doze"
    why_human: "The Android plugin is not installed (plan 03-11 pending), so the adapter's available() is false and schedule()/cancel() are no-ops on the phone. The invariants are exercised only against a mocked native port (platform/restAlerts.test.ts, app/rest/restService.test.ts). Doze, lock screen and the notification shade cannot be driven from a test."
human_verification:
  - test: "Plan 03-11 package-legitimacy checkpoint (blocking-human): confirm on npmjs.com that @capacitor/local-notifications 9.0.0 is the first-party Ionic package (audit verdict SUS, too new) and @capacitor-community/keep-awake 8.0.1 is the capacitor-community package; then run plan 03-11 (install, silent sound, status icon, R8 rules, verify-apk allowlist)"
    expected: "Both plugins install pinned exactly; android/capacitor.settings.gradle includes them; rest_silent.wav and ic_stat_rest exist; scripts/verify-apk.sh --self-test exits 0"
    why_human: "The plan's first task is a blocking-human gate that must never be auto-approved. Until it runs, LOG-06 cannot be met on Android and SESS-11 is met only through the web Screen Wake Lock fallback."
  - test: "03-MANUAL-TESTS.md (a): lock the phone after logging a set and wait for the rest to end"
    expected: "Locked-screen heads-up 'Rest over', vibration, no sound; tapping opens /session with the bar showing Rest over and counting up"
    why_human: "Locked screen, Doze and the notification shade need the phone. Depends on 03-11."
  - test: "03-MANUAL-TESTS.md (b), (c), (h): back-to-back 2-minute rests in Doze, early log cancels the alert, delivered alerts are removed, battery saver"
    expected: "Every alert arrives (delays recorded), no stale alert, shade cleared on next set, Skip, Finish and Discard"
    why_human: "Real Doze and notification-shade behaviour. Depends on 03-11."
  - test: "03-MANUAL-TESTS.md (d), (e), (f): permission offer on first rest only, denied once then denied again, exact alarms (Android 13+)"
    expected: "Offer shows on the first rest only; Settings shows Off with a button, then Off with helper text; 'May arrive late' when Alarms and reminders is off; returning updates without restart"
    why_human: "System permission dialogs and the Alarms and reminders screen. Depends on 03-11."
  - test: "03-MANUAL-TESTS.md (g): keep-awake over a full session with a 30 s screen timeout, setting On then Off, then after Finish and Discard"
    expected: "Screen stays on through the session including after backgrounding; times out normally with the setting Off, after Finish and after Discard"
    why_human: "Whether the Android WebView honours the web Screen Wake Lock API (the only path today) is not confirmable from code; the native plugin path needs 03-11."
  - test: "03-MANUAL-TESTS.md remaining items (q) to (u): in-app vibration fallback, and the phone-only checks collected from the 03-01 to 03-09 SUMMARY files (360 to 412 px look, release build under R8)"
    expected: "As written in the checklist"
    why_human: "Real device and release build only."
  - test: "Phase 2 plan 02-12 (install @capacitor/haptics): pending human approval"
    expected: "Wheel ticks, set-logged impact and the 400 ms rest-end vibration go through the native plugin"
    why_human: "Package-legitimacy checkpoint. Until it runs, the rest-end vibration is navigator.vibrate through the fallback in platform/haptics.ts, and the Capacitor Haptics calls reject and are swallowed."
  - test: "Review-fix status notes: WR-02 (web wake lock concurrency) and IN-02 (zero e1RM/volume shown as a dash for a bodyweight exercise with no bodyweight entry; scope of 'unknown' for nonzero added-load figures was a judgement call)"
    expected: "No leaked wake lock after Finish; the dash behaviour reads sensibly on the phone"
    why_human: "03-REVIEW-FIX.md marks both as requiring human verification."
---

# Phase 3: Volume to Beat & Rest Timer Verification Report

**Phase Goal:** The live screen shows what to beat (last time's sets, per-exercise volume and e1RM, and session volume against the last session with the same label) and keeps time between sets, with a rest alert that reaches a locked phone
**Verified:** 2026-12-05
**Status:** human_needed
**Re-verification:** No, initial verification

## Headline

The "what to beat" half and the in-app timer half of the goal are achieved and proven in code, unit tests and
the production-build e2e run. The clause "a rest alert that reaches a locked phone" is NOT achieved on Android and cannot be until plan
03-11 runs: `@capacitor/local-notifications` and `@capacitor-community/keep-awake` are not installed
(no `node_modules/@capacitor-community`, no `local-notifications` in `android/capacitor.settings.gradle`, no
`res/raw/rest_silent.wav`, manifest has only INTERNET and VIBRATE). On the phone the native adapter's `available()` is false, so
`schedule()` returns `'none'` and the rest bar vibrates itself, which cannot happen on a locked phone. This is
recorded as a human item (03-11 starts with a blocking-human checkpoint), not as an auto-closable gap.
REQUIREMENTS.md already lists LOG-06 and SESS-11 as Pending, which matches.

## Goal Achievement

### Observable Truths (ROADMAP Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Volume bar shows current volume against the last finished session with the same label, kg to go, marker at last total; first session of a label shows a no-baseline state | VERIFIED | `db/comparisonRepo.ts` `findBaseline` (index `[labelKey+startedAt]`, finished only, excludes active, skips warm-up-only). `ui/hooks/useSessionComparison.ts` feeds `ui/session/SessionVolumeCard.tsx` (mounted at `ui/screens/Session.tsx:201`): heading with label and date, `remainderDisplay` to-go/over, `VolumeBar` (marker fractions in `domain/stats/volume.ts barFractions`), `baseline === null` branch renders the no-baseline state. Warm-ups excluded by `isWorkingSet`. e2e `volume.spec.ts` "import last Push, start Push, log two sets" and "first session of a new label has nothing to compare" pass. |
| 2 | Each exercise card shows last time's sets (kg x reps . RIR, with date), exercise volume vs last time, top-set e1RM vs last time; warm-ups count toward none | VERIFIED | `lastTimeFor` (same walk as the prefill), `useExerciseComparison` computes `exerciseFigures` for this session and last, `ExerciseComparison.tsx` rendered in `ExerciseCard.tsx:245`. Epley on reps+RIR in `domain/stats/e1rm.ts`, `e1rmEligible` and `isWorkingSet` drop warm-ups. LAST column in `SetRow.tsx` (`LastCell`, W/D markers). Passing e2e in `volume.spec.ts` (card comparison and 360 px layout). |
| 3 | User marks an exercise bodyweight and enters bodyweight occasionally; a bodyweight set counts (bodyweight on or before the session date + added load) x reps in every volume figure | VERIFIED | `app/commands/setLoadType.ts` wired from the card menu (`ExerciseCard.tsx:87`); `app/commands/bodyweight.ts` `saveBodyweight` (30 to 300 kg, one entry per day); entry UI `BodyweightSheet` used by `ExerciseComparison.tsx:131` and `settings/BodyweightSection.tsx` (mounted in `Settings.tsx:92`). `bodyweightOnOrBefore` resolves per session date and frozen time zone; both the live session and the baseline session are valued with their own date's bodyweight (`useSessionComparison.ts`), via `effectiveLoadCentikg` in `volume.ts`. Note: a session older than every entry uses the earliest entry (documented fallback), a slight widening of "on or before". |
| 4 | Logging a set starts a rest timer that shows the correct remaining time after background/reopen. On Android the phone notifies and vibrates at rest end even with the screen locked | PRESENT_BEHAVIOR_UNVERIFIED (timer half VERIFIED; Android locked-screen half pending 03-11) | Timer half: `LogSetSheet.tsx:310` calls `appRestService.start(outcome.set)` which persists a `meta.restTimer` row (`endsAt`); `useRestTimer`/`useAlignedNow` derive remaining time from `endsAt` and repaint on `visibilitychange`; `RestBar.tsx` has -30/+30/Skip/Hide and a single vibration only when `alertMode() !== 'native'`. e2e `rest-timer.spec.ts` (start, shorten, reload, end, hide, skip) passes. Alert half: `platform/restAlerts.ts` Android adapter is complete (channel `rest-timer-v1`, id 3201, cancel-first per WR-01, permission/exact-alarm checks, tap to `/session`) and reconcile runs from `SessionRuntime` on start, resume and session change, but the native plugin is not installed, so nothing is scheduled on the phone. The web fallback (service-worker notification when hidden, best effort) and `navigator.vibrate` exist but do not reach a locked phone. |
| 5 | The screen stays awake during an active session, and a setting turns this off | PRESENT_BEHAVIOR_UNVERIFIED (app wiring VERIFIED; on-device effect unproven) | `SessionRuntime.tsx` `useKeepAwake(activeId is string && settings.keepAwake)` mounted app-wide in `App.tsx:51`; acquires when visible, releases when hidden, setting off, Finish or Discard (`SessionRuntime.test.tsx`, six cases). Setting toggle in `SessionSettingsSection.tsx` (default on in `settingsRepo.ts`) and session menu item in `SessionHeader.tsx`. On Android today only the Screen Wake Lock web path runs (plugin absent); whether the WebView honours it needs the phone, and the native path needs 03-11. |

**Score:** 3/5 truths verified (1 present, behavior-unverified; criteria 4 and 5 hold on the web and in app wiring but their Android halves wait on 03-11 and the phone)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/domain/stats/volume.ts` | centikg volume, bar geometry, remainder | VERIFIED | Substantive, imported by hooks and cards |
| `src/domain/stats/e1rm.ts` | Epley on effective reps | VERIFIED | Eligibility excludes warm-ups and >10 effective reps |
| `src/domain/stats/exerciseComparison.ts` | per-exercise figures and last-time summary | VERIFIED | Used by `useExerciseComparison` |
| `src/domain/stats/bodyweight.ts` | dated, zone-aware resolution | VERIFIED | Used by both comparison hooks |
| `src/db/comparisonRepo.ts` | `findBaseline`, `lastTimeFor`, `loadBodyweights` | VERIFIED | Real Dexie queries on the v1 indexes |
| `src/domain/session/restTimer.ts`, `src/app/rest/restService.ts` | rest as data, start/adjust/skip/reconcile | VERIFIED | Persists to `meta`, serialized alert queue |
| `src/platform/restAlerts.ts` | Android adapter and web adapter | ORPHANED on Android | Complete code, but `available()` is false without the plugin, so it is inert on the phone until 03-11 |
| `src/platform/keepAwake.ts` | native plugin port with Wake Lock fallback | VERIFIED (web path); native path inert until 03-11 | |
| `src/ui/session/SessionRuntime.tsx` | keep-awake, reconcile, tap handler | VERIFIED | Mounted in `App.tsx` |
| UI: `SessionVolumeCard`, `VolumeBar`, `ExerciseComparison`, `RestBar`, `RestOffer`, `BodyweightSheet`, `BodyweightSection`, `SessionSettingsSection` | surfaces | VERIFIED | All imported and rendered |
| `android/app/src/main/res/raw/rest_silent.wav`, `res/drawable/ic_stat_rest.xml` | 03-11 assets | MISSING (plan 03-11 pending) | `res/raw` does not exist |
| `android/capacitor.settings.gradle` includes local-notifications and keep-awake | 03-11 | MISSING (plan 03-11 pending) | Only android, app, filesystem, share |
| `AndroidManifest.xml` exact-alarm permissions | 03-11 | MISSING (plan 03-11 pending) | Only INTERNET and VIBRATE (03-07) |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `LogSetSheet.tsx` | `restService.start` | `void appRestService.start(outcome.set)` after a logged set | WIRED | line 310 |
| `RestBar.tsx` | `restService.adjust/skip/hide` | button handlers | WIRED | lines 102 to 136 |
| `SessionHeader.tsx` | `restService.clear` | Finish and Discard | WIRED | lines 68, 81 |
| `SessionRuntime.tsx` | `restService.reconcile` | start, resume, session change | WIRED | lines 74 to 86 |
| `Session.tsx` | `SessionVolumeCard` | `view` prop | WIRED | line 201 |
| `ExerciseCard.tsx` | `useExerciseComparison` and `ExerciseComparison` | card | WIRED | lines 74, 245 |
| `restAlerts.ts` | native `LocalNotifications` | `registerPlugin('LocalNotifications')` | NOT_WIRED on device | Plugin not installed; rejections are swallowed by design until 03-11 |
| `keepAwake.ts` | native `KeepAwake` | `registerPlugin('KeepAwake')` | NOT_WIRED on device | Same; web Wake Lock fallback runs |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| `SessionVolumeCard` | baseline and current volume | Dexie live queries (`findBaseline`, `loadBodyweights`) plus live `view` | Yes | FLOWING |
| `ExerciseComparison`, LAST column | last-time sets and figures | `lastTimeFor` live query | Yes | FLOWING |
| `RestBar` | `endsAt` | `meta.restTimer` live query | Yes | FLOWING |
| `BodyweightSection` | entries | `bodyweights` table | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Lint, types, unit and component tests | `npm run check` | biome clean, tsc clean, 71 files, 949 passed, 1 skipped | PASS |
| Production-build e2e (volume, rest timer, offline, export/import, session, wheels) | `E2E_PORT=4177 npm run test:e2e` | 10 passed in 39.7 s | PASS |
| Production build without harness flag | `npm run build` after e2e | built; `dist/` contains no `E2E_HARNESS` or harness strings | PASS |

Port 4177 was free before the run; no foreign process was touched. e2e covers the browser half only; it cannot exercise
the native alert, Doze or the lock screen.

### Probe Execution

Step 7c: no probes declared by this phase (`scripts/*/tests/probe-*.sh` not referenced by any 03 plan). SKIPPED.

### Requirements Coverage

Every ID in the phase header appears in at least one PLAN `requirements:` field (03-10 claims all six). No orphaned IDs.

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|--------------|-------------|--------|----------|
| SESS-05 | 03-01, 03-10 | Session volume bar vs last same-label session, kg to go, marker, no-baseline state | SATISFIED | Truth 1 |
| LOG-04 | 03-04, 03-06, 03-10 | Card shows last time's sets, volume and top-set e1RM against last time | SATISFIED | Truth 2 |
| EXER-04 | 03-01, 03-04, 03-05, 03-06, 03-08, 03-10 | Mark bodyweight, enter bodyweight, volume = (bodyweight on or before date + added) x reps | SATISFIED | Truth 3 |
| LOG-05 | 03-02, 03-03, 03-07, 03-10 | Rest timer starts after a set, correct after background and reopen | SATISFIED | Truth 4, timer half; e2e reload case |
| SESS-11 | 03-02, 03-10, 03-11 | Screen stays awake during a session, setting to turn off | NEEDS HUMAN | Web path and setting done; native plugin (03-11) and on-device check pending. REQUIREMENTS.md: Pending |
| LOG-06 | 03-07, 03-09, 03-10, 03-11 | On Android, notification and vibration at rest end with the screen locked | BLOCKED until 03-11 | Adapter written; plugin not installed. REQUIREMENTS.md: Pending |

### Anti-Patterns Found

No `TBD`, `FIXME` or `XXX` markers in `src/`. Review findings WR-01, WR-02, IN-01 and IN-02 from 03-REVIEW.md were fixed (commits 5372824,
f84d652, 912db9f, 3aa48a4) and the fixes are present in `restAlerts.ts` and `keepAwake.ts`, with tests. IN-03 (duplicated `MIN_LEAD_MS`,
duplicate m:ss formatter) is left open by instruction, an Info item with no behavioural impact now that the adapter cancels first.

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/app/rest/restService.ts`, `src/platform/restAlerts.ts` | 46 / 26 | duplicated `MIN_LEAD_MS` | Info | IN-03, can drift |
| `src/domain/stats/bodyweight.ts` | 44 to 56 | earliest-entry fallback for sessions older than every entry | Info | Documented; slightly wider than "on or before" |

### Human Verification Required

See the `human_verification` list in the frontmatter. In order of dependency:

1. Plan 03-11 package-legitimacy checkpoint, then run 03-11. Everything native hangs on this.
2. Phase 2 plan 02-12 (haptics) approval.
3. Phone checks in `03-MANUAL-TESTS.md`: (a) locked-screen alert, (b) Doze back-to-back rests, (c) cancel and cleanup, (d) permission offer, (e) denied twice, (f) exact alarms, (g) keep-awake, (h) battery saver, (q) to (u) fallbacks and layout.
4. Confirm the two review-fix notes (WR-02 concurrency, IN-02 display scope).

### Gaps Summary

No code gaps that a plan can close without the user. The unmet part of the goal is the Android locked-phone alert (LOG-06) and the native keep-awake
path (SESS-11), both blocked on the pending, human-gated plan 03-11. The phase should not be marked complete in the roadmap (ROADMAP shows
10/11 plans) until 03-11 has run and the phone checklist has been worked through. Browser behaviour and all "what to beat" figures are proven.

---

_Verified: 2026-12-05_
_Verifier: Claude (gsd-verifier)_
