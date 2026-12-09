---
phase: 04-saved-workouts-history
plan: 02
subsystem: session
tags: [dexie, chakra-drawer, switch, saved-workouts, finish-session, diff]

requires:
  - phase: 02-session-logging
    provides: finishSession transaction, ConfirmDialog, SessionHeader, SessionView, useBackClose
  - phase: 03-volume-to-beat-rest-timer
    provides: SessionHeader keep-awake menu and appRestService.clear() on finish/discard (kept)
provides:
  - pure diffTemplate / offeredChanges (slotId change model, stable change keys)
  - pure applyTemplateChanges (accepted-only apply, same reference when nothing applies)
  - finishSession options { acceptedChangeKeys, now } and outcome field appliedChanges
  - FinishSheet and useOfferedChanges, wired into SessionHeader
  - sessionCopy.finishSheet strings
affects: [04-11 e2e finish with one switch on, 04-MANUAL-TESTS, any later plan editing finishSession or SessionHeader]

plan_head_before: 44473b15554b777ae6387b0d1f73886867fc01a4
plan_head_after: b4cdd5d2754a274a98c25d323908b79d459528d0

actuals:
  tokens: 31000
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Change identity is a stable key (removed:{slotId}, swapped:{slotId}, added:{exerciseId}, reordered), never an index; the finish transaction recomputes the offered list and intersects it with the accepted keys"
    - "Sheet versus plain dialog is decided at the Finish tap, so the two never hand over to each other"

key-files:
  created:
    - src/domain/templates/diff.ts
    - src/domain/templates/diff.test.ts
    - src/domain/templates/apply.ts
    - src/domain/templates/apply.test.ts
    - src/ui/session/FinishSheet.tsx
    - src/ui/session/finishSheet.test.tsx
  modified:
    - src/app/commands/finishSession.ts
    - src/app/commands/finishSession.test.ts
    - src/ui/session/SessionHeader.tsx
    - src/ui/copy/session.ts

key-decisions:
  - "The choice between FinishSheet and the Phase 2 dialog is made when Finish is tapped (Dialog state 'sheet' vs 'finish'); if the offered changes vanish while the sheet is open the plain dialog takes over"
  - "An addition with no anchor (first in the session) is inserted first in the workout; an anchor that no longer exists appends"
  - "applyTemplateChanges compares the resulting slots with the original and returns the same object when a skipped swap/addition leaves them equal, so no write and no updatedAt bump happen in that case either"
  - "appliedChanges counts accepted keys present in the offered list when the row was written (a swap skipped inside apply is still counted); only used for reporting"

patterns-established:
  - "Test the sheet only after the live query has answered (a 150 ms wait in openSheet): in use the offered changes are long resolved when Finish is tapped"

requirements-completed: [SESS-13]

coverage:
  - id: D1
    description: "Finish on a session from a saved workout with sets and an offered change opens the Finish sheet; every other case keeps the Phase 2 dialogs"
    requirement: SESS-13
    verification:
      - kind: automated_ui
        ref: "src/ui/session/finishSheet.test.tsx#Finish without offered changes keeps the Phase 2 dialog"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/finishSheet.test.tsx#offers Remove B switched off and removes B from the workout when it is switched on"
        status: pass
    human_judgment: false
  - id: D2
    description: "Change rows in fixed order with exact labels, all switches off, live count line"
    requirement: SESS-13
    verification:
      - kind: automated_ui
        ref: "src/ui/session/finishSheet.test.tsx#lists removal, swap, addition and order rows in that order with the exact labels, all off"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/finishSheet.test.tsx#states the effect of the switches in a polite live count line"
        status: pass
    human_judgment: false
  - id: D3
    description: "diffTemplate, offeredChanges and applyTemplateChanges for every change kind, combination and stale-workout case"
    requirement: SESS-13
    verification:
      - kind: unit
        ref: "src/domain/templates/diff.test.ts and apply.test.ts (36 tests)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Only switched-on changes are written, in the finish transaction, with rollback; nothing switched on leaves the workout row untouched"
    requirement: SESS-13
    verification:
      - kind: unit
        ref: "src/app/commands/finishSession.test.ts#rolls the whole finish back when the workout write fails"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/finishSheet.test.tsx#leaves the workout row untouched when the switch stays off"
        status: pass
    human_judgment: false
  - id: D5
    description: "Keep logging, Back and failure behaviour keep the switch state; failed finish shows the failure line"
    requirement: SESS-13
    verification:
      - kind: automated_ui
        ref: "src/ui/session/finishSheet.test.tsx#closes on Keep logging without writing and keeps the switches for the next open"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/finishSheet.test.tsx#shows the failure line above the footer and keeps the switches when the finish is rejected"
        status: pass
    human_judgment: false
  - id: D6
    description: "At 360px a Replace row with two 40-character names wraps beside its top-aligned switch without horizontal overflow; the body scrolls inside 85dvh on a real phone"
    requirement: SESS-13
    verification:
      - kind: automated_ui
        ref: "src/ui/session/finishSheet.test.tsx#wraps two 40-character names beside a top-aligned switch (computed styles only, no layout in happy-dom)"
        status: pass
    human_judgment: true
    rationale: "happy-dom has no layout, so real overflow at 360px and the 85dvh scroll are backstop checks on a device (04-MANUAL-TESTS.md)"

