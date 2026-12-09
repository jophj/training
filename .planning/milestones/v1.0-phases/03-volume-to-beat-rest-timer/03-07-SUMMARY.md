---
phase: 03-volume-to-beat-rest-timer
plan: 07
subsystem: platform
tags: [capacitor, local-notifications, android, rest-timer, dexie, react, vitest]

requires:
  - phase: 03-volume-to-beat-rest-timer
    provides: "03-03 restService, RestBar, hapticRestEnd fallback; 03-02 SessionRuntime"
provides:
  - "restAlerts port (RestAlertsPort) with an Android adapter reached by registerPlugin and a web adapter"
  - "restService alert scheduling, reconcile, alertMode and the permission/exact-alarm status store"
  - "SessionRuntime wiring: reconcile at start, on resume and on active-session change; notification tap opens /session"
  - "android.permission.VIBRATE in the app manifest"
affects: [03-09, 03-10, 03-11]

actuals:
  tokens: 15000
  tasks: 3
  commits: 5
plan_head_before: f7c06338e2813230e7d2c5c6717384e2e9f99257
plan_head_after: 10d4b4138d8b8e0ab808021e19603e7058b8c117

tech-stack:
  added: []
  patterns:
    - "Native plugin reached by name through registerPlugin with local types; no npm import of the plugin"
    - "Adapter reads permission and exact-alarm state before every schedule and never asks; asking is an explicit user action only"
    - "Alert calls serialised through one promise queue in restService"
    - "Orphan reconcile reads and deletes the timer row in one Dexie transaction"

key-files:
  created:
    - src/platform/restAlerts.ts
    - src/platform/restAlerts.test.ts
    - src/ui/session/restRuntime.test.tsx
  modified:
    - src/app/rest/restService.ts
    - src/app/rest/restService.test.ts
    - src/ui/session/SessionRuntime.tsx
    - src/ui/session/SessionHeader.tsx
    - src/ui/session/RestBar.tsx
    - src/ui/copy/rest.ts
    - android/app/src/main/AndroidManifest.xml
    - capacitor.config.test.ts
    - src/ui/shell.test.tsx

key-decisions:
  - "Notification id 3201, channel rest-timer-v1 (importance 4, vibration, sound rest_silent.wav) and schedule options are fixed as in the plan (costly to change once the channel exists on a phone)"
  - "restService.alerts is a required dependency; appRestService passes restAlerts"
  - "Alert calls in restService run through one promise queue so overlapping cancel-then-schedule pairs cannot leave the older alert pending"
  - "reconcile does read-and-delete of an orphaned timer row in one Dexie transaction, so a rest started in between is never deleted"
  - "Resume handling is its own appStateChange listener (native) or visibilitychange (web) in SessionRuntime, not the keep-awake handler, because keep-awake only listens while a session is held and the setting is on"
  - "Web adapter keeps exact: 'granted' always (exact alarms are an Android concept) and never arms a timer for a past end"

patterns-established:
  - "Port plus app instance: createAndroidRestAlerts(native, deps) / createWebRestAlerts(deps) tested with recording fakes, restAlerts picks by Capacitor.isNativePlatform()"
  - "Runtime tests mock ../../platform/restAlerts with vi.hoisted fakes and drive the real App"

requirements-completed: [LOG-06, LOG-05]

