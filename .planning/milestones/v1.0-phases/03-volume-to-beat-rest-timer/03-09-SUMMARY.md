---
phase: 03-volume-to-beat-rest-timer
plan: 09
subsystem: ui
tags: [react, chakra, dexie, notifications, permissions, settings, vitest]

requires:
  - phase: 03-volume-to-beat-rest-timer
    provides: "03-07 restAlerts port, restService status store and reconcile; 03-03 RestBar and restCopy; 03-02 SessionSettingsSection"
provides:
  - "RestOffer: one-time notification-permission offer and one-time exact-alarm offer inside the rest bar"
  - "useRestAlertStatus hook over the rest service status store"
  - "Device-local meta flags restPermissionOfferDone and restExactOfferDone"
  - "Settings Session 'Rest alerts' row with status value, action button and helper"
affects: [03-10, 03-11]

actuals:
  tokens: 14000
  tasks: 2
  commits: 3
plan_head_before: 6d2764dbb7faa30089582e0283127dc1e4e5dc43
plan_head_after: 7d1acf57c634598292e6ecc78dbd9fc21b67197d

tech-stack:
  added: []
  patterns:
    - "Permission is requested only from an explicit tap handler; a device-local meta flag makes each offer one-time"
    - "Single-flight tap handlers through a ref guard"
    - "Flag live query returns undefined while loading and the offer renders nothing until flags and status are both known"

key-files:
  created:
    - src/ui/session/RestOffer.tsx
    - src/ui/session/RestOffer.test.tsx
    - src/ui/hooks/useRestAlertStatus.ts
  modified:
    - src/ui/session/RestBar.tsx
    - src/db/schema.ts
    - src/ui/settings/SessionSettingsSection.tsx
    - src/ui/settings/SessionSettingsSection.test.tsx
    - src/ui/copy/rest.ts
    - src/ui/copy/settings.ts

key-decisions:
  - "The exact-alarm offer waits for the next rest after permission was just granted from the permission offer (RestOffer takes an optional restKey prop; RestBar passes row.setId), so two offers never follow each other in one rest"
  - "Only display 'prompt' triggers the permission offer; 'prompt-with-rationale' (Android after one refusal) never re-offers because the offer flag is already set by then, but Settings still shows Turn on alerts for it"
  - "The Settings action button and helper sit under the Rest alerts row (the row value stays short so it fits at 360px)"
  - "Settings 'Turn on alerts' only requests permission and re-reads status; the running rest's alert is set by the existing resume reconcile in SessionRuntime"

patterns-established:
  - "Component tests for offers render RestOffer directly with a status prop and a mocked restAlerts port; the tracer case drives the real App"

requirements-completed: [LOG-06]

coverage:
  - id: D1
    description: "First rest with notification permission undecided shows 'Rest alerts need notification permission.' with Turn on alerts and Dismiss; nothing is requested without a tap; Turn on alerts requests permission, sets the flag, hides the offer and schedules the current rest's alert"
    requirement: LOG-06
    verification:
      - kind: integration
        ref: "src/ui/session/RestOffer.test.tsx#RestOffer: notification permission (LOG-06)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Denied in the dialog, Dismiss and a remount all leave the offer hidden for good; Dismiss never requests permission; a second tap while the request is open asks once; nothing shows before the status and flags are known"
    requirement: LOG-06
    verification:
      - kind: unit
        ref: "src/ui/session/RestOffer.test.tsx#RestOffer: answers and dismissal (LOG-06)"
        status: pass
    human_judgment: false
  - id: D3
    description: "With permission granted and exact alarms denied the exact-alarm offer shows once ('Open settings', accessible 'Open alarm settings'), calls openExactAlarmSettings, never returns; permission offer takes precedence; exact offer waits for the next rest after a grant; no offer when unavailable, on, or denied"
    requirement: LOG-06
    verification:
      - kind: unit
        ref: "src/ui/session/RestOffer.test.tsx#RestOffer: exact alarms (LOG-06)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Settings Session 'Rest alerts' row: On; May arrive late + Open alarm settings + helper; Off + Turn on alerts (prompt and prompt-with-rationale, tap requests and refreshes); Off + Android-settings helper (denied); Not available; status re-read on mount"
    requirement: LOG-06
    verification:
      - kind: unit
        ref: "src/ui/settings/SessionSettingsSection.test.tsx#Settings Rest alerts row (LOG-06)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The real system permission dialog, the Alarms & reminders screen, and the offer on a fresh install on a phone (layout at 360px, two-line text, 48px targets)"
    requirement: LOG-06
    verification: []
    human_judgment: true
    rationale: "Fakes cannot show the Android permission dialog, the exact-alarm screen, or the visual fit at 360px; the plugin is not installed until 03-11. Listed for 03-MANUAL-TESTS.md."

