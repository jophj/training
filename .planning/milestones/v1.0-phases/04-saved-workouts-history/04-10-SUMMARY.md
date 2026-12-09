---
phase: 04-saved-workouts-history
plan: 10
subsystem: ui
tags: [history, session-detail, rename-label, save-as-workout, change-exercise, delete-exercise, chakra, dexie]
requires:
  - phase: 04-01
    provides: saveSessionAsTemplate, workoutsCopy.editor
  - phase: 04-03
    provides: renameSessionLabel, changeSessionExerciseExercise, deleteSessionExercise
  - phase: 04-07
    provides: SessionDetail, HistoryExerciseCard, historyCopy.detail and dialogs
  - phase: 04-08
    provides: ExerciseSearchSheet modes, ConfirmDialog usage
provides:
  - RenameLabelSheet (rename a past session's label)
  - SaveAsWorkoutSheet (finished session to saved workout, push to its editor)
  - ExerciseSearchSheet mode 'change' with the Changing banner
  - Exercise menu items Change exercise and Delete exercise on history cards
  - historyCopy.menu, rename, saveAs, change, dialogs.deleteExercise, dialogs.deleteExerciseSession, detail.announce.exerciseDeleted
affects: [04-09, phase-04-verification]
tech-stack:
  added: []
  patterns:
    - "Bottom Drawer sheet with a per-open body (openCount key) so field state resets on every open"
    - "Card owns its change sheet and delete dialog; session-level facts arrive as props (sessionExerciseIds, sessionSetCount)"
key-files:
  created:
    - src/ui/history/RenameLabelSheet.tsx
    - src/ui/history/SaveAsWorkoutSheet.tsx
    - src/ui/history/sessionStructure.test.tsx
  modified:
    - src/ui/screens/SessionDetail.tsx
    - src/ui/history/HistoryExerciseCard.tsx
    - src/ui/session/ExerciseSearchSheet.tsx
    - src/ui/copy/history.ts
key-decisions:
  - "Change and Delete live directly in HistoryExerciseCard (the plan allowed either that or the menuExtras slot; the acceptance greps require the command calls in the card). The now-unused menuExtras slot from 04-07 was removed."
  - "A zero-set card that fails to delete shows the failure as an inline alert line on the card, since no dialog is open to carry it (UI-SPEC gives the string only for the dialog case; same string reused)."
  - "The change banner reuses ExerciseSearchSheet's replacingName prop for the exercise name and adds setCount."
requirements-completed: [HIST-02, TMPL-03]
duration: 8 min
completed: 2026-12-05
status: complete
commits: 5
plan_head_before: 03086fbd3f61caa4da2d6d51cc6b5ccda38fedd7
plan_head_after: 1ab1ad38b11e116854a5c0eabfdfe34aa0f2dfde
actuals:
  tokens: 21000
  tasks: 3
  commits: 5
coverage:
  - deliverable: "Rename a past session's label from the detail (adopts earlier casing, header follows, announces, backs up)"
    verification:
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#renames the label, adopting the earlier casing, and the header follows", status: pass }
    human_judgment: false
  - deliverable: "Rename guards: empty label error, unchanged closes without writing, write failure stays in sheet, Android Back writes nothing"
    verification:
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#shows an error for an empty label and writes nothing", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#closes without writing when the label is unchanged", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#keeps the rename sheet open and says so when the write fails", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#closes the rename sheet on Android Back and writes nothing", status: pass }
    human_judgment: false
  - deliverable: "Save a finished session as a saved workout (every exercise in order, label kept, push to editor, Back returns, workout-change backup)"
    verification:
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#creates a workout from every exercise in order and opens it, Back returns to the detail", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#opens the save-as-workout sheet with the label as the name and the exercise count", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#asks for a name when it is emptied and writes nothing", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#keeps the sheet open and says so when the workout write is rejected", status: pass }
    human_judgment: false
  - deliverable: "Change exercise on a past card (banner, refusal for an exercise already in the session, move + announce + backup, failure, Back)"
    verification:
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#titles the change sheet and names the exercise and its set count", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#refuses an exercise already in the session and keeps the sheet open", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#moves the sets to the picked exercise, closes the sheet and announces it", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#keeps the change sheet open and says so when the change fails", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#closes the change sheet on Android Back and writes nothing", status: pass }
    human_judgment: false
  - deliverable: "Delete exercise on a past card (confirm with sets, session variant, zero-set at once, failure keeps dialog)"
    verification:
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#asks before deleting an exercise with sets and removes only that card", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#keeps the exercise when the delete dialog is dismissed", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#offers to delete the session when the card holds every set, then leaves for the list", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#deletes an exercise with no sets at once, without a dialog", status: pass }
      - { kind: test, ref: "src/ui/history/sessionStructure.test.tsx#keeps the exercise dialog open and says so when the delete fails", status: pass }
    human_judgment: false
  - deliverable: "Sheet ergonomics on a phone: 56px field riding above the keyboard, 48px menu rows, focus handoff from menu to sheet"
    verification: []
    human_judgment: true
    rationale: "happy-dom has no layout or software keyboard; listed for 04-MANUAL-TESTS.md"
---

# Phase 4 Plan 10: Session structure edits Summary

A past session's label can be renamed, its exercises changed or deleted, and the whole session saved as a new saved workout, all from the history detail, with Danger confirmations where data is deleted.

Started 2026-12-05T03:23Z, finished 2026-12-05T03:31Z, 3 tasks, 7 files (3 created, 4 modified), 5 commits.

## Accomplishments

- **Rename label (tracer):** `RenameLabelSheet` (bottom drawer, prefilled and focused 56px field, helper, recent-label chips, inline errors). An unchanged value closes without writing; success runs `renameSessionLabel`, announces `Label changed to {label}.`, calls `requestBackup('history-edit')`; the header follows through the live query. The Session menu is now Rename label, Save as workout, separator, Delete session.
- **Save as workout (TMPL-03):** `SaveAsWorkoutSheet` prefilled with the session label, helper `{n exercises} in this session's order, label {label}.`. Success calls `requestBackup('workout-change')` and pushes `#/workouts/{newId}` so Back returns to the detail. Names are not unique, so saving again creates a second workout by design (D-23).
- **Change exercise (HIST-02, D-14):** `ExerciseSearchSheet` mode `'change'` (title, `Changing` + bold name + `for {n sets} in this session`). `already_in_session` shows the refusal under the field and keeps the sheet open; a valid pick moves the sets in one command, closes and announces `Sets moved to {name}.`.
- **Delete exercise (D-15):** danger dialog for cards with sets; the Delete-session variant when the card holds every set (lands on `#/history` with replace); zero-set cards delete at once.

## TDD Gate Compliance

Tasks 2 and 3 followed RED then GREEN:
- Task 2 RED `767771d` (4 target tests failed: menuitem "Save as workout" not found), GREEN `1ed3321`.
- Task 3 RED `19977b1` (10 target tests failed: menuitems "Change exercise" / "Delete exercise" not found), GREEN `1ab1ad3`.
RED evidence was inspected from the vitest output (planned element missing, not import or syntax errors); `workflow.tdd_mode` is off in config so the evidence classifier was not run. Task 1 is a tracer (commit `30d8f65`), not a TDD task. No refactor commits.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking/cleanup] Removed the unused `menuExtras` slot from HistoryExerciseCard**
- **Found during:** Task 3
- **Issue:** Acceptance criteria require `changeSessionExerciseExercise(` and `deleteSessionExercise(` inside HistoryExerciseCard.tsx, so the items live in the card itself; nothing else used the 04-07 `menuExtras` slot.
- **Fix:** Removed the slot and its `ReactNode` import; card gained `sessionExerciseIds`, `sessionSetCount`, `onAnnounce`, `onSessionDeleted` props.
- **Files modified:** src/ui/history/HistoryExerciseCard.tsx, src/ui/screens/SessionDetail.tsx
- **Commit:** 1ab1ad3