coverage:
  - id: D1
    description: "Logging a set schedules exactly one native alert (id 3201, channel rest-timer-v1, allowWhileIdle, exact per the exact-alarm check) at endsAt with the exercise name, after one cancel, channel created once"
    requirement: LOG-06
    verification:
      - kind: unit
        ref: "src/platform/restAlerts.test.ts#schedules one notification at endsAt on the fixed id and channel, after one cancel"
        status: pass
      - kind: unit
        ref: "src/app/rest/restService.test.ts#start schedules the alert at endsAt with the exercise name and the rest length"
        status: pass
    human_judgment: false
  - id: D2
    description: "The adapter never pops a permission dialog or settings screen (no schedule unless permission is granted, inexact when exact is denied, nothing within 1 s of now) and swallows UNIMPLEMENTED"
    requirement: LOG-06
    verification:
      - kind: unit
        ref: "src/platform/restAlerts.test.ts#the Android rest alert adapter, guards"
        status: pass
    human_judgment: false
  - id: D3
    description: "Web adapter shows a service-worker notification at endsAt only when the page is hidden and permission is granted, cancel and replace work, always returns none"
    requirement: LOG-06
    verification:
      - kind: unit
        ref: "src/platform/restAlerts.test.ts#the web rest alert adapter"
        status: pass
    human_judgment: false
  - id: D4
    description: "App manifest declares android.permission.VIBRATE; allowBackup stays true"
    requirement: LOG-05
    verification:
      - kind: unit
        ref: "capacitor.config.test.ts#declares VIBRATE for the in-app rest-end vibration"
        status: pass
    human_judgment: false
  - id: D5
    description: "Skip, Hide, -30s to now, Finish and Discard cancel the alert; Finish and Discard delete the timer row; a failed Finish leaves both"
    requirement: LOG-05
    verification:
      - kind: unit
        ref: "src/app/rest/restService.test.ts#restService alerts (LOG-06)"
        status: pass
      - kind: integration
        ref: "src/ui/session/restRuntime.test.tsx#rest alert runtime: Finish, Discard and the tap"
        status: pass
    human_judgment: false
  - id: D6
    description: "Reconcile at start, on resume and on active-session change: orphan row deleted with its alert, running rest rescheduled (cancel then schedule), no alert for a past end, status re-read"
    requirement: LOG-05
    verification:
      - kind: unit
        ref: "src/app/rest/restService.test.ts#restService.reconcile (LOG-05, LOG-06)"
        status: pass
      - kind: integration
        ref: "src/ui/session/restRuntime.test.tsx#rest alert runtime: reconcile (LOG-05, LOG-06)"
        status: pass
    human_judgment: false
  - id: D7
    description: "A tap on the notification opens /session; the in-app end vibration is skipped while a native alert is pending and fires once otherwise"
    requirement: LOG-06
    verification:
      - kind: integration
        ref: "src/ui/session/restRuntime.test.tsx#a tap on the notification opens the live session"
        status: pass
      - kind: integration
        ref: "src/ui/session/restRuntime.test.tsx#rest end vibration with a native alert (LOG-06)"
        status: pass
    human_judgment: false
  - id: D8
    description: "With the screen locked the phone vibrates and shows 'Rest over', and tapping it opens the live session (device behaviour, Doze, reboot, force-stop, permission states)"
    requirement: LOG-06
    verification: []
    human_judgment: true
    rationale: "Fakes cannot prove AlarmManager, Doze, lock-screen or channel behaviour on a real phone; the plugin is not installed until 03-11. Listed for 03-MANUAL-TESTS.md."

duration: 13min
completed: 2026-12-05
status: complete
---

# Phase 3 Plan 07: Native rest alert scheduling and reconcile Summary

**A `restAlerts` port (Android adapter via `registerPlugin('LocalNotifications')`, web service-worker adapter) that schedules one id-3201 notification at every rest end, kept in step with start, adjust, skip, hide, Finish, Discard, resume and reboot by an alert-aware `restService.reconcile`, with `android.permission.VIBRATE` declared in the app manifest.**

## Performance

- **Duration:** 13 min
- **Started:** 2026-12-05T02:05:00Z
- **Completed:** 2026-12-05T02:18:00Z
- **Tasks:** 3
- **Files modified:** 12 (3 created, 9 modified)

## Accomplishments

- `restAlerts.ts`: `RestAlertsPort`, `createAndroidRestAlerts` (reads permission and exact-alarm state first, schedules only when granted and more than 1 s ahead, cancel before schedule, channel created once, `removeDeliveredNotificationsById` on cancel, every rejection swallowed and the error name logged once), `createWebRestAlerts`, and the `restAlerts` instance. No import of the local-notifications npm package anywhere in `src`.
- `restService`: schedules on start and adjust with `{exercise} · {m:ss} rest` (fallback `{m:ss} rest`), cancels on skip, hide, clear and a silent end, adds `reconcile`, `alertMode`, and the status store (`refreshAlertStatus`, `getAlertStatus`, `subscribeAlertStatus`). Alert calls are serialised.
- `SessionRuntime` reconciles when the active session id resolves or changes and on every resume, re-reads permission and exact-alarm state, and navigates to `/session` on a notification tap. `SessionHeader` clears the timer after Finish and Discard. `RestBar` no longer vibrates in-app while a native alert is pending.
- `AndroidManifest.xml` declares `android.permission.VIBRATE` (guarded by `capacitor.config.test.ts`), so the `hapticRestEnd` `navigator.vibrate` fallback works in the WebView before 02-12 and 03-11 land.

## Task Commits

1. **Task 1 (tracer): native alert at endsAt, adapter, service, copy** - `9553843` (feat)
2. **Task 2: adapter guards, web adapter, VIBRATE** - RED `83394a6` (test), GREEN `20cd272` (feat)
3. **Task 3: reconcile, resume, tap, Finish/Discard cleanup, vibration rule** - RED `f772928` (test), GREEN `10d4b41` (feat)

