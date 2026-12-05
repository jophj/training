---
phase: 05-stats-attendance
plan: 01
subsystem: stats
tags: [dexie, uselivequery, react, chakra, iso-weeks, vitest]

requires:
  - phase: 03-live-session-volume
    provides: volumeCentikg, wholeKg, bodyweightOnOrBefore, loadBodyweights, formatVolumeKg
  - phase: 04-saved-workouts-history
    provides: SectionCard, shell.test Stats cases, Workouts/History routes
provides:
  - "weeks.ts: calendar-date week algebra, range resolution, statsToday clamp, load window start"
  - "statsBase.ts: StatsInput/SessionFacts/StatsBase and prepareStats, isCountableSet"
  - "rounding.ts: divRound, ratioTenths, pctChange, formatSignedPercent"
  - "weeklyVolume.ts: STAT-01 fold"
  - "statsRepo.ts loadStatsInput and useStats: read-only live loader with loading/error sentinels"
  - "StatCard, StatCardHeader, WeeklyVolumeCard and the complete statsCopy catalog"
  - "Stats screen with loading, error, never-trained and empty-range states"
affects: [05-02, 05-03, 05-04, 05-05, 05-06, 05-07, 05-08, 05-09, 05-10]

actuals:
  tokens: 15300
  tasks: 3
  commits: 4

plan_head_before: ef01d30e37bd85a1a4d0f6c06fb53094b2f1fb8d
plan_head_after: 339f632143d4ffefc7fd4b2d4fa8f28c1db143d5

tech-stack:
  added: []
  patterns:
    - "Stats math is pure functions on YYYY-MM-DD strings with the device date injected"
    - "One read-only loader inside useLiveQuery; folds run in useMemo; nothing computed is stored"
    - "LOADING / QUERY_FAILED sentinels in the querier; the screen renders nothing until the first answer"
    - "A session dated after the display today is kept and counted in the current week"

key-files:
  created:
    - src/domain/stats/weeks.ts
    - src/domain/stats/rounding.ts
    - src/domain/stats/statsBase.ts
    - src/domain/stats/weeklyVolume.ts
    - src/domain/stats/weeklyVolume.test.ts
    - src/db/statsRepo.ts
    - src/ui/hooks/useStats.ts
    - src/ui/stats/StatCard.tsx
    - src/ui/stats/WeeklyVolumeCard.tsx
    - src/ui/stats/statsScreen.test.tsx
    - src/ui/copy/stats.ts
  modified:
    - src/ui/screens/Stats.tsx
    - src/ui/shell.test.tsx

key-decisions:
  - "prepareStats re-validates firstFinishedDate, latestFinishedDate and lastFinishedBefore with isValidYmd and falls back to the kept sessions, so no text that is not a date reaches the week math (T-05-01)"
  - "StatCard renders Card.Root directly; SectionCard is untouched (documented plan deviation)"
  - "shell.ts stats.empty is left at its current text: 05-04 owns the 'No data yet.' to 'No stats yet.' change, and every test reads shellCopy.stats.empty"
  - "earlierOf is exported from weeks.ts (an extra export) so statsBase.ts can take the earlier of two dates without Math.min on strings"

patterns-established:
  - "Stats cards are StatCard sections labelled by their h2 through useId"
  - "Every weekly delta renders in fg; the accessible change sentence sits in a VisuallyHidden span beside an aria-hidden visible pair"

requirements-completed: [STAT-01]

