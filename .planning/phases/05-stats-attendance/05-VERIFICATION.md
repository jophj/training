---
phase: 05-stats-attendance
verified: 2026-12-05T06:10:00Z
status: human_needed
score: 5/5 must-haves verified
covered_files:
  - .planning/phases/05-stats-attendance/05-01-PLAN.md
  - .planning/phases/05-stats-attendance/05-01-SUMMARY.md
  - .planning/phases/05-stats-attendance/05-02-PLAN.md
  - .planning/phases/05-stats-attendance/05-02-SUMMARY.md
  - .planning/phases/05-stats-attendance/05-03-PLAN.md
  - .planning/phases/05-stats-attendance/05-03-SUMMARY.md
  - .planning/phases/05-stats-attendance/05-04-PLAN.md
  - .planning/phases/05-stats-attendance/05-04-SUMMARY.md
  - .planning/phases/05-stats-attendance/05-05-PLAN.md
  - .planning/phases/05-stats-attendance/05-05-SUMMARY.md
  - .planning/phases/05-stats-attendance/05-06-PLAN.md
  - .planning/phases/05-stats-attendance/05-06-SUMMARY.md
  - .planning/phases/05-stats-attendance/05-07-PLAN.md
  - .planning/phases/05-stats-attendance/05-07-SUMMARY.md
  - .planning/phases/05-stats-attendance/05-08-PLAN.md
  - .planning/phases/05-stats-attendance/05-08-SUMMARY.md
  - .planning/phases/05-stats-attendance/05-09-PLAN.md
  - .planning/phases/05-stats-attendance/05-09-SUMMARY.md
  - .planning/phases/05-stats-attendance/05-10-PLAN.md
  - .planning/phases/05-stats-attendance/05-10-SUMMARY.md
  - e2e/exercise-history.spec.ts
  - e2e/stats.spec.ts
  - src/app/commands/statsSettings.ts
  - src/db/exerciseHistoryRepo.ts
  - src/db/settingsRepo.ts
  - src/db/statsRepo.ts
  - src/domain/stats/attendance.ts
  - src/domain/stats/avgRir.ts
  - src/domain/stats/e1rm.ts
  - src/domain/stats/e1rmLifts.ts
  - src/domain/stats/exerciseHistory.ts
  - src/domain/stats/hardSets.ts
  - src/domain/stats/statsBase.ts
  - src/domain/stats/weeklyVolume.ts
  - src/domain/stats/weeks.ts
  - src/ui/copy/exerciseHistory.ts
  - src/ui/copy/stats.ts
  - src/ui/screens/ExerciseHistory.tsx
  - src/ui/screens/Stats.tsx