**Plan metadata:** the SUMMARY commit that follows this file.

## TDD Gate Compliance

- **Task 2 RED:** target `src/platform/restAlerts.test.ts > the web rest alert adapter > schedule returns none and shows a service-worker notification at endsAt when hidden`. The web adapter was an inert stub, so the test failed on `expected '' to be '120000'` (no timer armed). `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK`. The VIBRATE test also failed on its assertion (manifest lacked the permission). The Android guard rows of the same file were already green because Task 1 (the tracer) implements them, as the plan's Task 1 action prescribes. Semantic assessment: the target executed and failed on the planned assertion, not on a load or fixture fault.
- **Task 3 RED:** target `src/ui/session/restRuntime.test.tsx > rest end vibration with a native alert (LOG-06) > does not vibrate in the app when a native alert is pending`, run with `-t` so the report holds only the target. It failed on the call-count assertion for `hapticRestEnd` (the runtime recorded no schedule result). `RED_EVIDENCE_OK`. Ten of the eleven runtime tests failed at that commit; the eleventh (vibrates once with no native alert) is the existing behaviour and passed. Semantic assessment: valid RED, the production runtime did not reconcile yet.
- GREEN commits `20cd272` and `10d4b41` follow their RED commits. No REFACTOR commits.
- Note: the RED commit `f772928` does not typecheck (`restService.test.ts` calls `reconcile` and the status store before they exist); the following GREEN commit does.

## Files Created/Modified

- `src/platform/restAlerts.ts` - port, Android and web adapters, app instance
- `src/platform/restAlerts.test.ts` - 24 tests with a recording fake plugin and a fake web environment
- `src/app/rest/restService.ts` - alert scheduling, serialised alert queue, reconcile, status store
- `src/app/rest/restService.test.ts` - existing cases moved to a fake port, plus alert, reconcile and status tests
- `src/ui/session/SessionRuntime.tsx` - `useRestAlertSync`, `useRestAlertTap`; one live query for the active session id
- `src/ui/session/SessionHeader.tsx` - `appRestService.clear()` after Finish and Discard
- `src/ui/session/RestBar.tsx` - vibrate only when `alertMode() !== 'native'`
- `src/ui/session/restRuntime.test.tsx` - 11 App-level tests with a mocked `restAlerts`
- `src/ui/copy/rest.ts` - `notification` and `channel` copy
- `android/app/src/main/AndroidManifest.xml` - VIBRATE
- `capacitor.config.test.ts` - VIBRATE assertion
- `src/ui/shell.test.tsx` - counts only `backButton` listeners

## Decisions Made

See `key-decisions` above. The channel, id and schedule options are the costly-to-reverse part: they are fixed in `restAlerts.ts` and need a new channel id and a device re-test to change.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] shell test counted every Capacitor App listener as the Back listener**
- **Found during:** Task 3 (`npm run check`)
- **Issue:** `src/ui/shell.test.tsx` pushes every `App.addListener` call into one list and expects exactly one entry (the hardware Back listener). The runtime now also registers `appStateChange` on native, so three Back tests failed with 2 listeners.
- **Fix:** the mock records only `event === 'backButton'`. The expectation (one Back listener) is unchanged.
- **Files modified:** `src/ui/shell.test.tsx`
- **Verification:** `npm run check` passes (872 tests)
- **Committed in:** `10d4b41`

