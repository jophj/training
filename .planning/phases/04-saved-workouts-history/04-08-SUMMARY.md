---
phase: 04-saved-workouts-history
plan: 08
subsystem: ui
tags: [react, chakra-ui, dexie, workout-editor, android-back, vitest]

requires:
  - phase: 04-saved-workouts-history
    provides: "04-01 WorkoutEditor, updateTemplate/deleteTemplate; 04-06 moveItem and reorder copy; 04-05 workouts copy"
provides:
  - "EditorExerciseRow: editor row with Move up, Move down and Remove 48px buttons"
  - "Move and remove on the editor draft with focus management and a polite move announcement"
  - "Unsaved-changes guard (Discard changes?) wired to header Back and Android Back via useBackClose"
  - "Workout menu with Delete workout, danger confirmation, backup request and failure line"
  - "ExerciseSearch tagLabel prop and ExerciseSearchSheet 'workout' mode (In workout tag)"
  - "Duplicate-pick highlight: outline, scroll, focus and note until the next edit"
affects: [04-07, phase-04-verification, 04-MANUAL-TESTS]

actuals:
  tokens: 10800
  tasks: 3
  commits: 6
plan_head_before: 3cfa271241bea601f9f6aac79e82a14fe2f780ba
plan_head_after: 29b7b6211da1c14ccf7c03639114858254757fee

tech-stack:
  added: []
  patterns:
    - "Focus candidates list: the editor sets an ordered list of button ids and an effect focuses the first enabled one after render"
    - "Back guard re-registers through useBackClose(dirty && !discardOpen) because the registry pops a handler before running it"

key-files:
  created:
    - src/ui/workouts/EditorExerciseRow.tsx
    - src/ui/workouts/editWorkout.test.tsx
  modified:
    - src/ui/screens/WorkoutEditor.tsx
    - src/ui/components/ExerciseSearch.tsx
    - src/ui/session/ExerciseSearchSheet.tsx
    - src/ui/copy/workouts.ts

key-decisions:
  - "Rows expose data-editor-row and data-highlighted attributes so the duplicate outline is testable in happy-dom (no computed-style reliance)"
  - "After a pick, focus falls back from Move up to Move down or Remove when Move up is disabled (a lone row cannot focus a disabled button)"
  - "A 400 ms re-check retakes focus when a closing search sheet hands it back to the Add row or body; skipped if the user already focused something else"
  - "Delete treats not_found as success (already gone) and navigates to #/workouts without a backup request"
  - "Delete dialog names the stored workout name (initial.name), not an unsaved rename"

patterns-established:
  - "Editor edits never write until Save workout; leaving with edits always goes through Discard changes?"

requirements-completed: [TMPL-02]

coverage:
  - id: D1
    description: "Reorder and remove exercises in a saved workout, then save keeps each stored slotId and gives updatedAt a new value"
    requirement: TMPL-02
    verification:
      - kind: unit
        ref: "src/ui/workouts/editWorkout.test.tsx#moves C up, removes A and saves: slots keep their slotIds in the new order"
        status: pass
    human_judgment: false
  - id: D2
    description: "Move up/down disabled at the ends, focus and polite announcement follow a move, focus after Remove goes next, previous, then the Add row"
    requirement: TMPL-02
    verification:
      - kind: unit
        ref: "src/ui/workouts/editWorkout.test.tsx#disables Move up on the first row and Move down on the last"
        status: pass
      - kind: unit
        ref: "src/ui/workouts/editWorkout.test.tsx#keeps focus on the moved row, announces the position and writes nothing before Save"
        status: pass
      - kind: unit
        ref: "src/ui/workouts/editWorkout.test.tsx#moves focus to the next row Remove, else the previous row, else the Add row"
        status: pass
    human_judgment: false
  - id: D3
    description: "Back with unsaved changes asks Discard changes? and asks again after Keep editing; clean editor leaves at once; new vs existing body copy"
    requirement: TMPL-02
    verification:
      - kind: unit
        ref: "src/ui/workouts/editWorkout.test.tsx#Unsaved-changes guard (TMPL-02)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Delete workout: danger confirmation, sessions and sourceTemplateId kept, workout-change backup requested, lands on #/workouts, failure shown in the dialog, Android Back closes menu and dialog first"
    requirement: TMPL-02
    verification:
      - kind: unit
        ref: "src/ui/workouts/editWorkout.test.tsx#Delete a saved workout (TMPL-02, D-04)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Search sheet in the editor is titled Add exercise, tags listed exercises In workout, appends a new pick with Move up focused, and a duplicate pick outlines, scrolls to and focuses the existing row with the note until the next edit; live-session sheets still say In session"
    requirement: TMPL-02
    verification:
      - kind: unit
        ref: "src/ui/workouts/editWorkout.test.tsx#The 'In workout' search mode and the duplicate highlight (TMPL-02, D-05)"
        status: pass
      - kind: unit
        ref: "src/ui/components/ExerciseSearch.test.tsx"
        status: pass
    human_judgment: false
  - id: D6
    description: "Focus placement after a sheet closes on a real device (Drawer exit may hand focus back to the Add row) and thumb ergonomics of the 48px row buttons at 360px"
    verification: []
    human_judgment: true
    rationale: "happy-dom has no real focus-trap return or layout; needs a phone or real browser check"

