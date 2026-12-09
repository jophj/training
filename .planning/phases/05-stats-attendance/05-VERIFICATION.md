---
phase: 05-stats-attendance
verified: 2026-12-09T23:30:00Z
status: passed
score: 5/5 roadmap success criteria verified (all 9 requirement IDs satisfied; 0 failed; 2 warnings and 9 info open in review)
covered_files:
  - ".planning/phases/05-stats-attendance/05-01-PLAN.md"
  - ".planning/phases/05-stats-attendance/05-01-SUMMARY.md"
  - ".planning/phases/05-stats-attendance/05-02-PLAN.md"
  - ".planning/phases/05-stats-attendance/05-02-SUMMARY.md"
  - ".planning/phases/05-stats-attendance/05-03-PLAN.md"
  - ".planning/phases/05-stats-attendance/05-03-SUMMARY.md"
  - ".planning/phases/05-stats-attendance/05-04-PLAN.md"
  - ".planning/phases/05-stats-attendance/05-04-SUMMARY.md"
  - ".planning/phases/05-stats-attendance/05-05-PLAN.md"
  - ".planning/phases/05-stats-attendance/05-05-SUMMARY.md"
  - ".planning/phases/05-stats-attendance/05-06-PLAN.md"
  - ".planning/phases/05-stats-attendance/05-06-SUMMARY.md"
  - ".planning/phases/05-stats-attendance/05-07-PLAN.md"
  - ".planning/phases/05-stats-attendance/05-07-SUMMARY.md"
  - ".planning/phases/05-stats-attendance/05-08-PLAN.md"
  - ".planning/phases/05-stats-attendance/05-08-SUMMARY.md"
  - ".planning/phases/05-stats-attendance/05-09-PLAN.md"
  - ".planning/phases/05-stats-attendance/05-09-SUMMARY.md"
  - ".planning/phases/05-stats-attendance/05-10-PLAN.md"
  - ".planning/phases/05-stats-attendance/05-10-SUMMARY.md"
  - "e2e/exercise-history.spec.ts"
  - "e2e/stats.spec.ts"
  - "src/app/commands/statsSettings.ts"
  - "src/db/exerciseHistoryRepo.ts"
  - "src/db/settingsRepo.ts"
  - "src/db/statsRepo.ts"
  - "src/domain/stats/attendance.ts"
  - "src/domain/stats/avgRir.ts"
  - "src/domain/stats/e1rm.ts"
  - "src/domain/stats/e1rmLifts.ts"
  - "src/domain/stats/exerciseHistory.ts"
  - "src/domain/stats/hardSets.ts"
  - "src/domain/stats/statsBase.ts"
  - "src/domain/stats/weeklyVolume.ts"
  - "src/domain/stats/weeks.ts"
  - "src/ui/copy/exerciseHistory.ts"
  - "src/ui/copy/stats.ts"
  - "src/ui/screens/ExerciseHistory.tsx"
  - "src/ui/screens/Stats.tsx"
covered_digest: "v4:sha256:e79f1e6076c7e7e2b3b6b11d4cb96bef50c7b7fb9cd8bd7d327d084043e612e9"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 5/5
  gaps_closed: []
  gaps_remaining: []
  regressions: []
  human_items_resolved: "All eight human_verification items of the 2026-12-05 report are recorded as pass in 05-UAT.md (status complete, 8/8, updated 2026-12-07). Caveat: 05-UAT.md marks every one 'user-asserted (all remaining items assumed pass by user on 2026-12-07, not individually observed)'. The caller instructed that they be treated as resolved; they are, but they carry that provenance."
advisory:
  - finding: "WR-01 (05-REVIEW.md, disposition open): bodyweight is still plumbed as a dated entry list (StatsInput.bodyweights and ExerciseHistoryInput.bodyweights stay Bodyweight[], every session runs bodyweightOnOrBefore) although Settings now holds one value"
    category: other
    reason: "Leftover generality after the quick task that made bodyweight one Settings value. Read in statsRepo.ts, exerciseHistoryRepo.ts, comparisonRepo.ts:91 and bodyweight.ts:36-66: the figures are correct (the single 'setting' entry at measuredAt 0 resolves for every session). It costs a sort, a formatter lookup and a try/catch per session and decides nothing. It does not defeat any phase truth."
    evidence_status: "code read; unit suites green"
  - finding: "WR-02 (05-REVIEW.md, disposition open): ExerciseSessionCard links to a session with encodeURIComponent(session.id) but SessionDetail reads the id back unescaped"
    category: other
    reason: "Only an imported backup can hold an id with a reserved character (app ids are ULIDs), and the result is the 'session no longer exists' state on that one link. No success criterion depends on it."
    evidence_status: "review finding, cited from 05-REVIEW.md; not reproduced"
