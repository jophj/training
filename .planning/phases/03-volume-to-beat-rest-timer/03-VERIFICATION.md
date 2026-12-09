---
phase: 03-volume-to-beat-rest-timer
verified: 2026-12-09T20:40:00Z
status: gaps_found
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
  - ".planning/phases/03-volume-to-beat-rest-timer/03-11-SUMMARY.md"
  - "android/app/src/main/AndroidManifest.xml"
  - "src/app/rest/restService.ts"
  - "src/db/comparisonRepo.ts"
  - "src/db/settingsRepo.ts"
  - "src/domain/session/restTimer.ts"
  - "src/domain/stats/bodyweight.ts"
  - "src/domain/stats/e1rm.ts"
  - "src/domain/stats/exerciseComparison.ts"
  - "src/domain/stats/volume.ts"
  - "src/platform/keepAwake.ts"
  - "src/platform/restAlerts.ts"
  - "src/ui/session/ExerciseComparison.tsx"
  - "src/ui/session/RestBar.tsx"
  - "src/ui/session/SessionRuntime.tsx"
  - "src/ui/session/SessionVolumeCard.tsx"
  - "src/ui/settings/BodyweightSection.tsx"
  - "src/ui/settings/SessionSettingsSection.tsx"
covered_digest: "v4:sha256:3fb2de9915ac196fb45e97a4017fd6feb1f2644db77785efa9861dc78b6fb69a"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 3/5
  gaps_closed:
    - "Plans 03-11 (native plugins installed): @capacitor-community/keep-awake and @capacitor/local-notifications are now in package.json and android/capacitor.settings.gradle"
  gaps_remaining: []
  regressions:
    - "The rest alert behavior verified at the previous run no longer exists (quick 261205-d6m)"
    - "Dated bodyweight resolution verified at the previous run no longer exists (quick 261206-ogd)"
gaps:
  - truth: "ROADMAP SC4 / goal clause: On Android, the phone notifies and vibrates when rest ends, even with the screen locked (REQ LOG-06)"
    status: failed
    reason: "Commits 59e0d0e and eacb6f0 (quick 261205-d6m) deleted the behavior. src/platform/restAlerts.ts now only cancels a legacy 0.3.0 alert (id 3201), removes a delivered one and deletes channel rest-timer-v1; nothing schedules a notification. restService has start/clear/reconcile only. The haptics rest-end vibration is gone. The rest timer counts up and has no end, so there is no rest-end moment to alert. REQUIREMENTS.md marks LOG-06 Dropped (struck through, traceability row 'Dropped (quick 261205-d6m)') but ROADMAP.md still lists LOG-06 in Phase 3 Requirements, still states this in SC4 and in the goal text, and still lists Phase 3 as unchecked. Contract and code disagree."
    artifacts:
      - path: ".planning/ROADMAP.md"
        issue: "Phase 3 goal, Phase 3 line 17 summary, Requirements list (LOG-06) and SC4 still describe a locked-phone rest alert"
      - path: "android/app/src/main/AndroidManifest.xml"
        issue: "Still declares USE_EXACT_ALARM and SCHEDULE_EXACT_ALARM under a comment 'Rest-end alert (LOG-06)'; no code uses exact alarms any more"
      - path: "android/app/src/main/res/raw/rest_silent.wav and res/drawable/ic_stat_rest.xml"
        issue: "Orphaned assets from 03-11; nothing references them"
    missing:
      - "Decision recorded in ROADMAP.md: drop LOG-06 and the alert clause from the Phase 3 goal and SC4 (the user already dropped it in REQUIREMENTS.md), or accept via a verification override (see suggestion below)"
      - "Optional cleanup: remove the exact-alarm permissions, the two orphaned assets and, if the cleanup of 0.3.0 installs is no longer wanted, @capacitor/local-notifications"
  - truth: "ROADMAP SC4 / LOG-05 wording: the rest timer 'shows the correct remaining time after the app is backgrounded or reopened'"
    status: partial
    reason: "The timer half works, but as a count-up stopwatch with no remaining time (restTimer.ts restPhase returns elapsedSeconds only; RestBar has no controls). REQUIREMENTS.md LOG-05 was rewritten on 2026-12-05 to the count-up behavior and is met by the code; ROADMAP SC4 still says 'remaining time'."
    artifacts:
      - path: ".planning/ROADMAP.md"
        issue: "SC4 not updated to the count-up behavior"
    missing:
      - "Update ROADMAP SC4 to the count-up wording, or accept via override"
  - truth: "ROADMAP SC3 / EXER-04: a bodyweight set counts as (bodyweight on or before the session date + added load) x reps in every volume figure"
    status: partial
    reason: "Commit 9fe1ed2 (quick 261206-ogd) replaced dated bodyweight entries with one Settings value (settings row bodyweightCentikg, db schema v3 drops the bodyweights store). settingsRepo.loadBodyweightCentikg feeds bodyweightEntries(), which returns one entry with measuredAt 0, so every session, past or live, resolves to the same current value. 'On or before the session date' no longer exists: editing the bodyweight restates every past session's bodyweight-set volume. The rest of EXER-04 holds (mark an exercise bodyweight via the card menu, enter bodyweight in Settings, volume = (bodyweight + added load) x reps in the session card, exercise card, baseline). REQUIREMENTS.md EXER-04 and ROADMAP SC3 both still carry the dated wording."
    artifacts:
      - path: "src/domain/stats/bodyweight.ts"
        issue: "bodyweightEntries() pins measuredAt 0; bodyweightOnOrBefore date resolution is dead logic kept for compatibility"
      - path: ".planning/REQUIREMENTS.md"
        issue: "EXER-04 text still says 'on or before the session date'"
      - path: ".planning/ROADMAP.md"
        issue: "SC3 still says 'on or before the session date'"
    missing:
      - "Reword EXER-04 and SC3 to 'the bodyweight set in Settings' (or accept via override); the user chose single-value deliberately"