covered_digest: "v4:sha256:5c5709d7cfd292c19e1110b68839491188c0d8a4b5267ce539d2d0b6274a6979"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "05-MANUAL-TESTS 1.1 and 1.2: scrub the weekly bars at 12w and 1y with one thumb (vertical swipe must still scroll); check sparkline, RIR chart and trend chart shapes"
    expected: "Selected week and readout follow the finger, last bar reads 'This week so far', dots are round, axis labels align"
    why_human: "Touch scrubbing next to vertical scroll and rendered geometry need the real phone; a browser cannot show them"
  - test: "05-MANUAL-TESTS 2.1 and 2.2: TalkBack through Stats (range radio group, chart names, Select week slider, muscle rows, attendance figures, saved-setting announcement spoken once, long RIR chart name)"
    expected: "Every chart and group reads its name once and in order"
    why_human: "Screen reader output cannot be asserted from the codebase or Playwright"
  - test: "05-MANUAL-TESTS 3.1: 1y range with about 150 sessions, timed in chrome://inspect"
    expected: "Figures appear within about 1 second of tapping 1y (decision item if slower, D-19)"
    why_human: "Real device load time on the OnePlus 7 Pro with a year of data"
  - test: "05-MANUAL-TESTS 4.1 and 4.2: leave Stats open across local midnight; resume the app on a new day"
    expected: "Current week, 'this week' axis label and the calendar today outline move to the new day without a reload"
    why_human: "Real midnight rollover and Android resume (useToday appStateChange path) cannot be exercised without the native app and clock changes"
  - test: "05-MANUAL-TESTS 5.1 to 5.3: hardware Back on the sheets, exercise page (from Stats and from History), and after a force stop on Stats and on an exercise page"
    expected: "Sheets close without saving; exercise page returns to Stats or session detail; cold-started exercise page lands on Stats; the app stays open"
    why_human: "Android hardware Back and force stop need the Capacitor app on the phone"
  - test: "05-MANUAL-TESTS 6.1 to 6.4: settings survive a force stop, appear in the rolling backup file, range resets to 12w, scroll restores after a tab round trip"
    expected: "Target 4 and threshold RIR 3.5 persist and are in the backup file (weeklySessionTarget, hardSetMaxRirHalves = 7); range back to 12w after force stop"
    why_human: "Force stop and the on-device backup folder need the phone"
  - test: "05-MANUAL-TESTS 7.1 and 7.2: largest system font at 360 dp; one-handed reach of rows and buttons"
    expected: "No overlap, clipping or sideways scroll; 48 px targets comfortable"
    why_human: "Real font scaling and thumb reach; the 360 px Playwright backstop covers width only"
  - test: "05-MANUAL-TESTS 8.1: reach the weekly target and set a new best e1RM, then read Stats and the exercise page"
    expected: "Numbers change only; no wording, colour, icon or badge celebrates"
    why_human: "Final tone judgment by the owner on live data (the automated copy guard passes)"
---

# Phase 5: Stats & Attendance Verification Report

**Phase Goal:** User sees neutral, technical stats derived from logged sets (weekly volume, e1RM per lift, hard sets and volume per muscle group, average RIR, attendance against a weekly target) and a per-exercise history
**Verified:** 2026-12-05T06:10:00Z
**Status:** human_needed
**Re-verification:** No, initial verification

All five roadmap success criteria hold in the code and under automated test. The only open items are the phone-only checks in 05-MANUAL-TESTS.md, which a browser cannot prove. There are no gaps and no blockers. Phase 2's 02-12 and Phase 3's 03-11 (native plugin installs) are pending human approval and are not Phase 5 gaps.

## Goal Achievement

### Observable Truths

