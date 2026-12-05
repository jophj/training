---
phase: quick-261205-fi7
plan: 01
subsystem: logging-wheel
tags: [wheel, kg, units, LOG-01]
status: complete
requirements: [LOG-01]
key-files:
  modified:
    - src/domain/units.ts
    - src/domain/units.test.ts
    - src/domain/session/prefill.test.ts
    - src/ui/components/Wheel.tsx
    - src/ui/session/LogSetSheet.test.tsx
    - src/ui/dev/WheelHarness.tsx
    - e2e/wheel-flick.spec.ts
    - e2e/volume.spec.ts
    - e2e/history.spec.ts
    - .planning/REQUIREMENTS.md
    - .planning/PROJECT.md
    - .planning/ROADMAP.md
  created:
    - src/ui/components/Wheel.test.tsx
decisions:
  - "Wheel items are plain divs styled once by the scroller css (2001 items); a test asserts no item has a class."
  - "Active item font is min(34px, 28cqi) on an inline-size container so 499.75 fits a 104 px column at 360 px."
actuals:
  tasks: 3
  commits: 3
plan_head_before: 2b034154542a73cad63512625626c7bbfaa78362
plan_head_after: c5622a6863a7093616683f2136c76fd8b7c67098
completed: 2026-12-05
---

# Quick 261205-fi7: kg wheel steps 0.25 kg Summary

The kg wheel now has 2001 positions (0 to 500 kg in 0.25 kg steps), stored as weightCentikg = index x 25. formatKg shows up to two decimals with no trailing zero (82.25, 82.5, 80). RIR formatting is unchanged.

## Commits

- 7cd0d2c feat: grid constants, two-decimal formatKg, plain wheel items, unit/prefill/Log-sheet tests (Task 1, tracer)
- 532c46c feat: container-query cap on the centred value, Wheel.test.tsx, harness on 80 kg, new e2e (Task 2)
- c5622a6 test: PageUp kg steps in volume/history e2e, requirement docs give 0.25 kg (Task 3)

## Measurements (Task 2)

- Fit test run before the cap: text width 115.156 px at 34 px in a 104 px column (fail).
- k = 115.156 / 34 = 3.387 em. N = floor(100 / 3.387) - 1 = floor(29.5) - 1 = 28.
- With `min(34px, 28cqi)`: font size 29.12px, text width 98.625 px, column 104 px (pass).
- The cap also applies to the reps and RIR wheels, so the three centred values share a size.

## Deviations from Plan

- volume.spec.ts case: the merged file (f5m did not fix it) still expected RIR 1 at set 2 with no RIR step, so I added focus on the RIR wheel plus two ArrowDown presses and a poll for RIR 1, as the plan prescribes. Volume (1,300 / 1,005) and e1RM (107.3, +0.6) figures held unchanged.
- Playwright Chromium was missing in the worktree; ran `npm run e2e:install` once.
- No other deviations. No file under src/domain/backup, src/db, src/app/commands or src/domain/session/sets.ts changed.

## Verification

- `npm run check` (Biome, tsc, Vitest): 119 files, 1674 passed, 1 skipped.
- Task 1 listed test files, typecheck and lint pass.
- Full e2e (E2E_PORT=4193): 28/28 passed, including the twelve flick-then-Log trials on the 2001-item wheel.

## Pending human check

On the phone (debug or release build): the Log sheet opens without a visible pause; the kg wheel moves in 0.25 kg steps; 112.25 is fully readable in the centred row; a 2.5 kg change (10 items) takes about two thumb swipes and is acceptable, or a follow-up is filed. Nothing was installed on the phone.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

Commits 7cd0d2c, 532c46c and c5622a6 are in the branch history; Wheel.test.tsx exists.
