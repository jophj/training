---
phase: 06-workout-recap
plan: 05
subsystem: ui
tags: [react, chakra-ui, recap, hard-sets, muscle-groups]
status: complete

requires:
  - phase: 06-01
    provides: "Recap, SessionRecap (exercises, hardSetMaxRirHalves), recapCopy.muscle"
  - phase: 05-stats
    provides: "isHardSet, isCountableSet, groupOf, GROUP_ORDER, muscleGroupLabel, StatCard, MuscleGroupCard rows"
provides:
  - "sessionMuscleRows: pure per-session hard sets by trained display group"
  - "MuscleBarRow: the one muscle bar row shared by the Stats card and the recap card"
  - "RecapMuscleCard placed between the summary card and the Exercises section"
affects: [06-09]

actuals:
  tokens: 5200
  tasks: 3
  commits: 3
commits: 3
plan_head_before: 6c8b7d075b6e202ee223e188c9df890801902a70
plan_head_after: c0e51de

tech-stack:
  added: []
  patterns:
    - "Row markup extracted unchanged into a shared component; the optional delta element renders only when deltaText is defined, so the Stats output is identical"
    - "Recap card reads the hard-set threshold in force now from the recap's live query (D-02), no stored per-session threshold"

key-files:
  created:
    - src/domain/recap/muscleSession.ts
    - src/domain/recap/muscleSession.test.ts
    - src/ui/stats/MuscleBarRow.tsx
    - src/ui/history/RecapMuscleCard.tsx
    - src/ui/history/recapMuscle.test.tsx
  modified:
    - src/ui/stats/MuscleGroupCard.tsx
    - src/ui/history/Recap.tsx

key-decisions:
  - "A group counts as trained on any countable working set (normal or drop, reps >= 1), so a trained group with no hard set is listed with 0 and an empty bar (A3)"
  - "Stats tests (settingsCards.test.tsx, statsScreen.test.tsx) were not touched: the extraction passes them as they are"

requirements-completed: [STAT-03, STAT-04]

coverage:
  - id: D1
    description: "The recap shows a 'Hard sets by muscle group' card with caption 'RIR <= {threshold}' between the summary and the Exercises section, listing trained groups in Phase 5 order with 'Other' last, rows named '{Group}: {n} hard sets'"
    verification:
      - kind: automated_ui
        ref: "src/ui/history/recapMuscle.test.tsx#lists this session hard sets by trained group between the summary and the exercises"
        status: pass
      - kind: unit
        ref: "src/domain/recap/muscleSession.test.ts (order, other bucket, summing, warm-up and 0-rep exclusion)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The card follows the current hard-set threshold on the next live-query answer, is absent for a warm-up-only session, scales bars to the session maximum, draws empty tracks when all rows are 0, and has no button, segment control or delta"
    verification:
      - kind: automated_ui
        ref: "src/ui/history/recapMuscle.test.tsx (threshold change, warm-up only, bar scale, empty tracks, no controls)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The Stats muscle card renders exactly as before after the row extraction"
    verification:
      - kind: automated_ui
        ref: "npx vitest run src/ui/stats (unchanged Stats tests)"
        status: pass
    human_judgment: false

duration: 6 min
completed: 2026-12-09
---

# Phase 6 Plan 05: Recap hard sets by muscle group Summary

**The recap now reports this session's hard sets per trained muscle group with the Phase 5 bars, the current threshold named in the caption, and one shared `MuscleBarRow` so the Stats and recap bars cannot drift.**

## Accomplishments

- `sessionMuscleRows` folds the session's cards with Phase 5's `isHardSet` / `isCountableSet` / `groupOf` rules, in `GROUP_ORDER` with 'other' last and only when present; a card with a missing exercise row counts under 'other'.
- `MuscleBarRow` extracted from `MuscleGroupCard` with the same structure, names and bar widths; the delta `Text` renders only when `deltaText !== undefined`.
- `RecapMuscleCard` (title, `RIR <= n` caption, rows scaled to the session's largest value) rendered by `Recap` as a sibling after `RecapSummary` and before the Exercises section, hidden when no group was trained.
- Tests: 8-row fold table plus 6 UI tests (placement, live threshold change, warm-up-only, bar scale, empty tracks, no controls).

## Task Commits

1. Task 1 (tracer): `11c3d8b` feat(06-05) fold, shared row, card, placement, placement test
2. Task 2: `a8bd25a` test(06-05) per-session muscle fold table
3. Task 3: `c0e51de` test(06-05) recap muscle card states

## Deviations from Plan

None - plan executed exactly as written. Note on the TDD tasks: the tracer task already shipped the fold, so the Task 2 and Task 3 tests were green on first run (no separate RED commit); no component fix was needed.

Tracer feedback gate: `human_verify_mode` is end-of-phase and the tracer `<verify>` is automated-only, so it was re-run (passed) and expansion continued.

## Verification

- `npx vitest run src/ui/history/recapMuscle.test.tsx src/ui/stats` passed; `npx vitest run src/domain/recap/muscleSession.test.ts` passed.
- `npm run check` (biome, tsc, vitest): 128 files, 1819 passed, 1 skipped.
- Stats test files `settingsCards.test.tsx` and `statsScreen.test.tsx` unchanged.

## Known Stubs

None.

## Threat Flags

None. T-06-14 (non-dataset `primaryMuscle` such as 'constructor' / '__proto__') is covered by a fold test; T-06-15 relies on the existing `loadStatsSettings` reader.

## Notes

- README screenshots were not regenerated here; plan 06-09 owns `docs/screenshots/`.

## Self-Check: PASSED

- All created files exist; commits `11c3d8b`, `a8bd25a`, `c0e51de` are on the branch.
