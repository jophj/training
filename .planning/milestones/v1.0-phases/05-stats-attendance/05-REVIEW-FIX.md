---
phase: 05-stats-attendance
fixed_at: 2026-12-05T05:40:00Z
review_path: .planning/phases/05-stats-attendance/05-REVIEW.md
iteration: 1
findings_in_scope: 8
fixed: 8
skipped: 0
status: all_fixed
---

# Phase 5: Code Review Fix Report

**Fixed at:** 2026-12-05
**Source review:** .planning/phases/05-stats-attendance/05-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 8 (WR-01..WR-04, IN-01..IN-04, as requested by the caller)
- Fixed: 8
- Skipped: 0

**Verification:** run in the main checkout (no worktree, per the caller). `npm run check` (biome, tsc, vitest: 115 files, 1689 passed, 1 skipped) and `npm run build` both pass after the last fix. Each WR test was also run with its source change stashed and failed there.

## Fixed Issues

### WR-01: Exercise history Back uses the `window.history.length > 1` heuristic

**Files modified:** `src/ui/screens/ExerciseHistory.tsx`, `src/ui/stats/exerciseHistoryPage.test.tsx`
**Commit:** 1288f30
**Applied fix:** `Frame` now takes its Back handler from `useLeave()` (`src/ui/hooks/useTrackedHashLocation.ts`), which goes back only when an in-app entry is behind the screen and otherwise replaces to `/stats` through `backFallback`. The local `leave()` and the `useLocation` call in `Frame` are gone; `NotFound` keeps its own. Tests: new case "does not trust window.history.length on a deep link" (length 5, no in-app depth, expects `#/stats` and no `history.back()`), which fails without the fix. The old "goes back when there is history" case now stamps an in-app depth with `stateForNavigation` instead of faking `history.length`.

### WR-02: `weekBars.ts` / `WeekBars.tsx` differ only by case and extension

**Files modified:** `src/ui/stats/charts/weekBars.ts` -> `weekBarsLayout.ts`, `src/ui/stats/charts/weekBars.test.ts` -> `weekBarsLayout.test.ts`, `src/ui/stats/charts/WeekBars.tsx`, `src/ui/stats/WeeklyVolumeCard.tsx`
**Commit:** 5e677d9
**Applied fix:** Renamed with `git mv`, updated the two imports of the geometry module, and restored the extensionless `./charts/WeekBars` import. A grep of `src` finds no remaining import with a `.ts` or `.tsx` extension. Rename only, no new test; the 7 stats test files still pass.

### WR-03: Missing singular forms in interpolated strings

**Files modified:** `src/ui/copy/stats.ts`, `src/ui/copy/exerciseHistory.ts`, `src/ui/copy/plural.test.ts` (new)
**Commit:** 8857437
**Applied fix:** Added an exported `plural(n, unit)` helper in `src/ui/copy/stats.ts` (singular at exactly 1) and used it in all five strings: `exerciseHistoryCopy.e1rm.chartName` (also reads "on X" for one point), `statsCopy.avgRir.chartName`, `statsCopy.weeklyVolume.chartName`, `statsCopy.attendance.gapName` and `calendarName`. The existing hand-rolled singular forms (`sessionCount`, `readoutAvg`, `sessions.count`) now call the same helper. Copy stays `as const`, kg only, no RPE, and the copy catalog test still passes. The new test file fails without the change (5 of 6 cases).

### WR-04: Stats scroll restore consumed before the cards exist

**Files modified:** `src/ui/screens/Stats.tsx`, `src/ui/stats/statsScreen.test.tsx`
**Commit:** 32bd37f
**Applied fix:** The restore effect now sits after `body` is computed and depends on `bodyReady = body !== null`, so it fires once the cards (or the empty or error body) are rendered, not when the stats query alone answers. Test: holds the settings read back through a `loadStatsSettings` mock, records every `scrollTop` write with whether the cards were on screen, and expects exactly one write of 300 with the cards shown. It fails without the fix.

### IN-01: `Attendance.trainedDays` computed but unused; calendar recomputes it

**Files modified:** `src/ui/stats/charts/TrainingCalendar.tsx`, `src/ui/stats/AttendanceCard.tsx`
**Commit:** 63ab535
**Applied fix:** `TrainingCalendar` takes `trainedDays` as a prop (passed from `figures.trainedDays`) and the duplicate reduce is deleted.

### IN-02: RIR axis ceiling defined twice

**Files modified:** `src/ui/stats/charts/lineGeometry.ts`, `src/ui/stats/AvgRirCard.tsx`
**Commit:** 373e983
**Applied fix:** `RIR_TOP_TENTHS` is exported from `lineGeometry.ts` and imported by `AvgRirCard.tsx`; the local `AXIS_TOP_TENTHS` is removed.

### IN-03: Average RIR card says "No sessions in this range." when sessions exist but none has a counted set

**Files modified:** `src/ui/copy/stats.ts`, `src/ui/stats/AvgRirCard.tsx`, `src/ui/stats/trendCards.test.tsx`
**Commit:** 721f4e8
**Applied fix:** Added `statsCopy.avgRir.empty` ("No working sets with RIR in this range.") and used it for the card's empty state. The existing warm-up-only test now asserts the new line and the absence of `noSessionsInRange`.

### IN-04: Stats-setting commands pass NaN through `clampWhole`

**Files modified:** `src/app/commands/statsSettings.ts`, `src/app/commands/statsSettings.test.ts`
**Commit:** b72063a
**Applied fix:** `clampWhole` returns `null` for NaN and both commands return `'failed'` (logged by error name only) without writing, so the doc promise holds. The review offered "return min" or "return 'failed'"; I chose refusing so a bad request never silently stores the minimum. Two new tests fail without the fix.

## Notes

- `statsCopy.attendance.perWeekName` (`${v} sessions per week`) takes a decimal string, so a value of exactly "1" would read "1 sessions per week". It was not among the five reviewed strings and is left unchanged.
- `.planning/state.json` was already modified before this run and was not touched or committed.

---

_Fixed: 2026-12-05_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
