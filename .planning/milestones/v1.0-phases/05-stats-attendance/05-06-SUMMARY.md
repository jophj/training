---
phase: 05-stats-attendance
plan: 06
subsystem: ui
tags: [e1rm, epley, trend-chart, svg, chakra, dexie, vitest]

requires:
  - phase: 03-logging
    provides: e1rmEligible / e1rmTenths / topE1rmTenths / formatTenths / formatDeltaTenths, exerciseFigures (live card)
  - phase: 05-stats-attendance
    provides: 05-01 StatCard, isCountableSet, formatSetText; 05-03 exerciseSessions, ExerciseHistory page, exerciseHistoryCopy.e1rm / .best
provides:
  - sessionTopSet and e1rmSeries (per-session top-set e1RM, agrees with the live card by construction)
  - exerciseTrend and exerciseBests (latest, first, best e1RM, heaviest set, best session volume)
  - paddedDomain and trendLayout (line geometry on a 300 x 120 viewBox) and TrendLine ('e1rm' variant)
  - ExerciseTrendCard and BestSetsCard rendered above the session list on the exercise page
affects: [05-08 Stats e1RM card (reuses sessionTopSet / e1rmSeries; adds the 'rir' variant to TrendLine and lineGeometry)]

actuals:
  tokens: 12000
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "e1RM series built only from Phase 3 e1rmEligible/e1rmTenths; strict > keeps the earlier set/session on ties"
    - "Chart = Chakra chakra('svg'/'path'/'circle') on a fixed viewBox, geometry in a pure module, role=img name plus a sibling VisuallyHidden table"

key-files:
  created:
    - src/domain/stats/e1rmSeries.ts
    - src/domain/stats/e1rmSeries.test.ts
    - src/ui/stats/charts/lineGeometry.ts
    - src/ui/stats/charts/lineGeometry.test.ts
    - src/ui/stats/charts/TrendLine.tsx
    - src/ui/stats/ExerciseTrendCard.tsx
    - src/ui/stats/BestSetsCard.tsx
  modified:
    - src/domain/stats/exerciseHistory.ts
    - src/domain/stats/exerciseHistory.test.ts
    - src/ui/screens/ExerciseHistory.tsx
    - src/ui/stats/exerciseHistoryPage.test.tsx

key-decisions:
  - "Sessions whose localDate is not a real calendar date are left out of e1rmSeries (an imported file can hold anything; dayNumber would give NaN on the time axis), the same rule statsRepo applies"
  - "Heaviest set row shows the set as its value and the date as its detail (UI-SPEC: '{set}' + '{date}'); only Best e1RM uses '{set} · {date}'"
  - "BestSetsCard renders nothing when no row qualifies (exercise with only warm-ups) rather than an empty titled card"
  - "Compare e1RM, delta, best and latest as integer tenths; display only through formatTenths / formatDeltaTenths"

patterns-established:
  - "compareChronological(a, b) in e1rmSeries.ts is the chronological session order (localDate, startedAt, id) for stats folds"
  - "TrendLine takes already-formatted tableRows and derives the x labels from their first and last dateText"

requirements-completed: [HIST-03, STAT-02]

coverage:
  - id: D1
    description: "Exercise page shows an Estimated 1RM card: latest session top-set e1RM, change since the first session (or '1 session'), 120px trend chart with y-axis min/max, first/latest date labels, info line"
    requirement: "STAT-02"
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/exerciseHistoryPage.test.tsx#shows the latest e1RM, the change since the first session and the heaviest set"
        status: pass
      - kind: automated_ui
        ref: "src/ui/stats/exerciseHistoryPage.test.tsx#reads 1 session in place of the change line and draws one dot"
        status: pass
    human_judgment: false
  - id: D2
    description: "Series point equals topE1rmTenths and the live card's exerciseFigures top-set e1RM for the same sets and bodyweight; ties keep the earlier set and session"
    requirement: "STAT-02"
    verification:
      - kind: unit
        ref: "src/domain/stats/e1rmSeries.test.ts#equals the live card top-set e1RM of every session (external|bodyweight)"
        status: pass
      - kind: unit
        ref: "src/domain/stats/exerciseHistory.test.ts#keeps the earlier session when two sessions share the best e1RM"
        status: pass
    human_judgment: false
  - id: D3
    description: "Best sets card: Best e1RM, Heaviest set (effective load, ties more reps then earlier, BW+ for bodyweight lifts), Best session volume (ties earlier); no highlight on a new best"
    requirement: "HIST-03"
    verification:
      - kind: unit
        ref: "src/domain/stats/exerciseHistory.test.ts#exerciseBests"
        status: pass
      - kind: automated_ui
        ref: "src/ui/stats/exerciseHistoryPage.test.tsx#reads a bodyweight lift as BW+load in the heaviest set"
        status: pass
    human_judgment: false
  - id: D4
    description: "Empty and partial states: no eligible set keeps title and caption with one line, 20 points draw 20 dots, 30 draw only the latest, chart name and hidden table, live edit and session deletion"
    requirement: "STAT-02"
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/exerciseHistoryPage.test.tsx#e1RM trend and best sets"
        status: pass
      - kind: unit
        ref: "src/ui/stats/charts/lineGeometry.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Visual quality of the trend chart at phone widths (dot shape under preserveAspectRatio none, axis label alignment, 360px wrapping of best-set detail)"
    requirement: "STAT-02"
    verification: []
    human_judgment: true
    rationale: "happy-dom has no layout; only a rendered screen shows stretch, alignment and wrapping"

