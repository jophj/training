---
phase: 04-saved-workouts-history
plan: 11
subsystem: testing
tags: [playwright, e2e, touch-viewport, saved-workouts, history, 360px, manual-checklist]

requires:
  - phase: 04-saved-workouts-history
    provides: "Plans 04-01..04-10: editor, saved list, start from workout, reorder sheet, Finish sheet, history list, detail and Edit-set sheet"
  - phase: 03-volume-to-beat-rest-timer
    provides: "e2e/phase3-data.ts (importBackupFile, E2E_NOW, wheel and Log-sheet helpers)"
provides:
  - "e2e/workouts.spec.ts: three browser flows over saved workouts, session reorder, Finish with one switch on, edit and delete"
  - "e2e/history.spec.ts: browse, set edit with prefill oracle, delete with renumbering, save as workout, 360px backstops"
  - "e2e/phase4-data.ts: historyBackup() and narrowHistoryBackup() fixtures through the app serializer"
  - "04-MANUAL-TESTS.md: 16 phone-only checks in the 02-MANUAL-TESTS.md format"
affects: [phase-04-verification, 04-MANUAL-TESTS]

actuals:
  tokens: 12465
  tasks: 3
  commits: 3

plan_head_before: ef01d30e37bd85a1a4d0f6c06fb53094b2f1fb8d
plan_head_after: e89fb6d46c44bb282bca442d268b0e87bc22d2cb

tech-stack:
  added: []
  patterns:
    - "Fixtures built with the app's own serializer and imported through Settings, so Zod validation and the import path run"
    - "Overflow oracle: walk every element under a root, flag scrollWidth > clientWidth + 1 or edges outside the viewport; deliberate ellipsis lines are only checked against the viewport"
    - "Navigate by tapping nav links after an async navigate, never by an immediate page.goto (a pending replace-navigation lands after it)"

key-files:
  created:
    - e2e/workouts.spec.ts
    - e2e/history.spec.ts
    - e2e/phase4-data.ts
    - .planning/phases/04-saved-workouts-history/04-MANUAL-TESTS.md
  modified: []

key-decisions:
  - "Each test builds its own workout through the editor in a fresh context instead of sharing state (tests stay order-independent)"
  - "The 360px overflow check skips elements that cut one line with text-overflow: ellipsis (UI-SPEC makes labels and names ellipsise by design) but still requires them to sit inside the viewport; with the skip removed the check reports the long Last-session heading, so it is not vacuous"
  - "Clock pinned with page.clock.install (time keeps flowing), as the Phase 3 specs do, instead of setFixedTime"

patterns-established:
  - "Phase 4 e2e specs import helpers from phase3-data.ts and copy strings from src/ui/copy/* instead of retyping them"

requirements-completed: [SESS-03, SESS-04, SESS-09, SESS-13, TMPL-01, TMPL-02, TMPL-03, HIST-01, HIST-02]

coverage:
  - id: D1
    description: "A saved workout is created from Train, started (cards in saved order, first expanded), logged, reordered through Reorder exercises and finished with only the order switched on: the saved workout follows the session order"
    requirement: "TMPL-01"
    verification:
      - kind: e2e
        ref: "e2e/workouts.spec.ts#create a workout, start it, reorder, finish with only the order switched on"
        status: pass
    human_judgment: false
  - id: D2
    description: "An unswitched change is never applied: removing an exercise and switching on only the order saves the order and keeps the removed exercise in the workout"
    requirement: "SESS-13"
    verification:
      - kind: e2e
        ref: "e2e/workouts.spec.ts#an unswitched change is never applied"
        status: pass
    human_judgment: false
  - id: D3
    description: "A workout is edited (rename, move, remove, add with the In workout tag) and deleted with its confirmation; the finished session stays in History"
    requirement: "TMPL-02"
    verification:
      - kind: e2e
        ref: "e2e/workouts.spec.ts#edit a workout, delete it with the confirmation"
        status: pass
    human_judgment: false
  - id: D4
    description: "History lists finished sessions newest first with volume, sets and duration; an edited set changes the list and becomes the next session's prefill"
    requirement: "HIST-02"
    verification:
      - kind: e2e
        ref: "e2e/history.spec.ts#import, browse, edit a set: the edit is next time's prefill"
        status: pass
    human_judgment: false
  - id: D5
    description: "Deleting a set renumbers the later sets; a finished session is saved as a workout and opens in the editor with its exercises in order; Train shows the saved row's last date and volume"
    requirement: "TMPL-03"
    verification:
      - kind: e2e
        ref: "e2e/history.spec.ts#delete a set and see the renumbering; save the session as a workout"
        status: pass
    human_judgment: false
  - id: D6
    description: "At 360px the Last-session card, the detail stats row, the history row, the Edit-set footer with Add set 13 and the Finish sheet with two 40-character names do not overflow"
    verification:
      - kind: e2e
        ref: "e2e/history.spec.ts#360 px: stats, last-session card, history row, Edit-set footer and Finish sheet fit"
        status: pass
    human_judgment: false
  - id: D7
    description: "Phone-only checks (hardware Back, keyboard, TalkBack, haptics, insets, real device font, upgrade over Phase 3) are listed with setup, steps, expected result and an empty result line"
    verification:
      - kind: manual_procedural
        ref: ".planning/phases/04-saved-workouts-history/04-MANUAL-TESTS.md"
        status: unknown
    human_judgment: true
    rationale: "Device-only behaviour; the checklist itself is the deliverable and its results are filled in on the phone"

