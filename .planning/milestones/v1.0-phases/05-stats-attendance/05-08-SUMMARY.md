---
phase: 05-stats-attendance
plan: 08
subsystem: ui
tags: [e1rm, avg-rir, sparkline, trend-chart, svg, chakra, dexie, vitest]

requires:
  - phase: 05-stats-attendance
    provides: 05-01 StatsBase / StatCard / isCountableSet / divRound / statsCopy; 05-04 Stats screen with range chips and scroll restore; 05-06 sessionTopSet / e1rmSeries / lineGeometry / TrendLine 'e1rm'; 05-03 exerciseHistoryPath and the exercise page
provides:
  - e1rmLifts (per-lift range fold, ordered by sessions, recency, id) and the Estimated 1RM card with 5-row list, Show all toggle and links to each exercise page
  - Sparkline (72 x 28, own min/max) and sparklineLayout
  - avgRir fold (exact per-session tenths, exact-fraction mean of means, previous window) and the Average RIR card
  - rirLayout and the TrendLine 'rir' variant (fixed 0..3 axis, hollow clipped dots, hidden table)
affects: [05-09 MuscleGroupCard slots between E1rmCard and AvgRirCard in Stats.tsx; 05-10 360px e2e checks E1rmRow width]

actuals:
  tokens: 19000
  tasks: 3
  commits: 5

tech-stack:
  added: []
  patterns:
    - "Stats cards take the StatsBase and fold in useMemo; the pure fold lives in src/domain/stats, the card only formats"
    - "TrendLine is a discriminated union on variant; each variant owns its hidden-table headers"
    - "Mean of means summed as exact BigInt fractions so a half tenth always rounds up"

key-files:
  created:
    - src/domain/stats/e1rmLifts.ts
    - src/domain/stats/e1rmLifts.test.ts
    - src/domain/stats/avgRir.ts
    - src/domain/stats/avgRir.test.ts
    - src/ui/stats/charts/Sparkline.tsx
    - src/ui/stats/E1rmCard.tsx
    - src/ui/stats/AvgRirCard.tsx
    - src/ui/stats/trendCards.test.tsx
  modified:
    - src/ui/stats/charts/lineGeometry.ts
    - src/ui/stats/charts/lineGeometry.test.ts
    - src/ui/stats/charts/TrendLine.tsx
    - src/ui/screens/Stats.tsx
    - src/ui/stats/statsScreen.test.tsx

key-decisions:
  - "Headline average RIR sums the per-session means as exact BigInt fractions and rounds once, instead of Math.round over a float sum, so a mean landing on a half tenth is never rounded down by float error"
  - "The Average RIR card keeps its title but drops the '{n} sessions' caption when the range is empty, so it never reads '0 sessions' above 'No sessions in this range.'"
  - "The clipped list in the chart name is closed with a period in the component (statsCopy.avgRir.clipped has no trailing period), so the name ends ' Above 3: {date} 4.0.' as the plan states"
  - "Dates on the RIR axis, name and hidden table use the stats date of the session (a session dated after today reads as today)"
  - "E1rmCard keeps the plan's { base, range } props although the fold reads the range from base; AvgRirCard uses range for its comparison label"

patterns-established:
  - "outsideTables helper in trendCards.test.tsx for figures that the hidden chart tables repeat"
  - "Stats-screen tests that previously asserted a unique string now scope to a card with getByRole('region', { name })"

requirements-completed: [STAT-02, STAT-06]

coverage:
  - id: D1
    description: "Stats lists every lift with an eligible set in the range with latest e1RM, best set, change (or dash with one point) and sparkline, ordered by sessions, recency, id; every row links to the exercise page"
    requirement: "STAT-02"
    verification:
      - kind: unit
        ref: "src/domain/stats/e1rmLifts.test.ts"
        status: pass
      - kind: automated_ui
        ref: "src/ui/stats/trendCards.test.tsx#lists each lift with its latest e1RM, best set and change, and opens its history"
        status: pass
    human_judgment: false
  - id: D2
    description: "e1RM list shows 5 rows, Show all expands in place and reads Show first 5 with focus kept, hidden at 5 lifts or fewer, resets on remount; empty line when no set is eligible"
    requirement: "STAT-02"
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/trendCards.test.tsx#Estimated 1RM card"
        status: pass
    human_judgment: false
  - id: D3
    description: "Average RIR fold: exact per-session tenths, mean of means rounded once, previous window, warm-up-only sessions without a point, same-day and future-dated sessions"
    requirement: "STAT-06"
    verification:
      - kind: unit
        ref: "src/domain/stats/avgRir.test.ts"
        status: pass
      - kind: unit
        ref: "src/ui/stats/charts/lineGeometry.test.ts#rirLayout"
        status: pass
    human_judgment: false
  - id: D4
    description: "Average RIR card: headline, 'avg 12w · was v the 12w before' or 'avg 12w', axis labels, accessible name, hidden table, hollow dot above 3 listed in the name, 26 versus 27 dots, empty line, range switch, card order"
    requirement: "STAT-06"
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/trendCards.test.tsx#Average RIR card"
        status: pass
      - kind: automated_ui
        ref: "src/ui/stats/trendCards.test.tsx#both cards"
        status: pass
    human_judgment: false
  - id: D5
    description: "E1rmRow at 360px with 'best: BW+12.5 × 10 · RIR 0.5' and '107.3' does not overflow; the RIR chart's accessible name stays readable with TalkBack when many points are above 3; sparkline and RIR dot shapes under preserveAspectRatio none look right"
    requirement: "STAT-02"
    verification: []
    human_judgment: true
    rationale: "happy-dom has no layout and no screen reader; only a rendered phone-width screen and TalkBack show overflow, name length and dot shape"

