---
phase: 04-saved-workouts-history
plan: 07
subsystem: ui
tags: [react, chakra-ui, dexie, wouter, history, android-back, vitest]

requires:
  - phase: 04-saved-workouts-history
    provides: "04-03 history edit commands (updateSet, addSetToPastSession, deleteSet, deleteSession) and figures; 04-04 SessionStats and historyCopy; 04-01 BackIcon and editor routes"
provides:
  - "#/history/:sessionId full-screen detail route (SessionDetail) outside TabLayout"
  - "loadSessionDetail read model with per-card working sets and volume"
  - "HistoryExerciseCard, HistorySetRow, HistorySetGridHeader, HISTORY_SET_ROW_COLUMNS"
  - "EditSetSheet (edit, add, delete set) and Delete-session confirmation"
  - "backFallback and the replace-fallback Back action; installBackButton(getPath, replaceTo)"
  - "historyCopy.detail, historyCopy.editSet, historyCopy.dialogs, formatStartTime"
affects: [04-08, 04-09, 04-10, 04-11]

actuals:
  tokens: 18000
  tasks: 3
  commits: 5

tech-stack:
  added: []
  patterns:
    - "Sibling history set grid component instead of a SetRow variant"
    - "Sheet body keyed per open and snapshotting the card and set at open"
    - "Focus return to a row through a data-set-id lookup in finalFocusEl"
    - "Back fallback as a fixed prefix table returning only list routes"

key-files:
  created:
    - src/ui/screens/SessionDetail.tsx
    - src/ui/history/HistoryExerciseCard.tsx
    - src/ui/history/HistorySetRow.tsx
    - src/ui/history/EditSetSheet.tsx
    - src/ui/history/sessionDetail.test.tsx
  modified:
    - src/ui/App.tsx
    - src/platform/backButton.ts
    - src/platform/backButton.test.ts
    - src/db/historyRepo.ts
    - src/ui/copy/history.ts

key-decisions:
  - "HistorySetRow is a sibling of SetRow (documented plan deviation from UI-SPEC's SetRow variant)"
  - "Set numbers shown in rows, sheet titles, dialogs and announcements are positions on the card, so they always agree with each other"
  - "Add mode prefills synchronously from the card's own sets (no last-time read), so the wheels open at once"
  - "HistoryExerciseCard.menuExtras is the slot 04-10 fills with Change exercise and Delete exercise"

patterns-established:
  - "Edit sheets write a patch of only the fields whose wheel index or type changed, so off-grid imported values survive"
  - "Failed deletes stay inline in the open ConfirmDialog; a deleted session navigates to #/history with replace"

requirements-completed: [HIST-02]

plan_head_before: 3cfa271241bea601f9f6aac79e82a14fe2f780ba
plan_head_after: 20dea83de421abbfbeade57bacffc6fa86e3b67b

coverage:
  - id: D1
    description: "A past session opens at #/history/{id} with label, date and time, figures, From line, hint and one card per exercise with set rows"
    requirement: HIST-02
    verification:
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#shows the label, date and time, the figures and the set rows"
        status: pass
    human_judgment: false
  - id: D2
    description: "Edit-set sheet saves only the changed fields, never a timestamp, announces and requests a backup; an unchanged set closes without writing"
    requirement: HIST-02
    verification:
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#changes only the reps of a set, keeps its timestamp and shows it at once"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#closes without writing when no wheel or type changed"
        status: pass
    human_judgment: false
  - id: D3
    description: "Add set from the Exercise menu, prefilled from the card's last set or defaults, with the previous set's loggedAt"
    requirement: HIST-02
    verification:
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#adds a set prefilled from the last set with its loggedAt and announces it"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#offers default values when the card has no sets"
        status: pass
    human_judgment: false
  - id: D4
    description: "Delete set, only-set variant, Delete session and inline failures, all behind danger confirmations"
    requirement: HIST-02
    verification:
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#deletes a set after asking and renumbers the sets that follow"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#asks to delete the session when the only set is deleted, then leaves for the list"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#deletes the whole session from the menu, counting every set, and leaves for the list"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#keeps the set dialog open and says so when a set delete fails"
        status: pass
    human_judgment: false
  - id: D5
    description: "Active id redirects to /session, unknown id shows the missing state, a failed read shows the load error, From line hides when the workout is gone"
    requirement: HIST-02
    verification:
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#sends the active session id to the live screen"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#says the session no longer exists for an unknown id and returns to the list"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#shows where the session came from only while that workout exists"
        status: pass
    human_judgment: false
  - id: D6
    description: "Android Back closes an open sheet first, then goes back in history, else replaces the route with its list; /session still minimises"
    requirement: HIST-02
    verification:
      - kind: unit
        ref: "src/platform/backButton.test.ts (backFallback, dispatchBack, installBackButton replace-fallback)"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/sessionDetail.test.tsx#closes an open sheet on Android Back and writes nothing"
        status: pass
    human_judgment: false
  - id: D7
    description: "Edit-set footer keeps 'Close without saving' and 'Add set 12' on one line each at 360px (212 + 8 + 108 = 328px)"
    verification:
      - kind: other
        ref: "throwaway Playwright run (not committed): 360px viewport, Close 211.9px + 8 + Add set 5 108.1px, both 56px tall"
        status: pass
    human_judgment: true
    rationale: "Measured once in desktop Chromium emulation with a short 'Add set 5' label; the final fit with 'Add set 12' and on a real phone font needs a device look (listed for 04-MANUAL-TESTS.md)"

