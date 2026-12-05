---
phase: quick-261205-d6m
plan: 01
subsystem: rest-timer
tags: [rest-timer, stopwatch, settings, android, cleanup]
status: complete
requires: []
provides:
  - count-up rest stopwatch (row {sessionId, setId, startedAt}, no end, no controls)
  - Settings > Session with the keep-awake switch only
  - start-up cleanup of the 0.3.0 rest alert and channel on Android
affects: [src/ui/session, src/ui/settings, src/platform, src/app/rest, src/domain/session]
key-files:
  created: []
  modified:
    - src/domain/session/restTimer.ts
    - src/ui/hooks/useRestTimer.ts
    - src/app/rest/restService.ts
    - src/ui/session/RestBar.tsx
    - src/ui/session/SessionRuntime.tsx
    - src/ui/copy/rest.ts
    - src/ui/copy/settings.ts
    - src/db/settingsRepo.ts
    - src/ui/settings/SessionSettingsSection.tsx
    - src/platform/restAlerts.ts
    - src/platform/haptics.ts
    - e2e/rest-timer.spec.ts
  deleted:
    - src/ui/session/RestOffer.tsx
    - src/ui/session/RestOffer.test.tsx
    - src/ui/hooks/useRestAlertStatus.ts
decisions:
  - "The bar has no buttons at all; Finish and Discard already clear it"
  - "No upper cap or auto-hide; formatMmSs keeps unpadded minutes (75 minutes reads 75:00)"
  - "The legacy alert cleanup runs on every app start (three idempotent native calls), so a reboot-restored alarm is also caught"
metrics:
  tasks: 3
  commits: 3
  plan_head_before: 6a298241ecfb5dab981e0272ddd05b83d1b43eee
  plan_head_after: e0bd0a4
actuals:
  tasks: 3
  commits: 3
---

# Quick 261205-d6m: Rest timer counts up with no configuration

A logged set now starts a 0:00 stopwatch that counts up until the next set is logged. Everything that only made sense for a countdown is gone: the Rest time setting, the Rest alerts row, the permission and exact-alarm offers, the -30s/+30s/Skip/Hide controls, the end state and its ten-minute hide, the scheduled notification (Android and web), the notification tap handler and the rest-end vibration.

## Commits

| Task | Commit | Summary |
|------|--------|---------|
| 1 | 11ff38b | Count-up model, hook, service, bar and e2e; offer component deleted |
| 2 | c3e0aad | Settings keep only the keep-awake switch; alert-status hook deleted |
| 3 | e0bd0a4 | Notification code removed; start-up cleanup of the 0.3.0 alert; vibration removed |

## What changed

- `restTimer.ts`: row is `{sessionId, setId, startedAt}`. `parseRestTimerRow` ignores any other field, so a 0.3.0 row (which also stores an end time) keeps working and counts up from its `startedAt`. `restPhase` is `running` with `elapsedSeconds` or `hidden`; no cap, no hide. `nextTickDelay` aligns repaints to `startedAt` (always 1..1000 ms).
- `useRestTimer.ts`: repaint keyed on `startedAt`, re-armed forever while the row exists, and at once on `visibilitychange`.
- `restService.ts`: `start`, `clear`, `reconcile` only. `start` writes the row from the logged set and reads no setting.
- `RestBar.tsx`: `Rest` label over a `role="timer"` m:ss stopwatch. No buttons, no offer, no vibration, no live region.
- `settingsRepo.ts` / `SessionSettingsSection.tsx`: session settings are `{ keepAwake }`. A stored `restSeconds` row is ignored, stays in IndexedDB and still travels in backups (backup tests unedited and passing).
- `restAlerts.ts`: legacy cleanup only. `createLegacyRestAlertCleanup(native, { available })` runs `cancel` (id 3201), `removeDeliveredNotificationsById` and `deleteChannel` ('rest-timer-v1') in order, each guarded, never rejecting, logging only the error name. `clearLegacyRestAlert` is called once from a mount effect in `SessionRuntime`.
- `haptics.ts`: rest-end vibration and the native `vibrate` method removed.
- `e2e/rest-timer.spec.ts`: stopwatch flow (0:00, no buttons, 1:30, reload, 10 minutes later still counting, next set restarts at 0:00).

## Superseded (recorded only; REQUIREMENTS.md and Phase 3 docs are not edited)

- LOG-05 "shows the correct remaining time after the app is backgrounded and reopened" now reads: shows the correct elapsed time since the last logged set after the app is backgrounded and reopened.
- LOG-06 (Android notification/vibration when rest ends, screen locked) no longer applies: a count-up rest has no end.
- Phase 3 CONTEXT choices replaced: one global rest time 2:00 (0:30-5:00, 15 s steps) with -30 s/+30 s/Skip; counting up past zero with a ten-minute hide; the rest-bar permission and exact-alarm offers; the Settings rest-alert status row; the 'Rest timer' heads-up channel, its notification and tap-to-open; the in-app rest-end vibration; the web service-worker notification. SESS-11 (keep-awake) and LOG-04 are unaffected.
- Kept because the package stays installed and the cleanup still calls the plugin: Android manifest permissions from 03-11 (POST_NOTIFICATIONS, USE_EXACT_ALARM, SCHEDULE_EXACT_ALARM max 32), `rest_silent.wav`, `ic_stat_rest.xml` and the LocalNotifications `smallIcon` config. The app no longer asks for notification permission.

## Deviations from Plan

None - plan executed as written. The `restService` alert-status store was kept through Task 1 and removed in Task 3, as the plan specified. The two offer-flag literals stay unused in the `MetaKey` union (`src/db/schema.ts` not edited, per the plan).

## Verification

- `npm run check` (biome, tsc, full vitest): passed, 114 files, 1588 passed, 1 skipped (pre-existing skip).
- `npm run build` (copy guard and production build): passed.
- `E2E_PORT=4187 npm run test:e2e -- e2e/rest-timer.spec.ts e2e/session.spec.ts`: 2 passed.
- Removed-symbol gate over non-test `src` and `e2e`: 0 files.
- Out-of-scope files (SessionHeader, Session, LogSetSheet, schema.ts, package.json, package-lock.json, android/, capacitor config, verify-apk.sh, backup tests, phase3-data.ts): 0 changed versus the plan base.
- Setup note: the worktree had no `node_modules`; `npm ci` (lockfile, no package changes) and `npm run e2e:install` were run to execute the tests.

## Pending human verification (phone only)

On the phone (0.3.0 installed): log a set so 0.3.0 schedules its rest alert, then install the new APK and open it within the rest time. Expect: no rest-end notification arrives; Android Settings > Apps > Training > Notifications no longer lists the 'Rest timer' category; the session bar shows Rest counting up from the last set; the screen stays on during the session; Settings > Session shows only Keep screen on during a session.

## Known Stubs

None.

## Threat Flags

None. The only new native-bridge surface is the guarded start-up cleanup already covered by T-d6m-02 and T-d6m-03.

## Self-Check: PASSED

Commits 11ff38b, c3e0aad and e0bd0a4 are on the branch; the three deleted files are gone; the summary frontmatter carries `status: complete`.
