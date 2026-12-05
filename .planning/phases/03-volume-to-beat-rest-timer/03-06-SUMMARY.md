---
phase: 03-volume-to-beat-rest-timer
plan: 06
subsystem: ui
tags: [react, chakra-ui, set-grid, last-time, bodyweight, vitest]

requires:
  - phase: 03-volume-to-beat-rest-timer
    provides: "useExerciseComparison (last time's sets, loadType) and formatLoad from plan 03-04"
provides:
  - "buildGridRows: logged, pending and next rows aligned by set number"
  - "Six-column set grid (SET, LAST, KG, REPS, RIR, tail) with one shared SET_ROW_COLUMNS constant"
  - "LAST cell with last time's set, W/D prefixes and accessible text"
  - "Pending and next rows, W/D markers, accent check on every logged row"
  - "BW / BW+kg loads in KG and LAST with a wbr break, never truncated"
  - "NextSetIcon"
affects: [03-10 Playwright width backstop at 360px, 03-MANUAL-TESTS]

actuals:
  tokens: 14500
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Row model separate from rendering: buildGridRows is pure, SetRow renders one GridRow"
    - "Visible text aria-hidden, accessible text from sessionCopy in VisuallyHidden"

key-files:
  created:
    - src/domain/session/gridRows.ts
    - src/domain/session/gridRows.test.ts
    - src/ui/session/SetRow.test.tsx
  modified:
    - src/ui/session/SetRow.tsx
    - src/ui/session/ExerciseCard.tsx
    - src/ui/components/icons.tsx
    - src/ui/components/icons.test.tsx
    - src/ui/copy/session.ts
    - src/ui/session/ExerciseComparison.test.tsx

key-decisions:
  - "Set rows are keyed by the set id for logged rows and 'pending-{n}' for pending rows"
  - "A load containing '+' is split at the first '+' by a local BreakableLoad helper, applied to KG and LAST line 1"
  - "The pending row's visible set number is aria-hidden so its only accessible text is 'Set {n}, not logged'"
  - "Set number weight/colour use literal 400/600 (not the semibold token) so the next-row emphasis is assertable in happy-dom"

patterns-established:
  - "Grid columns change in SET_ROW_COLUMNS only; header and rows use columnGap 1"

requirements-completed: [LOG-04, EXER-04]

coverage:
  - id: D1
    description: "Each card's set grid has a LAST column showing last time's set with the same set number, kg x reps over RIR, with W/D prefixes and accessible text"
    requirement: LOG-04
    verification:
      - kind: unit
        ref: "src/ui/session/SetRow.test.tsx#SetRow, logged"
        status: pass
      - kind: unit
        ref: "src/domain/session/gridRows.test.ts#buildGridRows"
        status: pass
    human_judgment: false
  - id: D2
    description: "Pending rows for the remaining last-time sets, first pending row marked next, empty card with a last time shows all pending rows, 'No sets logged.' without a last time"
    requirement: LOG-04
    verification:
      - kind: unit
        ref: "src/ui/session/SetRow.test.tsx#SetRow, pending and next"
        status: pass
      - kind: integration
        ref: "src/ui/session/ExerciseComparison.test.tsx#set grid rows (LOG-04)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Accent check on every logged row and W/D markers with the words Warm-up / Drop as accessible text"
    requirement: LOG-04
    verification:
      - kind: unit
        ref: "src/ui/session/SetRow.test.tsx#SetRow, set kinds and checks"
        status: pass
      - kind: unit
        ref: "src/ui/session/LogSetSheet.test.tsx (finds 'Drop' after logging a drop set)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Bodyweight loads read BW / BW+kg in KG and LAST and break after BW with a wbr instead of truncating"
    requirement: EXER-04
    verification:
      - kind: unit
        ref: "src/ui/session/SetRow.test.tsx#SetRow, bodyweight loads (EXER-04)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The 80px LAST column, 4px gap and wrapped BW+ values fit a 360px phone without overflow or clipping"
    verification: []
    human_judgment: true
    rationale: "happy-dom has no layout; the width check is the 03-10 Playwright backstop and a phone check"

duration: 14min
completed: 2026-12-05
status: complete
plan_head_before: f7c06338e2813230e7d2c5c6717384e2e9f99257
plan_head_after: cda80e27489835bf6962b55eba8c8fcc652850e2
---

# Phase 3 Plan 06: LAST column and pending rows Summary

**Set grid with a LAST column aligned by set number, pending and next rows for the sets still to do, W/D markers, a check on every logged row and BW / BW+kg loads that wrap instead of truncating**

## Performance

- **Duration:** 14 min
- **Started:** 2026-12-05T01:56:00Z
- **Completed:** 2026-12-05T02:10:10Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- `buildGridRows` (pure) pairs this session's sets with last time's by set number and marks logged, next and pending rows; last time's warm-ups are included.
- `SET_ROW_COLUMNS = '28px 80px minmax(0,1fr) 36px 32px 24px'` with `columnGap="1"` is the one template for header and rows.
- LAST cell: `{load}×{reps}` over `RIR {rir}`, `W · ` / `D · ` prefix for last-time warm-up and drop sets, accessible text `Last time: {load} × {reps}, RIR {rir}` plus `, warm-up` / `, drop set`.
- Pending rows (dashes, `Set {n}, not logged`), next row (`NextSetIcon` "Next set", number at 600), and the empty card with a last time showing all pending rows with row 1 next.
- This-session warm-up and drop sets show a `W` / `D` marker under the number with the full word visually hidden (keeps `LogSetSheet.test.tsx` passing); the accent check is now on every logged row.
- KG and LAST loads use `formatLoad`; a `+` load breaks after `BW` through `<wbr>`.