duration: 25min
completed: 2026-12-05
status: complete
---

# Phase 4 Plan 07: History Detail Summary

**A full-screen history detail at #/history/{id} where each past set is a tap target that opens a wheel sheet to edit, add or delete it, plus delete-session and an Android Back fallback to the list routes.**

## Performance

- **Duration:** ~25 min
- **Completed:** 2026-12-05T03:21:11Z
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files modified:** 10 (5 created, 5 modified)

## Accomplishments
- `#/history/:sessionId` route outside `TabLayout`: header with Back, label over `{date} · {HH:mm}` in the session's own time zone, Session menu, `SessionStats`, optional `From {workout}`, the hint and one card per exercise in session order. The active session id redirects to `/session`, an unknown id shows the missing state, nothing renders before the first live answer and a failed read shows the load error.
- `EditSetSheet` edit mode: wheels open at the stored values, Save waits for settle and sends only the fields whose wheel index or type changed (so an off-grid import value is never rounded). An unchanged set closes without writing. No timestamp is ever sent. Success announces `Set {n} updated.` and calls `requestBackup('history-edit')`.
- Add set from the `Exercise menu`: prefilled from the card's last set (`Prefilled from set {n}.`) or defaults, type defaults to the previous set's, the new set takes the previous set's `loggedAt` (command from 04-03).
- Delete set (trash in the sheet) and Delete session (Session menu) behind danger `ConfirmDialog`s; the only-set case reads as the session delete; failures stay inline in the open dialog; a deleted session leaves for `#/history` with replace. Figures, set numbers and `endedAt` follow through the live query.
- `backFallback` / `replace-fallback`: Android Back on a deep route with nothing to go back to replaces it with `/history` or `/workouts` instead of closing the app. `/session` still minimises.

## Task Commits

1. **Task 1: tracer, open a past session and change a set's reps** - `e684177` (feat)
2. **Task 2: Back fallback for full-screen routes**
   - RED `eb2129b` (test, 8 of 19 failed on the planned assertions or the missing `backFallback`)
   - GREEN `1b08098` (feat)
3. **Task 3: add set, delete set or session, detail states**
   - RED `7f750ae` (test, 8 of 16 failed: menus, trash button and dialogs did not exist yet)
   - GREEN `20dea83` (feat)

**Plan metadata:** the docs commit that adds this file.

## Files Created/Modified
- `src/ui/screens/SessionDetail.tsx` - the detail screen, Session menu, delete-session dialog, live region
- `src/ui/history/HistoryExerciseCard.tsx` - past exercise card with `Exercise menu` ('Add set' plus a `menuExtras` slot for 04-10)
- `src/ui/history/HistorySetRow.tsx` - 48px set button, `HISTORY_SET_ROW_COLUMNS`, grid header
- `src/ui/history/EditSetSheet.tsx` - edit, add and delete set sheet
- `src/ui/history/sessionDetail.test.tsx` - 16 cases (happy-dom, App at `#/history/{id}`)
- `src/db/historyRepo.ts` - `SessionDetailData`, `loadSessionDetail`
- `src/ui/copy/history.ts` - `detail`, `editSet`, `dialogs`, `formatStartTime`
- `src/platform/backButton.ts`, `src/platform/backButton.test.ts` - `backFallback`, `replace-fallback`, `installBackButton(getPath, replaceTo)`
- `src/ui/App.tsx` - route and the replace-navigate callback in `BackButtonBridge`

