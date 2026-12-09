---
phase: 03-volume-to-beat-rest-timer
plan: 01
subsystem: ui
tags: [react, chakra, dexie, dexie-react-hooks, vitest, volume, bodyweight]

requires:
  - phase: 02-improvised-workout-logging
    provides: "Session/SetEntry/Bodyweight schema, loadActiveSessionView, the reserved volume slot in Session.tsx, copy guard"
provides:
  - "Pure volume math on centikg: isWorkingSet, effectiveLoadCentikg, volumeCentikg, wholeKg, remainderDisplay, barFractions"
  - "Time-zone-aware bodyweight resolution: localDateIn, bodyweightOnOrBefore"
  - "findBaseline (same-label baseline pick) and loadBodyweights"
  - "useSessionComparison live-query hook, VolumeBar (lg/sm), SessionVolumeCard in the /session slot, copy/volume.ts"
affects: [03-02, 03-03, phase-04-history-and-start-screen, phase-05-stats]

actuals:
  tokens: 21000
  tasks: 3
  commits: 5
plan_head_before: 7e48a8df0d9c6a234425cf8919707dcf38cbd387
plan_head_after: 8f9eb4cdacdb008f401e9fbf052711bd27fb5192

tech-stack:
  added: []
  patterns:
    - "Integers in centikg until display; rounding only in wholeKg and remainderDisplay"
    - "Live query keyed on labelKey and session id with an error sentinel so the hook never throws in render"
    - "Dynamic bar geometry as inline style percentages (two decimals), static look as Chakra tokens"

key-files:
  created:
    - src/domain/stats/volume.ts
    - src/domain/stats/volume.test.ts
    - src/domain/stats/bodyweight.ts
    - src/domain/stats/bodyweight.test.ts
    - src/db/comparisonRepo.ts
    - src/db/comparisonRepo.test.ts
    - src/ui/hooks/useSessionComparison.ts
    - src/ui/session/VolumeBar.tsx
    - src/ui/session/SessionVolumeCard.tsx
    - src/ui/session/SessionVolumeCard.test.tsx
    - src/ui/copy/volume.ts
  modified:
    - src/ui/screens/Session.tsx

key-decisions:
  - "isWorkingSet, effectiveLoadCentikg and volumeCentikg live in volume.ts (no load.ts), as the plan states, so later plans import both from one module"
  - "The baseline is valued with the bodyweight resolved for the baseline session's own localDate and timezone, never today's (Pitfall 12)"
  - "The no-baseline sentence uses the active session's label; the baseline heading uses the baseline session's stored label"
  - "Bar fill and marker positions are inline style percentages, since a dynamic value per render would otherwise mint an emotion class per value"

patterns-established:
  - "Volume figures are computed on read; nothing derived is stored in Dexie"
  - "Card slot renders null until the first live-query answer; failure shows the error line in the same section"

requirements-completed: [SESS-05, EXER-04]

coverage:
  - id: D1
    description: "Session volume card on /session: heading with last same-label session and date, current total, / last kg, and n to go (rounded up) or +n (rounded down)"
    requirement: SESS-05
    verification:
      - kind: automated_ui
        ref: "src/ui/session/SessionVolumeCard.test.tsx#compares the active session with the last finished session of the same label"
        status: pass
      - kind: unit
        ref: "src/domain/stats/volume.test.ts#remainderDisplay"
        status: pass
    human_judgment: false
  - id: D2
    description: "Marker fixed at 87.5% of the track and fill = current / max(last / 0.875, current); no colour change or animation at any total"
    requirement: SESS-05
    verification:
      - kind: unit
        ref: "src/domain/stats/volume.test.ts#barFractions"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/SessionVolumeCard.test.tsx#draws the bar with the marker at 87.5% and the fill at 71.56% for 6,420 of 7,850 kg"
        status: pass
    human_judgment: true
    rationale: "Geometry is asserted; the visual look at 360px and on the phone (track, marker contrast, no colour change) is a human judgment, listed for 03-MANUAL-TESTS.md"
  - id: D3
    description: "Baseline pick: newest finished session with the same labelKey and at least one working set; active, warm-up-only and other-label sessions skipped; no-baseline state otherwise"
    requirement: SESS-05
    verification:
      - kind: integration
        ref: "src/db/comparisonRepo.test.ts#findBaseline"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/SessionVolumeCard.test.tsx#shows the no-baseline state for the first session of a label"
        status: pass
    human_judgment: false
  - id: D4
    description: "Bodyweight exercises count the bodyweight on or before the session's own date in its own zone plus added load; assisted counts as external; a missing bodyweight shows the not-set line"
    requirement: EXER-04
    verification:
      - kind: unit
        ref: "src/domain/stats/bodyweight.test.ts#bodyweightOnOrBefore"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/SessionVolumeCard.test.tsx#bodyweight (EXER-04)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Loading renders nothing, a throwing query shows the error line, a 0 kg baseline hides the bar and keeps the numbers"
    verification:
      - kind: automated_ui
        ref: "src/ui/session/SessionVolumeCard.test.tsx#loading and failure"
        status: pass
    human_judgment: false