---

# Phase 5: Stats & Attendance Verification Report

**Phase Goal:** User sees neutral, technical stats derived from logged sets (weekly volume, e1RM per lift, hard sets and volume per muscle group, average RIR, attendance against a weekly target) and a per-exercise history
**Verified:** 2026-12-09T23:30:00Z
**Status:** passed
**Re-verification:** Yes. The 2026-12-05 report went stale: later work (Phase 06 recap, quick tasks that made bodyweight one Settings value and removed the rest settings, and `Session.durationSeconds`) changed `e2e/exercise-history.spec.ts`, `e2e/stats.spec.ts`, `src/db/exerciseHistoryRepo.ts`, `src/db/settingsRepo.ts`, `src/db/statsRepo.ts` and `src/domain/stats/avgRir.ts`. Every truth below was judged against the code as it is now.

All five roadmap success criteria hold in the current code and under the current unit suite. The eight phone checks of the previous report are recorded pass in 05-UAT.md as user-asserted. No gaps and no blockers. Two review warnings stay open and are advisory only.

## What changed since the previous report

| File | Change (commit) | Effect on a Phase 5 truth |
|------|-----------------|---------------------------|
| `src/db/statsRepo.ts`, `src/db/exerciseHistoryRepo.ts` | Bodyweights now come from `loadBodyweights(database)`, which wraps the one Settings value as zero or one entry (9fe1ed2) | None. Bodyweight-load e1RM and volume still resolve a bodyweight for every session; "not set" shows when the setting is empty. Warning WR-01 (leftover list plumbing). |
| `src/db/settingsRepo.ts` | Rest settings removed (1b60625); `bodyweightCentikg` reader added (9fe1ed2). `StatsSettings`, defaults 3 and 6, and range-validated readers are intact | None. Target 1..14 default 3, threshold 0..10 half-RIR default 6 (RIR 3), junk values fall back to default. |
| `src/domain/stats/avgRir.ts` | Exported `meanRirTenths` shared with the recap (5bad876) | None. `sessionMeans` still gives one point per session over countable sets (warm-ups and 0-rep sets out), and `meanOfMeansTenths` rounds half up once with BigInt fractions. Review IN-01 notes the formula is duplicated, not wrong. |
| `e2e/stats.spec.ts`, `e2e/exercise-history.spec.ts` | Migrated to the recap flow (b6c3258) | Spec files only. Playwright was not re-run this round (see Spot-Checks). |

## Goal Achievement

### Observable Truths

| # | Truth (ROADMAP success criterion) | Status | Evidence |
|---|-----------------------------------|--------|----------|
| 1 | Weekly volume over 4w / 12w / 6m / 1y, this week's change against the range average (partial current week excluded), and weekly volume per muscle group | VERIFIED | `weeks.ts` defines the four ranges and `resolveRange` builds `completeWeeks` without the current week; `weeklyVolume.ts` averages only complete weeks; `hardSets.ts` `muscleFigures` gives per-group volume. `Stats.tsx:70-78` renders `WeeklyVolumeCard` and `MuscleGroupCard` from the live base. Unit suites `weeklyVolume.test.ts`, `weeks.test.ts`, `hardSets.test.ts` and the card tests pass in this run's targeted vitest (28 files, 581 tests). |
| 2 | e1RM per lift (Epley on reps + RIR; r=1 gives the weight; sets above 10 effective reps and warm-ups excluded) with best set, change and trend, and a per-exercise history with every past set, best sets and e1RM trend | VERIFIED | `e1rm.ts:14-27` read: `e1rmEligible` = not warm-up, reps >= 1, `2*reps + rirHalves <= 20`; `e1rmTenths` returns the load at r=1, else `load*(60+twice)/60` in integers. `E1rmCard` is rendered at `Stats.tsx:75` and links to `/exercises/:exerciseId`; the route is registered at `src/ui/App.tsx:70` (`ExerciseHistory`). `exerciseHistoryRepo.ts` read in full: one `[exerciseId+loggedAt]` range read, finished sessions only, sets in set order, bodyweights from the Settings value. `exerciseHistoryPage.test.tsx` and `exerciseHistory.test.ts` pass. |
| 3 | Hard sets per week per muscle group, average RIR per session as a trend, and changing the hard-set RIR threshold (default 3) updates the hard-set counts | VERIFIED | `settingsRepo.ts` read: `HARD_SET_MAX_RIR_HALVES_DEFAULT = 6`, validated reader. `MuscleGroupCard` takes `settings` and recomputes via `muscleFigures(base, settings.hardSetMaxRirHalves)`. `avgRir.ts` read in full (one point per session, countable sets only); `AvgRirCard.tsx:25` folds it from the base. `settingsCards.test.tsx`, `trendCards.test.tsx`, `avgRir.test.ts` pass. |
| 4 | Average sessions per week, weeks at target, longest gap (including the open gap), 12-week training-day calendar, current week against a configurable target; every finished session counts | VERIFIED | `attendance.ts` unchanged since the previous report; `AttendanceCard` rendered at `Stats.tsx:78` with `settings`. Only `status === 'finished'` and validly dated sessions enter (`statsRepo.ts:9-11`). `attendance.test.ts` passes. Target 1..14, default 3, read by `readWeeklySessionTarget`. |
| 5 | Weeks follow the frozen local date at session start (midnight, DST, ISO week 53), zero weeks show as zero, and editing or deleting a past session updates every stat | VERIFIED | Week algebra is on `localDate` strings and UTC day numbers (`weeks.ts`, `isValidYmd` used by `statsRepo.ts`); `loadStatsInput` runs in one read transaction over `sessions`, `sets`, `exercises` and `settings`, and `useStats` re-reads it through `useLiveQuery`, so History edits and deletes flow through. `weeks.test.ts` covers DST, week 53 and a session crossing midnight; passes. |