**2. [Rule 2 - Missing critical] Inline failure line for a zero-set card that fails to delete**
- **Found during:** Task 3
- **Issue:** The spec deletes a zero-set card with no dialog, so a failed delete had nowhere to show `Exercise not deleted. Try again.` and would fail silently.
- **Fix:** Inline `role="alert"` line on the card, same string.
- **Commit:** 1ab1ad3

**Total deviations:** 2 auto-fixed (1 cleanup forced by acceptance criteria, 1 missing error surface). **Impact:** none on scope; both inside this plan's files.

## Issues Encountered

None. A pre-existing Biome info (`lint/style/useTemplate` in `src/ui/workouts/startFromWorkout.test.tsx:269`) is outside this plan and left alone; `npm run check` still exits 0.

## Known Stubs

None.

## Threat Flags

None. T-04-24 (merging histories via change) is mitigated by the command's `already_in_session` plus the refusal line, tested. T-04-25 (accidental delete) is mitigated by danger confirmations, the session variant states the consequence, tested.

## Verification

- `npx vitest run src/ui/history src/ui/session src/ui/workouts`: 20 files, 263 tests pass (`sessionStructure.test.tsx`: 19 tests).
- `npm run check`: exit 0 (90 files, 1238 passed, 1 skipped). `npm run build`: exit 0.
- Acceptance greps: renameSessionLabel( 1, RenameLabelSheet in SessionDetail 2, saveSessionAsTemplate( 1, requestBackup('workout-change') 1, 'change' in ExerciseSearchSheet 5, changeSessionExerciseExercise( 1, deleteSessionExercise( 1.
- No e2e spec was added or touched by this plan; none run.

## For 04-MANUAL-TESTS.md (phone only)

- Rename and Save-as sheets: the footer rides above the software keyboard, the field is focused on open, 56px field and 48px menu rows are comfortable one-handed.
- Menu to sheet handoff on Android: no focus flash or stuck overlay when picking Rename label, Save as workout, Change exercise.
- Android Back closes each new sheet, menu and dialog without writing; after Save as workout, Back from the editor lands on the detail.
- Change exercise banner wraps cleanly for a long exercise name at 360px.

## Next Phase Readiness

Ready for phase 04 verification once 04-09 merges; no blockers from this plan.

## Self-Check: PASSED

Files present: RenameLabelSheet.tsx, SaveAsWorkoutSheet.tsx, sessionStructure.test.tsx. Commits 30d8f65, 767771d, 1ed3321, 19977b1, 1ab1ad3 are ancestors of HEAD.
