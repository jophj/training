---
phase: 06-workout-recap
plan: 01
subsystem: ui
tags: [react, chakra-ui, dexie, live-query, recap, history, copy-guard]

requires:
  - phase: 04-history
    provides: "loadSessionDetail, SessionStats, HistoryExerciseCard, Phase 4 edit commands and sheets, useBackClose"
  - phase: 05-stats
    provides: "exerciseHistoryPath, statsCopy.e1rm.openHistory"
provides:
  - "recapCopy catalog (all keys 06-02..06-08 import) and formatSignedKg / formatSignedCount"
  - "buildSessionRecap pure fold and loadSessionRecap read-only loader"
  - "Recap, RecapSummary, RecapExerciseCard, RecapSetRow components"
  - "SessionDetail as recap-by-default with Edit session mode as component state"
affects: [06-02, 06-03, 06-04, 06-05, 06-07, 06-08, 06-09]

actuals:
  tokens: 62000
  tasks: 3
  commits: 5

tech-stack:
  added: []
  patterns:
    - "One live loader (loadSessionRecap) feeds both the recap and edit mode; nothing cached or stored"
    - "Mode switch as component state keyed by session id, with a LIFO back-stack entry (useBackClose(editing, ...))"
    - "Focus moves a frame after a mode switch because the closing menu returns focus to its trigger"

key-files:
  created:
    - src/ui/copy/recap.ts
    - src/ui/copy/recap.test.ts
    - src/domain/recap/sessionRecap.ts
    - src/db/recapRepo.ts
    - src/ui/history/Recap.tsx
    - src/ui/history/RecapSummary.tsx
    - src/ui/history/RecapExerciseCard.tsx
    - src/ui/history/RecapSetRow.tsx
    - src/ui/history/recapScreen.test.tsx
  modified:
    - src/ui/copy/history.ts
    - src/ui/screens/SessionDetail.tsx
    - src/ui/history/sessionDetail.test.tsx
    - src/ui/history/sessionStructure.test.tsx
    - src/ui/history/exerciseHistoryEntry.test.tsx

key-decisions:
  - "loadSessionRecap reads sequentially without an explicit Dexie transaction (same as loadSessionDetail): an explicit read transaction inside the live query failed with PrematureCommitError on the re-run after a label rename"
  - "Entering edit mode announces 'Editing session.' even when the next action is a no-op save, so the Phase 4 'closes without writing' test now expects that announcement instead of an empty live region"

requirements-completed: [HIST-02, PLAT-04]

coverage:
  - id: D1
    description: "Opening #/history/{id} of a finished session shows the read-only recap: header, SessionStats, From line, Exercises section with one card per exercise that has sets"
    requirement: HIST-02
    verification:
      - kind: automated_ui
        ref: "src/ui/history/recapScreen.test.tsx#opens a finished session as a read-only recap and switches to edit mode and back"
        status: pass
    human_judgment: false
  - id: D2
    description: "Recap set rows are non-interactive groups named 'Set n: load kg x reps, RIR r' with warm-up / drop suffix and W / D marker; exercise names link to Exercise history, a missing exercise row reads 'Unknown exercise' with no link"
    requirement: HIST-02
    verification:
      - kind: automated_ui
        ref: "src/ui/history/recapScreen.test.tsx#lists a warm-up set with its marker and name"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/recapScreen.test.tsx#names a card whose exercise row is missing Unknown exercise and gives it no link"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/exerciseHistoryEntry.test.tsx#opens the exercise history from the recap link and returns to the recap (D-11)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Edit session menu item swaps in the unchanged Phase 4 editor; Done editing, the header back arrow and Android Back return to the recap (sheets close first); focus and announcements follow each switch; edits show in the recap at once"
    requirement: HIST-02
    verification:
      - kind: automated_ui
        ref: "src/ui/history/recapScreen.test.tsx (Android Back, sheet-first Back, header back arrow, focus and announce, edit then Done)"
        status: pass
      - kind: unit
        ref: "npx vitest run src/ui/history (sessionDetail, sessionStructure, exerciseHistoryEntry via openEditMode)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Empty, missing and failed states: zero-set cards left out of the recap, 'No sets logged.' when no card has sets, recap error alert with Back, unknown id and active id unchanged"
    requirement: HIST-02
    verification:
      - kind: automated_ui
        ref: "src/ui/history/recapScreen.test.tsx#leaves a card without sets out of the recap and shows it in edit mode"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/recapScreen.test.tsx#shows the recap error with the Back button when the read fails"
        status: pass
    human_judgment: false
  - id: D5
    description: "Recap copy catalog passes the copy guard and the PR / New / exclamation word rules; signed deltas use U+2212 and the zero forms"
    requirement: PLAT-04
    verification:
      - kind: unit
        ref: "src/ui/copy/recap.test.ts and src/ui/copy/copy.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "Layout at 360px: header label ellipsis, exercise name wrapping to two lines, Done button not wrapping in edit mode"
    verification: []
    human_judgment: true
    rationale: "happy-dom has no layout; the plan assigns the 360px checks to a browser-mode or Playwright backstop (UI-SPEC backstop rows)"

