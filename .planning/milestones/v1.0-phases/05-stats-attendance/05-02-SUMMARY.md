---
phase: 05-stats-attendance
plan: 02
subsystem: settings
tags: [dexie, settings, react, chakra, stepper-sheet, stats]

requires:
  - phase: 03-session-ergonomics
    provides: "SettingsRow / SectionCard / BodyweightSheet drawer pattern, settingsRepo validate-on-read, requestBackup('settings-change')"
provides:
  - "settingsRepo readers readWeeklySessionTarget / readHardSetMaxRirHalves, loadStatsSettings, DEFAULT_STATS_SETTINGS and the range constants"
  - "setWeeklySessionTarget / setHardSetThreshold commands (rounded, clamped, one transaction, 'saved' | 'unchanged' | 'failed')"
  - "TargetSheet / ThresholdSheet shared stepper sheets (optional returnFocusTo)"
  - "useStatsSettings live hook (undefined until first answer, defaults on a failed read)"
  - "Settings 'Stats' section after Bodyweight, MinusIcon, settingsCopy.stats"
affects: [05-09 stats cards (caption buttons open the same sheets and read useStatsSettings)]

actuals:
  tokens: 10100
  tasks: 3
  commits: 5
plan_head_before: ef01d30e37bd85a1a4d0f6c06fb53094b2f1fb8d
plan_head_after: 1923aac

tech-stack:
  added: []
  patterns:
    - "Settings value as a Button that opens a Drawer stepper sheet; the sheet owns the draft and the save flow, the opener owns focus return via finalFocusEl"
    - "Half-RIR stored as integers 0..10, compared as integers, displayed through formatRir"

key-files:
  created:
    - src/app/commands/statsSettings.ts
    - src/app/commands/statsSettings.test.ts
    - src/ui/stats/StatsSettingSheets.tsx
    - src/ui/stats/useStatsSettings.ts
    - src/ui/settings/StatsSettingsSection.tsx
    - src/ui/settings/StatsSettingsSection.test.tsx
  modified:
    - src/db/settingsRepo.ts
    - src/db/settingsRepo.test.ts
    - src/ui/screens/Settings.tsx
    - src/ui/components/icons.tsx
    - src/ui/copy/settings.ts

key-decisions:
  - "Settings keys weeklySessionTarget and hardSetMaxRirHalves are plain settings rows: no Dexie version, no formatVersion change (D-12)"
  - "The backup is requested by the shared sheet after a 'saved' outcome, following the SessionSettingsSection caller pattern, not inside the command"
  - "Sheets accept an optional returnFocusTo (same shape as LogSetSheet) wired to Drawer finalFocusEl; the binding sheet props for 05-09 are otherwise unchanged"
  - "Each sheet open mounts its own StepperForm (key per open) so a reopen during the exit animation never shows a stale draft"

patterns-established:
  - "StepperSheet: config object (copy, bounds, text, announcements, write command) drives both sheets"

requirements-completed: [STAT-04, STAT-08]

coverage:
  - id: D1
    description: "Settings 'Stats' section with 'Weekly session target' and 'Hard-set RIR threshold' value buttons and accessible names, after Bodyweight"
    requirement: STAT-08
    verification:
      - kind: automated_ui
        ref: "src/ui/settings/StatsSettingsSection.test.tsx#raises the weekly target from 3 to 4 end to end and requests the backup"
        status: pass
    human_judgment: false
  - id: D2
    description: "Readers return only safe integers inside range (target 1..14, half-RIR 0..10) else the default; junk import rows never skew a figure"
    requirement: STAT-04
    verification:
      - kind: unit
        ref: "src/db/settingsRepo.test.ts#readWeeklySessionTarget / readHardSetMaxRirHalves / loadStatsSettings"
        status: pass
    human_judgment: false
  - id: D3
    description: "Commands round, clamp, skip no-op writes, keep last write, and fail without leaking the value"
    requirement: STAT-08
    verification:
      - kind: unit
        ref: "src/app/commands/statsSettings.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Sheet behaviour: stepper bounds, threshold half steps (RIR 3.5), unchanged Save / Close / Back write nothing, failed save keeps the sheet and value with role=alert, focus returns to the opener"
    requirement: STAT-04
    verification:
      - kind: automated_ui
        ref: "src/ui/settings/StatsSettingsSection.test.tsx#sheets"
        status: pass
    human_judgment: false
  - id: D5
    description: "Thumb ergonomics of the sheets on a phone (48px steppers, reach, Android Back, TalkBack announcements)"
    verification: []
    human_judgment: true
    rationale: "happy-dom has no layout, real Back button or screen reader; listed for 05-MANUAL-TESTS.md"

