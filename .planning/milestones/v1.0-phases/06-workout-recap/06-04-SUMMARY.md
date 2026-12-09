---
phase: 06-workout-recap
plan: 04
subsystem: ui
tags: [dexie, react, chakra, recap, e1rm, volume, baseline]

requires:
  - phase: 06-workout-recap
    provides: "06-01 RecapExerciseCard and recapCopy.exercise.*, 06-03 startedBefore, loadSessionRecap"
provides:
  - "exerciseAsOf: per-exercise figures and the as-of exercise baseline (D-07, A4)"
  - "ExerciseAsOf and RecordTagKind types; the tags map stays empty until 06-07"
  - "RecapExercise.asOf and SessionRecapInput.histories"
  - "RecapExerciseCard figures grid (volume, top-set e1RM with deltas) and the vs {date} / First time line"
affects: [06-06, 06-07, 06-09]

actuals:
  tokens: 36000
  tasks: 2
  commits: 2
plan_head_before: d0593ff0e64c6318503048c7f164d69c58e5a5e9
plan_head_after: 4678ffb

tech-stack:
  added: []
  patterns:
    - "exerciseAsOf reuses exerciseSessions and exerciseFigures over history filtered by startedBefore"
    - "loadSessionRecap reads loadExerciseHistory once per distinct exercise with sets, sequentially"

key-files:
  created:
    - src/domain/recap/exerciseAsOf.ts
    - src/domain/recap/exerciseAsOf.test.ts
    - src/ui/history/recapExercise.test.tsx
  modified:
    - src/domain/recap/sessionRecap.ts
    - src/domain/recap/sessionRecap.test.ts
    - src/db/recapRepo.ts
    - src/db/recapRepo.test.ts
    - src/ui/history/RecapExerciseCard.tsx

key-decisions:
  - "A figure cell whose own value is '—' (bodyweight exercise, unknown bodyweight, zero figure) still shows a '—' delta when a baseline exists, following Task 1 step 4; 'no delta' means no numeric comparison and no comparison part in the group name"
  - "loadSessionRecap stays free of an explicit Dexie transaction (06-01/06-03); loadExerciseHistory keeps its own read-only transaction, which nests without error"

patterns-established:
  - "Exercise baseline = newest earlier finished session containing the exercise under any label, warm-up-only included, bounded by startedBefore"

requirements-completed: [LOG-04, STAT-02]

coverage:
  - id: D1
    description: "Each recap exercise card shows working volume (whole kg) and top-set e1RM (one decimal) with deltas against the exercise's as-of baseline, and the vs {date} line"
    requirement: "LOG-04"
    verification:
      - kind: automated_ui
        ref: "src/ui/history/recapExercise.test.tsx#compares the exercise with the last time before this session"
        status: pass
    human_judgment: false
  - id: D2
    description: "First time with no deltas for an exercise with no earlier session"
    verification:
      - kind: automated_ui
        ref: "src/ui/history/recapExercise.test.tsx#says First time and shows no deltas for the first session of the exercise"
        status: pass
    human_judgment: false
  - id: D3
    description: "The baseline is as of the session: later sessions never count, other labels and warm-up-only sessions do, equal startedAt ordered by id, active sessions ignored"
    verification:
      - kind: unit
        ref: "src/domain/recap/exerciseAsOf.test.ts#exerciseAsOf"
        status: pass
      - kind: unit
        ref: "src/db/recapRepo.test.ts#exercise baselines (06-04)"
        status: pass
    human_judgment: false
  - id: D4
    description: "For the newest session the exercise baseline is the session Phase 3 lastTimeFor names"
    requirement: "LOG-04"
    verification:
      - kind: unit
        ref: "src/db/recapRepo.test.ts#names the session lastTimeFor names for the newest session's exercises"
        status: pass
    human_judgment: false
  - id: D5
    description: "Dash cases: no eligible e1RM set, warm-up-only baseline, bodyweight with unknown bodyweight; 0 and 0.0 with 'same as' when unchanged; missing exercise row valued as external"
    verification:
      - kind: automated_ui
        ref: "src/ui/history/recapExercise.test.tsx"
        status: pass
    human_judgment: false
  - id: D6
    description: "Deltas carry no colour for any sign"
    verification: []
    human_judgment: true
    rationale: "Prohibition 'MUST NOT colour or grade a delta' is a visual judgment; the delta Text uses color=fg for every sign in code"

duration: 12 min
completed: 2026-12-09
status: complete
---

# Phase 6 Plan 4: Exercise rows with as-of baselines Summary

**Recap exercise cards show working volume and top-set e1RM against the exercise's last time before that session (any label, as of the session), or "First time".**

## Accomplishments

- `exerciseAsOf` folds an exercise's figures and its baseline from `exerciseSessions` over the history filtered by `startedBefore`; the figures come from the same `exerciseFigures` as the live card and Stats.
- `loadSessionRecap` loads each distinct exercise's history once (`loadExerciseHistory`) and passes it as `histories`; `RecapExercise.asOf` is folded in `buildSessionRecap`.
- `RecapExerciseCard` renders the two-cell figures grid with deltas from rounded values (U+2212, '0' / '0.0', '—'), group accessible names, and the `vs {date}` / `First time` line.
- Table tests cover the domain fold, the repo (as-of stability, active sessions, `lastTimeFor` parity) and the card (dashes, same as, missing exercise row).

## Task Commits

1. Task 1 (tracer): fold, loader, card figures - `0d5f0b2`
2. Task 2: baseline tables, parity and bodyweight cases - `4678ffb`

The tracer gate (end-of-phase mode, automated-only verify) re-ran `npx vitest run src/ui/history/recapExercise.test.tsx` green before Task 2.

## Deviations from Plan

None - plan executed exactly as written. One interpretation, recorded under key-decisions: the Task 2 behavior row "values read '—' with no delta" for an unknown-bodyweight exercise was implemented as the Task 1 action specifies ('—' delta when the value is '—' and a baseline exists), so the card reads '—' twice there; the group name carries no comparison. Task 2 tests were written after Task 1 already implemented the behaviors, so they passed on first run (no RED phase); the one failing run was a test-expectation fix for that interpretation.

## Known Stubs

None. `ExerciseAsOf.tags` is an always-empty map by design; 06-07 computes it without changing the shape.

## Issues Encountered

None.

## Verification

- `npx vitest run src/domain/recap src/db/recapRepo.test.ts src/ui/history/recapExercise.test.tsx`: 49 passed
- `npm run check` (biome, tsc, vitest): 135 files, 1890 passed, 1 skipped
- `git diff --quiet d0593ff -- src/domain/stats/exerciseHistory.ts src/domain/stats/e1rmSeries.ts`: exit 0

## Next Phase Readiness

06-07 can fill `tags` from the same earlier views (`views` local in `exerciseAsOf`) and reuse the builders in `exerciseAsOf.test.ts`. README screenshots are regenerated in 06-09.

## Self-Check: PASSED

- FOUND: src/domain/recap/exerciseAsOf.ts, src/domain/recap/exerciseAsOf.test.ts, src/ui/history/recapExercise.test.tsx
- FOUND commits: 0d5f0b2, 4678ffb