duration: 24min
completed: 2026-12-05
status: complete
---

# Phase 4 Plan 08: Saved-workout editor behaviours Summary

**Saved-workout editor now moves, removes, adds (with an In workout tag and duplicate highlight) and deletes exercises/workouts, guards unsaved edits against Back, and keeps every stored slotId on save.**

## Performance

- **Duration:** 24 min
- **Started:** 2026-12-05T02:53:00Z
- **Completed:** 2026-12-05T03:17:27Z
- **Tasks:** 3
- **Files modified:** 6 (2 created, 4 modified)

## Accomplishments

- `EditorExerciseRow` (name over meta, Move up, Move down, Remove 48px ghost buttons) replaces the read-only row; moves and removes change the draft only, with focus following the edit and a polite `{name} moved to position {n} of {total}.` announcement.
- Unsaved-changes guard: header Back and Android Back open `Discard changes?` when the name, label or ordered exercise ids differ from the loaded workout (or anything is entered on a new workout). The guard is `useBackClose(dirty && !discardOpen, ...)` so it re-registers after `Keep editing` (T-04-20).
- `Workout menu` with `Delete workout` for existing workouts: danger `Delete {name}?` confirmation, `deleteTemplate`, `requestBackup('workout-change')`, navigate to `/workouts` with replace; a rejected delete keeps the dialog open with `Workout not deleted. Try again.`; sessions and their `sourceTemplateId` are untouched (T-04-21, D-04).
- `ExerciseSearch` gains `tagLabel`; `ExerciseSearchSheet` gains the `'workout'` mode. A new pick is appended and its Move up focused; a pick already listed closes the sheet, scrolls the row into view (instant), outlines it, focuses its Move up and shows the note until the next edit.

## TDD

Task 1 is the tracer (committed with its test). Tasks 2 and 3 followed RED then GREEN:

- **RED (task 2):** `5a27f0f` 8 of 13 tests failed on the intended behaviour: `Discard changes?` text not found after `dispatchBack`, and `Workout menu` button not found. The 5 already-passing tests were Task 1 and the clean-Back case. Semantic assessment: failures were the target assertions (missing dialog/menu), not syntax, import or fixture errors.
- **GREEN (task 2):** `df9aa24`, 13 of 13 pass.
- **RED (task 3):** `e21d233` 3 of 3 new tests failed: `In workout` text absent (`expected 'Alpha PressBarbell · Chest' to contain 'In workout'`), Move up not focused after a pick, and no `data-editor-row` hook for the highlighted row.
- **GREEN (task 3):** `29b7b62`, 16 of 16 pass.
- The `gsd_run check tdd-red-evidence` classifier was not run: the plan is `type: execute` and `workflow.tdd_mode` is not enabled in config.json.
- Copy strings were committed separately (`379d79c`) ahead of the RED commits so the tests could reference `workoutsCopy` keys and fail on behaviour rather than on undefined access.

## Task Commits

1. **Task 1: reorder and remove exercises (tracer)** - `849c0e4` (feat)
2. **Task 2: unsaved-changes guard and Delete workout** - `379d79c` (chore, copy), `5a27f0f` (test, RED), `df9aa24` (feat, GREEN)
3. **Task 3: In workout search mode and duplicate highlight** - `e21d233` (test, RED), `29b7b62` (feat, GREEN)

**Plan metadata:** committed separately as `docs(04-08): complete saved-workout editor behaviours plan`.

## Files Created/Modified

- `src/ui/workouts/EditorExerciseRow.tsx` - editor row with Move up, Move down, Remove, highlight outline and `data-` hooks
- `src/ui/workouts/editWorkout.test.tsx` - 16 tests: move/remove/save, focus and announcements, guard, delete, search mode, duplicate highlight
- `src/ui/screens/WorkoutEditor.tsx` - draft moves/removes, focus effect, dirty guard, discard and delete dialogs, Workout menu, duplicate flow, `mode="workout"`
- `src/ui/components/ExerciseSearch.tsx` - optional `tagLabel` (default unchanged)
- `src/ui/session/ExerciseSearchSheet.tsx` - `'workout'` mode and tag wiring
- `src/ui/copy/workouts.ts` - `editor.remove`, `inWorkout`, `discard`, `deleteWorkout`

