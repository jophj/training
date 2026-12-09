---
phase: 03-volume-to-beat-rest-timer
plan: 04
subsystem: session-ui
tags: [volume, e1rm, exercise-card, dexie, live-query]
requires:
  - phase: 03-01
    provides: volume.ts math, comparisonRepo (loadBodyweights), VolumeBar, copy/volume.ts
provides:
  - e1rm.ts (Epley on effective reps, integer tenths) reused by Phase 5
  - exerciseComparison.ts (exerciseFigures, lastTimeSummary)
  - lastTimeFor (last finished session plus sets, same walk as lastTimeSets)
  - useExerciseComparison hook and ExerciseComparison slot component
  - formatLoad and volumeCopy.card strings
affects: [03-06, 03-08, 03-10]
tech-stack:
  added: []
  patterns:
    - one live query per card for history, current figures computed in render
    - filter().first() cursor for an early-exit newest-first walk
key-files:
  created:
    - src/domain/stats/e1rm.ts
    - src/domain/stats/e1rm.test.ts
    - src/domain/stats/exerciseComparison.ts
    - src/domain/stats/exerciseComparison.test.ts
    - src/ui/hooks/useExerciseComparison.ts
    - src/ui/session/ExerciseComparison.tsx
    - src/ui/session/ExerciseComparison.test.tsx
  modified:
    - src/db/comparisonRepo.ts
    - src/db/comparisonRepo.test.ts
    - src/ui/session/ExerciseCard.tsx
    - src/ui/copy/volume.ts
key-decisions:
  - "lastTimeFor reads the finished-session ids first and walks [exerciseId+loggedAt] newest first with filter().first(), so it stops at the first qualifying set and equals lastTimeSets; prefillRepo.ts is untouched"
  - "Collapsed count falls back to the Phase 2 count when last time had warm-ups only (0 working sets), instead of showing 0/0"
  - "A card whose comparison query errors renders no slot (nothing), the same as loading"
requirements-completed: [LOG-04, EXER-04]
status: complete
duration: 1h 0m
completed: 2026-12-05
commits: 5
plan_head_before: 94e71000e696f8857ceb4d325371ad7df488351d
plan_head_after: 8752f3e66bad26266c7250c09f93f40d2a2d21d0
actuals:
  tokens: 45000
  tasks: 3
  commits: 5
coverage:
  - deliverable: "Expanded card shows last time's date, set count and this exercise's volume against it with a small bar"
    verification:
      - kind: test
        ref: "src/ui/session/ExerciseComparison.test.tsx#shows last time's date and set count and the volume still to go"
        status: pass
    human_judgment: false
  - deliverable: "Top-set e1RM against last time with the prototype numbers (107.3 / 106.7, +0.6), dashes and hidden line"
    verification:
      - kind: test
        ref: "src/ui/session/ExerciseComparison.test.tsx#top set e1RM"
        status: pass
      - kind: test
        ref: "src/domain/stats/e1rm.test.ts"
        status: pass
    human_judgment: false
  - deliverable: "Collapsed card last-time summary line and {done}/{last} working-set count"
    verification:
      - kind: test
        ref: "src/ui/session/ExerciseComparison.test.tsx#Collapsed exercise card and empty states (LOG-04)"
        status: pass
    human_judgment: false
  - deliverable: "Card data and wheel prefill read the same last-time walk"
    verification:
      - kind: test
        ref: "src/db/comparisonRepo.test.ts#lastTimeFor"
        status: pass
    human_judgment: false
  - deliverable: "Visual fit of the card slot and collapsed summary ellipsis at 360px on a phone"
    human_judgment: true
    rationale: "Layout and truncation are not asserted by happy-dom tests"
---

# Phase 3 Plan 04: Exercise card comparison Summary

The expanded exercise card now shows last time's date and working-set count, this exercise's volume against last time with an 8px bar, and the top-set Epley e1RM against last time. Collapsed cards show a one-line last-time summary and `{done}/{last}` working sets.