## Task Commits

1. **Task 1 (tracer): LAST next to each logged set** - `d631c67` (feat)
2. **Task 2 RED: failing tests for pending, next, markers, BW** - `448366c` (test)
3. **Task 2 GREEN: pending and next rows, markers, BW loads, NextSetIcon** - `cda80e2` (feat)

**Plan metadata:** committed with this SUMMARY (docs: complete plan)

### Tracer gate

Task 1 was a `type="tracer"`. Its `<verify>` (gridRows, SetRow, ExerciseComparison tests plus the full `npm run check`) passed end to end before expansion: tracer verified, expanding. `ExerciseCard` temporarily filtered to logged rows in Task 1 and the filter was removed in Task 2.

### TDD (Task 2)

- **RED:** 8 new SetRow tests, 2 NextSetIcon icon tests and 2 card-level tests failed (12 failures, 42 other tests passing). SetRow and card failures were assertion failures on the planned behavior (missing pending text, next image, markers, prefixes, wbr). The two icon failures came from `NextSetIcon` not being exported yet (undefined component), which is the intended RED for a missing export. Semantic assessment: every failing test is a target test failing for the planned reason; no syntax, collection or fixture faults. The `gsd_run check tdd-red-evidence` classifier was not run because the plan is `type: execute` (not a `type: tdd` plan) and the vitest output was inspected directly.
- **GREEN:** all 842 tests pass.
- **REFACTOR:** none.

## Files Created/Modified

- `src/domain/session/gridRows.ts` - `GridRow`, `buildGridRows`
- `src/domain/session/gridRows.test.ts` - 6 cases including the four from the plan
- `src/ui/session/SetRow.tsx` - six-column grid header and `SetRow({ row, loadType })` with SET, LAST, KG/REPS/RIR and tail cells
- `src/ui/session/SetRow.test.tsx` - 16 tests
- `src/ui/session/ExerciseCard.tsx` - rows from `buildGridRows(card.sets, last sets)`, empty text only with no rows
- `src/ui/components/icons.tsx` / `icons.test.tsx` - `NextSetIcon` and its two shared icon tests
- `src/ui/copy/session.ts` - `columns.last`, `markers`, `lastPrefix`, `lastLoadReps`, `lastRir`, `lastA11y`, `pendingRow`, `nextSet`
- `src/ui/session/ExerciseComparison.test.tsx` - three card-level grid tests (not in `files_modified`; added as the tests the plan implies)

## Decisions Made

- Pending row numbers are `aria-hidden` so the row reads once as "Set n, not logged".
- Set number weight and colour use literal `400`/`600` values rather than the `semibold` token so tests can assert the next-row emphasis.
- `BreakableLoad` is local to `SetRow.tsx` and is applied to the whole LAST line 1 string (`BW+12.5×10`), splitting only at the first `+`.

## Deviations from Plan

None - plan executed exactly as written. (Test additions in `ExerciseComparison.test.tsx` cover the "zero sets with / without a last time" truths at card level; this file is outside `files_modified` but is the existing home of card comparison tests.)

## Issues Encountered

- A Biome format pass rewrote `×` escapes in test literals to the literal `×`; one test assertion was adjusted accordingly. A first draft of the card test used `getByText('80×8')` although the fixture has two 80×8 rows; fixed to `getAllByText(...)` with a count.

## Known Stubs

None.

## Threat Flags

None. Values from the database render as React text through `formatKg`/`formatRir`/`formatLoad` (T-03-11, accepted).

## User Setup Required

None - no external service configuration required.

## Phone-only checks (for 03-MANUAL-TESTS.md)

- At 360px width: the LAST column (80px, 4px gap) shows `80×8` / `RIR 2` without clipping; `BW+12.5×10` fits or wraps after `BW`; a `BW+112.5` value wraps onto a second line and the row grows.
- Pending rows and the next-set chevron are legible and the sticky Log set button stays reachable with many pending rows.
- Screen reader pass: a pending row is announced "Set 3, not logged"; a logged row announces the last-time text and "Logged".

## Next Phase Readiness

- Ready for 03-10, which owns the 360px Playwright width backstop for LAST and KG.
- Sibling 03-07 shares no files with this plan.

## Self-Check: PASSED

- Created files found: gridRows.ts, gridRows.test.ts, SetRow.test.tsx
- Commits found on branch: d631c67, 448366c, cda80e2
- `npm run check` (842 passed, 1 skipped), `npm run build` and `E2E_PORT=4174 npm run test:e2e -- e2e/session.spec.ts` pass; STATE.md and ROADMAP.md untouched

---
*Phase: 03-volume-to-beat-rest-timer*
*Completed: 2026-12-05*
