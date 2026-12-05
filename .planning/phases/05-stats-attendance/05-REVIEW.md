---
phase: 05-stats-attendance
reviewed: 2026-12-05T00:00:00Z
depth: standard
files_reviewed: 51
files_reviewed_list:
  - src/app/commands/statsSettings.ts
  - src/db/exerciseHistoryRepo.ts
  - src/db/settingsRepo.ts
  - src/db/statsRepo.ts
  - src/domain/stats/attendance.ts
  - src/domain/stats/avgRir.ts
  - src/domain/stats/e1rmLifts.ts
  - src/domain/stats/e1rmSeries.ts
  - src/domain/stats/exerciseHistory.ts
  - src/domain/stats/hardSets.ts
  - src/domain/stats/muscleGroups.ts
  - src/domain/stats/rounding.ts
  - src/domain/stats/statsBase.ts
  - src/domain/stats/weeklyVolume.ts
  - src/domain/stats/weeks.ts
  - src/platform/backButton.ts
  - src/ui/App.tsx
  - src/ui/components/icons.tsx
  - src/ui/copy/exerciseHistory.ts
  - src/ui/copy/history.ts
  - src/ui/copy/muscleGroups.ts
  - src/ui/copy/settings.ts
  - src/ui/copy/shell.ts
  - src/ui/copy/stats.ts
  - src/ui/history/HistoryExerciseCard.tsx
  - src/ui/hooks/useStats.ts
  - src/ui/hooks/useToday.ts
  - src/ui/screens/ExerciseHistory.tsx
  - src/ui/screens/SessionDetail.tsx
  - src/ui/screens/Settings.tsx
  - src/ui/screens/Stats.tsx
  - src/ui/settings/StatsSettingsSection.tsx
  - src/ui/stats/AttendanceCard.tsx
  - src/ui/stats/AvgRirCard.tsx
  - src/ui/stats/BestSetsCard.tsx
  - src/ui/stats/charts/lineGeometry.ts
  - src/ui/stats/charts/Sparkline.tsx
  - src/ui/stats/charts/TrainingCalendar.tsx
  - src/ui/stats/charts/TrendLine.tsx
  - src/ui/stats/charts/weekBars.ts
  - src/ui/stats/charts/WeekBars.tsx
  - src/ui/stats/E1rmCard.tsx
  - src/ui/stats/ExerciseSessionCard.tsx
  - src/ui/stats/ExerciseTrendCard.tsx
  - src/ui/stats/MuscleGroupCard.tsx
  - src/ui/stats/RangeChips.tsx
  - src/ui/stats/routes.ts
  - src/ui/stats/StatCard.tsx
  - src/ui/stats/StatsSettingSheets.tsx
  - src/ui/stats/useStatsSettings.ts
  - src/ui/stats/viewState.ts
  - src/ui/stats/WeeklyVolumeCard.tsx
findings:
  critical: 0
  warning: 4
  info: 4
  total: 8
  necessity: 0
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-12-05
**Depth:** standard
**Files Reviewed:** 51
**Status:** issues_found

## Summary

I read all 51 files in full: the date and week algebra, every stats fold, both loaders, the two settings commands and readers, and all Stats, exercise history and settings UI.

The numeric core is sound. I traced the following and found no defect:

- **Integer rounding.** Every figure is rounded once, half up, from integers.
- **BigInt mean-of-means in `avgRir`.** The gcd path works, including the `num = 0` case.
- **Stats date and week.** `prepareStats` and `statsToday` always keep the current week equal to `weekStart(deviceToday)`, so the loader's `from` matches the fold's range.
- **Imported data.** Every value that reaches the folds is guarded:
  - `localDate` goes through `isValidYmd`.
  - `rirHalves` is an integer 0..10, enforced by the backup schema at `src/domain/backup/format.ts:68`.
  - The muscle lookup uses `Object.hasOwn`.
  - Settings readers accept only a safe integer in range.

I found no security issue. All rendered text is plain React text and nothing is injected as HTML.

I confirmed the three items you asked about:

- (a) is a real defect: the exercise-history Back heuristic.
- (b) is warranted: rename the file.
- (c) is a real defect, and the same missing-singular bug appears in four more copy strings.

I also found a scroll-restore race on Stats and three minor quality items.

The assumed `useLeave()` location is slightly off. It lives in `src/ui/hooks/useTrackedHashLocation.ts:32`, not `src/platform/inAppHistory.ts`, which holds `leaveRoute` and `inAppDepth`. `SessionDetail.tsx:63` and `WorkoutEditor.tsx:108` already use it.

## Warnings

