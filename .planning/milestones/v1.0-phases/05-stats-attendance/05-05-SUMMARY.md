---
phase: 05-stats-attendance
plan: 05
subsystem: ui
tags: [react, chakra, svg, pointer-events, accessibility, vitest]

requires:
  - phase: 05-stats-attendance
    provides: "05-01 WeeklyVolumeCard({ figures, range, today }), WeeklyVolume, statsCopy.weeklyVolume, formatWeekDay, formatVolumeKg"
provides:
  - "weekBarsLayout / indexAtX / nextSelection: pure bar geometry and pointer mapping"
  - "WeekBars: weekly volume SVG (role=img) with sibling hidden data table and a slider layer"
  - "WeeklyVolumeCard selection readout and axis (week of {date}, this week so far, average)"
affects: [05-04, 05-10, stats-ui]

actuals:
  tokens: 8500
  tasks: 3
  commits: 4
plan_head_before: a06611da532a9722764b1e2a9d4a2ee3ec6aa286
plan_head_after: 695404add77d6573a2d77512827142d552f36bb7

tech-stack:
  added: []
  patterns:
    - "SVG built from chakra('svg' | 'rect' | 'line') with theme tokens on fill/stroke; geometry passed as plain attributes"
    - "Transparent role=slider layer over an SVG image: pointer capture + touch-action pan-y, keyboard stepping"
    - "Selection tagged with the range it was made in and reset during render when the range differs"

key-files:
  created:
    - src/ui/stats/charts/weekBars.ts
    - src/ui/stats/charts/weekBars.test.ts
    - src/ui/stats/charts/WeekBars.tsx
    - src/ui/stats/weeklyVolumeCard.test.tsx
  modified:
    - src/ui/stats/WeeklyVolumeCard.tsx
    - src/ui/stats/statsScreen.test.tsx

key-decisions:
  - "WeeklyVolumeCard imports the component as './charts/WeekBars.tsx' (explicit extension): on a case-insensitive filesystem './charts/WeekBars' resolves to weekBars.ts first"
  - "A selection is dropped (state reset while rendering) when the range changes, so returning to the earlier range does not restore it"
  - "The hidden table is a sibling of the SVG inside the chart box (not of the whole box) so the img and the table share one parent"

patterns-established:
  - "Hidden data table next to a role=img chart; headline-number tests must skip table cells (outsideTables helper)"

requirements-completed: [STAT-01]

coverage:
  - id: D1
    description: "One bar per range week, oldest left, current right, scaled to max(largest week, average); zero weeks are 2px stubs; average line only with a complete week"
    requirement: STAT-01
    verification:
      - kind: unit
        ref: "src/ui/stats/charts/weekBars.test.ts#weekBarsLayout"
        status: pass
      - kind: unit
        ref: "src/ui/stats/weeklyVolumeCard.test.tsx#draws the average line only when a complete week exists"
        status: pass
    human_judgment: false
  - id: D2
    description: "Week selector by pointer scrub, tap-to-clear, arrow keys, Home / End; readout and aria-valuetext follow the selected week; range change clears it"
    requirement: STAT-01
    verification:
      - kind: unit
        ref: "src/ui/stats/weeklyVolumeCard.test.tsx#WeeklyVolumeCard week selector"
        status: pass
      - kind: unit
        ref: "src/ui/stats/charts/weekBars.test.ts#indexAtX"
        status: pass
    human_judgment: false
  - id: D3
    description: "Chart image with accessible name and a sibling hidden table of every week"
    requirement: STAT-01
    verification:
      - kind: unit
        ref: "src/ui/stats/weeklyVolumeCard.test.tsx#names the chart image and carries a sibling table with one body row per week"
        status: pass
    human_judgment: false
  - id: D4
    description: "Scrubbing the bars with a thumb on a real phone keeps vertical page scrolling native and feels right at 52 bars"
    requirement: STAT-01
    verification: []
    human_judgment: true
    rationale: "touch-action and pointer capture behaviour, and thumb ergonomics at about 5px per bar, cannot be asserted in happy-dom"