| # | Truth (ROADMAP success criterion) | Status | Evidence |
|---|-----------------------------------|--------|----------|
| 1 | Weekly volume over 4w / 12w / 6m / 1y, this week's change against the range average (partial current week excluded), and weekly volume per muscle group | VERIFIED | `src/domain/stats/weeks.ts:105` `RANGE_WEEKS` = 4/12/26/52; `resolveRange` builds `completeWeeks` without the current week. `weeklyVolume.ts:30-52` averages only `range.completeWeeks` and returns `changePct` from rounded figures; zero weeks seeded in `centiByWeek`. `hardSets.ts` `muscleFigures` gives per-group weekly volume (`volumeKg`) over complete weeks. Wired: `Stats.tsx` renders `WeeklyVolumeCard` (bars, change line) and `MuscleGroupCard` (Volume segment) from `useStats`. e2e `stats.spec.ts` "import a 9-week history" and "4w range" pass. |
| 2 | e1RM per lift (Epley on reps + RIR; r=1 gives the weight; sets above 10 effective reps and warm-ups excluded) with best set, change and trend, and a per-exercise history with every past set, best sets and e1RM trend | VERIFIED | `e1rm.ts:14-27` `e1rmEligible` excludes warm-ups, 0 reps and `2*reps+rirHalves > 20`; `e1rmTenths` returns the load when r=1, else load*(60+2r)/60 in integers. `e1rm.test.ts` pins 82.5 kg x 8 RIR 1 = 107.3 and 100 kg x 1 RIR 0 = 100.0. `e1rmLifts.ts` gives best, first, latest per lift; `E1rmCard` shows best set, change vs first, sparkline, and links to `/exercises/:id`. `exerciseHistoryRepo.ts` reads every finished set of the exercise via `[exerciseId+loggedAt]`; `ExerciseHistory.tsx` renders `ExerciseTrendCard`, `BestSetsCard`, all sessions with paging. Route registered in `App.tsx:67`; History exercise menu links to it (`SessionDetail.tsx:266`). e2e `exercise-history.spec.ts` (2 tests) pass. |
| 3 | Hard sets per week per muscle group, average RIR per session as a trend, and changing the hard-set RIR threshold (default 3) updates the hard-set counts | VERIFIED | `hardSets.ts` `isHardSet` = countable working set with `rirHalves <= max`; default `HARD_SET_MAX_RIR_HALVES_DEFAULT = 6` (RIR 3) in `settingsRepo.ts:76`. `MuscleGroupCard` calls `muscleFigures(base, settings.hardSetMaxRirHalves)` in `useMemo`, so a saved threshold recomputes in memory; `StatsSettingSheets.tsx` writes via `setHardSetThreshold` and requests a backup on 'saved'. `avgRir.ts` gives one point per session (warm-ups and 0-rep sets out), shown by `AvgRirCard` with `TrendLine`. e2e "the threshold ... update the figures at once" passes. |
| 4 | Average sessions per week, weeks at target, longest gap (including the open gap), 12-week training-day calendar, current week against a configurable target; every finished session counts | VERIFIED | `attendance.ts`: `perWeekTenths` and `atTarget` over complete weeks; `longestGap` starts from the newest date before the range and ends with `gapDays(last, today)` (open gap); `calendar` is always 12 weeks; every finished session counted, two on one day counted twice (tests at `attendance.test.ts:68,182`); active sessions never in the loader (`status === 'finished'` filter in `statsRepo.ts`). Target 1..14, default 3, stored via `setWeeklySessionTarget` (NaN refused, `statsSettings.ts`). `AttendanceCard` renders all figures, `TrainingCalendar` and the target button. e2e "two sessions logged on one day" and "target from Settings" pass. |
| 5 | Weeks follow the frozen local date at session start (midnight, DST, ISO week 53), zero weeks show as zero, and editing or deleting a past session updates every stat | VERIFIED | Week algebra is on UTC day numbers from `session.localDate` strings (`weeks.ts` header, `dayNumber`/`weekStart`), never local Date getters. Tests in `weeks.test.ts` cover DST (`:71`), 52-week 1y across W53 (`:148`), and a Sunday 23:50 session whose sets run past midnight (`:234`). Dense weeks keep empty weeks at 0 (`denseWeeks`, `centiByWeek` init). `useStats` uses `useLiveQuery` over `loadStatsInput`, and `useToday` re-reads at midnight, on visibility and on native resume. e2e "editing a set and deleting a session in History change Stats and the exercise page" passes. |

**Score:** 5/5 truths verified (0 present, behavior-unverified). The on-device midnight and resume paths are also routed to human verification below as device-only evidence, not as unverified truths: the domain behavior is covered by tests.

### Requirements Coverage

Every ID in the phase requirement list appears in at least one PLAN `requirements:` field and in REQUIREMENTS.md (checked `[x]`, traceability "Phase 5 / Complete"). No orphaned Phase 5 IDs.