---

# Phase 3: Volume to Beat & Rest Timer Verification Report

**Phase Goal:** The live screen shows what to beat (last time's sets, per-exercise volume and e1RM, and session volume against the last session with the same label) and keeps time between sets, with a rest alert that reaches a locked phone
**Verified:** 2026-12-09
**Status:** gaps_found
**Re-verification:** Yes. The previous report (2026-12-05, human_needed) predates quick tasks 261205-d6m and 261206-ogd and is superseded. Judged against the code as it stands now, not against SUMMARY claims.

## Headline

The "what to beat" half and the in-app timer half of the goal are real, wired and tested. Two behaviors that the ROADMAP contract still asks for no longer exist in the code, by deliberate later decisions that were applied to REQUIREMENTS.md but never to ROADMAP.md:

1. The locked-phone rest alert (LOG-06) was removed. The goal's last clause is not achieved by the code.
2. Bodyweight is now one Settings value, not dated entries, so "on or before the session date" (EXER-04, SC3) no longer holds.

Both look intentional (user decisions, recorded in REQUIREMENTS.md), so each is reported as a gap against the stale roadmap contract with an override suggestion rather than a defect in the implementation. A verifier cannot self-accept an override; the maintainer must.

`npx tsc --noEmit` exits 0. `npx vitest run`: 135 files, 1931 tests, all passed (run once, this verification).

## Goal Achievement

### Observable Truths (ROADMAP Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Volume bar vs last finished session with the same label, kg to go, marker at last total, no-baseline state for a first session of a label | VERIFIED | `db/comparisonRepo.ts findBaseline`: index `[labelKey+startedAt]`, finished only, excludes the active session, skips warm-up-only sessions, returns null for unlabeled. `ui/hooks/useSessionComparison.ts` feeds `ui/session/SessionVolumeCard.tsx` (mounted `ui/screens/Session.tsx:205`): heading with label and date, `remainderDisplay` to-go/over, `VolumeBar`, and a `baseline === null` branch with the no-baseline copy. Covered by SessionVolumeCard.test.tsx and comparisonRepo.test.ts in the passing suite. |
| 2 | Each exercise card shows last time's sets (kg x reps . RIR with date), exercise volume vs last time, top-set e1RM vs last time; warm-ups count toward none | VERIFIED | `lastTimeFor` (same walk as the prefill), `useExerciseComparison` (ExerciseCard.tsx:78), `ExerciseComparison` rendered at ExerciseCard.tsx:252: volume vs last with bar and to-go, e1RM line with dash for a missing side, last date and set count. Warm-ups excluded through `isWorkingSet` and `e1rmEligible` (domain/stats). Level 4: data from Dexie live queries, not static. |
| 3 | User marks an exercise bodyweight and enters their bodyweight occasionally; a bodyweight set counts (bodyweight on or before the session date + added load) x reps in every volume figure | PARTIAL (gap) | Mark-as-bodyweight and bodyweight entry exist (`settings/BodyweightSection.tsx`, `commands/bodyweight.ts saveBodyweight`, 30 to 300 kg, one settings row). Volume = (bodyweight + added load) x reps in session card, exercise card and baseline. The dated resolution is gone: one value applies to every session including past ones (see gap 3). |
| 4 | Logging a set starts a rest timer that shows the correct remaining time after background/reopen. On Android the phone notifies and vibrates at rest end even with the screen locked | FAILED against the ROADMAP wording | Timer half exists as a count-up: `LogSetSheet` calls `appRestService.start` which stores `{sessionId,setId,startedAt}` in `meta.restTimer`; `useRestTimer`/`useAlignedNow` derive elapsed time from `startedAt` and repaint on `visibilitychange`; `RestBar` shows m:ss. There is no remaining time and no rest end. Alert half is gone: `platform/restAlerts.ts` only deletes legacy 0.3.0 artifacts (cancel id 3201, remove delivered, delete channel `rest-timer-v1`) from `SessionRuntime` at app start. Grep confirms no `LocalNotifications.schedule` anywhere in `src`. |
| 5 | The screen stays awake during an active session; a setting turns this off | VERIFIED | `SessionRuntime.tsx` (mounted `App.tsx:63`) runs `useKeepAwake(activeId is string && settings.keepAwake === true)`: acquires when visible, releases when hidden, on setting off, Finish or Discard; native path via `registerPlugin('KeepAwake')` now has its plugin installed (`@capacitor-community/keep-awake` 8.0.1 in package.json and `android/capacitor.settings.gradle`), web path via Screen Wake Lock. Setting default on (`settingsRepo.ts`), toggled in `SessionSettingsSection.tsx` and the session menu (`SessionHeader.tsx`). Acquire/release invariants are exercised by SessionRuntime.test.tsx, passing. On-device effect was recorded in 03-UAT.md as user-asserted, not individually observed. |

**Score:** 3/5 truths verified.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| SESS-05 | 03-01 | Session volume bar vs last same-label session, kg remaining, marker, no-baseline state | SATISFIED | Truth 1 |
| SESS-11 | 03-02, 03-11 | Screen stays awake in a session, setting to turn off | SATISFIED | Truth 5 (device effect user-asserted only) |
| LOG-04 | 03-04 | Card shows last sets with date, volume vs last, top-set e1RM vs last | SATISFIED | Truth 2 |
| LOG-05 | 03-03 (rewritten by quick 261205-d6m) | Rest timer starts at 0:00 after a set and counts up, correct after background | SATISFIED against current REQUIREMENTS.md text; the ROADMAP SC4 text ("remaining time") is stale | restTimer.ts, useRestTimer.ts, RestBar.tsx |
| LOG-06 | 03-03, 03-11 | Rest-end notification/vibration on a locked screen | DROPPED in REQUIREMENTS.md (struck through, traceability 'Dropped'); behavior no longer exists in code. ROADMAP.md still lists it for Phase 3 | Gap 1 |
| EXER-04 | 03-01 | Bodyweight exercise, bodyweight entered occasionally, volume from bodyweight on or before the session date | PARTIAL: everything except the dated resolution | Gap 3 |

All six IDs in the phase's ROADMAP Requirements line are accounted for. No orphaned requirements: REQUIREMENTS.md maps exactly these six to Phase 3.

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `src/domain/stats/volume.ts`, `e1rm.ts`, `exerciseComparison.ts` | VERIFIED | Substantive, imported by hooks and cards |
| `src/domain/stats/bodyweight.ts` | VERIFIED but reduced | `bodyweightEntries()` yields one entry at `measuredAt: 0`; date logic is inert |
| `src/db/comparisonRepo.ts` (`findBaseline`, `lastTimeFor`, `loadBodyweights`) | VERIFIED | Real Dexie queries |
| `src/domain/session/restTimer.ts`, `src/app/rest/restService.ts`, `ui/session/RestBar.tsx`, `ui/hooks/useRestTimer.ts` | VERIFIED | Count-up stopwatch, persisted `meta.restTimer`, tolerant of a legacy row |
| `src/platform/restAlerts.ts` | VERIFIED as cleanup only | No scheduling code; does not meet the ROADMAP alert clause |
| `src/platform/keepAwake.ts`, `ui/session/SessionRuntime.tsx` | VERIFIED | Wired app-wide |
| `ui/session/SessionVolumeCard.tsx`, `ExerciseComparison.tsx`, `ui/settings/BodyweightSection.tsx`, `SessionSettingsSection.tsx` | VERIFIED | All imported and rendered |
| `android/.../res/raw/rest_silent.wav`, `res/drawable/ic_stat_rest.xml` | ORPHANED | Present, referenced by nothing now |
| `AndroidManifest.xml` exact-alarm permissions | ORPHANED / over-broad | Declared for LOG-06, no code uses them; USE_EXACT_ALARM is a Play-policy-sensitive permission for an app that no longer schedules alarms |

### Key Link Verification

| From | To | Status | Details |
|------|----|--------|---------|
| `LogSetSheet.tsx` | `restService.start` | WIRED | after a logged set |
| `SessionHeader.tsx` | `restService.clear` | WIRED | Finish and Discard |
| `SessionRuntime.tsx` | `restService.reconcile` | WIRED | on active session id change |
| `SessionRuntime.tsx` | `clearLegacyRestAlert` | WIRED | once per app start |
| `Session.tsx` | `SessionVolumeCard`, `RestBar` | WIRED | lines 205, 256 |
| `ExerciseCard.tsx` | `useExerciseComparison`, `ExerciseComparison` | WIRED | lines 78, 252 |
| any code | `LocalNotifications.schedule` | ABSENT | by design since 59e0d0e |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Type check | `npx tsc --noEmit` | exit 0 | PASS |
| Whole unit suite (run once) | `npx vitest run` | 135 files, 1931 tests passed | PASS |

Step 7c (probes): none declared by Phase 3 plans, skipped. e2e (Playwright) not run (starts a server).

### Anti-Patterns Found

| File | Pattern | Severity | Impact |
|------|---------|----------|--------|
| `android/app/src/main/AndroidManifest.xml:44-52` | Exact-alarm permissions and a comment citing LOG-06 and "the Haptics plugin is not installed" (stale; haptics 9.0.0 is installed) | Warning | Misleading, unnecessary permissions |
| `android/.../rest_silent.wav`, `ic_stat_rest.xml` | Orphaned 03-11 assets | Info | Dead files |
| `src/domain/stats/bodyweight.ts` | Date-resolution code kept for a single synthetic entry | Info | Dead generality |
| No TBD/FIXME/XXX markers in the phase's source files (grep) | | None | |

### Human Verification

No new human items from this verification. The 03-UAT.md results for items 1 to 7 (alert, Doze, permissions) were user-asserted and now test behavior that was removed; they should not be read as evidence for the current app. Device confirmation of keep-awake on the Android WebView remains user-asserted only.

### Gaps Summary

Implementation of "what to beat" (SC1, SC2), the bodyweight-aware volume math, the count-up rest timer and keep-awake is sound and fully tested. The phase does not meet its ROADMAP contract on three points, all caused by later quick tasks that changed REQUIREMENTS.md but not ROADMAP.md:

1. Locked-phone rest alert (LOG-06, goal clause, SC4): removed.
2. SC4 "remaining time": now an elapsed count-up (LOG-05 in REQUIREMENTS.md already says so).
3. EXER-04 / SC3 "on or before the session date": now one global bodyweight.

These look intentional. Suggested resolution is to update ROADMAP.md Phase 3 (goal, Requirements line minus LOG-06, SC3, SC4) and EXER-04 in REQUIREMENTS.md, or record overrides:

```yaml
overrides:
  - must_have: "On Android, the phone notifies and vibrates when rest ends, even with the screen locked"
    reason: "Rest timer counts up and has no end; alert dropped by the user in quick 261205-d6m, LOG-06 marked Dropped in REQUIREMENTS.md"
    accepted_by: "{maintainer}"
    accepted_at: "{ISO timestamp}"
  - must_have: "Logging a set starts a rest timer that shows the correct remaining time after the app is backgrounded or reopened"
    reason: "Replaced by a count-up stopwatch (quick 261205-d6m); LOG-05 rewritten in REQUIREMENTS.md"
    accepted_by: "{maintainer}"
    accepted_at: "{ISO timestamp}"
  - must_have: "A bodyweight set counts as (bodyweight on or before the session date + added load) x reps"
    reason: "Bodyweight is one Settings value applied to all sessions (quick 261206-ogd)"
    accepted_by: "{maintainer}"
    accepted_at: "{ISO timestamp}"
```

---

_Verified: 2026-12-09_
_Verifier: Claude (gsd-verifier)_