## Decisions Made
- Set numbers everywhere (rows, titles, dialogs, announcements) are the position on the card (1-based), not `index + 1`, so the labels cannot disagree if an imported card has gaps in its indexes. With contiguous indexes (everything the app writes) both are equal.
- Add mode reads no last-time history: it prefills only from the card's own sets or the equipment default, as the plan says, so the wheels mount immediately with no async step.
- Focus returns to the edited or added row through a `data-set-id` lookup in the drawer's `finalFocusEl`; an add that is cancelled falls back to the default focus return.
- The tracer ran edit mode only; add mode, delete and the Session menu were left out of Task 1 and added in Task 3 so Task 3's RED tests could fail for the right reason.

## Deviations from Plan

### Plan-stated deviation (not a new one)
- `HistorySetRow` is a sibling component rather than `SetRow variant="history"`, as the plan already documents (Phase 3 reshaped `SetRow` for the LAST column).

### Auto-fixed Issues

None. No Rule 1 to 3 fixes were needed.

### Notes on the TDD sequence
- Task 3's 16-case file also holds six cases that describe Task 1 behaviour (unchanged save writes nothing, Back closes the sheet, From line, active redirect, missing session, load error). They passed at RED by design, since that behaviour already existed; the eight cases that exercise Add set, the trash button, the Session menu and the dialogs failed at RED and passed at GREEN.
- A real-browser smoke check (Playwright on port 4174, throwaway spec, deleted afterwards) confirmed what happy-dom cannot: editing through the wheel keyboard, the delete `alertdialog` opening and confirming inside the open Edit-set drawer, focus and layer stacking, and the 360px footer fit.

**Total deviations:** 0 auto-fixed. **Impact on plan:** none.

## Issues Encountered
- `START` in the tests was first built from a local time while the seeded session says `timezone: 'UTC'`, so the header showed 17:05 instead of 18:05 on a UTC+1 machine. The screen was right; the fixture now uses `Date.UTC`.
- The first Playwright invocation used `npx playwright test`, which ignores `PLAYWRIGHT_BROWSERS_PATH=0`; `npm run test:e2e` is the correct entry.

## Known Stubs

None. `HistoryExerciseCard.menuExtras` and `onAddSet` are real, wired slots (04-10 fills the first one).

## Threat Flags

None. The plan's threats are mitigated as registered: T-04-17 (active id redirects to `/session`, commands also refuse `session_active`), T-04-18 (`backFallback` is a fixed prefix table returning only `/history` or `/workouts`, covered by the "never returns an arbitrary path" test), T-04-19 (set and session deletes only run from a danger `ConfirmDialog`).

## For 04-MANUAL-TESTS.md (phone-only checks)
- Flick a wheel in the Edit-set sheet on a real phone and tap Save at once: the stored value is the one the wheel rests on; the three wheels feel the same as in the Log sheet.
- Cold-launch the app onto a deep link (`adb shell am start -a android.intent.action.VIEW -d "https://localhost/#/history/{id}"` or equivalent) and press Android Back: it lands on `#/history`, then minimises on the list. Same for `#/workouts/new` and `#/workouts/{id}` landing on `#/workouts`.
- Android Back with the Edit-set sheet, the Exercise menu, the Session menu or a delete dialog open closes only that layer and writes nothing; with the delete dialog opened from the sheet, Back closes the dialog first, then the sheet.
- At 360px width with the real device font: the Edit-set footer keeps `Close without saving` and `Add set 12` on one line each, and a long label ellipsises in the detail header.
- TalkBack: after Save, focus returns to the edited row and `Set {n} updated.` is spoken.

## Verification

- `npx vitest run src/ui/history src/platform/backButton.test.ts src/app/commands/historyEdit.test.ts src/ui/App.test.tsx`: pass.
- `npm run check` (biome, tsc, 88 files / 1203 tests): pass. `npm run build`: pass.
- Acceptance greps: `path="/history/:sessionId"` 1, `updateSet(` 1, `HISTORY_SET_ROW_COLUMNS` 3, `export async function loadSessionDetail` 1, `export function backFallback` 1, `'replace-fallback'` 5, `addSetToPastSession(` 1, `deleteSession(` 1, `requestBackup('history-edit')` 5 across the screen and the sheet, `tone="danger"` 1 in the sheet, 16 detail tests.

## Next Phase Readiness
- 04-10 can add Change exercise, Delete exercise, Rename label and Save as workout through `menuExtras` and the Session menu in `SessionDetail`.
- 04-09 needs the `#/history` list that the Back fallback and the delete flows already navigate to.

---
*Phase: 04-saved-workouts-history*
*Completed: 2026-12-05*

## Self-Check: PASSED

All five created files exist and the five task commits (e684177, eb2129b, 1b08098, 7f750ae, 20dea83) are on the branch.