duration: 15min
completed: 2026-12-05
status: complete
---

# Phase 5 Plan 02: Stats settings Summary

**Weekly session target (1..14) and hard-set RIR threshold (RIR 0..5 in halves, stored as half-RIR 0..10) configurable from a new Settings 'Stats' section: validate-on-read defaults, clamped one-transaction commands, one shared stepper bottom sheet, and a live settings hook for the 05-09 cards.**

## Performance

- **Duration:** about 15 min
- **Started:** 2026-12-05T03:28Z (approx.)
- **Completed:** 2026-12-05T03:43Z
- **Tasks:** 3 (tracer, two TDD)
- **Files modified:** 11 (6 created, 5 modified)

## Accomplishments

- `readWeeklySessionTarget` and `readHardSetMaxRirHalves` accept only a safe integer in range, else 3 and 6 (RIR 3); `loadStatsSettings` reads both keys; no rounding of `2.5` or `'3'`.
- `setWeeklySessionTarget` and `setHardSetThreshold`: `Math.round`, clamp, one `rw` transaction on `settings`, `'unchanged'` when the reader already returns the value (no `put`), `'failed'` logs `error.name` only.
- `TargetSheet` and `ThresholdSheet` (one internal `StepperSheet`): 48px Minus/Plus `IconButton`s disabled at the bounds, 34px value over the caption, a hidden polite value announcement, helper, `role="alert"` failure line, `Close without saving` and accent Save; Save with an unchanged draft closes without a write; `requestBackup('settings-change')` only after `'saved'`.
- `StatsSettingsSection` mounted right after `BodyweightSection`; value buttons read `3 / week` and `RIR ≤ 3` with the spec accessible names; a polite region announces `Weekly target set to {n}.` / `Hard-set threshold set to RIR {v}.`.
- `useStatsSettings`, `MinusIcon`, `settingsCopy.stats` (with `≤` U+2264) in place for 05-09.

## Task Commits

1. **Task 1 (tracer): end-to-end raise-the-weekly-target slice** - `12a1425` (feat)
2. **Task 2: readers and commands at the bounds** - `c93b070` (test)
3. **Task 3: sheet behaviour** - `876d9ce` (test, RED: focus case), `d3bb6ae` (fix, GREEN), `1923aac` (refactor, per-command transaction)

**Plan metadata:** the docs commit that adds this SUMMARY.

## TDD Gate Compliance

- **Task 3 (RED/GREEN honoured):** RED commit `876d9ce` ran 12 tests, 11 passed and `returns focus to the button that opened the sheet after a save` failed on its own assertion (`document.activeElement` was `<body>`, expected the opener button); semanticAssessment: the target test executed and failed for the planned reason (focus not restored). GREEN `d3bb6ae` adds `returnFocusTo` wired to Drawer `finalFocusEl`; 12/12 pass. REFACTOR `1923aac` kept tests green.
- **Task 2 (no real RED):** the plan makes Task 1 a production-quality tracer that already carries the readers and commands (Task 1 step 1 and 2), so every Task 2 case passed on arrival (unexpected GREEN by design, not a wrong test). Substitute evidence: a mutation run (range check in the readers and the clamp in the commands removed) failed 10 of 64 tests across both files, then the source was restored. There is therefore a `test(05-02)` commit (`c93b070`) with no `feat`/`fix` commit of its own for Task 2; the plan-level `feat` is the tracer `12a1425`.
- The `tdd-red-evidence` classifier was not run (no `.gsd/tdd-evidence` record; the unattended build relied on the in-session test output above).

## Files Created/Modified

