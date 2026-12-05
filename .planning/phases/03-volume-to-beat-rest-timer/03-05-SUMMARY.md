---
phase: 03-volume-to-beat-rest-timer
plan: 05
subsystem: ui
tags: [bodyweight, dexie, chakra-drawer, settings, tdd]

requires:
  - phase: 03-volume-to-beat-rest-timer
    provides: "03-02 Settings.tsx with SessionSettingsSection first; settingsRepo and backup scheduler wiring"
provides:
  - "bodyweight commands: parseBodyweightInput, saveBodyweight (same-day replace), deleteBodyweight"
  - "BodyweightSheet bottom drawer reused by Settings and (03-08) the exercise card"
  - "Settings Bodyweight section: Latest, Update/Enter, Recent entries (5 newest), delete with danger confirmation"
  - "bodyweightCopy and formatEntryDate, including the card.line / card.notSet strings 03-08 consumes"
affects: [03-08 exercise card bodyweight line, 03 volume calculations that read bodyweights]

actuals:
  tokens: 7800
  tasks: 2
  commits: 3
plan_head_before: 94e71000e696f8857ceb4d325371ad7df488351d
plan_head_after: 7364406e09e9d287bb9600d2e06256fba607922d

tech-stack:
  added: []
  patterns:
    - "Command over an existing table with outcome union and error-name-only logging (createExercise shape)"
    - "Drawer form component mounted only while open (lazyMount + unmountOnExit) so field state resets on every open"

key-files:
  created:
    - src/app/commands/bodyweight.ts
    - src/app/commands/bodyweight.test.ts
    - src/ui/copy/bodyweight.ts
    - src/ui/session/BodyweightSheet.tsx
    - src/ui/settings/BodyweightSection.tsx
    - src/ui/settings/BodyweightSection.test.tsx
  modified:
    - src/ui/screens/Settings.tsx

key-decisions:
  - "Parse by shifting the decimal point in text (Number('82.45e1') = 824.5) so half-steps round exactly, not through float multiplication"
  - "Delete dialog keeps the targeted entry in state while closing so its body text does not blank during the exit"
  - "Added deleteDialog.failed copy so a failed delete shows an inline error in the dialog instead of silently staying open"

patterns-established:
  - "Loading state of a live list renders no empty-state text until the first query result"

requirements-completed: [EXER-04]

coverage:
  - id: D1
    description: "Settings has a Bodyweight section after Session with Latest ('{kg} kg · {date}' or 'Not set') and an Update/Enter button"
    requirement: EXER-04
    verification:
      - kind: automated_ui
        ref: "src/ui/settings/BodyweightSection.test.tsx#shows the Bodyweight section after Session with Not set and an Enter button"
        status: pass
    human_judgment: false
  - id: D2
    description: "Entering 82,4 and saving shows 82.4 kg as Latest dated today and requests the settings-change backup"
    requirement: EXER-04
    verification:
      - kind: automated_ui
        ref: "src/ui/settings/BodyweightSection.test.tsx#Save with 82,4 shows 82.4 kg and today as Latest and requests the backup"
        status: pass
    human_judgment: false
  - id: D3
    description: "Input parsing accepts . or , decimals, rounds to 0.1 kg, enforces 30 to 300 kg"
    requirement: EXER-04
    verification:
      - kind: unit
        ref: "src/app/commands/bodyweight.test.ts#parseBodyweightInput (T-03-09)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Same-local-day save replaces the earlier entry; other days are kept; invalid writes nothing; failure returns failed"
    requirement: EXER-04
    verification:
      - kind: unit
        ref: "src/app/commands/bodyweight.test.ts#saveBodyweight (EXER-04)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Recent entries list (5 newest, empty line), delete confirmation with Keep entry / Delete entry, backup request on delete"
    requirement: EXER-04
    verification:
      - kind: automated_ui
        ref: "src/ui/settings/BodyweightSection.test.tsx#recent entries and delete"
        status: pass
    human_judgment: false
  - id: D6
    description: "Sheet validation message, failed-write message with input kept, Close without saving writes nothing"
    requirement: EXER-04
    verification:
      - kind: automated_ui
        ref: "src/ui/settings/BodyweightSection.test.tsx#recent entries and delete"
        status: pass
    human_judgment: false
  - id: D7
    description: "Sheet ergonomics on a phone: decimal keypad, autofocus, sheet height, 48px targets, Android Back closes the sheet"
    verification: []
    human_judgment: true
    rationale: "Keypad, focus and Android Back behaviour cannot be asserted in happy-dom; listed for 03-MANUAL-TESTS.md"

duration: 11min
completed: 2026-12-05
status: complete
---

# Phase 3 Plan 05: Bodyweight entry in Settings Summary

**Bodyweight can be entered, corrected the same day, reviewed and deleted from a Settings section through a bottom sheet (`.`/`,` decimal, 30 to 300 kg, 0.1 kg rounding) that 03-08 reuses from the card.**

## Performance

- **Duration:** 11 min
- **Started:** 2026-12-05T01:45:00Z
- **Completed:** 2026-12-05T01:56:15Z
- **Tasks:** 2
- **Files modified:** 7 (6 created, 1 modified)

## Accomplishments

