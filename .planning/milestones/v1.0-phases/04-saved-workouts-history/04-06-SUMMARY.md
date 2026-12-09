---
phase: 04-saved-workouts-history
plan: 06
subsystem: ui
tags: [react, chakra-ui, dexie, session, reorder, a11y]

requires:
  - phase: 04-saved-workouts-history
    provides: "04-01 ArrowUpIcon/ArrowDownIcon; 04-02 SessionHeader with FinishSheet wiring and the 'reordered' finish diff"
provides:
  - "moveItem neighbour swap in src/domain/lists.ts (reused by the editor in 04-08)"
  - "reorderSessionExercises command with ReorderOutcome"
  - "ReorderSheet live-session sheet and the first Session-menu item 'Reorder exercises'"
  - "sessionCopy.reorder (menuItem, title, moveUp, moveDown, done, failed, moved)"
affects: [04-08 workout editor (moveItem, moveUp, moveDown, moved), 04-05 Session.tsx expansion pin]

actuals:
  tokens: 8500
  tasks: 3
  commits: 3

plan_head_before: 4712b29907105940a0ef724955454ec08c5b78e1
plan_head_after: 88b6eb11ba54869f2efb4b7612d37e50649a5649

tech-stack:
  added: []
  patterns:
    - "Move buttons stay disabled from the tap until the live view shows the stored order (awaiting signature plus 2 s safety timeout), so a double tap cannot apply a stale permutation"
    - "Focus after a move is applied in an effect once the buttons are enabled again (a disabled button cannot take focus)"

key-files:
  created:
    - src/domain/lists.ts
    - src/domain/lists.test.ts
    - src/app/commands/reorderSessionExercises.ts
    - src/app/commands/reorderSessionExercises.test.ts
    - src/ui/session/ReorderSheet.tsx
    - src/ui/session/reorderSheet.test.tsx
  modified:
    - src/ui/session/SessionHeader.tsx
    - src/ui/copy/session.ts

key-decisions:
  - "Tied orders from an import are normalised by a reorder even when the id sequence is unchanged; 'unchanged' is returned only when orders already read 0..n-1 in the given sequence"
  - "A reorder outcome of mismatch or not_active shows the same 'Order not saved. Try again.' line as a failure; only 'unchanged' is silent"
  - "Announcement text is set on a successful write; focus waits for the live view to show the stored order"

patterns-established:
  - "Reorder command: one rw transaction over sessions and sessionExercises, order then id comparator, writes only the cards whose order changes, never slotId or baseSlots"

requirements-completed: [SESS-09]

coverage:
  - id: D1
    description: "The Session menu has 'Reorder exercises' as its first item, hidden with fewer than 2 exercises, opening a bottom sheet with Move up/Move down per card and a Done footer"
    requirement: SESS-09
    verification:
      - kind: automated_ui
        ref: "src/ui/session/reorderSheet.test.tsx#hides Reorder exercises when the session has one exercise"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/reorderSheet.test.tsx#offers Reorder exercises as the first menu item"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each move saves at once through reorderSessionExercises; rows follow the stored order; ends disabled; both buttons locked while a write is in flight"
    requirement: SESS-09
    verification:
      - kind: automated_ui
        ref: "src/ui/session/reorderSheet.test.tsx#moves B above A: the stored order follows and the rows read B, A, C"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/reorderSheet.test.tsx#disables Move up on the first row and Move down on the last"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/reorderSheet.test.tsx#disables both buttons of every row while a write is in flight"
        status: pass
    human_judgment: false
  - id: D3
    description: "reorderSessionExercises rewrites order 0..n-1 for an active session only, refuses a mismatched id list, answers unchanged for the same order, and never touches slotId or baseSlots"
    requirement: SESS-09
    verification:
      - kind: unit
        ref: "src/app/commands/reorderSessionExercises.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "moveItem swaps with the neighbour and returns the same array past either end"
    requirement: SESS-09
    verification:
      - kind: unit
        ref: "src/domain/lists.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Focus stays on the same button of the moved row (other arrow when disabled) and the polite announcement is made"
    requirement: SESS-09
    verification:
      - kind: automated_ui
        ref: "src/ui/session/reorderSheet.test.tsx#keeps focus on the same button of the moved row and announces the position"
        status: pass
    human_judgment: true
    rationale: "happy-dom proves focus and the live-region text; whether a screen reader announces it and the thumb ergonomics need a phone"
  - id: D6
    description: "Done, Android Back and a backdrop tap close the sheet; a failed move shows 'Order not saved. Try again.' and keeps the stored order; the expanded card stays expanded"
    requirement: SESS-09
    verification:
      - kind: automated_ui
        ref: "src/ui/session/reorderSheet.test.tsx#closes with Done and leaves the order as moved"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/reorderSheet.test.tsx#closes with Back and changes nothing"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/reorderSheet.test.tsx#shows a failure line and keeps the stored order when the write is rejected"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/reorderSheet.test.tsx#keeps the expanded card expanded after it is moved"
        status: pass
    human_judgment: true
    rationale: "The backdrop tap is not exercised in happy-dom; sheet geometry (85dvh, 56px Done, inset padding) needs a phone"