duration: 35min
completed: 2026-12-05
status: complete
---

# Phase 4 Plan 11: End-to-end proof and phone checklist Summary

**Six Playwright flows (saved workouts with reorder and finish-with-one-switch, history browse with the edited-set prefill oracle, delete renumbering, save-as, and the 360px overflow backstops) plus a 16-item phone checklist for what a browser cannot show**

## Performance

- **Duration:** about 35 min (start time was not recorded at the start of the run; approximate)
- **Started:** about 2026-12-05T03:13Z (approximate)
- **Completed:** 2026-12-05T03:50Z
- **Tasks:** 3
- **Files modified:** 4 (all created)

## Accomplishments

- `e2e/workouts.spec.ts`: three tests on the production preview with a touch viewport. Test 1 (the tracer) creates 'E2E Push' with Barbell Bench Press, Barbell Row and Barbell Full Squat, sees `3 exercises · not done yet`, starts it (cards in saved order, one heading expanded), logs a set on each card, moves the last card to the top through Reorder exercises, and finishes with the order switch turned on; the editor then lists the session order. Test 2 removes an exercise, reorders, finishes with only the order switched on, and checks the removed exercise is still in the workout. Test 3 edits (rename, move, remove, add with the `In workout` tag visible), saves, deletes through the confirmation, and finds the finished session in History.
- `e2e/history.spec.ts`: import of `historyBackup()`, Train's last-session card and the saved row meta (`2 exercises · last Tue 1 Dec · 2,480 kg`), History newest first with `{volume} kg · {n sets} · {duration}`, edit set 1 of E2E Bench to 82.5 kg, list updated to 2,500 kg, then a new improvised 'Pull' session whose kg wheel and prefill line read 82.5. A second test deletes a set (renumbering and 1,880 kg / 3 sets), saves the session as a workout and lands in its editor, and Train lists both workouts.
- 360px backstops: the Last-session card, the saved row, the long-label history row (figures on one line), the detail stats row, the Edit-set sheet in add mode on a 12-set card (`Add set 13`, same one-line height as the Close button), and the Finish sheet with two 40-character names.
- `04-MANUAL-TESTS.md` with 16 checks collected from the 04-01..04-10 summaries.

## Task Commits

1. **Task 1: workouts.spec.ts (tracer)** - `0b40865` (test)
2. **Task 2: phase4-data.ts and history.spec.ts** - `d394980` (test)
3. **Task 3: 04-MANUAL-TESTS.md** - `e89fb6d` (docs)

**Plan metadata:** the SUMMARY commit that follows this file.

## Files Created/Modified

- `e2e/workouts.spec.ts` - saved workout, start, reorder, finish-with-switch, edit and delete flows
- `e2e/history.spec.ts` - history browse, edit and prefill, delete, save-as, 360px backstops
- `e2e/phase4-data.ts` - `historyBackup()` and `narrowHistoryBackup()` plus the name constants the specs share
- `.planning/phases/04-saved-workouts-history/04-MANUAL-TESTS.md` - phone checklist