### WR-01: Exercise history Back uses the `window.history.length > 1` heuristic Phase 4 removed everywhere else

**File:** `src/ui/screens/ExerciseHistory.tsx:33-38`
**Issue:** `Frame.leave()` calls `window.history.back()` whenever `window.history.length > 1`. `src/platform/inAppHistory.ts:4-9` says this value cannot be trusted. It counts every entry in the tab, including pages before the app and forward entries. After a reload or a deep link into `#/exercises/<id>`, the length is usually above 1, so Back leaves the app or goes to the previous site instead of Stats. Phase 4's WR-04 (`3d733d6`) fixed this for `SessionDetail` and `WorkoutEditor` by routing through `useLeave()`. This screen was added later in Phase 5 and missed it. It is also inconsistent with hardware Back, which already uses `backFallback('/exercises/:id') -> '/stats'` (`src/platform/backButton.ts:38`). So the on-screen arrow and the Android Back key disagree on a deep link. `Frame` also still pulls `useLocation` only for this, and `NotFound` keeps its own `useLocation`.
**Fix:**
```tsx
import { useLeave } from '../hooks/useTrackedHashLocation';

function Frame({ title, meta, children }: FrameProps) {
  const leave = useLeave(); // in-app depth > 0 ? history.back() : replace('/stats') via backFallback
  // drop the local leave() and the unused useLocation import/call in Frame
  ...
}
```
`leaveRoute` resolves the fallback through `backFallback(path)`, which already maps `/exercises/:id` to `/stats`. `NotFound` can keep its explicit `navigate('/stats', { replace: true })`.

### WR-02: `weekBars.ts` / `WeekBars.tsx` differ only by case and extension, forcing a `.tsx` import in one place

**File:** `src/ui/stats/charts/weekBars.ts`, `src/ui/stats/charts/WeekBars.tsx`; the workaround is at `src/ui/stats/WeeklyVolumeCard.tsx:8`
**Issue:** A rename is warranted. On a case-insensitive filesystem, extensionless `./WeekBars` resolves to `WeekBars.ts` before `.tsx`, because module resolution tries `.ts` first. That matches `weekBars.ts`, so the import silently binds to the geometry module. Linux CI resolves the same specifier to the component. The code therefore builds on one platform and fails or mis-binds on the other, which is exactly the macOS dev versus CI split this repo has.

The only mitigation is `import { WeekBars } from './charts/WeekBars.tsx'`. It is the single extension-bearing import of an app module in `src` (I grepped the imports). It only type-checks because `tsconfig.json:9` sets `allowImportingTsExtensions`. It is invisible to anyone who writes the natural import. The other chart components do not have this problem: `lineGeometry.ts` sits next to `Sparkline.tsx` and `TrendLine.tsx`.
**Fix:** Rename the geometry module and its test, then restore the extensionless import.
```
git mv src/ui/stats/charts/weekBars.ts       src/ui/stats/charts/weekBarsLayout.ts
git mv src/ui/stats/charts/weekBars.test.ts  src/ui/stats/charts/weekBarsLayout.test.ts
# WeekBars.tsx:           from './weekBarsLayout'
# weekBarsLayout.test.ts: from './weekBarsLayout'
# WeeklyVolumeCard.tsx:   import { WeekBars } from './charts/WeekBars';
```

### WR-03: Missing singular forms in several interpolated strings (one of them the known "1 sessions")

**File:** `src/ui/copy/exerciseHistory.ts:15-16`, `src/ui/copy/stats.ts:73-74`, `src/ui/copy/stats.ts:112-113`, `src/ui/copy/stats.ts:129`, `src/ui/copy/stats.ts:138`
**Issue:** `statsCopy` already has a `sessionCount()` helper and `exerciseHistoryCopy.sessions.count` already pluralises. The sentences below interpolate the count without a singular form, so each reads wrongly at 1. These strings are the accessible names of the charts and figures, so they are what a screen reader announces.
- `exerciseHistoryCopy.e1rm.chartName`: `${n} sessions` gives "1 sessions". This is item (c).
- `statsCopy.avgRir.chartName`: `${n} sessions`. Reachable with one finished session that has a counted set.
- `statsCopy.weeklyVolume.chartName`: `${n} weeks`. The range is clipped to the first session's week, so "1 weeks from the week of X to this week" occurs for a user in their first week.
- `statsCopy.attendance.gapName`: "Longest gap 1 days".
- `statsCopy.attendance.calendarName`: "1 days trained".

