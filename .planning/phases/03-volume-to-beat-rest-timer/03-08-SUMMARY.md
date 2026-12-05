---
phase: 03-volume-to-beat-rest-timer
plan: 08
subsystem: ui
tags: [react, chakra-ui, dexie, bodyweight, exercise-card, log-sheet]
requires:
  - phase: 03-volume-to-beat-rest-timer
    provides: "useExerciseComparison bodyweight data, BodyweightSheet, formatLoad, gridRows card (03-04, 03-05, 03-06)"
provides:
  - "setLoadType command (external | bodyweight, never assisted)"
  - "Exercise menu on the expanded card: Count as bodyweight, Remove exercise"
  - "Bodyweight line with Update / Enter shortcut on bodyweight cards"
  - "Added-load wording (added kg wheel, BW+n button, prefill and announcement) in the Log sheet"
affects: [03-09, phase-03-verification]
actuals:
  tokens: 18000
  tasks: 2
  commits: 3
plan_head_before: 6d2764dbb7faa30089582e0283127dc1e4e5dc43
plan_head_after: b12801fe9c576f86307719e47ce9143deee4d2c0
tech-stack:
  added: []
  patterns:
    - "Load type stays a property of the exercise row; every figure follows through live queries"
    - "Chakra Menu.CheckboxItem + useBackClose for card-level menus"
key-files:
  created:
    - src/app/commands/setLoadType.ts
    - src/app/commands/setLoadType.test.ts
  modified:
    - src/ui/session/ExerciseCard.tsx
    - src/ui/session/ExerciseComparison.tsx
    - src/ui/session/LogSetSheet.tsx
    - src/ui/session/sessionEdit.test.tsx
    - src/ui/session/ExerciseComparison.test.tsx
    - src/ui/session/LogSetSheet.test.tsx
    - src/ui/copy/session.ts
    - src/ui/copy/logging.ts
key-decisions:
  - "No confirmation on the bodyweight toggle: it is reversible by toggling back and announces politely (planner assumption kept)"
  - "Unknown exercises (no row) get no Count as bodyweight item, only Remove exercise"
  - "Toggle announcement is only set after setLoadType returns 'updated'; failure and not_found stay silent"
requirements-completed: [EXER-04]
coverage:
  - id: D1
    description: "Mark or unmark an exercise as bodyweight from the card's Exercise menu; every figure follows"
    requirement: EXER-04
    verification:
      - kind: unit
        ref: "src/app/commands/setLoadType.test.ts#setLoadType (EXER-04)"
        status: pass
      - kind: integration
        ref: "src/ui/session/sessionEdit.test.tsx#marks the exercise as bodyweight, updates every figure and announces it, then restores it"
        status: pass
    human_judgment: false
  - id: D2
    description: "Bodyweight line on bodyweight cards with Update / Enter opening the Bodyweight sheet"
    requirement: EXER-04
    verification:
      - kind: integration
        ref: "src/ui/session/ExerciseComparison.test.tsx#Bodyweight line on the exercise card (EXER-04)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Log sheet speaks in added load for bodyweight exercises, Phase 2 strings for external ones"
    requirement: EXER-04
    verification:
      - kind: integration
        ref: "src/ui/session/LogSetSheet.test.tsx#Log-a-set sheet for a bodyweight exercise (EXER-04)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The Exercise menu is reachable and comfortable one-handed on a phone (48px targets, Back closes it)"
    verification: []
    human_judgment: true
    rationale: "Touch ergonomics and Android Back behaviour on a real device are not asserted by happy-dom tests"
duration: 12min
completed: 2026-12-05
status: complete
---

# Phase 3 Plan 08: Bodyweight toggle, card bodyweight line and added-load Log sheet Summary

**Per-exercise "Count as bodyweight" checkbox in a new Exercise menu (with Remove exercise), a bodyweight line with an Update/Enter shortcut to the shared Bodyweight sheet, and BW+n wording throughout the Log sheet.**

## Performance

- **Duration:** about 12 min
- **Completed:** 2026-12-05
- **Tasks:** 2 (Task 1 tracer, Task 2 TDD)
- **Files modified:** 10 (2 created, 8 modified)

## Accomplishments

- `setLoadType(database, exerciseId, 'external' | 'bodyweight')` writes the exercise row in one `rw` transaction and returns `updated | not_found | failed`; no per-set copy of the load type is stored.
- The expanded card's trash button is replaced by an 'Exercise menu' (MoreIcon, 48px): 'Count as bodyweight' checkbox (checked when loadType is 'bodyweight'), separator, 'Remove exercise' (danger) opening the unchanged Phase 2 remove dialog. Back closes the menu via `useBackClose`.
- Toggling calls `requestBackup('history-edit')` once and announces '{name} counts as bodyweight.' / '{name} counts as external load.' in the existing polite live region. KG and LAST cells, card volume and e1RM, and session total follow via live queries (verified: KG cell goes '20' to 'BW+20' and back).
- Bodyweight cards show 'Bodyweight {kg} kg · {date}' with 'Update' (aria 'Update bodyweight'), or 'Bodyweight not set' with 'Enter' (aria 'Enter bodyweight'); the entry shown is the one in force for the session's date. Saving in the sheet updates the line and the card volume without reopening the card.
- Log sheet for bodyweight exercises: 'added kg' column label, spinbutton 'Added weight, kg' with value text '{kg} kg added', button 'Log BW+10 × 8 · RIR 1' ('BW' at 0 added), prefill lines 'Last time set n: BW+10 × 8 · RIR 1' / 'Previous set: …', and announcement 'Set n logged: BW+10 × 8, RIR 1.'. External exercises keep the Phase 2 strings.

## Task Commits