## Decisions Made

- Fresh context per test, each building its own workout, so no test depends on another.
- The overflow oracle does not flag a single line cut with `text-overflow: ellipsis` (the UI-SPEC makes long labels and names ellipsise on rows, headers and the Last-session heading); those elements are still checked against the viewport edges. Removing the skip made the check report the Last-session heading (`scrollWidth 562 > clientWidth 254`), so the oracle does detect overflow.
- `page.clock.install({ time: E2E_NOW })` as in the Phase 3 specs, rather than `setFixedTime`; the date reads without a year either way.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug in own test] Immediate `page.goto` after a delete raced the app's pending navigation**
- **Found during:** Task 1 (edit and delete test)
- **Issue:** After confirming Delete workout, the test called `page.goto('./#/')` at once; the editor's `navigate('/workouts', { replace: true })` ran after it and left the page on Workouts.
- **Fix:** The test waits for the Saved list's empty state, then taps the bottom-nav Train, Workouts and History links.
- **Files modified:** `e2e/workouts.spec.ts`
- **Verification:** 3 of 3 pass.
- **Committed in:** `0b40865`

### Plan wording reconciled

- The plan's truths say `Add set 12` while Task 2 says `Add set 13`. The fixture has 12 sets on the card, so the add-mode button reads `Add set 13`; the test uses that.
- The plan lists "no element whose scrollWidth exceeds its clientWidth". Elements that are a deliberate one-line ellipsis cannot satisfy that, so they are exempted from the width test only (see Decisions Made).
- The plan's `must_haves` list `exports: ["historyBackup", "narrowHistoryBackup"]`. The file also exports the shared name constants (`HISTORY_BENCH`, `LONG_LABEL`, and so on) the specs import.

---

**Total deviations:** 1 auto-fixed (1 bug in the new test), 3 wording reconciliations
**Impact on plan:** None on scope; no source under `src/` changed.

## Issues Encountered

- `finishSheet.test.tsx` did not flake in this run: `npm run check` passed with 91 files and 1255 tests (1 skipped).
- Biome reports 1 info diagnostic on the repository as a whole; none of it is in the files of this plan and it does not fail `npm run check`.

## Authentication Gates

None.

## Known Stubs

None.

## Threat Flags

None. The only boundary named in the plan (T-04-26, other projects' servers on 4173 and 4410) is handled: every e2e command used `E2E_PORT=4174`, the preview uses `--strictPort`, nothing was killed, and port 4173 was never touched.

## User Setup Required

None - no external service configuration required.

## Phone-only checks

All are in `04-MANUAL-TESTS.md` (16 items): upgrade over Phase 3 without data loss, Train at 360 and 390 px, one-handed Start, reorder sheet reach and Back, Finish sheet switches and Back, editor keyboard and discard guard, the hardware Back matrix including a cold deep link, history detail wheels and delete confirmations, history list and Show more, export and import with workouts, TalkBack announcements, insets, tone, and the clean-up import.

## Next Phase Readiness

- Phase 4 verification can run: all four success criteria have a browser flow, the full suite is green (16 e2e tests, 1255 unit tests), `npm run check` and `npm run build` pass.
- Nothing blocks on the phone checklist.

## Verification run

- `E2E_PORT=4174 npm run test:e2e -- e2e/workouts.spec.ts`: 3 passed.
- `E2E_PORT=4174 npm run test:e2e -- e2e/history.spec.ts`: 3 passed.
- `E2E_PORT=4174 npm run test:e2e`: 16 passed.
- `npm run check`: pass. `npm run build`: pass.
- Acceptance greps: `grep -c 'test(' e2e/workouts.spec.ts` 3; `grep -c 'finishSheet'` 9; `grep -c 'importBackupFile('` in history.spec.ts 3; `grep -c 'width: 360'` 1; manual list `^- \[ \]` 16; `status: pending` 1.

## Self-Check: PASSED

- FOUND: e2e/workouts.spec.ts, e2e/history.spec.ts, e2e/phase4-data.ts, 04-MANUAL-TESTS.md
- FOUND commits: 0b40865, d394980, e89fb6d

---
*Phase: 04-saved-workouts-history*
*Completed: 2026-12-05*
