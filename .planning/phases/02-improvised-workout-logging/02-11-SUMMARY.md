---
phase: 02-improvised-workout-logging
plan: 11
subsystem: testing
tags: [playwright, e2e, offline, pwa, service-worker, manual-tests, android]

requires:
  - phase: 02-improvised-workout-logging
    provides: "Start flow, Log sheet, ResumeGate, Add exercise sheet, bundled catalogue, E2E_PORT (plans 02-01 to 02-10)"
provides:
  - "e2e/session.spec.ts: offline mobile proof of start, log, reload, Escape, finish, label reuse, prefill and 360px long names"
  - "Shell test that /session renders without the bottom nav"
  - "02-MANUAL-TESTS.md: phone checklist for every device-only check of phase 2"
  - "Fix: Log sheet mounts a fresh body on every open"
affects: [phase 2 verification, 02-12 haptics, UAT]

actuals:
  tokens: 14000
  tasks: 2
  commits: 3
plan_head_before: 2196e1a9888103d4b2b32287c017c708cecfa6fa
plan_head_after: fcfc211e90e8140f6a26053197d637802de176fe

tech-stack:
  added: []
  patterns:
    - "e2e imports UI copy and units from src/, no hard-coded strings"
    - "Log sheet body keyed by an open counter so each open owns its set id"

key-files:
  created:
    - e2e/session.spec.ts
    - .planning/phases/02-improvised-workout-logging/02-MANUAL-TESTS.md
  modified:
    - src/ui/shell.test.tsx
    - src/ui/session/LogSetSheet.tsx
    - RELEASING.md

key-decisions:
  - "Fixed the reopen-during-exit-animation bug in LogSetSheet rather than waiting in the e2e, so the spec keeps the fast Log set 1 then Log set 2 sequence"
  - "The e2e uses touch taps on buttons and keyboard presses only where the plan names them (ArrowUp on the reps wheel, Escape)"

patterns-established:
  - "Phone-only checks are collected into 02-MANUAL-TESTS.md with steps, expected result and the requirement or decision they prove"

requirements-completed: [PLAT-03, SESS-10]

coverage:
  - id: D1
    description: "Offline in a touch-emulated 390x844 browser: start 'Push' with a bundled exercise found by typing, log two sets, reload and land on /session with both sets, Escape closes an open Log sheet without logging, Finish returns to Train with no Active session card"
    requirement: SESS-10
    verification:
      - kind: e2e
        ref: "e2e/session.spec.ts#offline: start, log, reload, finish and start again with the same label (SESS-10)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A session typed as ' push ' is stored as 'Push' and its set 1 prefills from the previous session (last-time line and reps wheel value)"
    requirement: SESS-10
    verification:
      - kind: e2e
        ref: "e2e/session.spec.ts#offline: start, log, reload, finish and start again with the same label (SESS-10)"
        status: pass
    human_judgment: false
  - id: D3
    description: "At 360px the longest bundled exercise name wraps inside its search row with no horizontal overflow"
    verification:
      - kind: e2e
        ref: "e2e/session.spec.ts#offline: start, log, reload, finish and start again with the same label (SESS-10)"
        status: pass
    human_judgment: false
  - id: D4
    description: "/session renders without the bottom nav, like Settings"
    requirement: PLAT-03
    verification:
      - kind: unit
        ref: "src/ui/shell.test.tsx#shows /session without the nav, like Settings (PLAT-03 full-screen route)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Each Log sheet open uses its own set id, so logging right after a previous sheet closed is never answered with duplicate"
    verification:
      - kind: e2e
        ref: "e2e/session.spec.ts (set 2 logged immediately after set 1)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Phone checklist of every device-only check: wheel feel, Back matrix, keyboard, system bars, force-stop and restart with no set lost, stale dialog, haptics, large font scale, dumbbell convention, override list, warm-up-first prefill, add-twice"
    verification: []
    human_judgment: true
    rationale: "Touch momentum, hardware Back, IME, display cutout, process kill, haptics and system font scale exist only on the phone; the convention items are user decisions (02-MANUAL-TESTS.md)"

duration: 20min
completed: 2026-12-05
status: complete
---

# Phase 2 Plan 11: Offline Mobile E2E and Phone Checklist Summary

**An offline touch-emulated Chromium test runs the whole improvised workout (start, two sets, reload, Escape, finish, same-label restart with prefill, 360px long name), plus a phone checklist for everything a browser cannot show, and a real Log-sheet bug it found is fixed.**

## Performance

- **Duration:** about 20 min
- **Started:** 2026-12-05T00:33:00Z
- **Completed:** 2026-12-05T00:53:00Z
- **Tasks:** 2
- **Files modified:** 5 (2 created, 3 modified)

## Accomplishments

