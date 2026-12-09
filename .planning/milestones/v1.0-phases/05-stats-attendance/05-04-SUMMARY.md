---
phase: 05-stats-attendance
plan: 04
subsystem: stats
tags: [react, chakra, segment-group, useSyncExternalStore, capacitor-app, vitest, iso-weeks, dst]

requires:
  - phase: 05-stats-attendance
    provides: weeks.ts, statsBase.ts prepareStats, useStats, loadStatsInput, Stats screen, WeeklyVolumeCard, statsCopy (plan 05-01)
provides:
  - "useToday(): device local date that rolls over at midnight, on visible and on native app resume"
  - "viewState.ts: in-memory Stats range, muscle segment and scroll store (useStatsView, setStatsRange, setStatsSegment, readStatsScroll, saveStatsScroll, resetStatsView)"
  - "RangeChips: full-width 4w / 12w / 6m / 1y segmented control named by the long range labels"
  - "useStats keeps the last ready state while a wider load window is pending"
  - "Calendar matrix tests (DST, ISO W53, midnight crossing, clip, previous window, display-today clamp) and loader tests"
  - "shellCopy.stats.empty = 'No stats yet.'"
affects: [05-05, 05-06, 05-07, 05-08, 05-09, 05-10]

actuals:
  tokens: 11000
  tasks: 3
  commits: 3

plan_head_before: a06611da532a9722764b1e2a9d4a2ee3ec6aa286
plan_head_after: 78113f13ae2b1ef0621bb95b2cb234b1ba809a68

tech-stack:
  added: []
  patterns:
    - "Module-level view store read through useSyncExternalStore; the snapshot object is replaced on change, scroll is saved without notifying"
    - "useLiveQuery answers are tagged by their load window start (StatsInput.from); an answer for another window is treated as stale and the last ready state is shown instead"
    - "Date rollover hook mirrors the SessionRuntime Capacitor appStateChange pattern (async handle, cancelled flag, cleanup removes the handle)"

key-files:
  created:
    - src/ui/hooks/useToday.ts
    - src/ui/hooks/useToday.test.ts
    - src/ui/stats/viewState.ts
    - src/ui/stats/RangeChips.tsx
    - src/domain/stats/weeks.test.ts
    - src/db/statsRepo.test.ts
  modified:
    - src/ui/hooks/useStats.ts
    - src/ui/screens/Stats.tsx
    - src/ui/copy/shell.ts
    - src/ui/stats/statsScreen.test.tsx

key-decisions:
  - "useStats detects a stale live-query answer by comparing input.from with the expected window start and returns the last ready state; dexie-react-hooks keeps the old answer on a deps change, but folding it with the new range would draw a 12w view from an 11-week window"
  - "WeeklyVolumeCard receives state.base.range.id (the range of the figures on screen), not the store range, so the label never disagrees with the numbers while a switch is loading"
  - "RangeChips names each radio through VisuallyHidden long text inside ItemText (the input is labelled by it) instead of aria-label on the hidden input: zag sets aria-labelledby on the input, which wins over aria-label and made the name '4w'"
  - "No source change was needed in weeks.ts, statsBase.ts or statsRepo.ts: the 05-01 implementation already satisfied every calendar and loader row in all three time zones"

patterns-established:
  - "Stats screen content is one Stack with a ref; closest('main') is the scroller, restored once in a layout effect after the first answered render"

requirements-completed: [STAT-01]