duration: 6min
completed: 2026-12-05
status: complete
---

# Phase 3 Plan 01: Session Volume Card Summary

**Session volume card on /session comparing working volume with the last same-label session (n to go / +n, marker at 87.5%, no-baseline state), built on shared centikg volume and time-zone-aware bodyweight functions**

## Performance

- **Duration:** 6 min
- **Started:** 2026-12-05T01:42:10Z
- **Completed:** 2026-12-05T01:48:05Z (production code; SUMMARY committed after)
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files modified:** 12 (11 created, 1 modified)

## Accomplishments

- `/session` shows the volume card in Phase 2's reserved slot: heading "Volume vs last {label}" with the baseline date, current total, "/ {last} kg" and "{n} to go" or "+{n}", with accessible names for the right side.
- Shared pure math (`volume.ts`, `bodyweight.ts`) that Phases 4 and 5 reuse: centikg integers, display rounding only at the edge, bodyweight resolved per session date and frozen time zone with a device-zone fallback for invalid imported zone names.
- `findBaseline` picks the newest finished same-label session that has a working set; `useSessionComparison` serves one live query (baseline and bodyweights) with an error sentinel, and computes the current figure from the already-live view.
- `VolumeBar` (lg 16px / sm 8px) with a 2px marker; the sm size is ready for the exercise cards in a later plan.

## Task Commits

1. **Task 1: tracer, math, baseline query, card, slot** - `c3bf8ac` (feat)
2. **Task 2: table tests (RED)** - `8b921a5` (test); **implementation (GREEN)** - `65f723b` (feat)
3. **Task 3: bar, bodyweight and card states (RED)** - `14b2587` (test); **implementation (GREEN)** - `8f9eb4c` (feat)

**Plan metadata:** committed with this SUMMARY (docs).

## TDD notes

- **Task 2 RED:** `barFractions` tests failed with "barFractions is not a function" and `bodyweight.test.ts` could not resolve its import (module absent). Both are the planned missing-behavior failures (symbol missing rather than a wrong value, which is the only form a not-yet-existing function can fail in). Remainder, whole-kg and working-set tests passed already because Task 1 had shipped those functions; `comparisonRepo` tests also passed for the same reason. GREEN then surfaced one real defect (see Deviations).
- **Task 3 RED:** the bar geometry, the bodyweight-not-set line and the bodyweight-in-totals test failed on their assertions (no `volume-bar-*` elements, no bodyweight line, totals without bodyweight). The zero-baseline, loading and error tests passed at RED because Task 1 already rendered null while loading, had the error sentinel, and the bar did not yet exist (a missing bar satisfies "no bar"); they stay as regression pins.
- The formal `check tdd-red-evidence` classifier was not run: `workflow.tdd_mode` is not enabled in `.planning/config.json`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] remainderDisplay returned -0 for equal totals**
- **Found during:** Task 2 (GREEN run of the equal-totals table row)
- **Issue:** `Math.floor(-diff / 100)` is `-0` when last equals current, and `toEqual` and `Intl.NumberFormat('en-GB')` both keep the sign: the card would have shown `+-0` instead of `+0` (SESS-05 truth: "'+0' when equal").
- **Fix:** `Math.floor(-diff / 100) + 0` with a comment.
- **Files modified:** `src/domain/stats/volume.ts`
- **Verification:** `volume.test.ts` row `[78_500, 78_500, { kind: 'over', kg: 0 }]` passes.
- **Committed in:** `65f723b`