- `parseBodyweightInput`, `saveBodyweight` (one rw transaction, same-local-day replace, reads only `measuredAt` within 48 h of now) and `deleteBodyweight` over the existing v1 `bodyweights` table. No schema or export change.
- `BodyweightSheet` Chakra bottom Drawer with the contract props `{ open, onClose, latestCentikg }`, prefilled with the latest value, validation on Save, failure keeps the input, Back/backdrop/Close write nothing, `requestBackup('settings-change')` on save.
- `BodyweightSection` in Settings right after Session: Latest row with Update/Enter, Recent entries (5 newest, 48px rows, trash buttons), empty line, danger `ConfirmDialog`.
- `copy/bodyweight.ts` with every UI-SPEC string plus `card.line`, `card.notSet` and `formatEntryDate`.

## Task Commits

1. **Task 1: tracer, enter a bodyweight in Settings and see it as Latest** - `d99c6e4` (feat)
2. **Task 2 RED: failing tests for entries list and delete** - `84b29d5` (test)
3. **Task 2 GREEN: recent entries and delete with confirmation** - `7364406` (feat)

**Plan metadata:** committed with this SUMMARY (docs: complete plan)

## TDD (Task 2)

- **RED:** `bodyweight.test.ts` (28 tests) and 8 new UI rows in `BodyweightSection.test.tsx`. Running `npx vitest run src/ui/settings/BodyweightSection.test.tsx` gave 4 failed, 6 passed. The 4 failures were `Unable to find ... Recent entries` / `Unable to find role="button" and name "Delete 80 kg entry from 5 Dec"`, i.e. the target UI did not exist, on the planned assertions (semantic assessment: genuine, not a setup or import fault).
- **Honest note on RED coverage:** the command tests and the sheet validation/failure/close rows passed at RED, because Task 1 (a tracer, production quality) already implemented the command and sheet exactly as plan Task 1 steps 1 and 3 specify. Those tests are characterization tests of already-shipped behaviour; the RED that gated implementation was the entries list and delete flow. `gsd_run check tdd-red-evidence` was not run (plan `type: execute`, not `type: tdd`).
- **GREEN:** list, trash buttons, `ConfirmDialog tone="danger"`, `requestBackup` on delete. All 73 tests in the touched scope pass.
- **REFACTOR:** none.

## Files Created/Modified

- `src/app/commands/bodyweight.ts` - parse, same-day-replace save, delete
- `src/app/commands/bodyweight.test.ts` - 28 command tests
- `src/ui/copy/bodyweight.ts` - strings and `formatEntryDate`
- `src/ui/session/BodyweightSheet.tsx` - shared bottom sheet
- `src/ui/settings/BodyweightSection.tsx` - Settings section with list and delete
- `src/ui/settings/BodyweightSection.test.tsx` - 10 UI tests
- `src/ui/screens/Settings.tsx` - renders `BodyweightSection` after `SessionSettingsSection`

## Decisions Made

- Parsing shifts the decimal point textually (`Number('82.45e1')`) so half-step rounding is exact.
- The delete dialog keeps the targeted entry in state while closing so the body text does not blank during the exit transition.
- Entry list renders nothing until the first live-query result, so the empty line never flashes before data arrives (tests use `findByText` for it).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Inline error for a failed delete**
- **Found during:** Task 2
- **Issue:** `deleteBodyweight` can return `'failed'`; the plan only handled `'deleted'`, which would leave the dialog open with no explanation.
- **Fix:** Added `bodyweightCopy.deleteDialog.failed` ('Bodyweight entry not deleted. Try again.') and pass it to `ConfirmDialog`'s `error` prop.
- **Files modified:** `src/ui/copy/bodyweight.ts`, `src/ui/settings/BodyweightSection.tsx`
- **Verification:** copy guard and full check pass. No dedicated test for this path.
- **Committed in:** `d99c6e4`, `7364406`

---

**Total deviations:** 1 auto-fixed (1 missing critical)
**Impact on plan:** Small copy addition for a failure path; no scope change.

## Issues Encountered

- `npm ci` was needed first (the `.claude/gsd-core` tree and `node_modules` are absent from a fresh worktree).
- One isolated run of `npx vitest run src/app/commands/bodyweight.test.ts src/ui/settings` showed 1 failed test that I could not reproduce in three reruns or in the full `npm run check` (695 passed). I did not capture which test it was; the first run came right after the empty-state test was changed from `getByText` to `findByText`. Treat as a possible timing flake in happy-dom Drawer/Dialog tests and re-check if it recurs in CI.
- The `<verify>` and acceptance greps in Task 1 were satisfied; the ledger file for the commit count was created after the first commit (base recorded manually as the worktree base).

## Phone-only checks for 03-MANUAL-TESTS.md

- Bodyweight sheet: decimal keypad appears (`inputMode="decimal"`), field is focused on open, sheet clears the gesture bar (`max(insetBottom, 24px)`).
- Android Back closes the sheet and the delete dialog without saving or deleting.
- Entering `82,4` with a comma keyboard works on the device keyboard in use.
- 48px tap targets for Update/Enter and the trash buttons at 360px width.

## Known Stubs

None.

## Threat Flags

None. T-03-09 (input tampering) is mitigated by `parseBodyweightInput` and covered by `bodyweight.test.ts`; T-03-10 is accepted and stated in the sheet helper.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 03-08 can import `BodyweightSheet` and `bodyweightCopy.card.*` / `formatEntryDate` as specified in the plan's interfaces block.
- No e2e spec was added or touched by this plan, so none was run.

---
*Phase: 03-volume-to-beat-rest-timer*
*Completed: 2026-12-05*

## Self-Check: PASSED

All created files exist and commits `d99c6e4`, `84b29d5`, `7364406` are ancestors of HEAD.