coverage:
  - id: D1
    description: "Stats shows a Weekly volume card with this week's volume, the change against the mean of the complete weeks and the 'Avg of n complete weeks' readout, and edits show at once"
    requirement: STAT-01
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/statsScreen.test.tsx#shows this week against the mean of the complete weeks and updates when a set is deleted"
        status: pass
    human_judgment: false
  - id: D2
    description: "Week algebra, clip, zero weeks, no complete week, mean 0, bodyweight lifts, exclusions, future-dated sessions and rounding follow the locked definitions"
    requirement: STAT-01
    verification:
      - kind: unit
        ref: "src/domain/stats/weeklyVolume.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Stats never flashes the wrong state: nothing while loading, the error line on failure, the empty line only when no session was ever finished, the empty-range line when no session falls in the range"
    requirement: STAT-01
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/statsScreen.test.tsx (states cases) and src/ui/shell.test.tsx"
        status: pass
    human_judgment: false
  - id: D4
    description: "A 6-digit headline at Display 34 fits the 288px card and the change line wraps under it"
    verification: []
    human_judgment: true
    rationale: "Pixel layout at 360px needs a device or visual check; happy-dom has no layout. Listed for 05-MANUAL-TESTS.md"

duration: 25min
completed: 2026-12-05
status: complete
---

# Phase 5 Plan 01: Weekly volume tracer Summary

**ISO-week stats pipeline (week algebra, read-only Dexie loader, live hook, StatCard, WeeklyVolumeCard, full copy catalog) showing this week's volume against the mean of the complete weeks**

## Performance

- **Duration:** about 25 min
- **Completed:** 2026-12-05T03:43:33Z
- **Tasks:** 3
- **Files modified:** 13 (11 created, 2 modified)

## Accomplishments

- STAT-01 end to end: `weeks.ts` (ISO weeks keyed by Monday, UTC day numbers only), `statsBase.ts`, `weeklyVolume.ts`, `loadStatsInput` (one read transaction, one `sessionId` range read), `useStats`, `StatCard`, `WeeklyVolumeCard`, and the Stats screen.
- The complete `statsCopy` catalog (UI-SPEC copy contract) so 05-05..05-09 never edit it again, plus `formatWeekDay` and `formatSetText`.
- 23 domain tests and 7 screen tests; deleting a past set updates the card without a reload through `useLiveQuery`.

## Task Commits

1. **Task 1 (tracer): week algebra, loader, hook, screen, card, copy** - `6383c93` (feat)
2. **Task 2 RED: weekly volume fold and rounding tests** - `e1ca3a9` (test)
3. **Task 2 GREEN: re-validate edge dates in prepareStats** - `890b5cb` (fix)
4. **Task 3: Stats screen states tests** - `339f632` (test)

**Plan metadata:** committed with this SUMMARY (docs).

## Tracer gate

`npx vitest run src/ui/stats/statsScreen.test.tsx` and `npm run check` re-run after the tracer commit: both pass, so expansion continued.

## Files Created/Modified

- `src/domain/stats/weeks.ts` - YMD algebra, `resolveRange`, `statsToday`, `loadWindowStart` (also exports `earlierOf`)
- `src/domain/stats/rounding.ts` - integer rounding, `pctChange`, `formatSignedPercent` (U+2212)
- `src/domain/stats/statsBase.ts` - `prepareStats`, `isCountableSet`
- `src/domain/stats/weeklyVolume.ts` - STAT-01 fold
- `src/db/statsRepo.ts` - read-only loader
- `src/ui/hooks/useStats.ts` - live base with loading/error sentinels
- `src/ui/stats/StatCard.tsx`, `WeeklyVolumeCard.tsx` - card shell and the STAT-01 card (chart comes in 05-05)
- `src/ui/copy/stats.ts` - complete Stats copy catalog
- `src/ui/screens/Stats.tsx` - states and the card
- `src/ui/shell.test.tsx` - the two Stats cases await `findByText(shellCopy.stats.empty)` before counting sections
- `src/domain/stats/weeklyVolume.test.ts`, `src/ui/stats/statsScreen.test.tsx` - tests

## Decisions Made