duration: 16min
completed: 2026-12-05
status: complete
plan_head_before: 51587281cc9ede6e67141965daad36dd9978612f
plan_head_after: 3dc25437ce5d34bf51f874872d73785b9e347278
---

# Phase 5 Plan 08: Estimated 1RM per lift and average RIR per session on Stats Summary

**Stats now lists each lift's latest top-set e1RM with best set, change and own-scale sparkline linking to its history, and shows average RIR per session as a mean of per-session means (exact fractions, rounded once) against the previous window on a fixed 0 to 3 RIR chart**

## Performance

- **Duration:** about 16 min
- **Started:** 2026-12-05T03:55Z (approximate)
- **Completed:** 2026-12-05T04:11Z
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files modified:** 13 (8 created, 5 modified)

## Accomplishments

- `e1rmLifts(base)` folds the range sessions per exercise through `e1rmSeries`, so the Stats row, the exercise page and the live card use the same top-set numbers; ordering is sessions with an eligible set, then most recent, then exercise id; best is the highest top set with the earlier point winning ties.
- `E1rmCard` renders rows as links to `#/exercises/{encoded id}` named `Open {name} history` (row text as description), a 72 x 28 `Sparkline` scaled per lift, the best-set line (`BW+` for bodyweight lifts), the change from rounded tenths or a dash with one point, and the Show all / Show first 5 toggle (hidden at 5 lifts or fewer, focus stays on the button, state resets when Stats unmounts).
- `avgRir(base)` produces one point per range session with a countable set (`divRound(10 * sum, 2 * count)`), the headline as the mean of those means and the same figure over the previous window (null when empty or without a point). The headline sums fractions with BigInt so ties round half up exactly.
- `TrendLine` gained the `'rir'` variant (24px axis `3+ / 1.5 / 0`, 96px SVG, grid lines at 0, 1.5 and 3, dots on every point at 26 points or fewer else the latest only, hollow `data-clipped` dots above 3 on the top edge, hidden table `Average RIR by session`); `AvgRirCard` states the clipped values in the chart name.
- Both cards are mounted in `Stats.tsx` after Weekly volume (Estimated 1RM, then Average RIR per session) with a gap for 05-09's muscle card between them.

## Task Commits

1. **Task 1: tracer, per-lift fold, sparkline, E1rmCard, Stats mount** - `d102fdf` (feat)
2. **Task 2 RED: average RIR and geometry tests** - `b2a5e2d` (test)
3. **Task 2 GREEN: avgRir fold and rirLayout** - `656f275` (feat)
4. **Task 3 RED: card, expansion and order tests** - `552a3f3` (test)
5. **Task 3 GREEN: rir TrendLine variant and AvgRirCard** - `3dc2543` (feat)

**Plan metadata:** committed with this SUMMARY (docs).

## Files Created/Modified

- `src/domain/stats/e1rmLifts.ts` - per-lift range fold (STAT-02)
- `src/domain/stats/avgRir.ts` - average RIR fold with exact rounding (STAT-06)
- `src/ui/stats/charts/lineGeometry.ts` - `sparklineLayout`, `rirLayout`, `RIR_HEIGHT`
- `src/ui/stats/charts/Sparkline.tsx` - per-lift sparkline
- `src/ui/stats/charts/TrendLine.tsx` - union props, `'rir'` variant
- `src/ui/stats/E1rmCard.tsx` - card, file-local `E1rmRow`, toggle
- `src/ui/stats/AvgRirCard.tsx` - card
- `src/ui/screens/Stats.tsx` - both cards mounted
- `src/ui/stats/trendCards.test.tsx`, `e1rmLifts.test.ts`, `avgRir.test.ts`, `lineGeometry.test.ts` - new tests (13 UI cases, 9 + 14 domain cases, 11 new geometry cases)
- `src/ui/stats/statsScreen.test.tsx` - two assertions scoped to the Weekly volume card

## Decisions Made

