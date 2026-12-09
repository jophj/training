---
phase: 05-stats-attendance
plan: 07
subsystem: ui
tags: [react, chakra-ui, wouter, capacitor-back-button, history]

requires:
  - phase: 05-stats-attendance
    provides: "05-03 exerciseHistoryPath, the #/exercises/:exerciseId route and ExerciseHistory page"
  - phase: 04-history-and-editing
    provides: "04-07 backFallback prefix table and BackButtonBridge; 04-10 HistoryExerciseCard menu"
provides:
  - "'Exercise history' as the first item of every History detail exercise-card menu"
  - "HistoryExerciseCard menuLeading slot (rendered before 'Add set')"
  - "backFallback row: /exercises/{id} -> /stats"
  - "App-level round-trip tests: menu -> page -> Back, direct launch -> Back, live session has no entry"
affects: [05-08 e1RM rows (second entry point), 05-MANUAL-TESTS]

actuals:
  tokens: 6000
  tasks: 3
  commits: 4
plan_head_before: a06611da532a9722764b1e2a9d4a2ee3ec6aa286
plan_head_after: 1c96591c9dcee18b9a30f5f58344ae18e46f820e

tech-stack:
  added: []
  patterns:
    - "Leading ReactNode menu slot on HistoryExerciseCard so a screen can contribute an item above the card's own items"
    - "Back tests capture the one native backButton listener through mocked @capacitor/core + @capacitor/app (shell.test.tsx pattern) and drive it as Android Back does"

key-files:
  created:
    - src/ui/history/exerciseHistoryEntry.test.tsx
  modified:
    - src/ui/history/HistoryExerciseCard.tsx
    - src/ui/screens/SessionDetail.tsx
    - src/ui/copy/history.ts
    - src/platform/backButton.ts
    - src/platform/backButton.test.ts

key-decisions:
  - "Leading slot (menuLeading) instead of PATTERNS' menuExtras: 04-10 removed menuExtras, and the item must precede 'Add set' anyway"
  - "Exercise history uses wouter navigate (push), so Back returns to the History detail through browser history"
  - "backFallback gets one anchored prefix row (/^\\/exercises\\/[^/]+$/ -> '/stats'); no new BackAction"

patterns-established:
  - "Menu item contributed by the screen, not baked into the shared card: the live session card stays untouched"

requirements-completed: [HIST-03]

coverage:
  - id: D1
    description: "Every History detail exercise card menu lists 'Exercise history' first (above 'Add set') and choosing it pushes #/exercises/{encoded id}, including for an exercise with no e1RM-eligible set"
    requirement: HIST-03
    verification:
      - kind: automated_ui
        ref: "src/ui/history/exerciseHistoryEntry.test.tsx#lists Exercise history first in the card menu and opens the exercise page"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/exerciseHistoryEntry.test.tsx#puts the item on every card and each opens its own exercise"
        status: pass
    human_judgment: false
  - id: D2
    description: "backFallback('/exercises/{id}') returns '/stats'; '/exercises', '/exercises/' and deeper paths return null; Phase 4 rows and the /session rule unchanged"
    requirement: HIST-03
    verification:
      - kind: unit
        ref: "src/platform/backButton.test.ts#backFallback"
        status: pass
      - kind: unit
        ref: "src/platform/backButton.test.ts#dispatchBack"
        status: pass
    human_judgment: false
  - id: D3
    description: "Android Back on the exercise page returns to the opener when history exists and replaces the route with #/stats when it does not; never closes the app"
    requirement: HIST-03
    verification:
      - kind: automated_ui
        ref: "src/ui/history/exerciseHistoryEntry.test.tsx#Android Back on the exercise page (D-13)"
        status: pass
    human_judgment: true
    rationale: "Automated tests drive the captured native listener; behaviour of the real hardware Back button inside the Capacitor WebView needs a phone (listed for 05-MANUAL-TESTS.md)"
  - id: D4
    description: "The live session exercise card menu has no 'Exercise history' item"
    requirement: HIST-03
    verification:
      - kind: automated_ui
        ref: "src/ui/history/exerciseHistoryEntry.test.tsx#does not add the item to the live session exercise menu"
        status: pass
    human_judgment: false

duration: 5min
completed: 2026-12-05
status: complete
---

# Phase 5 Plan 07: Exercise history entry from History and Back fallback Summary

**'Exercise history' as the first item of each History detail exercise-card menu (pushing the encoded exercise route), plus a one-row `/exercises/{id}` -> `/stats` Back fallback, covered by app-level menu -> page -> Back round-trip tests.**

## Performance

- **Duration:** 5 min
- **Started:** 2026-12-05T03:48:08Z
- **Completed:** 2026-12-05T03:53:10Z
- **Tasks:** 3
- **Files modified:** 6 (1 created, 5 modified)

## Accomplishments

- From a past session, one menu choice opens the exercise's full history (HIST-03 entry point from History, D-37), also for exercises with no e1RM-eligible set.
- Back from the exercise page returns to the History detail it was opened from; a fresh launch onto `#/exercises/{id}` replaces the route with `#/stats` instead of closing the app (D-13).
- The live session's exercise card is untouched (asserted by a test).

## Task Commits