duration: 17min
completed: 2026-12-05
status: complete
plan_head_before: a06611da532a9722764b1e2a9d4a2ee3ec6aa286
plan_head_after: 17ff9637b1dfeebe7fdd1415fe6164725a0891c0
---

# Phase 5 Plan 06: Exercise e1RM trend and best sets Summary

**Per-session top-set e1RM series (Phase 3 Epley functions, strict-greater ties) drawn as a 120px SVG trend with latest/change headline, plus a Best sets card (best e1RM, heaviest set with BW+ loads, best session volume) on the exercise history page**

## Performance

- **Duration:** 17 min
- **Started:** 2026-12-05T04:44:00Z (approx.)
- **Completed:** 2026-12-05T05:01:00Z (approx.)
- **Tasks:** 3
- **Files modified:** 11 (7 created, 4 modified)

## Accomplishments

- `sessionTopSet` / `e1rmSeries`: one point per finished session with an eligible set, computed only through `e1rmEligible` / `e1rmTenths`, with a conformance test against `topE1rmTenths` and the live card's `exerciseFigures` (external and bodyweight, six mixed sessions), so the exercise page and the live card cannot disagree.
- `exerciseTrend` / `exerciseBests` with the fixed tie rules (equal e1RM keeps the earlier set and the earlier session; heaviest set ties by more reps then earlier; best volume ties earlier; both null when only warm-ups exist).
- `paddedDomain` / `trendLayout` (300 x 120 viewBox, 10% padding, +/-1 kg flat) and `TrendLine` ('e1rm'): y-axis column with max/min, 2px `fg` line, dots on every point up to 26 else only the latest, first/latest date labels, `role="img"` name and a sibling visually hidden table.
- `ExerciseTrendCard` (headline, change since first or '1 session', empty line when no eligible set, info line) and `BestSetsCard`, wired into `ExerciseHistory.tsx` above the sessions block via `useMemo`.

## Task Commits

1. **Task 1: tracer, e1RM trend and best sets end to end** - `3e14abb` (feat)
2. **Task 2: top set, series, best sets and geometry rules** - `b051a3c` (test)
3. **Task 3: trend card and best sets states** - `17ff963` (test; also makes the empty-line reference literal `exerciseHistoryCopy.e1rm.empty` for the acceptance grep)

**Plan metadata:** the docs commit that adds this SUMMARY follows `17ff963`.

## TDD Gate Compliance

Tasks 2 and 3 are `tdd="true"`, but Task 1 is a `type="tracer"` that the plan requires to implement the same modules end to end first. The tests of Tasks 2 and 3 therefore passed on arrival, and a true RED (test failing on the planned assertion before any implementation) was not possible without under-implementing a production-quality tracer. Compensating evidence, recorded as a deviation:

- RED substitute (mutation check): I temporarily broke the implementation (`>` to `>=` in `sessionTopSet`, `>` to `>=` on reps in `exerciseBests`, flat padding 10 to 5 in `paddedDomain`) and the Task 2 tests failed on the planned assertions (4 failures: lower-index tie, earlier-set tie, more-reps tie, flat domain). For Task 3 I set `TREND_DOT_LIMIT` to 10 and forced the Best e1RM row: the 20-dot case and the no-eligible-set case failed. All mutations were reverted before the commits (verified: `git status` clean apart from the intended files, suites green).
- Commit order is feat (tracer) then test, so there is no `test` commit before the `feat` commit for plan 05-06; the gate check `test(05-06)` precedes `feat(05-06)` does not hold. Advisory only.

## Files Created/Modified