duration: 15min
completed: 2026-12-05
status: complete
---

# Phase 5 Plan 05: Weekly Volume Bars Summary

**Weekly volume bars (4 to 52 weeks) as a Chakra-built SVG with a slider layer for pointer / keyboard week selection, a sibling hidden data table, and the Weekly volume card readout following the selected week**

## Performance

- **Duration:** about 15 min
- **Completed:** 2026-12-05T03:54Z
- **Tasks:** 3 (tracer, geometry tests, interaction tests)
- **Files modified:** 6 (4 created, 2 modified)

## Accomplishments

- `weekBarsLayout`, `indexAtX`, `nextSelection`: pure geometry (viewBox 300 x 120, 118 usable height, 2px zero stubs, scale = max(largest week, average, 1)) and pointer mapping that reaches both chart edges and gives a shared bar edge to the right bar.
- `WeekBars`: `role="img"` SVG (accent current bar, `fg` selected past bar, `fg.subtle` others, border baseline, dashed `fg.muted` average line), hidden table captioned "Weekly volume by week", and a `role="slider"` layer named "Select week" with `touch-action: pan-y`, pointer capture released on up and cancel, ArrowLeft / ArrowRight / Home / End.
- `WeeklyVolumeCard`: readout switches between average, "Week of {date} · {kg} kg" and "This week so far · {kg} kg"; axis shows the first week's Monday (year appended when not the current year) and "this week"; selection resets on a range change.
- 39 new tests (23 geometry, 16 card); full suite 1439 passed; `npm run check` and `npm run build` pass.

## Task Commits

1. **Task 1 (tracer): scrub the weekly bars end to end** - `3df527c` (feat)
2. **Task 2: bar geometry and pointer mapping tests** - `282dbe2` (test)
3. **Task 3: selector interaction tests** - `d3eb85e` (test) then `695404a` (fix)

**Plan metadata:** committed with this SUMMARY (docs).

## TDD Gate Compliance

Tasks 2 and 3 are `tdd="true"` but follow a tracer that already shipped the geometry and the interaction.

- **Task 2 RED:** the behavior rows were written as tests (`282dbe2`) and passed on first run because `weekBars.ts` was implemented by tracer Task 1 as the plan prescribes. This is an unexpected-green RED by construction, not a wrong test: a mutation check (`Math.floor` replaced by `Math.round` in `indexAtX`) made 2 of 23 fail, then was reverted. No GREEN commit follows (nothing to implement); the commit is a `test(...)` characterization commit.
- **Task 3 RED:** 15 of 16 rows passed against the tracer. One row (a selection must not resurface when the range returns to the one it was made in) was a genuine RED: committed failing in `d3eb85e`, fixed in `695404a` (`fix(05-05)`, GREEN). Semantic assessment: the target test failed on the planned assertion (`aria-valuenow` '1' instead of '12'), not on a fixture or import fault.

## Files Created/Modified

- `src/ui/stats/charts/weekBars.ts` - layout, `indexAtX`, `nextSelection`
- `src/ui/stats/charts/WeekBars.tsx` - SVG, hidden table, slider layer
- `src/ui/stats/WeeklyVolumeCard.tsx` - selection state, readout, axis, `<WeekBars>`
- `src/ui/stats/charts/weekBars.test.ts`, `src/ui/stats/weeklyVolumeCard.test.tsx` - new tests
- `src/ui/stats/statsScreen.test.tsx` - headline lookups skip the hidden table

## Decisions Made