duration: 13min
completed: 2026-12-05
status: complete
---

# Phase 3 Plan 09: Rest alert permission offer and Settings status Summary

**A one-time notification-permission offer (then a one-time exact-alarm offer) inside the rest bar, driven by device-local meta flags and an explicit tap, plus a Settings Session "Rest alerts" row that shows On, May arrive late, Off or Not available with the one action that can fix it.**

## Performance

- **Duration:** 13 min
- **Completed:** 2026-12-05T02:30:00Z
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 9 (3 created, 6 modified)

## Accomplishments

- `RestOffer` renders above the rest bar's main row (hairline below, text clamped to two lines, 48px gray subtle action button, 48px dismiss icon). It shows nothing until both the flag query and the alert status are known, so no offer flashes.
- "Turn on alerts" calls `restAlerts.requestPermission()` from the tap only, sets `restPermissionOfferDone`, re-reads status and, on a grant, calls `appRestService.reconcile(sessionId)` so the running rest gets its alert at once. Dismiss only sets the flag.
- The exact-alarm offer (`restExactOfferDone`) shows when permission is granted and exact alarms are denied. The permission offer wins when both apply. After a grant from the offer, the exact offer waits for the next rest.
- `SessionSettingsSection` gains the Rest alerts row from `useRestAlertStatus()` (empty value while the first read is pending). Status is re-read on mount and, through the 03-07 runtime, on every resume.
- No Dexie version change: the two flags are new `MetaKey` members only; meta is never exported.

## Task Commits

1. **Task 1 (tracer): flags, status hook, permission offer, bar wiring** - `d41a0c5` (feat)
2. **Task 2 (TDD): exact-alarm offer and Settings row** - RED `6400204` (test), GREEN `7d1acf5` (feat)

**Plan metadata:** the SUMMARY commit that follows this file.

Tracer feedback gate: the tracer's `<verify>` (`vitest` on RestOffer and RestBar, then `npm run check`) was re-run end to end and passed before Task 2 began. Tracer verified end-to-end, expanding.

## TDD Gate Compliance

- **RED (`6400204`):** target `src/ui/session/RestOffer.test.tsx > RestOffer: exact alarms (LOG-06) > shows the exact-alarm offer once when permission is granted and exact is denied`, run alone with `-t` and the `tap-flat` reporter. It failed with `the exact-alarm offer is shown: expected null not to be null`. `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` (reason `target_test_failed`). Semantic assessment: the target executed and failed on the planned assertion, because Task 1's `RestOffer` rendered nothing for a granted-but-late status. All seven Settings row tests and two more RestOffer tests (Dismiss on the exact offer, wait-for-next-rest) also failed on their assertions; the denied, Dismiss, single-flight, unavailable and precedence cases already passed because Task 1 implements the permission offer.
- **GREEN (`7d1acf5`)** follows RED. No REFACTOR commit.
- The RED commit does not typecheck (`restKey` prop of `RestOffer` does not exist yet); the GREEN commit does. The Settings copy strings went into the RED commit so those tests fail on behavior, not on missing text.
- The RED evidence report lives under the git-ignored `.gsd/tdd-evidence/03-09/`.

## Files Created/Modified

- `src/ui/session/RestOffer.tsx` - the two one-time offers, single-flight taps, flag reads and writes
- `src/ui/session/RestOffer.test.tsx` - 13 tests (tracer through the App, the rest through a direct render with a mocked port)
- `src/ui/hooks/useRestAlertStatus.ts` - `useSyncExternalStore` over the service store, refresh on mount
- `src/ui/session/RestBar.tsx` - renders `<RestOffer>` above the main row
- `src/db/schema.ts` - `MetaKey` gains the two flags
- `src/ui/settings/SessionSettingsSection.tsx` - Rest alerts row, action button, helper
- `src/ui/settings/SessionSettingsSection.test.tsx` - mocked port; 7 new tests
- `src/ui/copy/rest.ts`, `src/ui/copy/settings.ts` - offer and Rest alerts strings (`as const`)

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Exact-alarm offer does not follow a just-granted permission offer in the same rest**
- **Found during:** Task 2 design
- **Issue:** the plan says the exact offer shows "on the next rest", but a naive implementation shows it the moment the grant refreshes the status, i.e. a second prompt in the same rest.
- **Fix:** `RestOffer` takes an optional `restKey`; after a grant from the offer it holds the exact offer back while `restKey` is unchanged. `RestBar` passes `row.setId`. The plan's two-prop interface stays valid (the third prop is optional).
- **Files modified:** `src/ui/session/RestOffer.tsx`, `src/ui/session/RestBar.tsx`
- **Verification:** `RestOffer.test.tsx` "the exact-alarm offer waits for the next rest after permission was just granted"
- **Committed in:** `7d1acf5`