See `key-decisions` above. The most consequential is the exact-fraction headline rounding; a float sum was the plan's formula and gives the same answer except at exact half tenths.

## TDD Gate Compliance

- Task 2: RED `b2a5e2d` (test), GREEN `656f275` (feat). The RED commit carries inert `avgRir` and `rirLayout` placeholders so the tests fail on their assertions instead of an unresolved import; 17 of 40 tests failed (12 avgRir, 5 rirLayout), each on an expected-versus-actual assertion. The `e1rmLifts` and `sparklineLayout` cases passed at RED because the tracer task already implemented them; they are characterization tests, not RED evidence. The `gsd_run check tdd-red-evidence` classifier was not run (the plan is `type: execute`, the evidence directory is outside the worktree-safe paths used here); semantic assessment: the failing tests named the planned behaviour (tenths 12, headline 15, previous null, day placement, cy 1 / 95, latest flag) and failed because the placeholders returned empty values.
- Task 3: RED `552a3f3` (test), GREEN `3dc2543` (feat). 8 of 13 tests failed at RED, all on the missing Average RIR card (element not found); the e1RM list and expansion cases passed at RED because the tracer task had built that behaviour.
- No REFACTOR commit.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Existing Stats screen tests asserted strings that are now rendered more than once**
- **Found during:** Task 1 (dash) and Task 3 (empty-range line)
- **Issue:** `statsScreen.test.tsx` used `getByText('—')` and `getByText('No sessions in this range.')`; the new e1RM row (single-session dash) and Average RIR card (empty range line) render the same text, so the queries matched several elements.
- **Fix:** Scoped both assertions to the Weekly volume card with `within(getByRole('region', { name: 'Weekly volume' }))`, which also keeps them valid when 05-09 adds a muscle card.
- **Files modified:** `src/ui/stats/statsScreen.test.tsx`
- **Verification:** `npm run check` green
- **Committed in:** `d102fdf`, `3dc2543`

### Notes

- The plan-commit ledger file under the shared git directory could not be written from the worktree sandbox, so `commits:` was measured as `git rev-list --count 51587281cc9ede6e67141965daad36dd9978612f..HEAD` (5) using the dispatch base SHA directly.
- `statsCopy.avgRir.clipped` has no trailing period; the component appends it (see key-decisions). 05-01's copy file was not edited.

---

**Total deviations:** 1 auto-fixed (1 bug in existing tests)
**Impact on plan:** None on scope; two existing assertions made unambiguous.

## Issues Encountered

- `E1rmCard` ignores its `range` prop (the range comes from `base`); kept for the binding interface 05-09 expects.
- No Playwright spec was added or touched by this plan; none was run.

## Phone-only checks for 05-MANUAL-TESTS.md

- 360px: an E1rmRow with `best: BW+12.5 × 10 · RIR 0.5` and value `107.3` stays inside the 288px row, name column ellipsises (also covered by the 05-10 360px e2e).
- TalkBack: the Average RIR chart name reads sensibly when several sessions are above RIR 3 (the list grows with each clipped point; the hidden table carries every value).
- Visual: sparkline line and latest dot, and the RIR trend dots, are round (not stretched) under `preserveAspectRatio="none"`; hollow dots above 3 sit on the top edge.

## Known Stubs

None.

## Threat Flags

None. No new endpoints, auth paths or storage; exercise names reach aria labels as text (T-05-17 accepted, T-05-18 mitigated by the 5-row default).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 05-09 inserts `MuscleGroupCard` between `<E1rmCard>` and `<AvgRirCard>` in `Stats.tsx`; its empty-range line will add a third `No sessions in this range.`, so any test that asserts the line must scope to a card (the Weekly volume assertion already does).
- `E1rmLift`, `AvgRirPoint`, `AvgRir`, `sparklineLayout`, `rirLayout`, `Sparkline`, `E1rmCard` and `AvgRirCard` match the interfaces block of the plan.

## Self-Check: PASSED

- Files exist: `src/domain/stats/e1rmLifts.ts`, `avgRir.ts`, `src/ui/stats/E1rmCard.tsx`, `AvgRirCard.tsx`, `charts/Sparkline.tsx`, `trendCards.test.tsx` (verified).
- Commits `d102fdf`, `b2a5e2d`, `656f275`, `552a3f3`, `3dc2543` are ancestors of HEAD.
- `npm run check` (biome, tsc, 110 test files, 1594 tests) and `npm run build` exit 0; acceptance greps: e1rmLifts 1, `e1rmSeries(` 1, Sparkline 1, `exerciseHistoryPath(` 1, E1rmCard in Stats 2, avgRir 1, isCountableSet 2, rirLayout 1, AvgRirCard in Stats 2, `'rir'` in TrendLine 3; trendCards 13 tests, avgRir 14 tests.

---
*Phase: 05-stats-attendance*
*Completed: 2026-12-05*