| Requirement | Source Plan(s) | Description | Status | Evidence |
|-------------|----------------|-------------|--------|----------|
| STAT-01 | 05-01, 05-04, 05-05, 05-10 | Weekly volume 4w/12w/6m/1y, change vs range average, partial week excluded | SATISFIED | Truth 1 |
| STAT-02 | 05-06, 05-08, 05-10 | e1RM per lift, Epley on reps + RIR, best, change, trend | SATISFIED | Truth 2 |
| STAT-03 | 05-09, 05-10 | Hard sets per week per muscle group | SATISFIED | Truth 3, `hardSets.ts` |
| STAT-04 | 05-02, 05-09, 05-10 | Configurable hard-set RIR threshold (default 3) | SATISFIED | `settingsRepo.ts`, `statsSettings.ts`, `ThresholdSheet`, e2e threshold test |
| STAT-05 | 05-09, 05-10 | Weekly volume per muscle group | SATISFIED | `muscleFigures` `volumeKg`, `MuscleGroupCard` Volume segment |
| STAT-06 | 05-08, 05-10 | Average RIR per session as a trend | SATISFIED | `avgRir.ts`, `AvgRirCard`, `TrendLine` |
| STAT-07 | 05-09, 05-10 | Attendance figures, 12-week calendar, this week vs target | SATISFIED | `attendance.ts`, `AttendanceCard`, `TrainingCalendar` |
| STAT-08 | 05-02, 05-09, 05-10 | Configurable weekly target; every finished session counts | SATISFIED | `setWeeklySessionTarget`, `TargetSheet`, `StatsSettingsSection` in Settings, attendance fold |
| HIST-03 | 05-03, 05-06, 05-07, 05-10 | Per-exercise history: every past set, best sets, e1RM trend | SATISFIED | Truth 2, `ExerciseHistory.tsx` |

### Required Artifacts and Key Links

| Artifact / Link | Status | Details |
|-----------------|--------|---------|
| `src/domain/stats/*` (weeks, statsBase, weeklyVolume, e1rm, e1rmLifts, e1rmSeries, hardSets, muscleGroups, avgRir, attendance, exerciseHistory) | VERIFIED | Substantive pure folds with co-located tests; not stubs |
| `src/db/statsRepo.ts`, `src/db/exerciseHistoryRepo.ts` | VERIFIED | Read-only Dexie transactions; real queries, no static returns |
| `src/ui/hooks/useStats.ts` -> `loadStatsInput` -> `prepareStats` -> cards | WIRED | `useLiveQuery` -> `useMemo` fold -> `Stats.tsx` cards |
| `Stats.tsx` -> `WeeklyVolumeCard`, `E1rmCard`, `MuscleGroupCard`, `AvgRirCard`, `AttendanceCard` | WIRED | All five rendered from the live base and settings |
| `E1rmCard` row -> `#/exercises/:exerciseId` -> `ExerciseHistory` | WIRED | `exerciseHistoryPath`, route in `App.tsx:67`, History menu link `SessionDetail.tsx:266` |
| `StatsSettingSheets` -> `setWeeklySessionTarget` / `setHardSetThreshold` -> `settings` rows -> `useStatsSettings` -> cards; `requestBackup('settings-change')` | WIRED | Settings travel in export and rolling backup as plain settings rows (`serialize.ts:144`) |
| `useToday` -> `useStats` | WIRED | Midnight timer, visibilitychange and native `appStateChange` |

Data-flow (Level 4): every card value traces to `loadStatsInput` or `loadExerciseHistory` Dexie reads; no hardcoded or empty props at call sites. Status FLOWING.

### Behavioral Spot-Checks and Test Runs

| Check | Command | Result | Status |
|-------|---------|--------|--------|
| Lint, types, unit tests | `npm run check` | biome clean (338 files), tsc clean, 115 files, 1691 passed, 1 skipped | PASS |
| Build (includes copy guard) | `npm run build` | exit 0, PWA generated; run again after e2e so dist/ is the normal build | PASS |
| Browser e2e | `E2E_PORT=4177 npm run test:e2e` (port 4177 free beforehand) | 24 passed (1.8m), including 6 stats.spec and 2 exercise-history.spec tests | PASS |
| Epley hand check | `e1rm.test.ts`: 8250 centikg x 8 reps RIR 1 -> 1073 tenths | 82.5 x (1 + 9/30) = 107.25 -> 107.3 | PASS |

### Probe Execution

No probes declared by the phase plans. SKIPPED.

### Tone Check (no motivational copy)

