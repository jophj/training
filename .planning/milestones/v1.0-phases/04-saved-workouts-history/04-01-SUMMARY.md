---
phase: 04-saved-workouts-history
plan: 01
subsystem: ui
tags: [dexie, react, chakra-ui, wouter, templates, saved-workouts]

requires:
  - phase: 02-live-session-logging
    provides: ExerciseSearchSheet, recentLabels, cleanLabel/normalizeKey, requestBackup, full-screen route pattern
  - phase: 03-volume-to-beat-rest-timer
    provides: SessionRuntime beside ResumeGate in App.tsx, Train improvise/active-session block
provides:
  - createTemplate, updateTemplate, deleteTemplate, saveSessionAsTemplate commands (one rw transaction each)
  - listSavedWorkouts and loadTemplate read models
  - SavedWorkoutList on Train and full-screen WorkoutEditor for new and existing workouts
  - routes #/workouts/new and #/workouts/:templateId, backup reason 'workout-change'
  - workoutsCopy module and ArrowUp/ArrowDown/ChevronRight/Back icons
affects: [04-02, 04-03, 04-04, 04-05, 04-08, 04-10, 04-11]

actuals:
  tokens: 20000
  tasks: 3
  commits: 5
plan_head_before: 44473b15554b777ae6387b0d1f73886867fc01a4
plan_head_after: 9f66b01dbcfb6f9fa95843e6d37efb44bdc5043b

tech-stack:
  added: []
  patterns:
    - "Template commands: validate before the transaction, re-read the stored row inside it, return a { kind } union, log only error.name"
    - "Live queries with an 'error' sentinel caught inside the querier (useLiveQuery would rethrow from render)"
    - "Editor draft seeded once from a live query through a ref, so later emissions never overwrite typing"

key-files:
  created:
    - src/app/commands/templates.ts
    - src/app/commands/templates.test.ts
    - src/db/templateRepo.ts
    - src/ui/copy/workouts.ts
    - src/ui/workouts/SavedWorkoutList.tsx
    - src/ui/screens/WorkoutEditor.tsx
    - src/ui/workouts/createWorkout.test.tsx
  modified:
    - src/app/backup/scheduler.ts
    - src/ui/components/icons.tsx
    - src/ui/screens/Train.tsx
    - src/ui/App.tsx

key-decisions:
  - "updateTemplate only requires an exercise row to exist for exercises the stored workout did not already hold, so an imported workout with a missing exercise can still be renamed"
  - "A draft slotId repeated within one update gets a fresh ULID for the repeat, so stored slotIds stay unique"
  - "The editor holds picked exercise rows in component state (read once at pick time) instead of a second live query, so a new row never flashes 'Unknown exercise'"
  - "sessionExerciseIds={[]} on the add sheet (as the plan states): a duplicate pick closes the sheet and shows the '{name} is already in this workout.' note, with no 'In workout' tag"

patterns-established:
  - "Full-screen editor frame: Flex column h=100dvh, header with pt=insetTop, main scroller with pb=calc(insetBottom + 16px), nothing fixed to the bottom"
  - "SavedWorkoutList root is a Box, not a section (shell.test.tsx counts one section in Train's main until 04-04)"

requirements-completed: [TMPL-01, TMPL-02, TMPL-03, SESS-04]

coverage:
  - id: D1
    description: "A saved workout is created from Train (name, session label, exercises) and listed with its exercise count"
    requirement: TMPL-01
    verification:
      - kind: integration
        ref: "src/ui/workouts/createWorkout.test.tsx#creates Push with two exercises and lists it on Train with its exercise count"
        status: pass
    human_judgment: false
  - id: D2
    description: "An existing workout opens in the editor and Save renames it without moving its label; unknown workout and no-op save behave as specified"
    requirement: TMPL-02
    verification:
      - kind: integration
        ref: "src/ui/workouts/createWorkout.test.tsx#opens the stored workout, renames it and keeps the label"
        status: pass
      - kind: integration
        ref: "src/ui/workouts/createWorkout.test.tsx#says so for an unknown workout and Back to workouts replaces the route"
        status: pass
    human_judgment: false
  - id: D3
    description: "Command outcomes, slotId rule, updatedAt bump, dangling sourceTemplateId and error-name-only logging"
    requirement: TMPL-03
    verification:
      - kind: unit
        ref: "src/app/commands/templates.test.ts (31 tests)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Train lists saved workouts in creation order with empty, loading and error states"
    requirement: SESS-04
    verification:
      - kind: integration
        ref: "src/ui/workouts/createWorkout.test.tsx#shows the empty heading and body with no workouts"
        status: pass
      - kind: integration
        ref: "src/ui/workouts/createWorkout.test.tsx#shows the error line when the saved-workouts query throws"
        status: pass
    human_judgment: false
  - id: D5
    description: "Editor is thumb-usable on a phone: 48px targets, soft keyboard does not hide the fields, Android Back and history fallback leave sensibly"
    verification: []
    human_judgment: true
    rationale: "Layout, keyboard behaviour and hardware Back need a real device; happy-dom has no layout"

