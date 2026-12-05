---
phase: 04-saved-workouts-history
plan: 05
subsystem: ui
tags: [dexie, react, chakra, vitest, saved-workouts, templates, backup]
requires:
  - phase: 04-saved-workouts-history
    provides: "04-01 templates, createTemplate, SavedWorkoutList; 04-03 newestWithKey, sessionFigures, loadTypeLookup"
  - phase: 03-volume-comparison
    provides: "findBaseline, loadBodyweights, wholeKg, formatSessionDate, formatVolumeKg"
provides:
  - "startFromTemplate: one-transaction start of a session from a saved workout (SESS-03)"
  - "Start pill on each saved row, hidden while a session is active, with an inline failure line"
  - "SavedWorkoutRow.last: last finished date and volume by labelKey, shown in the row meta (SESS-04)"
  - "Session opens the lowest-order card by default and pins the expanded card"
  - "Export/import round-trip test proving schema v1 and format v1 carry workouts and template sessions (D-01)"
affects: [04-06 reorder sheet, 04-04 history, phase 4 verification]

actuals:
  tokens: 10860
  tasks: 3
  commits: 4
plan_head_before: 4712b29907105940a0ef724955454ec08c5b78e1
plan_head_after: cad92e5d3f719af152009698318631263f279759

tech-stack:
  added: []
  patterns:
    - "Command returns a tagged outcome and logs only error.name (startFromTemplate mirrors startSession)"
    - "Per-workout figures come from the Phase 3 findBaseline + sessionFigures adapter inside the live query, never stored on the row"
    - "Default-expanded card pinned into chosenId once, so later reorders do not move the expansion"

key-files:
  created:
    - src/app/commands/startFromTemplate.ts
    - src/app/commands/startFromTemplate.test.ts
    - src/app/commands/templatesRoundTrip.test.ts
    - src/ui/workouts/startFromWorkout.test.tsx
  modified:
    - src/db/templateRepo.ts
    - src/ui/workouts/SavedWorkoutList.tsx
    - src/ui/screens/Session.tsx
    - src/ui/copy/workouts.ts
    - src/ui/session/startFlow.test.tsx
    - src/ui/session/sessionEdit.test.tsx
    - src/ui/workouts/createWorkout.test.tsx

key-decisions:
  - "Pinning effect only fires while chosenId is null (not whenever chosenId differs from the default): a pending expand() of a card that has not rendered yet must not be overwritten by the default"
  - "The 360px meta check asserts only what happy-dom keeps (wrap allowed, no ellipsis, clipped container); the two-line result is a device check"
  - "baseSlots are stored as copies of the kept slots, so a later edit of the workout cannot change what Finish diffs against"

requirements-completed: [SESS-03, SESS-04]

coverage:
  - id: D1
    description: "One tap on Start opens /session with the workout's exercises in saved order and the first card expanded; no prompt, no confirmation"
    requirement: SESS-03
    verification:
      - kind: automated_ui
        ref: "src/ui/workouts/startFromWorkout.test.tsx#one tap on Start opens /session with the cards in saved order and the first one expanded"
        status: pass
    human_judgment: false
  - id: D2
    description: "startFromTemplate outcomes: started (label casing, baseSlots, baseTemplateUpdatedAt, order and slotIds), already_active, not_found, empty, duplicate exercise skipped, missing exercise row still gets a card, rollback on a thrown write"
    requirement: SESS-03
    verification:
      - kind: unit
        ref: "src/app/commands/startFromTemplate.test.ts (10 tests)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Workouts, sourceTemplateId, baseSlots, baseTemplateUpdatedAt and cards' slotIds survive export and import; a deleted workout leaves a dangling sourceTemplateId; schema stays v1 and format stays 1"
    requirement: SESS-03
    verification:
      - kind: integration
        ref: "src/app/commands/templatesRoundTrip.test.ts (3 tests)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Saved row meta shows last date and volume by labelKey (warm-up-only sessions skipped, improvised sessions count, other labels ignored) or 'not done yet'"
    requirement: SESS-04
    verification:
      - kind: automated_ui
        ref: "src/ui/workouts/startFromWorkout.test.tsx#shows the last finished date and volume / counts an improvised session / says not done yet"
        status: pass
    human_judgment: false
  - id: D5
    description: "Start pills absent while a session is active; a rejected start shows the failure line under the list, stays on Train, and the next tap clears it"
    requirement: SESS-03
    verification:
      - kind: automated_ui
        ref: "src/ui/workouts/startFromWorkout.test.tsx#hides the Start pills / shows the failure under the list"
        status: pass
    human_judgment: false
  - id: D6
    description: "Saved-row meta wraps to at most two lines at 360px and the row grows while the name stays on one line"
    requirement: SESS-04
    verification: []
    human_judgment: true
    rationale: "happy-dom has no layout and drops the vendor -webkit-line-clamp declaration, so the real line count at 360px needs a device or browser check"