duration: 25min
completed: 2026-12-05
status: complete
---

# Phase 4 Plan 02: Finish sheet for saved-workout changes Summary

**At Finish, a session started from a saved workout gets one switch per change (removals, swaps, additions, order), all off, and only switched-on changes are written to the workout inside the finish transaction, via slotId-keyed pure diff/apply functions and a Chakra bottom-drawer FinishSheet.**

## Performance

- **Duration:** about 25 min
- **Completed:** 2026-12-05
- **Tasks:** 3 (1 tracer, 2 TDD-marked)
- **Files modified:** 10 (6 created, 4 modified)

## Accomplishments

- `diffTemplate` / `offeredChanges` compare `baseSlots` with the cards by slotId, with the re-add pre-pass, zero-set rule and current-workout filter (D-08, D-09, D-16, D-17, D-19, D-36).
- `applyTemplateChanges` applies accepted-and-offered changes only (removals, swaps with the already-present skip, reorder with template-only slots kept after their nearest preceding slot, additions after their anchor), mints ULID slot ids, returns the same object when nothing applies and otherwise moves `updatedAt` to `max(now, old + 1)`.
- `finishSession(db, id, { acceptedChangeKeys, now })` adds `database.templates` to the transaction, recomputes the offered list itself, intersects it with the accepted keys, writes the row only when it changed and reports `appliedChanges`; the zero-set discard branch ignores keys.
- `FinishSheet` (Drawer bottom, 85dvh, scrolling body, fixed header/footer, one `Switch.Root` per change, polite count line, failure line, single-flight confirm, Back closes) and `useOfferedChanges` (live query, `'none'` on any error).
- `SessionHeader` holds the switches across close and reopen and passes only keys of currently offered changes; Phase 3's `appRestService.clear()` calls are kept.

## Task Commits

1. **Task 1: tracer, finish a changed saved-workout session and switch one removal on** - `2391257` (feat)
2. **Task 2: table tests for diff, offered filter, apply and finish transaction** - `2d5a394` (test)
3. **Task 3: Finish sheet states, kept switches and plain-dialog fallbacks** - `b4cdd5d` (feat)

**Plan metadata:** the commit that adds this SUMMARY (docs).

## TDD Gate Compliance

Task 2 is marked `tdd="true"`, but its behaviours (diff/offered/apply/finishSession) were implemented in Task 1 (the tracer, which the plan requires to be production-quality and end to end), so no RED run could precede the implementation. The `test(04-02)` commit therefore holds characterization tests that passed on first run. Their sensitivity was checked by mutation: removing the "swap into an exercise already present" guard failed 1 test, and replacing `Math.max(now, old + 1)` with `now` failed 2. No `feat`/`fix` commit follows the `test(04-02)` commit for Task 2 because none was needed. Task 3 (also `tdd="true"`) likewise extended behaviour already built in Task 1; its tests passed apart from test-harness fixes described below.

- RED evidence record: not produced (no genuine RED existed for either task); not fabricated.

## Files Created/Modified