**Score:** 5/5 truths verified (0 present, behavior-unverified). No truth is a state-transition or cleanup invariant that lacked a test; the live-update path is covered by `statsScreen.test.tsx` and the e2e spec (not re-run, see below).

### Requirements Coverage

Every ID in the phase requirement list appears in at least one PLAN `requirements:` field (05-01 STAT-01; 05-02 STAT-04, STAT-08; 05-03 HIST-03; 05-04 and 05-05 STAT-01; 05-06 HIST-03, STAT-02; 05-07 HIST-03; 05-08 STAT-02, STAT-06; 05-09 STAT-03, 04, 05, 07, 08; 05-10 all nine) and in REQUIREMENTS.md (checked `[x]`, traceability "Phase 5 / Complete", lines 156-164). No orphaned Phase 5 IDs.

| Requirement | Source Plan(s) | Status | Evidence |
|-------------|----------------|--------|----------|
| STAT-01 | 05-01, 05-04, 05-05, 05-10 | SATISFIED | Truth 1 |
| STAT-02 | 05-06, 05-08, 05-10 | SATISFIED | Truth 2 |
| STAT-03 | 05-09, 05-10 | SATISFIED | Truth 3, `hardSets.ts` |
| STAT-04 | 05-02, 05-09, 05-10 | SATISFIED | `settingsRepo.ts` threshold reader, `statsSettings.ts`, `settingsCards.test.tsx` |
| STAT-05 | 05-09, 05-10 | SATISFIED | `muscleFigures` volume, `MuscleGroupCard` |
| STAT-06 | 05-08, 05-10 | SATISFIED | `avgRir.ts`, `AvgRirCard` |
| STAT-07 | 05-09, 05-10 | SATISFIED | Truth 4 |
| STAT-08 | 05-02, 05-09, 05-10 | SATISFIED | `readWeeklySessionTarget`, `statsSettings.ts`, attendance fold |
| HIST-03 | 05-03, 05-06, 05-07, 05-10 | SATISFIED | Truth 2, `ExerciseHistory.tsx`, `exerciseHistoryRepo.ts` |

### Required Artifacts and Key Links

| Artifact / Link | Status | Details |
|-----------------|--------|---------|
| `src/domain/stats/*` folds with co-located tests | VERIFIED | All present; targeted suite passes |
| `src/db/statsRepo.ts`, `src/db/exerciseHistoryRepo.ts` | VERIFIED | Read-only Dexie transactions with real queries; bodyweight from the Settings value through `loadBodyweights` |
| `Stats.tsx` -> `WeeklyVolumeCard`, `E1rmCard`, `MuscleGroupCard`, `AvgRirCard`, `AttendanceCard` | WIRED | `Stats.tsx:70-78` |
| `E1rmCard` -> `/exercises/:exerciseId` -> `ExerciseHistory` | WIRED | `src/ui/App.tsx:70`, `ui/stats/routes.ts`, `E1rmCard.tsx`, `SessionDetail.tsx` menu link |
| Stats settings -> `settings` rows -> cards | WIRED | `loadStatsSettings` and the validated readers in `settingsRepo.ts`; plain settings rows travel in backups |