duration: 12min
completed: 2026-12-05
status: complete
---

# Phase 4 Plan 01: Saved workouts create/edit Summary

**Saved-workout commands (create, update with stable slotIds, delete, save-from-session), a Train list and a full-screen editor for new and existing workouts, all on the existing Dexie v1 schema with no new dependency**

## Performance

- **Duration:** about 12 min
- **Started:** 2026-12-05T02:39Z (approximate, not recorded at start)
- **Completed:** 2026-12-05T02:52Z
- **Tasks:** 3
- **Files modified:** 11 (7 created, 4 modified)

## Accomplishments

- Train shows a "Saved workouts" block under Improvise (or the active-session card): New workout link, rows in creation order, `Edit {name}` links, empty/loading/error states.
- `#/workouts/new` and `#/workouts/:templateId` open one full-screen editor (name, session label mirroring the name until touched, recent-label chips, exercise list, Add exercise sheet). Validation runs on Save only and focuses the first invalid field.
- Four template commands, each one rw transaction with an explicit table list: create, update (fresh read, kept slotIds, new ULIDs, `updatedAt = max(now, old + 1)`, `unchanged` without a write), delete (sessions untouched), save-session-as (cards in order, deduplicated, fresh slotIds). Failures log only `error.name`.
- Tracer gate: the Task 1 create-and-list test and `npm run check` were re-run end to end before expansion (passed): "Tracer verified end-to-end - expanding".

## Task Commits

1. **Task 1: create a saved workout from Train and list it (tracer)** - `5b1f0b8` (feat)
2. **Task 2: table tests for the four commands** - RED `e4a6d5e` (test), GREEN `822f073` (feat)
3. **Task 3: edit an existing workout, list and editor states** - RED `d4e37ea` (test), GREEN `9f66b01` (feat)

**Plan metadata:** the docs commit that adds this file.

## TDD Gate Compliance

- **Task 2 RED:** `templates.test.ts` run with `--reporter=tap-flat`: 31 tests, 8 pass (the `createTemplate` rows, already implemented by the Task 1 tracer), 23 fail with `TypeError: updateTemplate / deleteTemplate / saveSessionAsTemplate is not a function`. Semantic assessment: the target tests executed and failed because the planned commands do not exist yet, not because of a setup or syntax fault; the failure is a missing-export TypeError rather than an assertion on behaviour. The plan is `type: execute` (not `type: tdd`) and `workflow.tdd_mode` is off, so `gsd_run check tdd-red-evidence` was not run. Evidence file (untracked, self-ignored): `.gsd/tdd-evidence/04-01/red.tap`. `tsc` does not pass at that commit (missing exports), as inherent to a RED commit before the implementation exists.
- **Task 2 GREEN:** 31/31 pass; `tsc` clean.
- **Task 3 RED:** `createWorkout.test.tsx`: 9 tests, 3 target tests fail (edit mode, no-op save, unknown workout: the Task 1 editor treated every route as "new"); one more failed in the full run only through state left by the failing tests (it passes alone). The other cases (validation, rejected write, label mirroring, list empty state) pass on the Task 1 editor.
- **Task 3 GREEN:** 9/9 pass, stable over three consecutive runs. One test-only fix went into the GREEN commit: the list-error case now awaits the Improvise button with `findByRole`.
- No REFACTOR commit (nothing to clean up).

## Files Created/Modified

- `src/app/commands/templates.ts` - createTemplate, updateTemplate, deleteTemplate, saveSessionAsTemplate and their outcome unions
- `src/app/commands/templates.test.ts` - 31 table tests on fake-indexeddb databases
- `src/db/templateRepo.ts` - listSavedWorkouts (createdAt, then id, sorted in memory) and loadTemplate
- `src/ui/copy/workouts.ts` - saved-list and editor strings (auto-scanned by the copy guard)
- `src/ui/workouts/SavedWorkoutList.tsx` - list block shared by Train and, later, Workouts
- `src/ui/screens/WorkoutEditor.tsx` - full-screen editor (new and edit), missing-workout screen
- `src/ui/workouts/createWorkout.test.tsx` - 9 App-level cases
- `src/ui/App.tsx` - top-level routes `/workouts/new` then `/workouts/:templateId`
- `src/ui/screens/Train.tsx` - renders `SavedWorkoutList` after the Improvise / active-session block
- `src/ui/components/icons.tsx` - ArrowUpIcon, ArrowDownIcon, ChevronRightIcon, BackIcon
- `src/app/backup/scheduler.ts` - `'workout-change'` backup reason

## Decisions Made

See `key-decisions` above. Assumptions the plan asked to record: every saved workout is listed with no cap, and two workouts may share a name and are told apart by their meta line only (comment next to the list query in `SavedWorkoutList.tsx`).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Dropped an unneeded biome suppression**
- **Found during:** Task 1
- **Issue:** A `biome-ignore lint/a11y/noAutofocus` comment on the Name input was reported as an unused suppression (the rule is not enabled).
- **Fix:** Removed the comment; `autoFocus` stays (new workouts only).
- **Files modified:** `src/ui/screens/WorkoutEditor.tsx`
- **Committed in:** `5b1f0b8`

