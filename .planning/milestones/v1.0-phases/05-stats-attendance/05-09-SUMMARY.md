---
phase: 05-stats-attendance
plan: 09
subsystem: ui
tags: [stats, hard-sets, attendance, calendar, chakra, dexie-live-query]

requires:
  - phase: 05-stats-attendance
    provides: "05-01 StatsBase and week math, 05-02 TargetSheet / ThresholdSheet / useStatsSettings, 05-03 muscle groups, 05-04 view store, 05-08 Stats card list"
provides:
  - "muscleFigures / isHardSet: weekly hard sets and volume per muscle group with previous-window comparison"
  - "attendance: sessions per week, weeks at target, longest gap (open gap included), 12-week calendar, this week count"
  - "MuscleGroupCard, AttendanceCard, TrainingCalendar mounted on Stats in the final card order"
affects: [05-10 360px e2e and manual tests, phase verification]

actuals:
  tokens: 18000
  tasks: 3
  commits: 5
plan_head_before: 488338d1d5c7f65f8dbc7c3bc98270fcffb95f63
plan_head_after: 3c6ccaa41fe4657f700c4b7e66d769c6896584a1

tech-stack:
  added: []
  patterns:
    - "Settings stay a separate live query (useStatsSettings); cards fold in memory from base + settings, so a settings write never re-runs loadStatsInput"
    - "Chart-like widgets are a role=img grid with a sibling VisuallyHidden table (as WeekBars)"

key-files:
  created:
    - src/domain/stats/hardSets.ts
    - src/domain/stats/hardSets.test.ts
    - src/domain/stats/attendance.ts
    - src/domain/stats/attendance.test.ts
    - src/ui/stats/MuscleGroupCard.tsx
    - src/ui/stats/AttendanceCard.tsx
    - src/ui/stats/charts/TrainingCalendar.tsx
    - src/ui/stats/settingsCards.test.tsx
  modified:
    - src/ui/screens/Stats.tsx
    - src/ui/stats/statsScreen.test.tsx

key-decisions:
  - "A future-dated finished session is counted via its 05-01 stats date: it joins the current week, fills today's cell, closes the open gap at 0 and never adds a row or a gap"
  - "muscleFigures.hasComparison is true only when the previous window has weeks AND at least one session in them, so a window with weeks but no session shows no delta column"
  - "TrainingCalendar row labels use the year of the display today (year suffix only for weeks of another year), so a calendar crossing New Year stays unambiguous"

patterns-established:
  - "Stats cards receive (base, range, settings) and wait for settings to load before the card block renders"

requirements-completed: [STAT-03, STAT-04, STAT-05, STAT-07, STAT-08]

coverage:
  - id: D1
    description: "Hard sets per week per muscle group: threshold boundaries, group mapping (Other only when non-zero), averages over complete weeks, previous-window delta"
    requirement: STAT-03
    verification:
      - kind: unit
        ref: "src/domain/stats/hardSets.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Weekly volume per muscle group with Volume segment, kg caption, whole-kg values, percent delta and dash when the previous value is 0"
    requirement: STAT-05
    verification:
      - kind: unit
        ref: "src/domain/stats/hardSets.test.ts#averages the weekly volume"
        status: pass
      - kind: automated_ui
        ref: "src/ui/stats/settingsCards.test.tsx#Per muscle group card"
        status: pass
    human_judgment: false
  - id: D3
    description: "Changing the hard-set threshold from the muscle card recomputes counts and the button text at once"
    requirement: STAT-04
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/settingsCards.test.tsx#changes the hard-set threshold from the card and the counts follow at once"
        status: pass
    human_judgment: false
  - id: D4
    description: "Attendance figures: sessions per week, weeks at target, longest gap with the open gap, this week count, future-dated sessions counted"
    requirement: STAT-07
    verification:
      - kind: unit
        ref: "src/domain/stats/attendance.test.ts"
        status: pass
      - kind: automated_ui
        ref: "src/ui/stats/settingsCards.test.tsx#Attendance card"
        status: pass
    human_judgment: false
  - id: D5
    description: "12-week training calendar with states, today outline, row labels, accessible name and hidden data table"
    requirement: STAT-07
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/settingsCards.test.tsx#draws 12 week rows of 7 cells with state, today, row labels and a data table"
        status: pass
    human_judgment: false
  - id: D6
    description: "Weekly target changed from the legend updates 'This week n of target' and weeks at target at once, without re-running the stats input query"
    requirement: STAT-08
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/settingsCards.test.tsx#changes the weekly target from the legend and the figures follow at once"
        status: pass
      - kind: automated_ui
        ref: "src/ui/stats/settingsCards.test.tsx#does not re-run the stats input query when a setting is saved"
        status: pass
    human_judgment: false
  - id: D7
    description: "Muscle value block in Volume mode and the calendar's today outline fit at 360px"
    verification: []
    human_judgment: true
    rationale: "Layout backstops (05-UI-SPEC) need a real 360px browser; assigned to the 05-10 360px e2e and the phone checks"