duration: 62min
completed: 2026-12-09
status: complete
plan_head_before: 6101bd2a4fa01ae722774deb375e13f7cca54ae5
plan_head_after: a439e870934545872b0f55cbec2f557922601e76
---

# Phase 6 Plan 01: Session Recap Screen Summary

**Read-only session recap at `#/history/:id` built from one live loader (domain fold, repo loader, four presentational components), with the unchanged Phase 4 editor one "Edit session" menu choice away and the full recap copy catalog in `recap.ts`**

## Performance

- **Duration:** 62 min
- **Tasks:** 3 (tracer, edit-mode behaviour, History test migration)
- **Files modified:** 14 (9 created, 5 modified)

## Accomplishments

- `#/history/:sessionId` renders a recap by default: summary card (label header, `SessionStats`, `From {workout}`), an `Exercises` heading with the card count, and one `RecapExerciseCard` per exercise that has sets, in session card order. Set rows are non-interactive groups; exercise names link to Exercise history.
- `SessionDetail` keeps edit mode as component state (`editing`), keyed by session id: `Edit session` is the first menu item, header `Done editing` returns, header back arrow and Android Back leave edit mode (sheets opened in edit mode close first), focus and live-region announcements follow each switch, and the main area scrolls to the top.
- `loadSessionRecap` is the single read-only loader of both modes, over `loadSessionDetail` + `buildSessionRecap`; a failed read shows `Recap could not be loaded. Restart the app to retry.` with the header Back button.
- `src/ui/copy/recap.ts` holds the complete catalog for 06-02..06-08 (comparison, average RIR, muscle card, exercise figures, record tags, set-row names) plus `formatSignedKg` / `formatSignedCount` with U+2212 and the zero forms; `loadSpoken` / `kindSuffix` are exported from `history.ts` and reused.
- The three existing History detail test files go through a shared `openEditMode()` helper; the whole suite (`npm run check`: 1805 tests) is green.

## Task Commits

1. **Task 1: tracer, end-to-end recap and edit-mode switch** - `f13d1d3` (feat)
2. **Task 2: edit-mode behaviour and recap states** - RED `d252a55` (test), GREEN `3e6918d` (feat)
   - follow-up fix: `bd7b9ca` (fix, loader transaction, see Deviations)
3. **Task 3: History detail tests through Edit session** - `a439e87` (test)

**Plan metadata:** committed after this file (docs: complete plan)

## Files Created/Modified