- Explicit `.tsx` extension on the `WeekBars` import (tsconfig has `allowImportingTsExtensions`). Both plan-mandated file names, `weekBars.ts` and `WeekBars.tsx`, collide in extensionless resolution on macOS (case-insensitive): `tsc` reported TS2724 / TS1261. Any later plan importing either file must do the same for the component; `./weekBars` resolves correctly because `.ts` is tried first.
- Reset the stale selection by `setPicked(null)` during render (React's adjust-state-in-render pattern) instead of only deriving null, so a stale selection cannot reappear.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Case-insensitive module resolution between weekBars.ts and WeekBars.tsx**
- **Found during:** Task 1
- **Issue:** `import ... from './charts/WeekBars'` resolved to `weekBars.ts`; `tsc --noEmit` failed.
- **Fix:** explicit `.tsx` extension in the card's import.
- **Files modified:** `src/ui/stats/WeeklyVolumeCard.tsx`
- **Committed in:** `3df527c`

**2. [Rule 1 - Bug] Existing Stats screen tests broke on duplicated numbers**
- **Found during:** Task 1 (`npm run check`)
- **Issue:** the hidden data table repeats each weekly figure, so `getByText('1,600')` / `('800')` in `statsScreen.test.tsx` matched twice.
- **Fix:** `outsideTables` helper filters matches inside a `table`; the assertions still check the headline. Not in the plan's `files_modified` but required by the plan's own markup.
- **Files modified:** `src/ui/stats/statsScreen.test.tsx`
- **Committed in:** `3df527c`

**3. [Rule 1 - Bug] Stale selection resurfaced when the range returned**
- **Found during:** Task 3 (genuine RED)
- **Issue:** derived-null selection kept the old `{range, index}` state, so 12w -> 4w -> 12w restored the bar.
- **Fix:** reset state during render when the stored selection is not valid for the current range.
- **Files modified:** `src/ui/stats/WeeklyVolumeCard.tsx`
- **Committed in:** `695404a`

**4. [Plan text vs environment] September abbreviation**
- The plan's expected strings use "21 Sep"; the existing `formatWeekDay` (05-01) and Node's en-GB ICU emit "21 Sept". Tests derive the expected text with `formatWeekDay` instead of hard-coding it, so they hold on either ICU build. No production change.

**5. Table placement**
- The plan says the hidden table is "a sibling" of the SVG; it is rendered inside the chart's relative box, next to the SVG (same parent), so the test asserts a shared parent.

---

**Total deviations:** 3 auto-fixed (1 blocking, 2 bugs), 2 plan-text adjustments
**Impact on plan:** none on scope; the filename collision is a hazard for sibling plans (see Decisions).

## Issues Encountered

None beyond the deviations above. No e2e spec added or touched (plan lists none); Stats.tsx is not in the diff.

## Known Stubs

None.

## Threat Flags

None. T-05-13 mitigated: `touch-action: pan-y` on the slider layer; pointer capture released on pointerup and pointercancel (tested).

## Phone-only checks for 05-MANUAL-TESTS.md

- Scrub the weekly bars horizontally with a thumb: the selected week and readout follow the finger while a vertical swipe on the chart still scrolls the page.
- 52 bars (range 1y) at about 5.5px each: scrubbing selects the expected weeks; first and last bars reachable at the edges.
- Focus ring visible when the slider is reached with a hardware keyboard / TalkBack; TalkBack announces "Select week" with the readout text as value.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Weekly volume card is complete for STAT-01. 05-04 only changes where Stats.tsx gets `range`; the card already clears its selection on a range change.

## Self-Check: PASSED

- Created files present: weekBars.ts, weekBars.test.ts, WeekBars.tsx, weeklyVolumeCard.test.tsx.
- Commits `3df527c`, `282dbe2`, `d3eb85e`, `695404a` are ancestors of HEAD.
- Acceptance greps: `export function WeekBars` 1, `role="slider"` 1, `pan-y` 2, `<WeekBars` 1, `setPointerCapture` 1, `export function indexAtX` 1; weekBars tests 23 (>= 10), card tests 16 (>= 8).
- `npm run check` (biome, tsc, 1439 tests) and `npm run build` exit 0; `src/ui/screens/Stats.tsx`, STATE.md and ROADMAP.md untouched.

---
*Phase: 05-stats-attendance*
*Completed: 2026-12-05*