duration: 11min
completed: 2026-12-05
status: complete
---

# Phase 4 Plan 05: Start from a saved workout Summary

**One-tap Start on a saved workout (single transaction writing the session with sourceTemplateId/baseSlots and one card per slot), last date and volume by labelKey on each saved row, lowest-order expansion on /session, and a round-trip test proving workouts survive export/import on schema v1.**

## Performance

- **Duration:** 11 min
- **Started:** 2026-12-05T02:57:00Z
- **Completed:** 2026-12-05T03:08:00Z
- **Tasks:** 3
- **Files modified:** 11

## Accomplishments

- `startFromTemplate(database, templateId, now?)` runs one `rw` transaction over sessions, sessionExercises and templates: active session gives `already_active`, missing workout `not_found`, no slots `empty`; otherwise it writes the session (label casing adopted from the newest same-labelKey session, `sourceTemplateId`, `baseSlots` copies, `baseTemplateUpdatedAt`, localDate/timezone as startSession) and one card per kept slot with `order = position` and `slotId`. A later duplicate exerciseId is skipped; a slot whose exercise row is missing still gets its card.
- Saved rows have a `Start {name}` pill (gray, subtle, 48px) that is not rendered while a session is active, is single-flight and disabled while in flight, navigates to `/session` on success and otherwise shows `Session could not be started. Try again.` under the list, cleared on the next tap.
- `listSavedWorkouts` returns `last` per workout from `findBaseline(database, labelKey, '')` plus `sessionFigures` and one `loadBodyweights` read; the row meta reads `5 exercises · last Mon 30 Nov · 7,850 kg` or `5 exercises · not done yet`, `lineClamp=2`, linked to the row by `aria-describedby`.
- `/session` opens the lowest-order card when nothing is logged and nothing was chosen, and pins the expanded card so a later reorder (04-06) does not move it.
- Round-trip test: workout (slot order, slotIds), session links, baseSlots and card slotIds are equal after export then import; a workout deleted before export still gives a valid file; schema `verno` and `formatVersion` stay 1.

## Task Commits

1. **Task 1: tracer, tap Start and log in it** - `7db4a48` (feat)
2. **Task 2: startFromTemplate table tests and round trip** - `6fa79d1` (test; see TDD Gate Compliance)
3. **Task 3 RED: failing tests for last date and volume** - `77af00c` (test)
4. **Task 3 GREEN: last date and volume on saved rows** - `cad92e5` (feat)

**Plan metadata:** committed separately (docs: complete plan).

## Files Created/Modified

- `src/app/commands/startFromTemplate.ts` - start a session from a saved workout
- `src/app/commands/startFromTemplate.test.ts` - 10 table tests, per-file databases
- `src/app/commands/templatesRoundTrip.test.ts` - 3 export/import compatibility tests
- `src/db/templateRepo.ts` - `SavedWorkoutRow.last`, computed in `listSavedWorkouts`
- `src/ui/workouts/SavedWorkoutList.tsx` - Start pill, failure line, meta with last figures
- `src/ui/workouts/startFromWorkout.test.tsx` - 7 UI tests (start-and-order, meta rows, pill states, 360px)
- `src/ui/screens/Session.tsx` - lowest-order default, pinned expansion
- `src/ui/copy/workouts.ts` - `list.start`, `startLabel`, `metaLast`, `metaNever`
- `src/ui/session/startFlow.test.tsx`, `src/ui/session/sessionEdit.test.tsx`, `src/ui/workouts/createWorkout.test.tsx` - updated for the intended behaviour changes below

## Decisions Made

- The pin effect sets `chosenId` only while it is null. Setting it whenever it differs from the default overwrote a pending `expand()` of a just-added card (the card renders a tick later), which broke the add-exercise flow; caught by the existing sessionEdit tests.
- `baseSlots` holds copies of the kept slots, so editing the workout afterwards cannot alter what Finish compares against (tested).
- Meta uses `lineClamp="2"` as the plan specifies, although the UI-SPEC says "never truncated"; a third line would be clipped, which only a very long date plus volume at 360px could reach (the sample string is about 260px at 13px, two lines).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Existing tests asserted the superseded "highest order opens first" default**
- **Found during:** Task 1
- **Issue:** `startFlow.test.tsx` and two cases in `sessionEdit.test.tsx` expected the highest-order card to open (the behaviour Pitfall 12 and the plan deliberately change to lowest order).
- **Fix:** Swapped the Press/Row expectations to the lowest-order default; the remove case now expects the remaining card renumbered to order 0.
- **Files modified:** `src/ui/session/startFlow.test.tsx`, `src/ui/session/sessionEdit.test.tsx`
- **Verification:** `npx vitest run src/ui/session` passes (193 tests with the workouts folder)
- **Committed in:** `7db4a48`