- `src/ui/copy/recap.ts` - recap copy catalog and signed-delta formatters
- `src/ui/copy/history.ts` - exports `loadSpoken` / `kindSuffix`; header comment now allows the recap's factual tags
- `src/domain/recap/sessionRecap.ts` - pure `buildSessionRecap` fold (figures, exercises with sets, threshold in force)
- `src/db/recapRepo.ts` - `loadSessionRecap`, the one loader of recap and edit mode
- `src/ui/history/Recap.tsx`, `RecapSummary.tsx`, `RecapExerciseCard.tsx`, `RecapSetRow.tsx` - the read-only recap
- `src/ui/screens/SessionDetail.tsx` - recap by default, edit mode state, Back / focus / announcements, failed state
- `src/ui/history/recapScreen.test.tsx`, `src/ui/copy/recap.test.ts` - new tests
- `src/ui/history/sessionDetail.test.tsx`, `sessionStructure.test.tsx`, `exerciseHistoryEntry.test.tsx` - migrated through `openEditMode()`

## Decisions Made

- The loader runs its reads sequentially outside an explicit Dexie transaction (see Deviations).
- The Task 2 focus effect compares against the last mode focus was moved for (not a "first render" flag), so React StrictMode double effects move nothing on mount.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Explicit read transaction in `loadSessionRecap` broke the live query after a write**
- **Found during:** Task 3 (migrating the "renames the label" History test)
- **Issue:** The plan asked for the loader to open one `database.transaction('r', [...])`. When the live query re-ran after a label rename, the transaction failed with `PrematureCommitError`, the querier returned the FAILED sentinel and the screen showed the recap error instead of the renamed header. Wrapping in `Dexie.ignoreTransaction` and replacing `loadStatsSettings` (`Promise.all`) did not help; removing the explicit transaction did.
- **Fix:** The loader now performs the same sequential reads inside no explicit transaction, like `loadSessionDetail` already does. Each write re-runs the query, so a torn read is superseded. The doc comment records why.
- **Files modified:** `src/db/recapRepo.ts`
- **Verification:** `npm run check` green (the rename test passes); no `schema.ts` change.
- **Committed in:** `bd7b9ca`

**2. [Rule 1 - Test expectation] "closes without writing when no wheel or type changed" expected an empty live region**
- **Found during:** Task 3
- **Issue:** Entering edit mode now announces `Editing session.`, so the live region is no longer empty after a no-op save.
- **Fix:** The assertion expects `recapCopy.announce.editing` (the save itself still announces nothing).
- **Files modified:** `src/ui/history/sessionDetail.test.tsx`
- **Committed in:** `a439e87`

---

**Total deviations:** 2 auto-fixed (1 bug, 1 test expectation)
**Impact on plan:** No scope change. The 06-03 loader table (`src/db/recapRepo.test.ts`) should not rely on an explicit transaction being present.

## Issues Encountered

- `PrematureCommitError` on the live-query re-run described above; resolved by dropping the explicit transaction.
- The planner's `<automated>` commands used relative paths only, so the worktree path guard (step 0c) found nothing to halt on.

## Known Stubs

None.

## Threat Flags

None. No new network endpoint, auth path or schema change; `src/db/schema.ts` is unchanged (`git diff 353330d -- src/db/schema.ts` is empty).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 06-02 (Finish to recap), 06-03 (comparison line + `recapRepo.test.ts` loader table + `sessionRecap.test.ts` fold table), 06-04, 06-05, 06-07 and 06-08 can extend `buildSessionRecap`, `RecapSummary` and `recapCopy` as the plan's interfaces describe.
- 360px layout rows (header ellipsis in edit mode, name wrapping) remain human/browser backstops; README screenshots are left to 06-09 as instructed.

## Self-Check: PASSED

- All created files exist on disk; the five task commits (`f13d1d3`, `d252a55`, `3e6918d`, `bd7b9ca`, `a439e87`) are ancestors of HEAD.
- `npm run check` (biome, tsc, vitest: 1805 passed, 1 skipped) exits 0; Task 1-3 acceptance greps pass.

---
*Phase: 06-workout-recap*
*Completed: 2026-12-09*
