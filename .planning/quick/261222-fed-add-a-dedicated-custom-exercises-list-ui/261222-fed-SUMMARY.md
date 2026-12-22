---
phase: quick-261222-fed
plan: 01
subsystem: ui
tags: [exercises, settings, back-navigation, backup]

requires:
  - phase: quick-261218-mtf
    provides: updateExercise command and the edit mode of ExerciseFormSheet
provides:
  - "/settings/exercises screen listing every non-archived custom exercise, each editable"
  - "loadCustomExercises, the one query behind the list and the Settings count"
  - "'exercise-change' backup reason for saved exercise edits"
affects: [settings, exercise-catalog, rolling-backup]

tech-stack:
  added: []
  patterns: ["full-screen route under /settings with a backFallback to /settings"]

key-files:
  created:
    - src/ui/screens/CustomExercises.tsx
    - src/ui/settings/CustomExercises.test.tsx
    - e2e/custom-exercises.spec.ts
  modified:
    - src/db/exerciseRepo.ts
    - src/ui/screens/Settings.tsx
    - src/ui/App.tsx
    - src/ui/components/ExerciseFormSheet.tsx
    - src/platform/backButton.ts
    - src/app/backup/scheduler.ts
    - src/ui/copy/exercises.ts
    - src/ui/copy/settings.ts

key-decisions:
  - "The Custom exercises count row moved from the Data card to a new Exercises card after Stats; its value is the link to the list"
  - "The backup request lives in ExerciseFormSheet, so an edit made from exercise search is backed up too"

patterns-established:
  - "ExerciseFormSheet takes an optional backLabel naming where its Back button returns"

requirements-completed: []

status: complete
plan_head_before: b0d5c69da82b5a7122c046834e2a7ce52f79b95c
plan_head_after: 4b242d11067565874b0946ae9e82d6b7a5fd8fd1
commits: 3
actuals:
  tokens: 6100
  tasks: 3
  commits: 3
duration: 6min
completed: 2026-12-22
---

# Quick 261222-fed Plan 01: Custom exercises list Summary

**A Custom exercises screen opened from Settings lists every non-archived custom exercise alphabetically and edits each one with the existing form, with header and Android Back returning to Settings and saved edits requesting the rolling backup.**

## Task commits

1. **Task 1: list from Settings and edit, end to end** - `913994b` (feat)
2. **Task 2: Back behaviour, form Back label, backup request** - `cc92cf3` (feat)
3. **Task 3: real-browser check** - `4b242d1` (test)

Tasks 1 and 2 were written test first (failing tests seen, then implementation), one commit each.

## Check results

| Check | Result |
|-------|--------|
| Task 1 verify (tests, typecheck, lint) | 212 tests passed, tsc and Biome clean |
| Task 2 verify (tests, typecheck, lint) | 75 tests passed, tsc and Biome clean |
| `npm run check` | First run: 1 failed, 1951 passed, 1 skipped (see Deferred Issues). Next 3 runs: 1952 passed, 1 skipped |
| `npx playwright test e2e/custom-exercises.spec.ts e2e/export-import.spec.ts` | 2 passed |

## Skipped

- **README screenshots were not regenerated.** A node process not started by this run (PID 28606) was listening on 127.0.0.1:5180, which the screenshots run needs. It was left running and the config was not edited. Run `npm run screenshots` once the port is free. None of the three pictured screens (Train, Workouts, Stats) was changed.
- **Phone check not done** (the plan's `<human-check>`): Settings, Exercises, Custom exercises; the list is readable one-handed, a row opens the edit form, hardware Back goes form, list, Settings. The new screen was not looked at visually.

## Deviations from Plan

- **Branch:** the plan says to stay on `feat/edit-custom-exercises`; the orchestrator ran this in an isolated worktree, so the commits are on `worktree-agent-a855786476eb1d8ef`.
- **[Rule 2] e2e sideways-scroll check:** the list scrolls inside `main`, so `documentScrollWidth` alone cannot see a too-wide row. The spec also asserts that `main` has no horizontal overflow (`4b242d1`).

No packages were added; `npm ci` installed the locked dependencies.

## Deferred Issues

- `src/ui/history/exerciseHistoryEntry.test.tsx`, "lists Exercise history first in the card menu and opens the exercise page", failed once in the first full `npm run check` (the first menu item read "Rename label"). It passed in 5 isolated runs and 3 further full runs. The test and the screen it covers were not changed here. It looks like a timing issue between two menus; the cause was not confirmed.

## Known Stubs

None.

## Self-Check: PASSED

- Files present: `src/ui/screens/CustomExercises.tsx`, `src/ui/settings/CustomExercises.test.tsx`, `e2e/custom-exercises.spec.ts`
- Commits present: `913994b`, `cc92cf3`, `4b242d1`