coverage:
  - id: D1
    description: "Range chips 4w / 12w / 6m / 1y under the Stats header, 12w default, changing the range updates the figures and navigates nowhere"
    requirement: STAT-01
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/statsScreen.test.tsx#switches the range to 4w and keeps the choice across tabs"
        status: pass
    human_judgment: false
  - id: D2
    description: "Range and scroll survive tab switches (in-memory store); previous figures stay while the next range loads; scroll position restored after the first data render"
    requirement: STAT-01
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/statsScreen.test.tsx (keeps the previous figures, restores the saved scroll position, remembers the scroll offset)"
        status: pass
    human_judgment: false
  - id: D3
    description: "useToday rolls over at local midnight, on visibilitychange and on Capacitor app resume, re-renders only when the date changes and leaves no timer or listener behind"
    requirement: STAT-01
    verification:
      - kind: unit
        ref: "src/ui/hooks/useToday.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Week algebra, ranges, previous window, display-today clamp and prepareStats rows are correct across DST weeks, ISO week 53, a midnight-crossing session and future-dated sessions under Europe/Rome, Pacific/Kiritimati and America/Los_Angeles"
    requirement: STAT-01
    verification:
      - kind: unit
        ref: "TZ=Europe/Rome|Pacific/Kiritimati|America/Los_Angeles npx vitest run src/domain/stats src/db/statsRepo.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "loadStatsInput boundary (session dated exactly from), exclusions (active, invalid date), edge dates, lastFinishedBefore and a future-dated session"
    requirement: STAT-01
    verification:
      - kind: unit
        ref: "src/db/statsRepo.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "Empty state reads 'No stats yet.' with no range chips; the error state keeps the chips and shows the error line"
    requirement: STAT-01
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/statsScreen.test.tsx (empty database, loader rejects) and src/ui/shell.test.tsx"
        status: pass
    human_judgment: false
  - id: D7
    description: "Range chips look right and are comfortable to tap at 360px; midnight and resume rollover on the phone; scroll restore feels natural after a tab round trip"
    verification: []
    human_judgment: true
    rationale: "Pixel layout, tap comfort and real app-resume behaviour need a device; happy-dom has no layout and no real lifecycle. Listed for 05-MANUAL-TESTS.md"

duration: 10min
completed: 2026-12-05
status: complete
---

# Phase 5 Plan 04: Range chips, view store and day rollover Summary

**Stats range chips (4w / 12w / 6m / 1y) backed by an in-memory view store, a `useToday` hook that rolls over at midnight and on resume, a stale-window guard so the previous figures stay on screen while a range loads, and a calendar test matrix (DST, ISO W53, midnight crossing, three time zones)**

## Performance

- **Duration:** about 10 min
- **Started:** 2026-12-05T03:46Z (approx.)
- **Completed:** 2026-12-05T03:56:00Z
- **Tasks:** 3
- **Files modified:** 10 (6 created, 4 modified)

## Accomplishments

- STAT-01 ranges: `RangeChips` under the Stats header, `useStatsView` store (range, segment, scroll) in module memory, so the choice survives tab switches and resets on restart; the chips are shown only with a first finished session or on the error line.
- `useToday` re-reads the device date at the next local midnight (timer armed from `new Date(y, m, d + 1)`, re-armed after firing and after a clock jump), on `visibilitychange` to visible and on native `appStateChange` resume; clean-up clears the timer and removes both listeners (T-05-11).
- `useStats` returns the last ready state while a load window for a new range is pending, so a switch to a wider range never folds a too-short window and never blanks.
- Stats scroll position is saved on scroll and on unmount and restored once after the first answered render.
- 'No stats yet.' copy fix; 44 new tests (calendar matrix, loader, hook, screen).

## Task Commits

1. **Task 1 (tracer): view store, chips, today hook, screen wiring** - `c64ea12` (feat)
2. **Task 2: calendar matrix and loader tests** - `b54c32a` (test)
3. **Task 3: rollover, scroll restore and range loading tests** - `78113f1` (test)

**Plan metadata:** committed with this SUMMARY (docs).

## Tracer gate

`npx vitest run src/ui/stats/statsScreen.test.tsx src/ui/shell.test.tsx` and `npm run check` re-run after the tracer commit: both pass (verify block is automated-only), so expansion continued.

## Files Created/Modified

- `src/ui/stats/viewState.ts` - in-memory range, segment and scroll store
- `src/ui/stats/RangeChips.tsx` - the range segmented control
- `src/ui/hooks/useToday.ts` - rolling device date
- `src/ui/hooks/useStats.ts` - stale-window guard, last ready state
- `src/ui/screens/Stats.tsx` - chips, `useToday`, view store, scroll restore; card gets the range of the figures shown
- `src/ui/copy/shell.ts` - `stats.empty` = 'No stats yet.'
- `src/domain/stats/weeks.test.ts`, `src/db/statsRepo.test.ts`, `src/ui/hooks/useToday.test.ts`, `src/ui/stats/statsScreen.test.tsx` - tests

## Decisions Made