**2. [Rule 1 - Bug] Own test asserted a Dexie row against `true` and passed vacuously after a remount**
- **Found during:** Task 2 GREEN
- **Issue:** one remount test compared the flag row to `true`, and the "stays hidden" checks ran before a fresh mount's flag query finished, so they could not fail.
- **Fix:** a `settle()` helper waits 80 ms inside `act` before asserting that no offer shows; the flag check reads the row's value.
- **Files modified:** `src/ui/session/RestOffer.test.tsx`
- **Committed in:** `7d1acf5`

---

**Total deviations:** 2 auto-fixed (1 missing-critical UX rule, 1 test bug)
**Impact on plan:** none on contracts; the optional prop is additive.

## Issues Encountered

- `gsd-tools check tdd-red-evidence` first answered `INVALID_RED` (`invalid_record`, non-TAP data) because Testing Library's `findByText` and `waitFor` append the DOM to the error message, which `tap-flat` prints unindented. The target test now uses `vi.waitFor` with a one-line assertion message, which the classifier accepts.
- `npm ci` and `npm run e2e:install` were needed first (the worktree had no `node_modules`).

## Known Stubs

None.

## Threat Flags

None. T-03-17 (repeated or unprompted permission requests) is mitigated and tested: `restAlerts.requestPermission()` is called only from the "Turn on alerts" tap handlers (offer and Settings); tests assert zero calls without a tap and zero calls on Dismiss, and a second tap while a request is open asks once.

## Phone-only checks (for 03-MANUAL-TESTS.md)

Not run, need a device and the plugin from 03-11:

1. Fresh install, first rest: the offer shows above the timer, nothing is asked at app start, session start or while logging; the system dialog opens only from "Turn on alerts".
2. Grant: the current rest's alert fires on the locked phone; deny: the offer never returns; Dismiss: the offer never returns and Settings still offers "Turn on alerts".
3. After one refusal ("prompt-with-rationale") Settings "Turn on alerts" opens the dialog again; after a permanent refusal Settings shows "Off" with the Android-settings helper and no button.
4. Exact alarms denied (device or OS version where `USE_EXACT_ALARM` is not granted): the exact offer shows once on the next rest, "Open settings" opens the Alarms & reminders screen, Settings shows "May arrive late" until changed.
5. Changing either setting in Android settings and returning to the app updates the offer and the Settings row without a restart.
6. Offer layout at 360px: two-line text, 48px buttons, the main row stays at 56px.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- LOG-06 is reachable on a fresh install in the UI; the native dialog and alarm screen work once 03-11 installs the plugin. Until then every port call resolves as `unavailable` and the offer and Settings show "Not available".
- Web e2e: `e2e/session.spec.ts` and `e2e/offline.spec.ts` pass on port 4175 with the offer in the tree (Chromium reports notification permission as undecided, so the offer can show there).

## Self-Check: PASSED

- Created files exist: `src/ui/session/RestOffer.tsx`, `src/ui/session/RestOffer.test.tsx`, `src/ui/hooks/useRestAlertStatus.ts`.
- Task commits exist on this branch: `d41a0c5`, `6400204`, `7d1acf5`.
- `npm run check` (biome, tsc, 919 tests) and `npm run build` pass.
- Acceptance greps: `'restPermissionOfferDone'` 1, `'restExactOfferDone'` 1, `<RestOffer` 1, `useSyncExternalStore` present, `restAlertsDeniedHelper` 1, `useRestAlertStatus(` 1; the two plan test files run 30 tests, all passing.

---
*Phase: 03-volume-to-beat-rest-timer*
*Completed: 2026-12-05*