## What was built

- `lastTimeFor` (`src/db/comparisonRepo.ts`): newest finished session containing the exercise under any label, with its sets sorted by index, warm-ups included. Same result as `lastTimeSets` (proven by 7 equality rows against it), with an early-exit cursor.
- `e1rm.ts`: integer Epley on reps + RIR (tenths of kg, half up), eligibility `reps >= 1` and effective reps <= 10 (mitigates T-03-07), formatting with U+2212 for a negative delta.
- `exerciseComparison.ts`: `exerciseFigures` (volume, top e1RM from effective load, working count) and `lastTimeSummary` (uniform, mixed, warm-up-only, null).
- `useExerciseComparison`: one `useLiveQuery` per card keyed on session and exercise; each session valued with the bodyweight of its own date; current figures computed in render (T-03-08).
- `ExerciseComparison` and `ExerciseCard` wiring, copy in `copy/volume.ts` (`formatLoad`, `volumeCopy.card`), sticky Log button `bottom` is `var(--session-sticky-bottom, calc(insetBottom + 16px))` (matches the coordinator note for 03-03).

## TDD

- RED task 2: `e1rm.test.ts` (22 tests), figure tests, card tests; placeholder `e1rm.ts` so tests failed on assertions. `RED_EVIDENCE_OK` (target "load 8250 centikg, 8 reps, 2 rir halves gives 1073 tenths", expected 1073, actual 0). Semantic assessment: target executed and failed on the planned assertion because the placeholder returns 0.
- GREEN task 2: `d1990da`.
- RED task 3: `lastTimeSummary` placeholder returning null, collapsed-card, empty-state and sticky tests. `RED_EVIDENCE_OK` for "reports the uniform kind for three identical working sets" (expected uniform, actual undefined; vitest's TAP output for multi-line object diffs is not parseable by the classifier, so a single-line assertion target was added and run alone with `-t`). The `lastTimeFor` equality rows passed at once because `lastTimeFor` already existed from task 1.
- GREEN task 3: `8752f3e`. No REFACTOR commit.

## Deviations from Plan

None that change behavior required by the plan. Judgment calls:

1. Collapsed count with a warm-ups-only last time shows the Phase 2 count (`No sets` / `{n} sets`) rather than `0/0`; the plan only specified the no-last-time fallback.
2. The volume-only line with no last time is shown when the card has at least one working set (`ExerciseFigures` carries no raw set count), so a card with only warm-ups and no history shows nothing there.
3. The query-error state of a card renders no slot (the plan defines only the loading case).
4. Task 2 test names read the plan's "5 RIR 1" bodyweight fixture as 5 reps at `rirHalves` 1 (RIR 0.5), the only reading that gives 1065.

## Verification

- `npm run check` (biome, tsc, vitest: 60 files, 718 passed, 1 skipped) and `npm run build` pass.
- `E2E_PORT=4175 npm run test:e2e -- e2e/session.spec.ts` passes (1 test; no e2e spec added or changed by this plan). Server stopped.
- Acceptance greps: `<ExerciseComparison` 1, `export async function lastTimeFor` 1, `session-sticky-bottom` 1, `summaryWarmupOnly` 1, `lastTimeSets` in comparisonRepo.test.ts 4, `prefillRepo.ts` unchanged.

## Known Stubs

None.

## For 03-MANUAL-TESTS.md (phone only)

- At 360px, check the expanded card slot (volume line, bar, e1RM line) wraps cleanly and the collapsed summary truncates with an ellipsis on one line.
- Check the sticky Log button still clears the rest bar once 03-03 sets `--session-sticky-bottom`.

## Threat Flags

None.

## Self-Check: PASSED

All created files exist; commits 10ddc81, 0db10a2, d1990da, f7cd0b9, 8752f3e are on the branch.