duration: 10min
completed: 2026-12-05
status: complete
---

# Phase 5 Plan 09: Muscle Group and Attendance Cards Summary

**Per-muscle-group hard sets and volume with an in-card threshold sheet, plus an attendance card (sessions per week, weeks at target, longest gap, 12-week calendar, target sheet) that counts every finished session including future-dated ones**

## Performance

- **Duration:** about 10 min
- **Started:** 2026-12-05T04:16:37Z
- **Completed:** 2026-12-05T04:26Z
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files modified:** 10 (8 created, 2 modified)

## Accomplishments

- `muscleFigures` / `isHardSet`: a normal or drop set with at least one rep and RIR at or below the threshold counts 1.0 toward the display group of its exercise's primary muscle (read live; missing exercise rows and unknown muscles go to Other, archived exercises stay in their group). Hard sets are one decimal via `ratioTenths`, volume whole kg via `volumeCentikg` per session bodyweight, both averaged over the complete weeks and compared with the previous window.
- `MuscleGroupCard`: Hard sets / Volume segment (state in the view store), threshold caption button opening the 05-02 `ThresholdSheet`, fixed row order, bars as value over the largest value in the mode, `—` plus "No complete week in this range." and the empty-range state. Saving a threshold re-folds in memory.
- `attendance`: sessions per week, weeks at target (`count >= target`), longest gap with the open gap and the last training date before the range, `thisWeekCount`, and the 12-week calendar by stats date.
- `AttendanceCard` + `TrainingCalendar`: three named figures, role=img calendar with sibling hidden table, legend, target button opening `TargetSheet`, "This week n of target" as plain text.
- Stats now renders Weekly volume, Estimated 1RM, Per muscle group, Average RIR, Attendance; settings come from a separate live query.

## Task Commits

1. **Task 1 (tracer): threshold change end to end** - `6e2e01e` (feat)
2. **Task 2: hard-set and attendance folds** - RED `d45fce0` (test), GREEN `6ec40ac` (feat)
3. **Task 3: attendance card, calendar, target button, muscle card states** - RED `76581de` (test), GREEN `3c6ccaa` (feat)

**Plan metadata:** the docs commit that adds this SUMMARY.

## TDD notes

- **Task 2 RED:** 22 of the 24 attendance tests failed on their assertions against a typed stub of `attendance.ts` (committed with the tests, so the file imports); the 2 passing ones assert `null` / `0` for empty input, which the stub also returns. The `hardSets.test.ts` tests passed at RED because `muscleFigures` and `isHardSet` were already implemented by the Task 1 tracer, as the plan assigns `hardSets.ts` to Task 1; they pin the boundary behavior rather than drive it.
- **Task 3 RED:** 8 of 14 `settingsCards.test.tsx` tests failed (attendance card and screen order absent); the muscle card state tests passed at RED because the full card was built in Task 1. One test needed a `waitFor` because the segment change renders asynchronously (fixed before the RED commit).
- `workflow.tdd_mode` is off and the plan is `type: execute`, so no `tdd-red-evidence` classifier run was required.

## Files Created/Modified

- `src/domain/stats/hardSets.ts` / `.test.ts` - STAT-03 / STAT-05 fold and its boundary tests
- `src/domain/stats/attendance.ts` / `.test.ts` - STAT-07 / STAT-08 fold and its tests (24)
- `src/ui/stats/MuscleGroupCard.tsx` - muscle card with segment, threshold button, rows, states
- `src/ui/stats/AttendanceCard.tsx` - attendance card with figures, legend, target button
- `src/ui/stats/charts/TrainingCalendar.tsx` - 12 x 7 grid with hidden table
- `src/ui/stats/settingsCards.test.tsx` - 14 UI tests (muscle card, attendance card, screen order, no re-query)
- `src/ui/screens/Stats.tsx` - mounts both cards, reads `useStatsSettings()`
- `src/ui/stats/statsScreen.test.tsx` - the no-complete-week assertion scoped to the Weekly volume card (the muscle card adds the same line)

## Decisions Made

- Future-dated sessions follow the planner assumption exactly: they use the 05-01 stats date, so they are counted in this week, fill today's cell, close the open gap at 0 and never add a row or a gap. Weeks at target only judges complete weeks, so it is unchanged by them (covered by tests).
- `hasComparison` requires a session in the previous window, not just weeks (see Deviations).
- Calendar row labels take the year of the display today rather than each week's own year (see Deviations).
- Calendar cell `data-*` attributes (`data-state`, `data-today`, `data-date`, `data-part`) are the test and e2e hooks.

