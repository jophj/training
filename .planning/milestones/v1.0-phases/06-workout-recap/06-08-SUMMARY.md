---
phase: 06-workout-recap
plan: 08
subsystem: ui
tags: [react, chakra, dexie, stats, rir, recap]

requires:
  - phase: 06-workout-recap
    provides: "06-01 recapCopy.avgRir keys and RecapSummary; 06-03 baseline in SessionRecapInput and the comparison block; 06-04 histories and asOf"
provides:
  - "meanRirTenths: one session's mean RIR in tenths, shared by the Stats average RIR card and the recap"
  - "SessionRecap.meanRirTenths, .baselineMeanRirTenths, .bodyweightMissing"
  - "Average RIR row and bodyweight note in the recap summary card"
affects: [06-09 screenshots, phase 6 verification]

actuals:
  tokens: 14000
  tasks: 2
  commits: 3
plan_head_before: d03c13e00d944bfe46a0895d46881abaab453d70
plan_head_after: e8505b39a4c2d261e79b4a30b6643787b2993e68

tech-stack:
  added: []
  patterns:
    - "One per-session fold (countableRirSums) feeding both the Stats card and the recap"

key-files:
  created: []
  modified:
    - src/domain/stats/avgRir.ts
    - src/domain/stats/avgRir.test.ts
    - src/domain/recap/sessionRecap.ts
    - src/domain/recap/sessionRecap.test.ts
    - src/ui/history/RecapSummary.tsx
    - src/ui/history/recapSummary.test.tsx

key-decisions:
  - "The Average RIR row compares with the baseline session's value (UI-SPEC assumption #4), shown as 'was {v}' only when the baseline has a countable set"
  - "bodyweightMissing reuses bodyweightOnOrBefore(...).known, so a bodyweight entry dated after the session still counts as known, exactly as on the live volume card"

patterns-established:
  - "Row as role=group with an aria-label and aria-hidden children, no coloured value (D-05)"

requirements-completed: [STAT-06, EXER-04]

coverage:
  - id: D1
    description: "Recap summary card shows the session's average RIR with the baseline session's value, hidden for a warm-up-only session"
    requirement: STAT-06
    verification:
      - kind: automated_ui
        ref: "src/ui/history/recapSummary.test.tsx#Recap average RIR row (06-08)"
        status: pass
      - kind: unit
        ref: "src/domain/recap/sessionRecap.test.ts#average RIR"
        status: pass
    human_judgment: false
  - id: D2
    description: "The recap mean is the same number as the Stats average RIR card's session point"
    requirement: STAT-06
    verification:
      - kind: unit
        ref: "src/domain/stats/avgRir.test.ts#meanRirTenths"
        status: pass
    human_judgment: false
  - id: D3
    description: "Bodyweight note shows under the live volume card's condition, in the order SessionStats, comparison, Average RIR, note, From workout"
    requirement: EXER-04
    verification:
      - kind: unit
        ref: "src/domain/recap/sessionRecap.test.ts#bodyweightMissing"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/recapSummary.test.tsx#Recap bodyweight note (06-08)"
        status: pass
    human_judgment: false

duration: 12min
completed: 2026-12-09
status: complete
---

# Phase 6 Plan 08: Average RIR row and bodyweight note Summary

**The recap summary card now shows the session's mean RIR next to the baseline session's ("Average RIR 1.5, was 1.8") from one `meanRirTenths` shared with the Stats card, plus the bodyweight note under the live volume card's rule.**

## Performance

- **Duration:** 12 min
- **Tasks:** 2 (a tracer and a TDD task)
- **Files modified:** 6

## Accomplishments

- `meanRirTenths(sets)` exported from `avgRir.ts`; the private `countableRirSums` now feeds both it and `sessionMeans`, so the Stats card output is unchanged (every existing avgRir test passes) and recap and Stats cannot drift apart.
- `SessionRecap` gained `meanRirTenths`, `baselineMeanRirTenths` and `bodyweightMissing`; no new input field.
- `RecapSummary` renders an uncoloured `role="group"` Average RIR row (children `aria-hidden`, ' was {v}' `nowrap`), hidden for a warm-up-only session, then the bodyweight note, then `From {workout}`.
- Tests: `meanRirTenths` table (incl. parity with the Stats point), recap fold rows, UI rows for no-baseline-value, warm-up-only, bodyweight note on/off and element order.

## Task Commits

1. **Task 1: tracer, shared mean, fold, row** - `5bad876` (feat)
2. **Task 2: tables and bodyweight note** - `dc6dec2` (test, RED) and `e8505b3` (feat, GREEN)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug in own test] A later-dated bodyweight entry is not "missing"**
- **Found during:** Task 2 (RED run design)
- **Issue:** I first wrote a case expecting `bodyweightMissing` for an entry dated after the session. `bodyweightOnOrBefore` falls back to the earliest entry (known true), and the live card behaves the same.
- **Fix:** The case now asserts `false`, documenting the shared behaviour, instead of diverging from the live card (RESEARCH Pitfall 5).
- **Files modified:** `src/domain/recap/sessionRecap.test.ts`
- **Commit:** `dc6dec2`

**Total deviations:** 1 (test expectation aligned with the live-card rule). **Impact:** none on scope.

## Issues Encountered

None. `npm run check` (biome, tsc, full vitest: 135 files, 1908 tests) passes.

## Known Stubs

None.

## Threat Flags

None. T-06-20 mitigated: `isCountableSet` filter and integer half-RIR sums with `divRound` are the unchanged Phase 5 path.

## Next Phase Readiness

Ready for 06-09 (README screenshots are regenerated there; `docs/screenshots/` untouched here).

## Self-Check: PASSED

- All six modified files exist; commits 5bad876, dc6dec2, e8505b3 are ancestors of HEAD.