- `src/db/settingsRepo.ts` - constants, `StatsSettings`, `DEFAULT_STATS_SETTINGS`, the two readers, `loadStatsSettings` (`saveSetting` untouched)
- `src/app/commands/statsSettings.ts` - the two commands and `StatsSettingOutcome`
- `src/ui/stats/StatsSettingSheets.tsx` - `TargetSheet`, `ThresholdSheet`
- `src/ui/stats/useStatsSettings.ts` - live settings hook
- `src/ui/settings/StatsSettingsSection.tsx` - Settings section
- `src/ui/screens/Settings.tsx` - mounts the section after Bodyweight
- `src/ui/components/icons.tsx` - `MinusIcon`
- `src/ui/copy/settings.ts` - `settingsCopy.stats`
- `src/db/settingsRepo.test.ts`, `src/app/commands/statsSettings.test.ts`, `src/ui/settings/StatsSettingsSection.test.tsx` - 64 + 12 tests across the plan's three files

## Decisions Made

See `key-decisions` above. The backup request lives in the sheet (not the command), matching the plan's stated deviation from D-24/D-27 wording.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Focus was not returned to the opener after a save**
- **Found during:** Task 3 (the focus behaviour test)
- **Issue:** the first implementation focused the opener from a `setTimeout` after closing; while the drawer was still exiting the focus trap won and focus ended on `<body>`.
- **Fix:** optional `returnFocusTo` prop on both sheets wired to Drawer `finalFocusEl` (the established `LogSetSheet` pattern); the section passes the two button refs.
- **Files modified:** `src/ui/stats/StatsSettingSheets.tsx`, `src/ui/settings/StatsSettingsSection.tsx`
- **Verification:** `StatsSettingsSection.test.tsx` 12/12
- **Committed in:** `d3bb6ae`

**2. [Rule 2 - Missing critical] Per-open form key**
- **Found during:** Task 3
- **Issue:** with `unmountOnExit`, an open that lands during the previous exit animation would reuse the old form and its stale draft (the same hazard `LogSetSheet` documents).
- **Fix:** each open increments a counter used as the `StepperForm` key.
- **Committed in:** `d3bb6ae`

**3. [Plan literal] Failure test uses a rejected `settings.put` instead of mocking the command**
- The plan says to mock `setWeeklySessionTarget` to `'failed'`; the test spies `db.settings.put` to reject, which exercises the real command and the sheet together and avoids a file-wide `vi.mock` of the command.

**4. [Plan literal] `commands` acceptance grep**
- `grep -c "transaction('rw'"` needed 2; the first version shared one helper (1 match). Refactored so each command opens its own transaction (`1923aac`).

---

**Total deviations:** 4 (1 bug, 1 missing-critical, 2 plan-literal adjustments). **Impact on plan:** no scope creep; all within the plan's files.

## Issues Encountered

- `npm run check` reports one pre-existing biome info (a template-literal suggestion in a Phase 4 test); out of scope, not touched.
- Phone-only checks (for 05-MANUAL-TESTS.md): 48px steppers and Save reachable one-handed at 360px; Android hardware Back closes the sheet without saving; TalkBack reads the value announcement on each step and the save announcement; focus visibly returns to the Settings button after Save and Close.

## User Setup Required

None - no external service configuration required.

## Known Stubs

None.

## Threat Flags

None. T-05-05 (tampered import values), T-05-06 (backup after every `saved`) and T-05-07 (error name only) are mitigated and covered by tests.

## Next Phase Readiness

Ready for 05-09: `useStatsSettings`, `TargetSheet`, `ThresholdSheet`, `loadStatsSettings` and the `settingsCopy.stats` strings are exported with the binding signatures (plus the optional `returnFocusTo` for the card caption buttons).

## Self-Check: PASSED

- Files exist: `src/app/commands/statsSettings.ts`, `src/ui/stats/StatsSettingSheets.tsx`, `src/ui/stats/useStatsSettings.ts`, `src/ui/settings/StatsSettingsSection.tsx`, `src/ui/settings/StatsSettingsSection.test.tsx`, `src/app/commands/statsSettings.test.ts` (verified below).
- Commits `12a1425`, `c93b070`, `876d9ce`, `d3bb6ae`, `1923aac` are ancestors of HEAD.
- `npm run check` (93 files, 1310 tests passed, 1 skipped) and `npm run build` pass.

---
*Phase: 05-stats-attendance*
*Completed: 2026-12-05*
