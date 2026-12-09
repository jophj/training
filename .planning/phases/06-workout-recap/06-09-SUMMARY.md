---
phase: 06-workout-recap
plan: 09
subsystem: testing
tags: [release-gate, playwright, screenshots, manual-tests]

requires:
  - phase: 06-workout-recap
    provides: "recap screen, edit mode, 360 px backstops and e2e/recap.spec.ts (06-01..06-06)"
provides:
  - "Whole-phase gate green in one tree: check, build, 37 Playwright specs"
  - "README screenshots regenerated from the dev seed"
  - "06-MANUAL-TESTS.md phone checklist (10 items)"
affects: [phase-06 verification, release]

actuals:
  tokens: 5500
  tasks: 2
  commits: 2
plan_head_before: 41b28717077acbe15f5cea08fefdc11d3b287104
plan_head_after: c8d7263

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - .planning/phases/06-workout-recap/06-MANUAL-TESTS.md
  modified:
    - docs/screenshots/train.png
    - docs/screenshots/workouts.png
    - docs/screenshots/stats.png

key-decisions:
  - "All three README screenshots committed: the dev seed is date-relative, so each render differs in pixels (new date, week figures), not only because of the recap phase"

requirements-completed: [PLAT-03, PLAT-04]

coverage:
  - id: D1
    description: "The finished phase passes unit suite, production build and every Playwright spec in one tree"
    verification:
      - kind: other
        ref: "npm run check && npm run build"
        status: pass
      - kind: e2e
        ref: "E2E_PORT=4174 npm run test:e2e (37 passed)"
        status: pass
    human_judgment: false
  - id: D2
    description: "README screenshots regenerated after the UI change"
    verification:
      - kind: other
        ref: "npm run screenshots (capture test passed)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Phone checklist for hardware Back, A6 reload, TalkBack names, 360 dp at the largest font and tone"
    requirement: "PLAT-03, PLAT-04"
    verification:
      - kind: other
        ref: "grep -c '^- \\[ \\] \\*\\*' 06-MANUAL-TESTS.md == 10"
        status: pass
    human_judgment: true
    rationale: "The checklist items themselves run on the phone; hardware Back, TalkBack and the tone of the recap are not assertable in a browser"

duration: 12 min
completed: 2026-12-09
status: complete
---

# Phase 6 Plan 9: Release gate, screenshots and phone checklist Summary

**Whole recap phase verified green in one tree (biome, tsc, vitest, copy tests, vite build, 37 Playwright specs), README screenshots regenerated from the dev seed, and a 10-item phone checklist written for the device-only checks.**

## Performance

- **Duration:** about 12 min (mostly the 2.6 min e2e run)
- **Tasks:** 2
- **Files:** 4 (3 images, 1 checklist)

## Accomplishments

- `npm run check && npm run build` exit 0. The build prints the existing chunk-size and `@capacitor/core` dynamic-import warnings (pre-existing, unrelated to this phase).
- `E2E_PORT=4174 npm run test:e2e`: 37 passed (2.6 min), including `e2e/recap.spec.ts` (3 tests) and `e2e/exercise-history.spec.ts` (2 tests). No Phase 1-6 regression.
- `npm run screenshots` passed on port 5180 (free beforehand); `train.png`, `workouts.png` and `stats.png` all changed and are committed. The dev seed is generated relative to today, so the pixels change on any new day (the stats shot shows `Wednesday 9 Dec`); this is not a regression and not specific to the recap.
- Dev seed guard: `grep -rl devSeed src ... | grep -v devSeed.test.ts|main.tsx | wc -l` returns 0.
- `06-MANUAL-TESTS.md` in the Phase 5 format: 0.1 export first; 1.1 to 1.4 hardware Back (just-finished recap to Train, History recap to History, edit mode then variant, Edit-set sheet closes only); 2.1 reloaded just-finished recap (A6, either outcome acceptable, record which); 3.1 TalkBack names; 4.1 360 dp at the largest font; 5.1 tone and a decision on record-tag neutrality; 6.1 clean-up.

## Task Commits

1. **Task 1: gate and README screenshots** - `c0acf6c` (chore)
2. **Task 2: phone checklist** - `c8d7263` (docs)

## Deviations from Plan

None - plan executed exactly as written. No gate failure occurred, so no source file was touched.

## Items for the phone pass (carried from earlier SUMMARYs)

- 360 dp wraps of the comparison line and tags, record-chip neutrality, delta colour (all deltas use `fg`), and the bodyweight exercise with unknown bodyweight showing a dash twice on its card are in checklist items 4.1 and 5.1.

## Known Stubs

None.

## Threat Flags

None. Screenshots come from the dev seed on the dev server only (T-06-16); e2e ran on port 4174 and screenshots on 5180, never 4410 (T-06-21).

## Issues Encountered

- The worktree had no `node_modules`: `npm ci` plus `npm run e2e:install` (project-local Chromium) were run first; no package changed.

## Next Phase Readiness

Phase 6 plans are complete. The remaining work is the phone checklist and phase verification by the orchestrator.

## Self-Check: PASSED

- 06-MANUAL-TESTS.md exists; checklist count is 10 (>= 8).
- Commits c0acf6c and c8d7263 exist on the worktree branch.