**2. [Rule 2 - Missing critical] Serialised alert calls and atomic orphan delete**
- **Found during:** Task 1 and Task 3 design
- **Issue:** two overlapping `start` calls, or a `reconcile` racing a `start`, could leave the older alert pending or delete a freshly started row (the plan's Pitfall 2 class, T-03-14).
- **Fix:** `restService` runs every alert call through one promise queue; `reconcile` reads and deletes the orphaned row inside one `database.transaction('rw', database.meta, ...)`. Tests: "orders two quick starts" and the reconcile cases.
- **Files modified:** `src/app/rest/restService.ts`, `src/app/rest/restService.test.ts`
- **Committed in:** `9553843`, `10d4b41`

**3. [Rule 3 - Blocking] Resume handling is a separate listener, not the keep-awake handler**
- **Found during:** Task 3
- **Issue:** the plan says to extend the existing `appStateChange` handler. That handler only exists while a session is held and the keep-awake setting is on, so with the setting off (or no session) the permission state would never be re-read on resume.
- **Fix:** `useRestAlertSync` owns its own `appStateChange` listener on native and a `visibilitychange` listener on the web, and uses a ref for the latest session id. Keep-awake is untouched.
- **Files modified:** `src/ui/session/SessionRuntime.tsx`
- **Committed in:** `10d4b41`

**4. [Rule 3 - Blocking] Task 1 ships an inert port off Android; Task 2 replaces it**
- **Found during:** Task 1
- **Issue:** the `restAlerts` instance must exist for `appRestService` in Task 1, but the web adapter belongs to Task 2.
- **Fix:** an inert off-Android port stood in during Task 1 and the RED commit; Task 2 removed it for the real web adapter.
- **Committed in:** `9553843`, `20cd272`

---

**Total deviations:** 4 auto-fixed (1 bug in a test mock, 1 missing-critical race guard, 2 blocking structure choices)
**Impact on plan:** none on scope or contracts; all bind-points from `<interfaces>` are as specified.

## Issues Encountered

- `gsd-tools check tdd-red-evidence` first answered `INVALID_RED` (non-TAP data): `npx` prints `npm notice` lines to stdout and vitest's `tap-flat` reporter prints multi-line values unindented. Fixed by running `node_modules/.bin/vitest` and giving the target tests single-line assertion messages (and `-t` to isolate the target for Task 3). Evidence files live under the git-ignored `.gsd/tdd-evidence/03-07/`.

## Known Stubs

None. The web adapter's `onTap` and `openExactAlarmSettings` resolve as no-ops by design (a browser notification tap focuses the page itself; exact alarms are Android only).

## Threat Flags

None. The only new surface is the plan's own threat model (T-03-12..15); mitigations are covered: zero schedule or request calls for every non-granted state, cancel before schedule, 1 s margin, reconcile on resume, and a tap handler that ignores the payload and only navigates to `/session`.

## Phone-only checks (for 03-MANUAL-TESTS.md)

Not run, need a device and the plugin from 03-11:

1. (a) Screen locked, rest ends: the phone vibrates and shows "Rest over"; tapping it opens `/session` (LOG-06, checker item a).
2. Notification text with a 40-character exercise name (truncation on the lock screen).
3. Permission states on a real phone: prompt, denied once (rationale), denied permanently; no dialog or "Alarms & reminders" screen ever appears while logging.
4. Exact alarm reported granted with `USE_EXACT_ALARM`, and the inexact path when it is denied.
5. Back-to-back 2-minute rests unplugged with the screen off for more than 10 minutes (Doze throttling).
6. Reboot with a pending alert, and force-stop followed by reopening (alert restored for a future end, nothing for a past end).
7. Channel check with `listChannels()`: `rest-timer-v1`, importance 4, vibration on, silent sound resource (file added in 03-11).
8. In-app end vibration on the phone before 02-12 installs Haptics (relies on the new VIBRATE permission through `navigator.vibrate`).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Binding contracts for 03-09 and 03-11 exist as specified: `REST_ALERT_ID`, `REST_CHANNEL_ID`, `DisplayPermission`, `RestAlertStatus`, `RestAlertsPort`, `restService.getAlertStatus/subscribeAlertStatus/refreshAlertStatus`, `restCopy.notification`, `restCopy.channel`. `rest_silent.wav` is referenced by name and must be added in 03-11.
- 03-11 keeps the VIBRATE line and its assertion when it edits `AndroidManifest.xml` and `capacitor.config.test.ts`.
- Not blocking: the plugin is not installed, so every native call is a swallowed UNIMPLEMENTED until 03-11 and the app runs on the in-app timer and vibration.

## Self-Check: PASSED

- Created files exist: `src/platform/restAlerts.ts`, `src/platform/restAlerts.test.ts`, `src/ui/session/restRuntime.test.tsx`.
- Task commits exist on this branch: `9553843`, `83394a6`, `20cd272`, `f772928`, `10d4b41`.
- `npm run check` (biome, tsc, 872 tests) and `npm run build` pass; `e2e/session.spec.ts` passes on port 4175.
- Acceptance greps: `REST_ALERT_ID = 3201`, `'rest-timer-v1'`, `allowWhileIdle: true`, `removeDeliveredNotificationsById`, no `@capacitor/local-notifications` import in `src`, `createWebRestAlerts`, `localNotificationActionPerformed`, VIBRATE in manifest and config test, `allowBackup="true"` kept, `appRestService.clear()` twice in `SessionHeader.tsx`, `reconcile(` in `SessionRuntime.tsx`, `alertMode()` in `RestBar.tsx`; `restAlerts.test.ts` has 24 tests and `restRuntime.test.tsx` 11.

---
*Phase: 03-volume-to-beat-rest-timer*
*Completed: 2026-12-05*