- `src/ui/copy/stats.ts`, `exerciseHistory.ts`, `muscleGroups.ts`, `settings.ts` read in full or grepped: no exclamation marks, emoji, praise, streak, badge, record or personal-best wording. The only matches are the header comments that forbid them.
- The copy guard (`src/ui/copy/copy.test.ts`) globs every `src/ui/copy/*.ts` and scans `src/**/*.tsx` attribute literals; it passes and runs inside `npm run build`.
- Delta figures render in `fg` whatever the sign; the e1RM row, the weekly target (`3 of 3`) and the best set change only as numbers (see doc comments in `WeeklyVolumeCard`, `E1rmCard`, `AttendanceCard`). Units are kg and RIR only; no RPE in Stats copy.
- Visual tone (colour, highlight) on live data is item 8.1 below.

### Review Findings

05-REVIEW.md listed 0 critical findings and 8 warnings/info items; 05-REVIEW-FIX.md reports all 8 fixed (WR-01..04, IN-01..04) with commits 1288f30 through b72063a, all present in `git log`. The changes are in the tree and covered by the passing check run. One note from the fix report is addressed by commit d85f1c5 (`perWeekName` singular for a whole 1).

### Anti-Patterns Found

None. No TBD, FIXME, XXX, TODO or HACK in the phase's source, copy or e2e files. No empty implementations flowing to the UI.

### Advisory (non-blocking)

- The e2e Stats card reads compare rendered text against figures computed by the same domain functions (for example `weeklyVolume(base)`), so those assertions alone are circular. The independence comes from the hand-computed expectations in the domain unit tests (`e1rm.test.ts`, `weeklyVolume.test.ts`, `attendance.test.ts`, `weeks.test.ts`), which pass. Not a gap.
- The roadmap marks Phase 5 `Mode: mvp`, but the goal is not written as an "As a ..., I want ..., so that ..." user story. Verification used the standard goal-backward method against the roadmap success criteria. If strict MVP verification is wanted, the goal needs rewriting with `/gsd-mvp-phase 5`.
- `statsCopy.attendance.perWeekName` and similar strings read correctly at 1; no remaining plural defect found.
- Hard sets and volume per muscle group are shown as a weekly average over the range's complete weeks with a comparison to the previous window, not as one figure per calendar week. This matches the plan decisions (D-05) and the requirement wording "per week".

### Human Verification Required

All items are in `.planning/phases/05-stats-attendance/05-MANUAL-TESTS.md` (status: pending, OnePlus 7 Pro, release build installed over the Phase 4 build, export first, never uninstall):

1. **Touch scrubbing and chart shapes (1.1, 1.2).** Scrub the weekly bars at 12w and 1y; a vertical swipe must still scroll. Why human: thumb gestures and real rendering.
2. **TalkBack (2.1, 2.2).** Chart names, range radio group, Select week slider, announcements spoken once. Why human: screen reader output.
3. **Load time with a year of data (3.1).** About 150 sessions, 1y within about 1 second. Why human: device performance, D-19 decision if slower.
4. **Time rolling over (4.1, 4.2).** Stats open across midnight; resume on a new day. Why human: real clock and Android resume.
5. **Back button (5.1 to 5.3).** Sheets, exercise page, cold start. Why human: hardware Back and force stop.
6. **Settings survive (6.1 to 6.4).** Target, threshold, 12w reset, scroll restore, backup file contents. Why human: force stop and the on-device backup folder.
7. **Width and font scale (7.1, 7.2).** Largest system font at 360 dp, one-handed reach. Why human: real device metrics.
8. **Tone (8.1).** Reach the target, set a new best, confirm nothing celebrates. Why human: final owner judgment on live data.

### Gaps Summary

No gaps. Goal achieved in code and under automated test; phase status is `human_needed` solely because the phone-only checklist is still pending, which the manual-tests file itself says is not a blocker for the phase.

---

_Verified: 2026-12-05T06:10:00Z_
_Verifier: Claude (gsd-verifier)_