See key-decisions. The date strings use Intl `en-GB`, which prints September as "Sept" on this Node and on current Chrome ("14 Sept"), not the "14 Sep" in the UI-SPEC example; this matches `formatSessionDate`, so the app is consistent. If the spec form is wanted, change `formatWeekDay` in `src/ui/copy/stats.ts` only.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Re-validate edge dates in prepareStats**
- **Found during:** Task 2 (RED test "leaves out the active session and a session with an invalid localDate")
- **Issue:** `prepareStats` trusted `firstFinishedDate`/`latestFinishedDate` from its input; an invalid one (T-05-01) skewed the range to a nonsense first week.
- **Fix:** `isValidYmd` check on all three edge dates, falling back to the kept sessions (first, latest) or null (lastFinishedBefore).
- **Files modified:** `src/domain/stats/statsBase.ts`
- **Verification:** the failing test passes; all 23 weeklyVolume tests pass.
- **Committed in:** `890b5cb`

**2. [Rule 3 - Blocking] shell.test.tsx edit moved into Task 1**
- **Found during:** Task 1 verify (`npm run check`)
- **Issue:** the tracer's async Stats screen broke the two sync Stats assertions in `shell.test.tsx`, which would have made the Task 1 commit fail `npm run check`.
- **Fix:** the plan's Task 3 step 3 edit (await `findByText(shellCopy.stats.empty)` before counting sections) was applied in the Task 1 commit.
- **Files modified:** `src/ui/shell.test.tsx`
- **Committed in:** `6383c93`

**3. [Rule 1 - Style] `transaction('r', tables, ...)` one-line form**
- **Found during:** Task 1 acceptance criteria (`grep -c "transaction('r'"`)
- **Issue:** biome's formatter split the call over lines so the grep returned 0.
- **Fix:** the table list is a local `tables` constant so the call formats on one line.
- **Committed in:** `6383c93`

---

**Total deviations:** 3 auto-fixed (1 missing critical, 1 blocking, 1 style)
**Impact on plan:** none beyond the stated; no scope creep.

### Plan notes (not deviations)

- `shellCopy.stats.empty` still reads 'No data yet.' on this branch; 05-04 changes the text (its files list `shell.ts`). Tests compare against `shellCopy.stats.empty`, so they hold either way.
- `StatCard` renders `Card.Root` directly (planned deviation from 05-PATTERNS option A).

## TDD Gate Compliance

Task 2 is the only meaningful RED/GREEN: `test(05-01)` `e1ca3a9` (22 of 23 pass, 1 fails on the planned assertion that an invalid edge date must not skew the range) then `fix(05-01)` `890b5cb` (GREEN). Task 3 is `tdd="true"` but its behaviours were already produced by the Task 1 tracer, so its tests passed on first run (no RED is observable, as the plan's tracer-then-test order implies). To prove the pending-state test can fail, the Stats screen was temporarily mutated to show the empty line while loading; that one case failed and the mutation was reverted before commit. No formal `tdd-red-evidence` record was generated (`type: execute`, not a `type: tdd` plan).

## Issues Encountered

None. `e2e/offline.spec.ts` only checks the Stats heading and was not re-run (no browser install in this run); it is unaffected by the heading-only assertion.

## Known Stubs

None. `WeeklyVolumeCard` takes `today` and `range` for the 05-05 chart and does not use `today` yet (a declared prop, not a data stub).

## Threat Flags

None. The loader only reads; T-05-01 (invalid dates), T-05-02 (future-dated sessions) and T-05-03 (no logging in the querier) are mitigated as planned; T-05-04 (1y load time) is a device measurement for 05-MANUAL-TESTS.md.

## Manual checks for 05-MANUAL-TESTS.md

- A 6-digit headline ('123,456' at 34px) fits the 288px card and the change line wraps under it at 360px.
- Time the Stats first load on the phone with a large history (D-19); the loader is one range read.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

05-04 can add `useToday`, the range store and chips on top of `useStats(rangeId, deviceToday)`; 05-05 adds the bar chart inside `WeeklyVolumeCard`; later cards reuse `StatCard`, `statsCopy`, `prepareStats` and `weeks.ts`. No blockers.

## Self-Check: PASSED

PASSED: all 11 created source and test files exist; commits 6383c93, e1ca3a9, 890b5cb and 339f632 are on the branch (4 measured from the plan ledger); npm run check and npm run build pass.

---
*Phase: 05-stats-attendance*
*Completed: 2026-12-05*