Also, with one point, the e1RM name reads "from X to X".
**Fix:** Add one shared plural helper (for example `plural(n, 'session')` in `src/ui/copy/stats.ts`, exported for `exerciseHistory.ts`) and use it in all five strings. For example:
```ts
chartName: (n, firstText, lastText, latestText) =>
  `e1RM per session, ${plural(n, 'session')} ${n === 1 ? `on ${firstText}` : `from ${firstText} to ${lastText}`}, latest ${latestText} kg.`,
gapName: (n) => `Longest gap ${plural(n, 'day')}`,
calendarName: (d) => `Training days, last 12 weeks: ${plural(d, 'day')} trained.`,
```

### WR-04: Stats scroll restore is consumed before the cards exist if the settings query answers after the stats query

**File:** `src/ui/screens/Stats.tsx:33-52` (the gate is at `:74`)
**Issue:** The restore effect fires once, when `answered` first becomes true (`state !== 'loading'`), and then sets `restored.current = true`. The cards only render when `figures !== null && settings !== undefined` (line 74). `settings` comes from a separate live query (`useStatsSettings`), so the two answers are independent. If the stats base arrives first, the page is just the header and chips at that moment. `scroller.scrollTop = readStatsScroll()` is clamped to about 0 and the restore is spent. The cards then appear and the user is at the top. This is the case D-29 exists for: coming back from the exercise page after scrolling down to the attendance card. In practice the tiny settings read usually wins the race, so it will pass tests and fail intermittently on a slow device.
**Fix:** Gate the restore on the body actually being rendered, not on the stats answer alone.
```tsx
const bodyReady = state !== 'loading' && /* the same condition that renders the cards, or the empty/error body */;
useLayoutEffect(() => {
  if (restored.current || !bodyReady) return;
  restored.current = true;
  ...
}, [bodyReady]);
```
`bodyReady` is true when `body !== null`, so compute `body` first and use `body !== null` as the dependency.

## Info

### IN-01: `Attendance.trainedDays` is computed in the fold and never read; the calendar recomputes it

**File:** `src/domain/stats/attendance.ts:26-27,94-97` and `src/ui/stats/charts/TrainingCalendar.tsx:34-37`
**Issue:** The domain exposes `trainedDays` (with a doc comment). The only consumer of that figure, `TrainingCalendar`, ignores it and reduces `weeks` again for the `calendarName` label. Two implementations of the same count can drift. Grep shows `trainedDays` is not read anywhere else outside tests.
**Fix:** Pass `figures.trainedDays` into `TrainingCalendar` as a prop and delete the reduce, or drop the field from `Attendance`.

### IN-02: The RIR axis ceiling (30 tenths) is defined twice

**File:** `src/ui/stats/AvgRirCard.tsx:12` and `src/ui/stats/charts/lineGeometry.ts:89`
**Issue:** `AXIS_TOP_TENTHS` and `RIR_TOP_TENTHS` are the same constant. `AvgRirCard` uses its copy to decide which sessions the chart name lists as "Above 3". `lineGeometry` uses its copy to decide which dots are drawn clipped. If one changes, the name and the drawing disagree.
**Fix:** `export const RIR_TOP_TENTHS` from `lineGeometry.ts` and import it in `AvgRirCard.tsx`.

### IN-03: Average RIR card says "No sessions in this range." when sessions exist but none has a counted set

**File:** `src/ui/stats/AvgRirCard.tsx:30-37`, `src/domain/stats/avgRir.ts:36`
**Issue:** `avgRir` skips a session with no countable set (only warm-ups, or 0-rep imported rows). When every range session is like that, `points` is empty and the card shows `statsCopy.noSessionsInRange`. The Weekly volume card on the same screen may show sessions, so the two cards contradict each other. The e1RM card has its own accurate empty text (`e1rm.empty`).
**Fix:** Add a dedicated line such as `avgRir.empty: 'No working sets with RIR in this range.'` and use it here.

### IN-04: The stats-setting commands pass NaN through `clampWhole` and would store it

**File:** `src/app/commands/statsSettings.ts:16-18`
**Issue:** `clampWhole(NaN, 1, 14)` is `Math.min(14, Math.max(1, NaN))`, which is `NaN`. `putIfChanged` then compares the stored value to `NaN` (never equal) and writes `NaN`. A caller in this repo can only pass stepper values, so this is not reachable today. The effect would be harmless anyway, because `readIntegerInRange` rejects non-integers and the readers fall back to the default. But the command is an exported function whose doc promises "rounded, clamped to 1..14".
**Fix:** `if (!Number.isFinite(request)) return min;` (or return `'failed'`) at the top of `clampWhole`.

---

_Reviewed: 2026-12-05_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