1. **Task 1: tracer, mark an exercise as bodyweight from its card** - `b4d6049` (feat)
2. **Task 2 RED: failing tests for the bodyweight line and added-load Log sheet** - `e24fbc4` (test)
3. **Task 2 GREEN: bodyweight line and added-load wording** - `b12801f` (feat)

**Plan metadata:** the SUMMARY commit that follows this file (docs).

## TDD Gate Compliance

- **RED:** `test(03-08)` commit `e24fbc4` precedes `feat(03-08)` commit `b12801f`. Target test: `LogSetSheet.test.tsx > Log-a-set sheet for a bodyweight exercise (EXER-04) > writes BW alone at 0 added`. `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`, exit 1, tap-flat report) with the failure `expected 'Log 0 × 8 · RIR 1' to be 'Log BW × 8 · RIR 1'`.
  - Semantic assessment: the target executed, the fixture opened the sheet and the wheels mounted, and it failed on its own `toBe` assertion about the planned BW wording, so the failure is the missing behavior, not setup. Other new rows (bodyweight line x4, kg label, prefill, announcement) also failed on missing text or elements; the external-exercise guard rows passed before and after by design.
  - Two earlier RED attempts were INVALID_RED and were fixed before GREEN: the first target used `findByText`, whose multi-line DOM-dump message is not valid TAP, and its fixture helper waited on the not-yet-existing wheel name (multiple-spinbutton fixture error). The helper now waits for `findAllByRole('spinbutton')` and the target asserts the Log button text.
- **GREEN:** `b12801f`, all 207 `src/ui/session` + `src/ui/copy` tests pass; `npm run check` 915 passed.
- **REFACTOR:** none.
- Evidence files live under the ignored `.gsd/tdd-evidence/03-08/` and are removed with the worktree; this entry is the durable record.

## Files Created/Modified

- `src/app/commands/setLoadType.ts` and `.test.ts` - load-type toggle command and its updated / not_found / failed rows.
- `src/ui/session/ExerciseCard.tsx` - Exercise menu, toggle handler, `loggedLoad` announcement for bodyweight.
- `src/ui/session/ExerciseComparison.tsx` - bodyweight line and Bodyweight sheet shortcut.
- `src/ui/session/LogSetSheet.tsx` - added-kg wheel label/name/value text, BW button and prefill lines.
- `src/ui/copy/session.ts`, `src/ui/copy/logging.ts` - new strings (`card.menu`, `countAsBodyweight`, `loadTypeAnnounce`, `columns.addedKg`, `wheelNames.addedKg`, `valueText.addedKg`, `sheet.prefillLastTimeLoad`, `sheet.prefillPreviousLoad`, `loggedLoad`).
- `src/ui/session/sessionEdit.test.tsx`, `ExerciseComparison.test.tsx`, `LogSetSheet.test.tsx` - Remove steps go through the menu; toggle, Back-closes-menu, bodyweight line and Log sheet rows added.

## Decisions Made

- No confirmation dialog on the toggle (UI-SPEC "reversible by toggling back"); history figures rewrite at read time, as CONTEXT settled.
- A card whose exercise row is missing shows only 'Remove exercise' in the menu.
- The announcement and backup request fire only on `updated`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Existing Log sheet test iterated every wheel name**
- **Found during:** Task 2 (RED)
- **Issue:** `Object.values(loggingCopy.wheelNames)` in "opens with the exercise and set number..." would require the new `addedKg` spinbutton on an external exercise once `wheelNames.addedKg` exists.
- **Fix:** The test now lists kg, reps and rir explicitly and asserts the 'Added weight, kg' wheel is absent for an external exercise.
- **Files modified:** `src/ui/session/LogSetSheet.test.tsx`
- **Committed in:** `e24fbc4`

**2. [Rule 3 - Blocking] sessionEdit tests needed the backup scheduler mocked**
- **Found during:** Task 1
- **Issue:** Asserting `requestBackup('history-edit')` needs the scheduler module mocked, as `lifecycleFlow.test.tsx` already does.
- **Fix:** Same `vi.mock('../../app/backup/scheduler', …)` pattern added to `sessionEdit.test.tsx`.
- **Committed in:** `b4d6049`

---

**Total deviations:** 2 auto-fixed (both Rule 3, test-only). **Impact:** none on production behavior.

## Issues Encountered

- The tracer's `<verify>` was re-run after commit (`npx vitest run` on the two files, then `npm run check`): both passed, so the tracer gate cleared and expansion proceeded.
- `e2e/*.spec.ts` do not reference the Remove button or any changed string, so no Playwright spec was added or touched and none was run.

## User Setup Required

None - no external service configuration required.

## Known Stubs

None.

## Threat Flags

None. T-03-16 (accidental toggle rewriting history figures) is mitigated as planned: the toggle is reversible, announced, requests a `history-edit` backup, and deletes nothing.

## Phone-only checks for 03-MANUAL-TESTS.md

- Exercise menu: the 'Exercise menu' button and both items are comfortable to hit one-handed, and Android Back closes the open menu without leaving the session.
- Toggling 'Count as bodyweight' on a real exercise: the screen reader announcement is audible and KG/LAST cells switch to BW+n at once.
- Bodyweight line: 'Update' / 'Enter' opens the Bodyweight sheet over the card without the keyboard covering the field.

## Next Phase Readiness

Ready for phase verification; this plan only touches files no 03-09 task edits.

## Self-Check: PASSED

- FOUND: src/app/commands/setLoadType.ts, src/app/commands/setLoadType.test.ts
- FOUND commits: b4d6049, e24fbc4, b12801f
- `npm run check` (915 passed, 1 skipped) and `npm run build` exit 0

---
*Phase: 03-volume-to-beat-rest-timer*
*Completed: 2026-12-05*