## Deviations from Plan

**1. [Rule 1 - Bug] `hasComparison` also requires a session in the previous window**
- **Found during:** Task 1 (writing `muscleFigures`)
- **Issue:** The plan defines `hasComparison = previousWeeks !== null`. `resolveRange` returns weeks for the previous window whenever the first session predates the range, even when none of those weeks holds a session (a long break), which would print `+2.0` / `—` deltas against an empty window, contradicting "the delta column is empty when the previous window is empty".
- **Fix:** `hasComparison = previousWeeks !== null && at least one session in them`; covered by a `hardSets.test.ts` case.
- **Files modified:** `src/domain/stats/hardSets.ts`
- **Committed in:** `6e2e01e`

**2. [Rule 1 - Consistency] Calendar labels use the display today's year**
- **Found during:** Task 3
- **Issue:** The plan's `formatWeekDay(week, Number(week.slice(0, 4)))` never prints a year, so a calendar crossing New Year would show `29 Dec` and `26 Jan` indistinguishably, and the `today` prop in the planned interface would be unused.
- **Fix:** `formatWeekDay(week, Number(today.slice(0, 4)))`: no change inside the current year (all test fixtures), a year suffix for weeks of another year, as the other Stats charts do.
- **Files modified:** `src/ui/stats/charts/TrainingCalendar.tsx`
- **Committed in:** `3c6ccaa`

**3. [Rule 3 - Blocking] Test fixture values differ from the plan's sample numbers**
- **Found during:** Task 3 (writing tests)
- **Issue:** The plan's sample attendance figures (`1.5 sessions per week` with `2 of 3 weeks`) cannot come from one fixture (1.5 per week over 3 complete weeks needs 4.5 sessions).
- **Fix:** A consistent fixture is used instead (complete weeks with 3, 3 and 1 sessions: `2.3 sessions per week`, `2 of 3 weeks at target`, `Longest gap 4 days`, this week 2). The checked behaviors are the same.
- **Files modified:** `src/ui/stats/settingsCards.test.tsx`
- **Committed in:** `76581de`

**4. [Rule 3 - Blocking] Existing assertion made ambiguous by the new card**
- **Found during:** Task 1
- **Issue:** `statsScreen.test.tsx` used an unscoped `getByText('No complete week in this range.')`, which now matches the muscle card too (anticipated in the plan notes).
- **Fix:** Scoped to the Weekly volume card.
- **Files modified:** `src/ui/stats/statsScreen.test.tsx`
- **Committed in:** `6e2e01e`

---

**Total deviations:** 4 auto-fixed (2 Rule 1, 2 Rule 3)
**Impact on plan:** No scope change; behavior matches the plan's truths.

## Issues Encountered

None beyond the deviations above. `npm run check` (biome, tsc, 114 test files, 1673 tests) and `npm run build` pass. No e2e spec is added or touched by this plan, so Playwright was not run.

## Phone-only / backstop checks for 05-MANUAL-TESTS.md

- At 360px the muscle value block in Volume mode (`12,345` + `−12%`) fits on the group's line without wrapping.
- At 360px the calendar's today outline (2px, 1px offset) does not overlap neighbouring cells beyond the 4px gap; the dashed future cells and the accent trained cells read clearly on the phone.
- The calendar row labels (`21 Sep`, `19 Oct`, `16 Nov`) fit the 48px column.
- With a screen reader: each muscle row, each attendance figure and the calendar name read as specified; the sheet save announcement is spoken once.

## Known Stubs

None.

## Threat Flags

None. The threat register items are mitigated as planned: `groupOf` maps unknown or missing primary muscles to Other (tested with a wrong-case muscle and a missing exercise row), and the cards only receive settings through the 05-02 readers.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 05-10 (360px e2e, manual tests). The calendar exposes `data-state`, `data-today`, `data-date` and `data-part` for the e2e checks; the muscle rows are `role=group` with the specified names.

## Self-Check: PASSED

- Files exist: hardSets.ts, hardSets.test.ts, attendance.ts, attendance.test.ts, MuscleGroupCard.tsx, AttendanceCard.tsx, TrainingCalendar.tsx, settingsCards.test.tsx (verified before commit).
- Commits `6e2e01e`, `d45fce0`, `6ec40ac`, `76581de`, `3c6ccaa` are ancestors of HEAD.
- Acceptance greps and `npm run check` / `npm run build` pass.

---
*Phase: 05-stats-attendance*
*Completed: 2026-12-05*
