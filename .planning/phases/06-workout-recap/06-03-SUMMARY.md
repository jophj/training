---
phase: 06-workout-recap
plan: 03
subsystem: ui
tags: [dexie, react, chakra, recap, baseline, history]

requires:
  - phase: 06-workout-recap
    provides: "06-01 recap screen, buildSessionRecap, loadSessionRecap, RecapSummary, recapCopy.comparison.*"
provides:
  - "startedBefore: the one as-of ordering for D-06/D-07/D-08"
  - "findBaselineBefore: the as-of session baseline (never the latest session)"
  - "SessionRecap.comparison (baseline | first | none) folded from rounded figures"
  - "RecapComparisonLine: the comparison row linking to the baseline recap"
affects: [06-04, 06-07, 06-08, 06-09]

actuals:
  tokens: 31000
  tasks: 2
  commits: 2
plan_head_before: 6c8b7d075b6e202ee223e188c9df890801902a70
plan_head_after: d48c59b8882ca440687045969936e8736fed751d

tech-stack:
  added: []
  patterns:
    - "One shared startedBefore ordering for every as-of rule of the recap"
    - "findBaseline and findBaselineBefore share a private firstWithWorkingSet walk"

key-files:
  created:
    - src/domain/recap/order.ts
    - src/domain/recap/order.test.ts
    - src/domain/recap/sessionRecap.test.ts
    - src/db/recapRepo.test.ts
    - src/ui/history/RecapComparisonLine.tsx
    - src/ui/history/recapSummary.test.tsx
  modified:
    - src/db/comparisonRepo.ts
    - src/db/comparisonRepo.test.ts
    - src/db/recapRepo.ts
    - src/domain/recap/sessionRecap.ts
    - src/ui/history/RecapSummary.tsx

key-decisions:
  - "Deltas are differences of the rounded displayed values (whole kg, integer sets, integer minutes), so the line never contradicts the figures above it (D-05)"
  - "The baseline is valued with its own date's bodyweight and its exercises' current loadType; a missing bodyweight still compares (matches the live Phase 3 card)"
  - "findBaselineBefore uses inclusive upper bound [labelKey, startedAt] so an equal startedAt with a smaller id is found; startedBefore then filters"

patterns-established:
  - "Recap loaders never call findBaseline or lastTimeFor: they return the latest session and would make old recaps drift (D-06)"
  - "loadSessionRecap stays sequential reads with no explicit Dexie transaction (06-01 PrematureCommitError)"

requirements-completed: [SESS-05]

coverage:
  - id: D1
    description: "Summary card shows '{volume} · {sets} · {minutes} vs {label} · {date}' against the newest earlier finished same-label session with a working set, as a link that opens that recap"
    requirement: "SESS-05"
    verification:
      - kind: automated_ui
        ref: "src/ui/history/recapSummary.test.tsx#compares with the earlier session of the same label and opens its recap"
        status: pass
    human_judgment: false
  - id: D2
    description: "A recap's baseline never changes when a later session is logged (as of the session, D-06); ties ordered by id, warm-up-only, unfinished and self sessions skipped; parity with findBaseline for the newest session"
    verification:
      - kind: unit
        ref: "src/db/comparisonRepo.test.ts#findBaselineBefore"
        status: pass
      - kind: unit
        ref: "src/db/recapRepo.test.ts#compares with the session before it, and an older recap keeps its own baseline when a newer one is logged"
        status: pass
    human_judgment: false
  - id: D3
    description: "First {label} session line for a labelled session with no baseline, nothing for an unlabeled one; deltas from rounded values with U+2212, '0' for no change, never coloured"
    verification:
      - kind: unit
        ref: "src/domain/recap/sessionRecap.test.ts#comparison"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/recapSummary.test.tsx"
        status: pass
    human_judgment: false
  - id: D4
    description: "Comparison line wraps on a 360 dp phone at the largest font with each delta nowrap and the link growing from 48px"
    verification: []
    human_judgment: true
    rationale: "Layout wrap on a real narrow viewport is not asserted by happy-dom; covered by phone checklist item 4.1 in 06-09"

duration: 24min
completed: 2026-12-09
status: complete
---

# Phase 6 Plan 3: Session comparison line Summary

**As-of session baseline (`findBaselineBefore` over a shared `startedBefore` ordering) feeding a neutral, linked comparison line on the recap summary card.**

## Performance

- **Duration:** 24 min
- **Tasks:** 2
- **Files modified:** 11 (6 created, 5 modified)

## Accomplishments
- `startedBefore` is the single "started before" ordering (startedAt, then id) that 06-04 and 06-07 reuse.
- `findBaselineBefore` returns the newest earlier finished same-label session with a working set; a later session never becomes the baseline of an earlier recap. `findBaseline` is unchanged and shares the extracted private `firstWithWorkingSet`.
- `buildSessionRecap` folds `comparison` (`baseline` | `first` | `none`) with deltas computed from rounded values and the baseline valued with its own bodyweight.
- `RecapComparisonLine` renders `+430 kg · +2 sets · −3 min vs Push · 1 Dec` as a 48px-min link to `#/history/{baselineId}`; `RecapSummary` shows it, `First {label} session`, or nothing for an unlabeled session.
- Fold and loader tables (`sessionRecap.test.ts`, `recapRepo.test.ts`) created here with the base rows carried from 06-01.

## Task Commits

1. **Task 1: tracer, ordering, as-of baseline, fold, loader, comparison line** - `4bbfc33` (feat)
2. **Task 2: fold and loader tables with as-of baseline and comparison rows** - `d48c59b` (test)

Task 2 is marked `tdd="true"` but the implementation it exercises landed in Task 1 (the tracer is production code by design), so its tests were written against existing code and passed on first run; there is no separate RED commit.

## Files Created/Modified
- `src/domain/recap/order.ts` - `startedBefore`
- `src/db/comparisonRepo.ts` - `findBaselineBefore`, private `firstWithWorkingSet`, `findBaseline` behaviour unchanged
- `src/domain/recap/sessionRecap.ts` - `RecapComparison`, `baseline` input, `comparison` output
- `src/db/recapRepo.ts` - loads `findBaselineBefore` (sequential, no explicit transaction)
- `src/ui/history/RecapComparisonLine.tsx` - the linked comparison row
- `src/ui/history/RecapSummary.tsx` - renders baseline / first / none
- Tests: `order.test.ts`, `sessionRecap.test.ts`, `recapRepo.test.ts`, `comparisonRepo.test.ts` (findBaselineBefore block), `recapSummary.test.tsx`

## Decisions Made
- Deltas come from rounded values (see key-decisions); verified with the 1,280.49 vs 849.50 kg case (+430).
- The plan's key_link said "inside the loader's read-only transaction"; per the 06-01 note the loader has no explicit transaction, so `findBaselineBefore` is a sequential read like the other loader reads.

## Deviations from Plan

None - plan executed exactly as written (the transaction wording above follows the orchestrator's environment note from 06-01, not a deviation in behaviour).

## Issues Encountered
None. `npm run check` passes (130 files, 1837 tests, 1 pre-existing skip).

## Known Stubs
None.

## Threat Flags
None. No new network, auth or trust-boundary surface; T-06-08 and T-06-09 mitigations (total order, status and self filters, label rendered as React text, link built from the stored id) are in place and table-tested.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- `startedBefore` is ready for the exercise baseline (06-04) and record tags (06-07).
- 06-08 adds average RIR and the bodyweight note from the same `SessionRecapInput`.
- README screenshots are not regenerated here (06-09 owns them).

## Self-Check: PASSED

---
*Phase: 06-workout-recap*
*Completed: 2026-12-09*