## Decisions Made

See `key-decisions` above. Notable: `editor.duplicate` already existed from 04-01 and was reused; the visible note keeps its own `role="status"` rather than also writing to the hidden announcement region, to avoid a double announcement.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Focus fallback for a lone or edge row after a pick**
- **Found during:** Task 3
- **Issue:** The plan says a new pick focuses its Move up button, but Move up is disabled when the new row is the only row, and a disabled button cannot take focus (focus would silently stay on the closing sheet or body).
- **Fix:** The focus list is ordered Move up, Move down, Remove; the first enabled one is focused.
- **Files modified:** `src/ui/screens/WorkoutEditor.tsx`
- **Committed in:** `29b7b62`

**2. [Rule 2 - Missing Critical] Re-take focus after the closing search sheet**
- **Found during:** Task 3
- **Issue:** A closing Drawer can return focus to the Add row after the editor focuses the target row. happy-dom cannot show this, so it was handled defensively.
- **Fix:** A single 400 ms re-check refocuses the target only if focus is on `body` or the Add row; the timer is cleared on unmount.
- **Files modified:** `src/ui/screens/WorkoutEditor.tsx`
- **Committed in:** `29b7b62`

**3. [Rule 3 - Blocking] Copy committed before the RED tests**
- **Found during:** Task 2
- **Issue:** RED tests reference `workoutsCopy.editor.discard` and `deleteWorkout`; without the keys they would fail with a TypeError instead of on the behaviour.
- **Fix:** Added the Task 2 and Task 3 copy keys in a separate commit first.
- **Files modified:** `src/ui/copy/workouts.ts`
- **Committed in:** `379d79c`

---

**Total deviations:** 3 auto-fixed (2 missing critical, 1 blocking)
**Impact on plan:** No scope change; the first two harden focus behaviour the plan already specifies.

## Issues Encountered

- A compound shell command (a Python heredoc followed by grep) was refused by the worktree guard as too complex; the edits were redone with the Edit tool. No files were affected.
- `biome check` reports one pre-existing info-level suggestion in `src/ui/workouts/startFromWorkout.test.tsx` (template literal). Out of scope; left untouched.

## Verification

- `npx vitest run src/ui/workouts src/ui/components/ExerciseSearch.test.tsx src/ui/session`: 18 files, 241 tests passed.
- `npm run check`: biome clean (1 pre-existing info), `tsc --noEmit` clean, 88 files / 1193 tests passed, 1 skipped.
- `npm run build`: passes.
- Acceptance greps: `moveItem(` 1, `EditorExerciseRow` 2, `dirty && !discardOpen` 1, `deleteTemplate(` 1, `requestBackup('workout-change')` 2, `'workout'` in ExerciseSearchSheet 4, `tagLabel` in ExerciseSearch 7; `editWorkout.test.tsx` has 16 tests (required >= 11).
- No Playwright e2e spec touches the editor, and this plan adds none; e2e was not run.

## Known Stubs

None.

## Threat Flags

None. Both mitigations from the plan's threat model are implemented and tested (T-04-20 guard re-registration, T-04-21 danger confirmation with sessions untouched).

## User Setup Required

None - no external service configuration required.

## Manual checks for 04-MANUAL-TESTS.md (phone only)

- After picking an exercise in the editor's search sheet, focus lands on the new (or existing) row's Move up button and is not pulled back to the Add row (real focus-trap return; happy-dom cannot show it).
- Duplicate pick: the sheet closes, the row scrolls into view and shows the 1px emphasized outline; the next edit clears it.
- Android hardware Back inside the editor: with edits opens `Discard changes?`; after `Keep editing` a second Back asks again; with the Workout menu, a dialog or the search sheet open, Back closes that first.
- Row buttons (Move up, Move down, Remove) are comfortable to hit with a thumb at 360 px width; the row text block stays readable with long exercise names (2-line clamp).

## Next Phase Readiness

TMPL-02 is complete (rename in 04-01; add, remove, reorder, delete here). Nothing blocks 04-07 or phase verification.

## Self-Check: PASSED

- Files exist: `src/ui/workouts/EditorExerciseRow.tsx`, `src/ui/workouts/editWorkout.test.tsx`, `src/ui/screens/WorkoutEditor.tsx`, `src/ui/components/ExerciseSearch.tsx`, `src/ui/session/ExerciseSearchSheet.tsx`, `src/ui/copy/workouts.ts`.
- Commits exist on this branch: `849c0e4`, `379d79c`, `5a27f0f`, `df9aa24`, `e21d233`, `29b7b62`.

---
*Phase: 04-saved-workouts-history*
*Completed: 2026-12-05*