duration: 12min
completed: 2026-12-05
status: complete
---

# Phase 4 Plan 06: Reorder exercises during a session Summary

**In-session exercise reorder: a pure `moveItem` swap, a transactional `reorderSessionExercises` that rewrites only `order`, and a bottom `ReorderSheet` opened from the first Session-menu item, with an in-flight lock, focus that follows the moved row, a polite announcement and a failure line.**

## Performance

- **Duration:** about 12 min
- **Completed:** 2026-12-05T03:05Z
- **Tasks:** 3
- **Files modified:** 8 (6 created, 2 modified)

## Accomplishments
- `moveItem` in `src/domain/lists.ts`, shared later by the editor (04-08).
- `reorderSessionExercises` refuses finished sessions (`not_active`) and any id list that is not exactly the session's card ids (`mismatch`), writes only changed `order` values and never touches `slotId` or `baseSlots`, so a reordered saved-workout session still feeds the 04-02 'Use this session's exercise order' Finish change.
- `ReorderSheet` and the 'Reorder exercises' menu item (first item, 48px, hidden below 2 exercises); `sessionCopy.reorder` strings reused by 04-08.

## Task Commits

1. **Task 1: Tracer, move an exercise up during a session** - `2f8640b` (feat)
2. **Task 2: Table tests for moveItem and the reorder command** - `1d64336` (test)
3. **Task 3: Sheet details (ends, focus, announcement, lock, failure)** - `88b6eb1` (feat)

**Plan metadata:** committed with this SUMMARY (docs).

## Files Created/Modified
- `src/domain/lists.ts` - `moveItem` neighbour swap
- `src/domain/lists.test.ts` - 6 cases
- `src/app/commands/reorderSessionExercises.ts` - reorder command and `ReorderOutcome`
- `src/app/commands/reorderSessionExercises.test.ts` - 13 cases (per-file Dexie databases)
- `src/ui/session/ReorderSheet.tsx` - bottom Drawer with rows, Done, live region, failure line
- `src/ui/session/reorderSheet.test.tsx` - 10 cases through `<App />` at `#/session`
- `src/ui/session/SessionHeader.tsx` - first menu item and sheet wiring (`Dialog` gains `'reorder'`)
- `src/ui/copy/session.ts` - `sessionCopy.reorder`

## Decisions Made
- A reorder over imported cards with tied orders writes normalised 0..n-1 even if the id sequence equals the id-sorted one; `unchanged` only when stored orders already read 0..n-1 in that sequence.
- `mismatch` and `not_active` surface as the same 'Order not saved. Try again.' line; `unchanged` is silent.
- The lock waits for the live view to show the stored order (2 s safety timeout), not just for the write to resolve, so the next move is always derived from the view that includes the previous one.