- `src/domain/stats/e1rmSeries.ts` - `TopSet`, `sessionTopSet`, `E1rmPoint`, `e1rmSeries`, `compareChronological`
- `src/domain/stats/exerciseHistory.ts` - adds `exerciseTrend` / `ExerciseTrend`, `exerciseBests` / `ExerciseBests`
- `src/ui/stats/charts/lineGeometry.ts` - `paddedDomain`, `trendLayout`, size and dot-limit constants
- `src/ui/stats/charts/TrendLine.tsx` - 'e1rm' line chart with axis column, hidden table and date labels
- `src/ui/stats/ExerciseTrendCard.tsx`, `src/ui/stats/BestSetsCard.tsx` - the two cards
- `src/ui/screens/ExerciseHistory.tsx` - memoised views/trend/bests; renders both cards above Sessions
- Tests: `e1rmSeries.test.ts`, `lineGeometry.test.ts`, `exerciseHistory.test.ts` (extended), `exerciseHistoryPage.test.tsx` (extended to 25 cases)

## Decisions Made

See `key-decisions` above. In short: invalid-date sessions are skipped in the series; Heaviest set value is the set and the detail is the date (per UI-SPEC); the Best sets card is omitted when nothing qualifies; all comparison on integer tenths.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Skip sessions with an invalid localDate in e1rmSeries**
- **Found during:** Task 1 (series design)
- **Issue:** `loadExerciseHistory` does not filter sessions by date validity (only `statsRepo` does); an imported session with a non-date `localDate` would make `dayNumber` return NaN and corrupt the chart x positions and path.
- **Fix:** `e1rmSeries` skips sessions whose `localDate` fails `isValidYmd`; covered by a Task 2 test.
- **Files modified:** `src/domain/stats/e1rmSeries.ts`, `src/domain/stats/e1rmSeries.test.ts`
- **Committed in:** `3e14abb`, `b051a3c`

**2. [Process] TDD RED not achievable after the tracer** - see "TDD Gate Compliance" above (mutation checks used as the substitute).

---

**Total deviations:** 1 auto-fixed (1 Rule 2), 1 process note
**Impact on plan:** The Rule 2 change only widens what the series ignores (never-valid data); no scope creep.

## Issues Encountered

- Test fixture arithmetic: the first session's top set in the 05-03 fixture is the RIR 2 set (more effective reps give the higher e1RM), so the first-session e1RM is `e1rmTenths(8000, 8, 4)`; the initial assertion used the RIR 1 set and was corrected in the test, not the code.
- The hidden table repeats each value, so page tests scope queries to the card and match the headline by element type.

## Known Stubs

None.

## Threat Flags

None. T-05-14 is mitigated as planned: `e1rmEligible` caps effective reps at 10 and drops warm-ups and 0-rep sets, e1RM stays integer tenths, and `paddedDomain` / `trendLayout` never divide by a zero span (tests cover flat, single and same-day inputs). No new packages, endpoints or storage.

## Phone-only checks (for 05-MANUAL-TESTS.md)

- Trend chart at 360px: line and dots look right with `preserveAspectRatio="none"` (dots are circles of r 3 in a viewBox that stretches horizontally, so they may read as slight ellipses), y-axis column labels line up with the plot top and bottom, first/latest date labels sit under the plot start and end.
- Best sets rows wrap cleanly at 360px (e.g. `BW+12.5 × 10 · RIR 0.5 · Mon 30 Nov 2025`).
- Screen reader: the chart is announced by its name and the hidden table is reachable (TalkBack).

## Known nit

`exerciseHistoryCopy.e1rm.chartName` has no singular form, so a one-session chart is named "e1RM per session, 1 sessions from X to X, latest V kg." The copy file belongs to 05-03 and is outside this plan's files; fix in a later copy pass (singular via the existing `sessions.count` shape).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 05-08 can import `sessionTopSet`, `e1rmSeries`, `compareChronological`, and extend `TrendLine.tsx` / `lineGeometry.ts` with the 'rir' variant (`TrendLineProps.variant` is currently the literal `'e1rm'`, and the hidden table headers come from `exerciseHistoryCopy.e1rm`; the 'rir' variant needs its own header strings).
- Verification run in the worktree: `npm run check` (biome, tsc, 101 files / 1436 tests) and `npm run build` pass. No e2e spec was added or touched by this plan, so no Playwright run was needed.

---
*Phase: 05-stats-attendance*
*Completed: 2026-12-05*

## Self-Check: PASSED

- Created files exist: e1rmSeries.ts, e1rmSeries.test.ts, lineGeometry.ts, lineGeometry.test.ts, TrendLine.tsx, ExerciseTrendCard.tsx, BestSetsCard.tsx (verified below by `[ -f ]`).
- Commits `3e14abb`, `b051a3c`, `17ff963` are ancestors of HEAD.