Data-flow (Level 4): every card value traces to `loadStatsInput` or `loadExerciseHistory` Dexie reads; no hardcoded or empty props. FLOWING.

### Behavioral Spot-Checks and Test Runs

| Check | Command | Result | Status |
|-------|---------|--------|--------|
| Phase 5 unit and component suites | `npx vitest run src/domain/stats src/db/statsRepo src/db/exerciseHistoryRepo src/db/settingsRepo src/ui/stats src/ui/screens/Stats src/ui/screens/ExerciseHistory src/ui/copy src/app/commands/statsSettings` (this run) | 28 files, 581 tests passed | PASS |
| Types | `npx tsc --noEmit` (orchestrator, 2026-12-09) | exit 0 | PASS |
| Full unit suite | `npx vitest run` (orchestrator, 2026-12-09) | 135 files, 1931 tests passed on the second full run. First run had 2 load-related 5000 ms timeouts in `startFlow.test.tsx` and one other file; `startFlow` passes alone 13/13. | PASS (with note) |
| Browser e2e | not run this round | `e2e/stats.spec.ts` and `e2e/exercise-history.spec.ts` were edited by the recap migration (b6c3258) and were not re-executed | NOT RUN |

The unrun e2e is not counted as a gap: the unit and component suites cover each truth, and the e2e files only changed to follow the recap flow. It is the one piece of automated evidence from the previous report (24 passed on 2026-12-05) that is now stale.

### Probe Execution

No probes declared by the phase plans. SKIPPED.

### Tone Check (no motivational copy, kg only, RIR never RPE)

- `grep -iE "RPE"` over `src/ui/copy/stats.ts`, `exerciseHistory.ts`, `src/ui/stats` and `src/domain/stats`: no match.
- No TBD, FIXME, XXX, TODO or HACK in the phase's domain, repo, UI, copy or e2e files (grep returned nothing).
- The copy guard `src/ui/copy/copy.test.ts` is part of the passing targeted run.

### Anti-Patterns Found

None blocking. No debt markers, no empty implementations flowing to the UI.

### Review, Security and UI Gates (this run)

- 05-SECURITY.md: 23 threats, 0 open.
- 05-UI-REVIEW.md: 18/24, no blockers.
- 05-REVIEW.md: 0 critical, 2 warnings, 9 info (dispositions in 05-REVIEW-DISPOSITION.md, all `open`). WR-01 and WR-02 are in the Advisory block of the frontmatter. Neither defeats a truth: WR-01 changes no output, WR-02 affects one link for imported ids only. IN-01 to IN-09 are hygiene (duplicated mean-RIR formula, single-key `saveSetting`, loader validity mismatch, accessible-name hygiene, scroll selection, a stale header comment, test-only issues, fragile e2e waits, a doubled regex). None read as a phase truth failure; IN-03 (the exercise-history loader accepts finished sessions without validating `localDate`, the Stats loader does) is worth a glance if an imported file with a bad date ever shows on an exercise page.

### Deferred Items

None.

### Human Verification Required

None open. The eight items of the previous report (touch scrubbing and chart shapes, TalkBack, 1y load time, midnight and resume rollover, hardware Back and force stop, settings persistence and backup contents, width and font scale, tone on live data) are recorded `pass` in 05-UAT.md (8 of 8, status complete). Those results are user-asserted, not individually observed: 05-UAT.md marks each "user-asserted (all remaining items assumed pass by user on 2026-12-07, not individually observed)". The caller asked that they be treated as resolved, and they are, but they carry that provenance. This report does not claim any on-device behavior was observed.

No new device-only behavior was found that 05-UAT.md does not already cover. The post-verification changes (bodyweight as one setting, rest settings removal, recap) are exercised by unit suites, and the on-screen Stats cards they touch are the ones the UAT items already cover.

### Gaps Summary

No gaps. All five roadmap success criteria hold in the current code, all nine requirement IDs are covered and satisfied, the Phase 5 unit suites re-ran green, and the orchestrator's type check, full vitest run, security audit and UI review agree.

Two follow-ups worth a decision outside this phase: WR-01 (collapse the bodyweight entry list to a single optional value, which also removes the per-session formatter work) and WR-02 (drop `encodeURIComponent` on the session link, or decode on read), plus a Playwright run of the two Phase 5 specs before the next release candidate since they changed after their last execution.

---

_Verified: 2026-12-09T23:30:00Z_
_Verifier: Claude (gsd-verifier)_