## TDD Gate Compliance

Task 2 is marked `tdd="true"` but follows the plan's tracer task, which already creates `moveItem` and `reorderSessionExercises` (the plan puts the implementation in Task 1 and only the table tests in Task 2). There is therefore no RED commit for Task 2: the new tests passed on first run, which the TDD reference calls unexpected green. I treated them as characterization tests and checked they can fail: with the mismatch guard disabled in the command, 5 of the 13 command tests failed (restored afterwards). Task 3 likewise extended an existing sheet and tests; a mutation check (dropping the in-flight `busy` lock and the disabled-arrow focus fallback) made 2 of 10 sheet tests fail (restored). The commit history has `feat` (Task 1), `test` (Task 2), `feat` (Task 3) and no `test` before the first `feat`.

## Deviations from Plan

### Auto-fixed Issues

None needed for correctness. Two deliberate choices beyond the literal plan text:

**1. [Judgment] Lock the buttons until the live view shows the stored order**
- **Found during:** Task 3
- **Issue:** The plan says disabled "while a write is in flight" and derive each move from the latest live view. Unlocking when the write resolves leaves a gap before the live query re-emits where a fast tap would use the stale view.
- **Fix:** `awaiting` state holds the stored order until the view signature matches (2 s safety timeout), and focus is applied only after the buttons are enabled again, since a disabled button cannot take focus.
- **Files modified:** `src/ui/session/ReorderSheet.tsx`
- **Committed in:** `88b6eb1`

**2. [Judgment] The expansion test logs a set on the expanded card**
- **Found during:** Task 3
- **Issue:** With no sets logged, `defaultExpandedId` falls back to the highest `order`, so a reorder would move the expansion until 04-05 pins the expanded card in `Session.tsx` (a file outside this plan, owned by 04-05).
- **Fix:** The test puts the newest set on card B so B is expanded regardless of order. After 04-04/04-05 merge, the no-set case is covered by 04-05's pin; I did not edit `Session.tsx`.
- **Files modified:** `src/ui/session/reorderSheet.test.tsx`

---

**Total deviations:** 0 auto-fixed, 2 judgment notes
**Impact on plan:** None on scope. Cross-plan note: the "expanded card stays expanded" guarantee for sessions with no logged sets depends on 04-05's pin in `Session.tsx`.

## Issues Encountered
- The worktree guard rejected compound shell commands that mention git; commands were split and the plan commit ledger (`gsd-plan-head-before-04-06`) was written by hand with the base SHA.

## Known Stubs
None.

## Verification
- `npx vitest run src/domain/lists.test.ts src/app/commands/reorderSessionExercises.test.ts src/ui/session`: pass
- `npm run check`: pass (82 files, 1130 passed, 1 skipped)
- `npm run build`: pass
- Acceptance greps: `export async function reorderSessionExercises` 1, `ReorderSheet` in SessionHeader 2, `value="reorder"` 1, `export function moveItem` 1, `kind: 'mismatch'` 2, `aria-live` 1, `useBackClose(` 1.
- No e2e spec added or touched (plan lists none); no e2e spec opens the Session menu.

## For 04-MANUAL-TESTS.md (phone only)
- Reorder sheet geometry on a phone: up to 85dvh, 56px Done, bottom padding with the gesture-bar inset, 48px arrow targets thumb-reachable one-handed.
- Android Back and backdrop tap close the sheet without changing the order.
- A screen reader announces '{name} moved to position {n} of {total}.' after a move, and focus stays on the moved row's button.
- In a session started from a saved workout, after a reorder Finish offers 'Use this session's exercise order'.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- `moveItem` and `sessionCopy.reorder.moveUp/moveDown/moved` are ready for the editor in 04-08.
- No blockers.

---
*Phase: 04-saved-workouts-history*
*Completed: 2026-12-05*

## Self-Check: PASSED

All created files exist, commits `2f8640b`, `1d64336` and `88b6eb1` are on HEAD, and `npm run check` and `npm run build` pass.