**2. [Rule 1 - Bug] createWorkout test asserted the old meta**
- **Found during:** Task 3
- **Issue:** `createWorkout.test.tsx` looked for the bare `2 exercises`; the meta is now `2 exercises · not done yet`.
- **Fix:** Asserts `workoutsCopy.list.metaNever(2)`.
- **Files modified:** `src/ui/workouts/createWorkout.test.tsx`
- **Committed in:** `cad92e5`

**3. [Rule 1 - Bug] RED test for the 360px meta asserted a declaration happy-dom drops**
- **Found during:** Task 3 (GREEN)
- **Issue:** The RED test read `-webkit-line-clamp` from computed style; happy-dom discards vendor declarations, so it could never pass.
- **Fix:** Asserts the parts it keeps (no `nowrap`, no ellipsis, `overflow: hidden`) plus the `aria-describedby` link; the real two-line result goes to the manual list.
- **Files modified:** `src/ui/workouts/startFromWorkout.test.tsx`
- **Committed in:** `cad92e5`

---

**Total deviations:** 3 auto-fixed (3 Rule 1, all in tests)
**Impact on plan:** Test expectations followed intended behaviour changes; no production scope creep.

## TDD Gate Compliance

- **Task 3 (tdd="true"):** RED `77af00c` then GREEN `cad92e5`. RED evidence: 4 of 7 tests failed on the planned assertions (the meta text `3 exercises · last Mon 30 Nov · 7,850 kg` / `· not done yet` not found, and the 360px meta check); the 3 passing cases were the tracer's start-and-order test and the pill-state cases the tracer had already implemented. Semantic assessment: targets executed and failed because the meta line did not exist yet, not because of import, syntax or fixture faults. The 360px case also failed for a test defect (see deviation 3) and was corrected in GREEN. Evidence was read from the vitest console; no `tdd-red-evidence` record file was written.
- **Task 2 (tdd="true"): no RED phase.** `startFromTemplate` was already implemented by Task 1 (the plan makes Task 1 a tracer that ships the command), so the Task 2 tests passed on first run (unexpected green by plan construction). They were committed as a single `test(04-05)` commit. To show the tests have teeth, `slotId: slot.slotId` was temporarily changed to `slotId: null` in the command: 5 of the 13 tests failed; the change was then reverted (`git checkout`). No separate `feat` commit exists for Task 2.

## Issues Encountered

- A `git`-containing compound shell command was refused by the worktree guard; split into plain commands.
- happy-dom cannot verify layout, so the 360px check is manual.

## Known Stubs

None.

## Threat Flags

None. T-04-13 (crafted template: duplicates, zero slots) and T-04-14 (double start) are mitigated and tested: later duplicate slots are skipped, zero slots return `empty`, the `already_active` check sits inside the transaction and the pill is single-flight.

## Manual checks for 04-MANUAL-TESTS.md (phone only)

- At 360px width, a saved row with a long meta (`5 exercises · last Mon 30 Nov · 11,400 kg`) wraps to two lines, the row grows, the name stays on one line with ellipsis, and the Start pill keeps its 48px target within thumb reach.
- Tap Start on a saved workout with a slow-to-open database: the pill disables for the write and `/session` opens on the first exercise.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 04-06 (reorder sheet) can change card order freely: the expanded card is pinned in `Session.tsx`.
- Finish (04-02) has `baseSlots`, `sourceTemplateId` and card `slotId`s from this plan to diff against.
- Verified: `npm run check` (82 files, 1121 tests), `npm run build`, and `E2E_PORT=4175 npm run test:e2e` (10 passed).

## Self-Check: PASSED

- Created files exist: `src/app/commands/startFromTemplate.ts`, `startFromTemplate.test.ts`, `templatesRoundTrip.test.ts`, `src/ui/workouts/startFromWorkout.test.tsx`
- Commits present on HEAD: `7db4a48`, `6fa79d1`, `77af00c`, `cad92e5`
- Acceptance greps: `export async function startFromTemplate` 1, `startFromTemplate(` in SavedWorkoutList 1, `sessionExercise.order <` in Session.tsx 1, `kind: 'empty'` 2, `sourceTemplateId` in the round-trip test 3, `findBaseline(`/`sessionFigures(`/`loadBodyweights(` in templateRepo 1 each

---
*Phase: 04-saved-workouts-history*
*Completed: 2026-12-05*