1. **Task 1: Tracer, menu slot, item, navigation** - `b5bebae` (feat)
2. **Task 2: Back fallback row (TDD)** - RED `efcb250` (test), GREEN `c9d3ebf` (feat)
3. **Task 3: Round trip through the app** - `1c96591` (test)

**Plan metadata:** committed with this SUMMARY (docs).

## TDD notes

- **Task 2 RED:** `backButton.test.ts` failed on the three planned assertions (`backFallback('/exercises/abc')` returned `null` instead of `'/stats'`; `dispatchBack` returned `'minimize'` instead of `'replace-fallback'` for `/exercises/abc` with no history, with and without an open sheet). 3 failed, 17 passed; the failures are on the target behaviour, not on syntax/import errors. The machine classifier (`check tdd-red-evidence`) was not run: the orchestrator did not pass `TDD_MODE`, so semantic inspection of the vitest output was used.
- **Task 3 is a characterization/integration task:** its tests passed on first run because Tasks 1 and 2 already implement the behaviour (the plan says to adjust `SessionDetail.tsx` only if a row fails; none failed). No RED commit exists for it, which is why there is no `test`-then-`feat` pair. To confirm the tests can fail, the `/exercises` fallback row was temporarily broken: the "replaces the route with Stats" case failed, then the row was restored.

## Files Created/Modified

- `src/ui/history/HistoryExerciseCard.tsx` - optional `menuLeading` prop rendered as the first menu content, before 'Add set'.
- `src/ui/screens/SessionDetail.tsx` - passes the 'Exercise history' `Menu.Item` (48px, same styling as siblings) as `menuLeading`; selecting it calls `navigate(exerciseHistoryPath(exerciseId))` (push).
- `src/ui/copy/history.ts` - `historyCopy.menu.exerciseHistory = 'Exercise history'`.
- `src/platform/backButton.ts` - `/exercises/{id}` -> `/stats` row in `backFallback`.
- `src/platform/backButton.test.ts` - rows for the new fallback, the untouched rows, and the `dispatchBack` outcomes.
- `src/ui/history/exerciseHistoryEntry.test.tsx` - 6 app-level tests (entry, ordering, per-card navigation, live session absence, Back with and without history).

## Decisions Made

- `menuLeading` slot instead of 05-PATTERNS' `menuExtras` (as the plan already documents; 04-10 had also removed `menuExtras`).
- Push navigation for the menu item so that browser history carries Back to the History detail.
- One anchored prefix row, no regex over arbitrary input, no new `BackAction` (T-05-15).

## Deviations from Plan

### Precondition literal not met, intent met

Task 1's `<precondition>` greps `menuExtras` in `HistoryExerciseCard.tsx` (>= 1). The count is 0: 04-10 removed `menuExtras` (the run prompt notes this). The precondition's intent (04-07 and 04-10 merged) holds: `backFallback` exists, the 04-10 'Change exercise' / 'Delete exercise' items are present. Execution continued; not treated as a blocker, as the orchestrator had pre-announced it.

### Auto-fixed Issues

None beyond formatting: biome reformatted the new test file's import list before the first commit.

---

**Total deviations:** 0 auto-fixed, 1 precondition literal mismatch (documented above).
**Impact on plan:** none; no scope change.

## Issues Encountered

None. `npm run check` reports one pre-existing biome info (a template-literal suggestion in a file this plan does not touch); it does not fail the check.

## Verification

- `npx vitest run src/ui/history src/platform/backButton.test.ts` -> 6 files, 73 tests passed.
- `npm run check` -> biome, tsc, vitest: 100 files, 1407 passed, 1 skipped.
- `npm run build` -> built (existing chunk-size and dynamic-import warnings only).
- Acceptance greps: `menuLeading` x3 in `HistoryExerciseCard.tsx`; `exerciseHistoryPath(` x1 in `SessionDetail.tsx`; `exerciseHistory: 'Exercise history'` x1; `/exercises` in `backButton.ts` and 9 lines in its test; `dispatchBack` present in the entry test; entry test has 6 tests.
- No e2e spec was added or touched by this plan, so none was run.

## Known Stubs

None.

## Threat Flags

None. T-05-15 (Back fallback only returns `/stats` through one fixed prefix row) and T-05-16 (ids pass through `exerciseHistoryPath`'s `encodeURIComponent`; the entry test uses an id with ':') are mitigated as planned.

## For 05-MANUAL-TESTS.md (phone only)

- On the Android app: open a past session from History, choose 'Exercise history' from a card menu, press hardware Back: lands on the session detail, the app stays open.
- Cold-launch onto `#/exercises/{id}` (for example from a restored deep link): hardware Back lands on Stats rather than closing the app.
- 'Exercise history' menu row is easy to hit one-handed (48px) and sits above 'Add set'.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Ready for 05-08: the e1RM rows can link with `exerciseHistoryPath` and Back already follows the D-13 contract for that entry point.

## Self-Check: PASSED

- FOUND: src/ui/history/exerciseHistoryEntry.test.tsx
- FOUND commits: b5bebae, efcb250, c9d3ebf, 1c96591 (all ancestors of HEAD)

---
*Phase: 05-stats-attendance*
*Completed: 2026-12-05*
