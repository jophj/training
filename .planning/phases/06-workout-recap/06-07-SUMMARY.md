---
phase: 06-workout-recap
plan: 07
subsystem: ui
tags: [recap, record-tags, e1rm, vitest, chakra]

requires:
  - phase: 06-workout-recap
    provides: "06-04 exerciseAsOf with earlier views and an empty tags map; 06-01 RecapSetRow and recap copy"
  - phase: 05-stats
    provides: "exerciseTrend, exerciseBests, sessionTopSet"
provides:
  - "improves(): the single strict predicate for record tags (A1/A2)"
  - "ExerciseAsOf.tags filled as of the session (D-08, D-09)"
  - "RecordTag neutral outlined chip and the RecapSetRow tags prop"
affects: [06-09, 06-06]

actuals:
  tokens: 28000
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Record tags derive only from earlier-session views, so later sessions never change a recap"
    - "One strictness predicate (improves) owns the tie rule"

key-files:
  created:
    - src/ui/history/RecordTag.tsx
  modified:
    - src/domain/recap/exerciseAsOf.ts
    - src/domain/recap/exerciseAsOf.test.ts
    - src/ui/history/RecapSetRow.tsx
    - src/ui/history/RecapExerciseCard.tsx
    - src/ui/history/recapExercise.test.tsx

key-decisions:
  - "Strict improvement over a non-null earlier best is the only tag rule, kept in improves() (user-locked, 06-UI-SPEC #16)"
  - "The in-session heaviest uses improves() too, so the lower set index keeps a tie"

patterns-established:
  - "Tags are aria-hidden chips on a second grid line; the row's accessible name carries the tag suffix"

requirements-completed: [HIST-03, STAT-02]

coverage:
  - id: D1
    description: "A set holding the exercise's best e1RM or heaviest working set as of its session carries a neutral outlined tag; one set can carry both, bestE1rm first"
    requirement: "STAT-02"
    verification:
      - kind: unit
        ref: "src/domain/recap/exerciseAsOf.test.ts#record tags"
        status: pass
      - kind: integration
        ref: "src/ui/history/recapExercise.test.tsx#tags the set holding a record as of its session, and no set the first time (D-04, D-09)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Tags are strict (ties, warm-up-only history, warm-ups and 0-rep sets get none), stable over later sessions, absent the first time, and agree with the Stats trend best for the newest session"
    requirement: "HIST-03"
    verification:
      - kind: unit
        ref: "src/domain/recap/exerciseAsOf.test.ts#improves and record tags (stability, parity)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Chip look is neutral (outlined, muted, no accent or fill) and wraps on a second line"
    verification: []
    human_judgment: true
    rationale: "Visual neutrality and wrapping at 360px need a look; Playwright backstop is in 06-06"

duration: 8min
completed: 2026-12-09
status: complete
---

# Phase 6 Plan 07: Record tags Summary

**Strict, as-of-session 'Best e1RM' and 'Heaviest set' tags on recap sets, from one `improves` predicate over the earlier Phase 5 views, rendered as neutral outlined chips**

## Performance

- **Duration:** about 8 min
- **Started:** 2026-12-09T16:20:00Z
- **Completed:** 2026-12-09T16:28:00Z
- **Tasks:** 2
- **Files modified:** 6 (1 created)

## Accomplishments
- `improves(current, earlier)` is false against a null earlier best and a strict lexicographic greater-than otherwise; it is the only place the tie rule lives.
- `exerciseAsOf` fills `tags` from the earlier views only: best e1RM via `exerciseTrend(...).best` and `sessionTopSet`, heaviest via `exerciseBests(...).heaviest` against the first countable set with the highest `[load, reps]`. No earlier view means no tags.
- `RecordTag` (outlined, `fg.muted`, `border.emphasized`, no accent), `RecapSetRow` second grid line with aria-hidden chips and the ', best e1RM' / ', heaviest set' suffix on the row name, and the card passes `asOf.tags.get(set.id)`.
- Table tests: truth table of `improves`, first time, warm-up-only history, tie, in-session tie, heaviest by reps, no eligible set, both-tag order, split tags, warm-up and 0-rep sets, stability over a later session, beaten-later, and Phase 5 parity. A mutation of `improves` (final `return false` to `true`) fails 6 tests.

## Task Commits

1. **Task 1: tracer, predicate, tags, chip, row, card** - `aaa2d13` (feat)
2. **Task 2: record tag tables with Phase 5 parity** - `6f1b2bf` (test)

**Plan metadata:** committed with this SUMMARY (docs).

## Files Created/Modified
- `src/domain/recap/exerciseAsOf.ts` - `improves`, `recordTags`, filled `tags`
- `src/ui/history/RecordTag.tsx` - neutral outlined chip
- `src/ui/history/RecapSetRow.tsx` - `tags` prop, accessible-name suffix, chip line
- `src/ui/history/RecapExerciseCard.tsx` - passes tags to rows
- `src/domain/recap/exerciseAsOf.test.ts` - `improves` and `record tags` tables
- `src/ui/history/recapExercise.test.tsx` - tagged, first-time, heaviest-only and chip-order rows

## Decisions Made
- The in-session heaviest also goes through `improves` (replace only on a strict gain) so the lower index keeps a tie without a second comparison rule.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Stale 06-04 test "has no record tags yet"**
- **Found during:** Task 1
- **Issue:** The 06-04 domain test asserted an empty tags map, which the filled tags legitimately break.
- **Fix:** Replaced it with a tagged-set assertion in Task 1, then superseded by the Task 2 tables.
- **Files modified:** src/domain/recap/exerciseAsOf.test.ts
- **Committed in:** aaa2d13

**2. TDD ordering note (not a rule deviation):** the plan's tracer task implements the full tag logic, so Task 2's tests were green on first run. Their strength was checked with a temporary mutation of `improves` (6 failures), then reverted.

---

**Total deviations:** 1 auto-fixed (Rule 1)
**Impact on plan:** None on scope.

## Issues Encountered
None. A first UI test run failed only on my own expected accessible name (it reads '85 kg', not '85').

## Known Stubs
None.

## Threat Flags
None. T-06-18 and T-06-19 mitigated as planned: only Phase 3/5 functions compute, one predicate, earlier-views-only.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Tags are ready for the 06-06 Playwright wrap check at 360px and the 06-09 screenshots (not regenerated here, by plan).
- `npm run check` exits 0 (1912 tests pass, 1 skipped); `exerciseHistory.ts` and `e1rmSeries.ts` untouched.

## Self-Check: PASSED

- `src/ui/history/RecordTag.tsx` exists; commits `aaa2d13` and `6f1b2bf` are on the branch; plan-level acceptance greps and `npm run check` passed.

---
*Phase: 06-workout-recap*
*Completed: 2026-12-09*