- `e2e/session.spec.ts` runs with the network down after the service worker controls the page: Improvise, label 'Push', search `bench`, Barbell Bench Press, Log set 1 (reps wheel stepped with ArrowUp), Log set 2, reload back on `#/session` with both rows, Log set 3 closed with Escape without logging, Finish and confirm to Train with no Active session card, then ' push ' reused as 'Push', set 1 prefilled from last time (line text and reps wheel `aria-valuenow`), and the longest bundled name at 360x780 wrapping inside its row.
- `src/ui/shell.test.tsx` asserts `#/session` renders no navigation, like Settings.
- `02-MANUAL-TESTS.md` collects the phone-only checks of plans 02-01 to 02-10 (items a to l of the plan plus the extra checks the summaries asked for), starting with Export data and ending with the empty-fixture clean-up.
- `RELEASING.md` hygiene line now reads "0 sessions, 0 sets and 0 custom exercises" on one line.
- Full regression on `E2E_PORT=4174`: `npm run check` (49 files, 563 tests, 1 skipped), all 6 e2e tests, `npm run build:android` with no `wheel-harness` in `dist`, and `npx cap sync android`.

## Task Commits

1. **Task 1 fix: Log sheet body per open** - `4e61e21` (fix)
2. **Task 1: offline mobile e2e and shell test** - `ce74285` (test)
3. **Task 2: phone checklist and hygiene line** - `fcfc211` (docs)

**Plan metadata:** the SUMMARY commit that follows these.

## Files Created/Modified

- `e2e/session.spec.ts` - offline workout flow in a mobile browser
- `src/ui/shell.test.tsx` - `/session` has no bottom nav
- `src/ui/session/LogSetSheet.tsx` - each open mounts a fresh `LogSetBody` (keyed by an open counter)
- `.planning/phases/02-improvised-workout-logging/02-MANUAL-TESTS.md` - phone checklist
- `RELEASING.md` - test-data hygiene wording

## Decisions Made

- Fix the product bug instead of working around it in the test, so the spec keeps the realistic fast sequence.
- Touch taps (`locator.tap()`) for button presses to match the hasTouch project; keyboard only for ArrowUp and Escape, as the plan states.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Log sheet reused its previous body when reopened during the exit animation**
- **Found during:** Task 1 (the e2e taps Log set 2 right after set 1 appears)
- **Issue:** With `lazyMount` and `unmountOnExit`, an open that lands before the previous exit animation finishes reuses the old `LogSetBody`. Its set id (minted once per mount) is already written, so Log returned `duplicate` and closed the sheet without logging the set. The row count stayed at 1. Reproduced before the fix even with a 400 ms wait after opening.
- **Fix:** `LogSetSheet` counts opens (state adjusted during render when `open` turns true) and renders `<LogSetBody key={openCount}>`, so every open gets a fresh set id, prefill and wheel positions.
- **Files modified:** `src/ui/session/LogSetSheet.tsx`
- **Verification:** `npx vitest run src/ui/session` (55 passed); the e2e fails before the fix and passes after it with the fast reopen kept in the spec; full e2e and `npm run check` pass.
- **Committed in:** `4e61e21`

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** The fix is a three-line change to a file outside `files_modified`, required for the plan's own flow to be correct. No scope creep. No dedicated unit test: happy-dom does not play the Drawer exit animation, so the e2e is the regression test.

## Issues Encountered

- The first e2e run failed on the cause above; diagnosed from the page snapshot (sheet closed, one row) and confirmed by waiting for the sheet to unmount, which made the same flow pass.
- Biome reformatted the new test files once; no other problems. The pre-existing stale server on 4173 (pid 42417) was not touched; all runs used 4174.

## User Setup Required

None - no external service configuration required. The phone checklist is `02-MANUAL-TESTS.md`.

## Known Stubs

None.

## Threat Flags

None. T-02-23 (test data mixed with real data on the device of record) is mitigated: the checklist starts with Export data, ends with the empty fixture import and the re-import of the export, and says never to uninstall. No keystore, 1Password, push, release or deploy step was run or planned. No new packages (T-02-SC).

## Next Phase Readiness

- Phase 2 browser proof is complete. The phone items in `02-MANUAL-TESTS.md` (including items 1.5 haptics, which depends on plan 02-12) await the user.
- Open user decisions listed in section 6 of the checklist: dumbbell convention, override list, warm-up-first prefill, add-twice behaviour.

## Self-Check: PASSED

- Files exist: `e2e/session.spec.ts`, `02-MANUAL-TESTS.md`, `src/ui/shell.test.tsx`, `src/ui/session/LogSetSheet.tsx`, `RELEASING.md` (all committed).
- Commits `4e61e21`, `ce74285`, `fcfc211` are ancestors of HEAD; `git rev-list --count 2196e1a..HEAD` was 3 before this SUMMARY.
- Acceptance criteria re-run: `setOffline(true)` 1, `reload` 4, `#/session` in shell.test 1, `force-stop com.jophj.training` 1, `Export data` 1, `0 custom exercises` 1 in RELEASING.md.
- `npm run check`, `E2E_PORT=4174 npm run test:e2e` (6 passed), `npm run build:android`, `! grep -rq wheel-harness dist`, `npx cap sync android` all exit 0.

---
*Phase: 02-improvised-workout-logging*
*Completed: 2026-12-05*