**2. [Rule 3 - Blocking] Type errors in useSessionComparison after adding bodyweights**
- **Found during:** Task 3 (`npm run check`)
- **Issue:** An explicit generic on `useLiveQuery` has a different arity, and `typeof answer === 'object'` does not exclude `null`.
- **Fix:** Typed the querier return instead of the generic and narrowed with the two sentinels.
- **Files modified:** `src/ui/hooks/useSessionComparison.ts`
- **Verification:** `tsc --noEmit` and the full suite pass.
- **Committed in:** `8f9eb4c`

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking)
**Impact on plan:** Both necessary for correctness; no scope change. Two small ordering notes: `loadBodyweights` landed in Task 1 (Task 2's tests needed it and it is a one-liner), and the `data-testid` hooks on `VolumeBar` exist so the aria-hidden bar geometry can be asserted.

## Issues Encountered

- A fresh worktree session seeded for a test is "stale" (over 6 hours since its last set) when its sets are dated before the faked `Date`; the test helper dates the live session's sets 5 minutes before "now". Not a product issue.

## Known Stubs

None. The bar's `sm` size has no caller yet by design (the exercise cards in a later plan use it).

## Threat Flags

None. Mitigations in the plan's threat model are in place: T-03-01 (invalid imported time zone falls back to the device zone, covered by `bodyweight.test.ts`) and T-03-02 (querier catches and returns the error sentinel, covered by `SessionVolumeCard.test.tsx`). No new endpoints, packages or storage.

## Manual checks for 03-MANUAL-TESTS.md (phone or device only)

- The volume card at 360px width: a 5-digit total with "/ {last} kg" and "{n} to go" wraps the right side to its own line without clipping (the plan defers the 360px backstop to 03-10).
- A long session label is one line with an ellipsis while the date never truncates.
- The bar reads clearly on the phone (lime fill on `bg.emphasized`, 2px marker visible), and nothing changes colour or animates when the total passes last time.
- The loading gap: before the first live-query answer the slot keeps its 24px of padding but no card; confirm it does not look like a layout jump on a cold start.

## Verification

- `npx vitest run src/domain/stats src/db/comparisonRepo.test.ts src/ui/session` passes (as part of the full suite).
- `npm run check` (biome, tsc, vitest): 53 files, 610 passed, 1 skipped, exit 0.
- `npm run build` (copy guard plus vite build): exit 0.
- No Playwright in this plan (03-10 owns the e2e suite).
- Acceptance greps: `SessionVolumeCard` in Session.tsx = 2, `'[labelKey+startedAt]'` in comparisonRepo.ts = 1, `Intl.NumberFormat('en-GB')` in copy/volume.ts = 1, `export function bodyweightOnOrBefore` = 1, `export function barFractions` = 1, `VolumeBar` in the card = 2, `bodyweightOnOrBefore(` in the hook = 2. Task 2 suite: 35 tests; card suite: 10 tests.

## Next Phase Readiness

- `volume.ts`, `bodyweight.ts` and `comparisonRepo.ts` are ready for 03-02 onward (exercise card comparison, e1RM) and for the Phase 4 and 5 reuse.
- `VolumeBar size="sm"` is ready for the exercise card volume line.

## Self-Check: PASSED

All files listed under key-files exist; commits c3bf8ac, 8b921a5, 65f723b, 14b2587, 8f9eb4c are on the branch; `npm run check` and `npm run build` pass.

---
*Phase: 03-volume-to-beat-rest-timer*
*Completed: 2026-12-05*