**2. [Rule 2 - Missing critical] Added a `loadFailed` copy line and screen for the editor**
- **Found during:** Task 3
- **Issue:** The plan gives the editor 'loading' and 'error' sentinels but no copy for a failed load; `useLiveQuery` would otherwise rethrow from render with no error boundary.
- **Fix:** `workoutsCopy.editor.loadFailed` ('This workout could not be loaded. Restart the app to retry.') shown with `role="alert"`; the querier catches into the sentinel.
- **Files modified:** `src/ui/copy/workouts.ts`, `src/ui/screens/WorkoutEditor.tsx`
- **Committed in:** `9f66b01` (copy line added in `5b1f0b8`)

**3. [Rule 2 - Missing critical] Unique slotIds inside one update; existence check only for newly added exercises**
- **Found during:** Task 2
- **Issue:** T-04-01 asks updateTemplate to survive crafted rows; a repeated draft slotId would store two slots with one id, and checking every exercise row would make an imported workout with a missing exercise impossible to rename.
- **Fix:** A repeated or unknown draft slotId gets a new ULID; only exercises the stored row did not already hold must exist.
- **Files modified:** `src/app/commands/templates.ts` (tests: "never stores one slotId twice", "refuses a repeated exercise")
- **Committed in:** `822f073`

---

**Total deviations:** 3 auto-fixed (1 blocking, 2 missing critical)
**Impact on plan:** All within the plan's intent; no scope creep, no new dependency, no schema change.

## Issues Encountered

- The Task 2 RED could not fail on a behaviour assertion for the three new commands (they did not exist), only on `is not a function`; documented under TDD Gate Compliance.
- Shell-heavy one-liners (heredoc appends, chained biome/vitest calls) are refused in this worktree sandbox; edits went through the Edit tool and commands ran separately. No effect on the result.

## Known Stubs

None. (Move up/down, Remove, Workout menu/Delete and the Discard-changes guard are not stubbed in the UI; they are 04-08 per the plan.)

## Threat Flags

None. The new surface (`#/workouts/{id}` route parameter, template rows) is covered by T-04-01 to T-04-03 in the plan: unknown ids render the missing screen, commands rebuild slots from a fresh read, logs carry only `error.name`, a throwing live query shows the list error line.

## User Setup Required

None - no external service configuration required.

## Phone-only checks (for 04-MANUAL-TESTS.md)

- Workout editor on the phone: Name, Session label and Add exercise row are reachable with the soft keyboard open (nothing fixed to the bottom); header Back and Save are thumb-reachable (48px).
- Android hardware Back from `#/workouts/new` and `#/workouts/{id}`: leaves to where it was opened from (no dirty-guard yet, that is 04-08); on a fresh launch straight onto the editor the header Back replaces the route with `#/workouts`.
- Add exercise sheet from the editor: hardware Back closes the sheet first, without changing the draft.
- Screen reader: the visually hidden "{name} saved." announcement is made before the editor leaves (it may be cut off by the route change; judge on TalkBack).
- Long name (40 characters) renders on one line with an ellipsis in the Train row at 360px width.

## Next Phase Readiness

- 04-05 can add `last` to `SavedWorkoutRow` and the Start pill to the row; 04-08 adds Move/Remove/Delete and the dirty guard to `EditorForm`; 04-10 calls `saveSessionAsTemplate`; 04-04 replaces the Phase 1 `No sessions yet.` card and adds the Workouts › Saved segment (reuse `SavedWorkoutList`).
- Known gap against UI-SPEC, left for 04-08: a duplicate pick shows the note but does not outline/scroll/focus the existing row, and the search sheet shows no 'In workout' tag (the plan fixes `sessionExerciseIds={[]}`, and the existing tag reads 'In session').
- No e2e run in this plan (04-11 owns the phase e2e).

## Self-Check: PASSED

- Created files exist: `src/app/commands/templates.ts`, `src/app/commands/templates.test.ts`, `src/db/templateRepo.ts`, `src/ui/copy/workouts.ts`, `src/ui/workouts/SavedWorkoutList.tsx`, `src/ui/screens/WorkoutEditor.tsx`, `src/ui/workouts/createWorkout.test.tsx` (verified by commit contents).
- Commits `5b1f0b8`, `e4a6d5e`, `822f073`, `d4e37ea`, `9f66b01` are on this branch (`git log 44473b1..HEAD`).
- Acceptance greps all pass (routes, SavedWorkoutList x2, createTemplate, loadTemplate, saveSessionAsTemplate, Math.max, workout-change, BackIcon, updateTemplate(, recentLabels().
- `npm run check` (biome, tsc, 975 tests) and `npm run build` pass.

---
*Phase: 04-saved-workouts-history*
*Completed: 2026-12-05*