See key-decisions. Contract for 05-08 and 05-09: `useStatsView()` returns `{ range, segment }`, `setStatsSegment` exists but nothing uses the segment yet; `saveStatsScroll`/`readStatsScroll` are already wired in `Stats.tsx`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Radio accessible name was '4w', not 'Last 4 weeks'**
- **Found during:** Task 1 (range-switch test)
- **Issue:** the plan's `ItemHiddenInput aria-label` loses to the `aria-labelledby` zag puts on the input, so `getByRole('radio', { name: 'Last 4 weeks' })` found nothing and screen readers read "4w".
- **Fix:** `ItemText` holds an `aria-hidden` short label plus a `VisuallyHidden` long label; the input is labelled by it. (`aria-labelledby=""` was tried first and rejected by biome `useValidAriaValues`.)
- **Files modified:** `src/ui/stats/RangeChips.tsx`
- **Verification:** the range-switch case and `npm run check` pass.
- **Committed in:** `c64ea12`

**2. [Rule 1 - Bug] Stale live-query answer would be folded with the new range**
- **Found during:** Task 1 (designing the "previous figures stay" requirement)
- **Issue:** `useLiveQuery` keeps the old answer when the load window changes; folding that 11-week window with a 12w range would show wrong zero weeks until the new read arrives.
- **Fix:** `useStats` compares `answer.from` with the expected window start and returns the last ready state for a stale answer; the screen passes `state.base.range.id` to the card so label and figures agree.
- **Files modified:** `src/ui/hooks/useStats.ts`, `src/ui/screens/Stats.tsx`
- **Verification:** "keeps the previous figures on screen while the next range loads" (fails when the guard is removed, checked by mutation).
- **Committed in:** `c64ea12`

---

**Total deviations:** 2 auto-fixed (2 bug)
**Impact on plan:** both necessary for the plan's own truths (named radios, previous figures stay); no scope creep.

## Issues Encountered

- A one-time `npm ci` was needed in the worktree. `e2e/offline.spec.ts` (heading-only Stats check) was not re-run; the plan adds no e2e spec and the heading is unchanged.
- `npm run check` reports one pre-existing biome info in `src/ui/workouts/startFromWorkout.test.tsx` (template literal suggestion); it is not an error and not part of this plan (left alone).

## TDD Gate Compliance

Tasks 2 and 3 are `tdd="true"` but the 05-01 and Task 1 implementation already satisfied every planned row, so no test failed against unchanged source: there is no RED to observe and no GREEN code change (`type: execute`, not a `type: tdd` plan; no tdd-red-evidence record). To show the tests can fail, three mutations were applied and reverted before commit: dropping the Sunday cap in `statsToday`, `aboveOrEqual` to `above` in `loadStatsInput` and breaking `weekStart` for 2027-03-28 gave 6 failing cases across `weeks.test.ts` and `statsRepo.test.ts`; removing the stale-window guard, the scroll restore and the timer clear in `useToday` gave 4 failing cases across `statsScreen.test.tsx` and `useToday.test.ts`. Commits are `test(05-04)` for both tasks, the implementation commit is the Task 1 `feat(05-04)`.

## Known Stubs

None. `useStatsView().segment` and `setStatsSegment` are declared for 05-08/05-09 and have no consumer yet (a declared contract, not a data stub).

## Threat Flags

None. T-05-11 (leaked timers and listeners) is mitigated and tested (timer count 0 and handle `remove` after unmount); T-05-12 (device clock) accepted as planned; no new network, auth or storage surface (the view state is memory only).

## Manual checks for 05-MANUAL-TESTS.md

- Range chips at 360px: four equal 48px items, selected item shows the muted fill with the emphasized border, nothing clips.
- On the phone: leave Stats open past local midnight and lock/unlock the screen on a new day; the current week and today outline roll over without a reload.
- Scroll down Stats, switch to Train and back: the scroll offset is restored; restart the app: range is 12w, scroll at the top.
- TalkBack reads each chip as "Last 4 weeks" etc. in a radio group named "Range".

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

05-05..05-07 can build their cards on `useStatsView().range`/`state.base`; 05-08 and 05-09 read `segment` from `viewState.ts`. No blockers.

## Self-Check: PASSED

PASSED: all 6 created files exist; commits c64ea12, b54c32a and 78113f1 are on the branch (3 measured from `a06611d`); `npm run check` (1465 tests) and `npm run build` pass; the three `TZ=… npx vitest run src/domain/stats src/db/statsRepo.test.ts` runs pass (173 tests each).

---
*Phase: 05-stats-attendance*
*Completed: 2026-12-05*
