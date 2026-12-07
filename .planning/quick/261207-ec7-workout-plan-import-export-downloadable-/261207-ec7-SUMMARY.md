---
phase: quick-261207-ec7
plan: 01
subsystem: workouts
tags: [workout-file, import, export, ai-skill, zod, dexie]
status: complete
requires: []
provides:
  - training-workouts v1 file format and parser
  - exportWorkouts and importWorkouts commands
  - Workout files card on Workouts > Saved
  - Export workout item in the saved-workout editor menu
  - Download AI skill (SKILL.md in Agent Skills format)
affects: [src/ui/screens/Workouts.tsx, src/ui/screens/WorkoutEditor.tsx, src/platform/fileExport.ts]
tech-stack:
  added: []
  patterns: [Vite ?raw template bundled in JS, nested Dexie sub-transactions for all-or-nothing import]
key-files:
  created:
    - src/domain/workoutFile/format.ts
    - src/domain/workoutFile/format.test.ts
    - src/domain/workoutFile/skill.md
    - src/domain/workoutFile/skill.ts
    - src/domain/workoutFile/skill.test.ts
    - src/app/commands/workoutFile.ts
    - src/app/commands/workoutFile.test.ts
    - src/ui/workouts/WorkoutFileSection.tsx
    - src/ui/workouts/WorkoutFileSection.test.tsx
  modified:
    - src/platform/fileExport.ts
    - src/platform/fileExport.test.ts
    - src/ui/copy/workouts.ts
    - src/ui/screens/Workouts.tsx
    - src/ui/screens/WorkoutEditor.tsx
    - src/ui/workouts/editWorkout.test.tsx
    - README.md
    - biome.json
    - docs/screenshots/workouts.png
decisions:
  - Nested Dexie transactions roll back with the outer import transaction; the Task 2 fallback was not needed.
  - skill.md is excluded from Biome because its markdown formatter rewrites the frontmatter.
metrics:
  tasks: 3
  commits: 3
  plan_head_before: 7353a9b48fdaed69ec47e145370aef7b00231553
  plan_head_after: 87fa63a04c313e195dffabfb56fc3cc71422576f
actuals:
  tasks: 3
  commits: 3
---

# Quick 261207-ec7: Workout plan import/export and downloadable AI skill

Saved workouts export to and import from a versioned `training-workouts` JSON file (one file, several workouts), and the app ships a SKILL.md an AI agent can use to write that file.

## What was built

- **Format and parser** (`format.ts`): Zod schema, 1 MiB size gate, ordered gates (not_json, wrong_format, backup, version, too_new, schema) and a JSON-path `at` for the first error. Unknown keys are stripped; a `__proto__` key stays inert.
- **Commands** (`workoutFile.ts`): `exportWorkouts` (all, or given ids in order; skips missing rows and empty workouts so a file always re-imports) and `importWorkouts` (one rw transaction; exact normalized name, then exact bundled alias with highest boost, then a custom exercise; never fuzzy; additive only).
- **UI**: Workout files card (Export workouts, Import workouts, Download AI skill, status line, new exercise names) on Workouts > Saved only; Export workout in the editor menu exports the stored workout.
- **Skill**: `skill.md` template bundled with `?raw`, plus generated allowed values and all 739 bundled exercise names. Built size is about 22.6 KB (22,628 bytes), well under the 64 KB test cap.
- **saveExport** takes an optional MIME type (`text/markdown` for the skill); Android path unchanged.
- README section "Workout files and the AI skill".

## Nested transactions

Dexie ran `createExercise` and `createTemplate` as sub-transactions of the import transaction and rolled everything back when a later workout failed (atomic test: a custom row created by workout 1 is gone after workout 2 fails). The fallback of writing rows directly inside `importWorkouts` was NOT used, and `createExercise.ts` is unchanged.

## Task 2 parser/command fixes

None. Every Task 2 test case passed against the Task 1 implementation without changes to `format.ts` or `workoutFile.ts`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Biome formats skill.md and breaks the frontmatter**
- **Found during:** Task 3 (`biome check --write`)
- **Issue:** Biome's markdown formatter inserted a blank line after the opening `---`, so the frontmatter no longer parsed and two tests failed.
- **Fix:** Restored the frontmatter and added `!**/workoutFile/skill.md` to the `files.includes` list in `biome.json`.
- **Files modified:** biome.json, src/domain/workoutFile/skill.md
- **Commit:** 87fa63a

**2. [Rule 3 - Blocking] Playwright browser missing in the worktree**
- **Found during:** Task 3 verification
- **Fix:** Ran `npm run e2e:install` (the plan's documented step); no package was added.

### Additions beyond the plan text

- `editWorkout.test.tsx` mocks `fileExport` with `importOriginal` and overrides only `saveExport`, because `snapshotStore` imports `downloadText` from the same module.
- Export and Import buttons show the `exporting` / `importing` copy while busy (those strings are in the plan's copy list).

## Verification

- `npm run check`: Biome clean, `tsc` clean, 124 test files, 1729 passed, 1 skipped (pre-existing).
- `E2E_PORT=4194 npm run test:e2e -- e2e/workouts.spec.ts e2e/export-import.spec.ts`: 4 passed (build:pages ran, so the `?raw` skill bundles and devSeed stays out of the standard build).
- `git diff --quiet 06a9466` on `src/domain/backup src/app/backup src/ui/settings src/app/commands/importBackup.ts src/app/commands/exportData.ts`: no diff.
- `devSeed` is not referenced from any new file.

## Screenshots

`docs/screenshots/workouts.png` changed and is committed (the Workout files card shows below the saved list). `train.png` and `stats.png` also re-rendered but differ only because the dev seed is relative to today's date (7 Dec); they were reverted and not committed.

## Known Stubs

None.

## Threat Flags

None. The new trust boundaries (workouts file in, export/SKILL.md out) are the ones in the plan's threat model (T-ec7-01 to T-ec7-05), all mitigated as planned.

## Self-Check: PASSED

- Files exist: format.ts, workoutFile.ts, WorkoutFileSection.tsx, skill.md, skill.ts and their tests.
- Commits reachable: 0684131, 5cb21b5, 87fa63a.