- `src/domain/templates/diff.ts` - Change/DiffCard types, `diffTemplate`, `offeredChanges`
- `src/domain/templates/apply.ts` - `applyTemplateChanges`
- `src/app/commands/finishSession.ts` - options, templates in the transaction, `appliedChanges`
- `src/ui/session/FinishSheet.tsx` - `FinishSheet`, `useOfferedChanges`
- `src/ui/session/SessionHeader.tsx` - accepted-keys state, sheet vs plain dialog
- `src/ui/copy/session.ts` - `sessionCopy.finishSheet`
- Tests: `diff.test.ts`, `apply.test.ts`, `finishSession.test.ts` (updated assertions plus 8 new), `finishSheet.test.tsx` (13 tests)

## Decisions Made

See key-decisions. Pluralisation follows the UI-SPEC string verbatim, so a single change reads "1 of 1 changes will be saved to Push." (spec copy, flagged for the morning review).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Updated the two exact `finishSession` outcome assertions in Task 1, not Task 2**
- **Found during:** Task 1 (`npm run check` is Task 1's verify and failed on the new `appliedChanges` field)
- **Fix:** changed lines 79 and 89 of `finishSession.test.ts` to `appliedChanges: 0` in the Task 1 commit
- **Committed in:** 2391257

**2. [Rule 1 - Bug] Sheet and plain dialog could hand over to each other**
- **Found during:** Task 3 (the failed-finish test: the sheet closed on a rejected finish)
- **Issue:** the sheet was opened by the single `'finish'` dialog state and the plain dialog or sheet chosen by whichever the live query had resolved. A Finish tap before the query answered showed the plain dialog and then switched to the sheet, and the sheet was then dismissed by the leaving dialog's layer when the finish failed.
- **Fix:** the choice is made at the tap (`'sheet'` vs `'finish'`); if the offered changes vanish while the sheet is open the plain dialog takes over.
- **Files modified:** `src/ui/session/SessionHeader.tsx`
- **Verification:** `src/ui/session/finishSheet.test.tsx` (13 tests) and `lifecycleFlow.test.tsx` pass
- **Committed in:** b4cdd5d

**3. [Rule 3 - Blocking] Test harness adjustments (no production change)**
- Chakra `Switch` renders `role="checkbox"` here, so the tests query that role; drawer parts are located by class, since this version has no `data-part` on the header/footer; `openSheet` waits 150 ms for the live query so tests start from the in-use state; the rejected-finish test rejects only the `status: 'finished'` update instead of the first `sessions.update` (other code may call it first).

---

**Total deviations:** 3 (1 bug, 2 blocking). **Impact on plan:** none on scope; the dialog-choice fix is behavioural but internal to the plan's files.

## Issues Encountered

- `getByRole('checkbox', { name })` threw `root.getElementById is not a function` in one run while the focus/dialog handover bug above was present; it did not recur after the fix.
- `useLiveQuery` keeps the previous result while deps change, so a Finish tap in the few milliseconds after the first set of a session can fall back to the plain dialog. Nothing is lost: the transaction is the authority and changes are simply not offered that time.

## Known Stubs

None.

## Threat Flags

None. The accepted keys cross from the sheet into the transaction, which recomputes the offered list and intersects (T-04-04); the finish and workout write share one transaction with a rollback test (T-04-05); apply skips swaps and additions whose exercise is already present (T-04-06).

## User Setup Required

None - no external service configuration required.

## For 04-MANUAL-TESTS.md (phone-only)

- At 360px, a "Replace {old} with {new}" row with two 40-character names wraps beside its top-aligned switch with no horizontal overflow.
- With many changes the sheet body scrolls inside 85dvh while the title and footer stay visible; the footer clears the gesture bar.
- Android Back with the sheet open closes it, a second Back minimises (covered in happy-dom through `dispatchBack`, but not on the device).

## Next Phase Readiness

- 04-11 can cover finish with one switch on in `e2e/workouts.spec.ts` against `FinishSheet` (checkbox role named by the change label, `Finish session` button).
- `Session.tsx` `defaultExpandedId` still falls back to the highest order (RESEARCH Pitfall 12); that belongs to another plan and was not touched.

## Self-Check: PASSED

- Created files exist (diff.ts, apply.ts, FinishSheet.tsx, the three new test files).
- Commits 2391257, 2d5a394 and b4cdd5d are on this branch.
- `npm run check` (992 passed, 1 skipped) and `npm run build` exit 0; acceptance greps pass.

---
*Phase: 04-saved-workouts-history*
*Completed: 2026-12-05*
