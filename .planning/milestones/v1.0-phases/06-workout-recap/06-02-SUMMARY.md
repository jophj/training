---
phase: 06-workout-recap
plan: 02
subsystem: ui
tags: [react, wouter, history-state, android-back, vitest]
requires:
  - phase: 06-workout-recap
    provides: "06-01 session recap screen at #/history/:id (DetailBody, Recap, edit mode)"
provides:
  - "Finish (sheet and stale-session dialog) opens the just-finished recap instead of Train"
  - "history.state marker trainingRecapFrom='finish' with a strict reader and one shared navigation helper"
  - "RecapDoneFooter and the just-finished variant of the recap screen (Done, back arrow, Delete go to Train)"
  - "'replace-train' action in the Android Back matrix"
affects: [06-03, 06-04, 06-05, 06-07, 06-08, 06-09]
actuals:
  tokens: 21000
  tasks: 3
  commits: 3
plan_head_before: 6c8b7d075b6e202ee223e188c9df890801902a70
plan_head_after: 478fe026ddb6f3f069a459a03a415fc0557c4359
tech-stack:
  added: []
  patterns:
    - "Screen variant carried in history.state (never in the URL), read once at mount and again at Back press time"
    - "One shared navigation helper (openFinishedRecap) for every writer of the marker"
key-files:
  created:
    - src/ui/history/RecapDoneFooter.tsx
    - src/ui/history/recapFinish.test.tsx
  modified:
    - src/platform/inAppHistory.ts
    - src/platform/inAppHistory.test.ts
    - src/platform/backButton.ts
    - src/platform/backButton.test.ts
    - src/ui/App.tsx
    - src/ui/screens/SessionDetail.tsx
    - src/ui/session/SessionHeader.tsx
    - src/ui/session/StaleSessionDialog.tsx
    - src/ui/session/lifecycleFlow.test.tsx
    - src/ui/session/finishSheet.test.tsx
    - src/ui/session/resumeFlow.test.tsx
key-decisions:
  - "The just-finished marker is history.state.trainingRecapFrom === 'finish' only; written solely by openFinishedRecap"
  - "confirmFinish navigates to the recap before appRestService.clear() so the live screen's Redirect never flashes Train"
  - "The stale dialog's Finish navigates first and closes second (the order of resume); it does not clear the rest timer, as before"
  - "'replace-train' is checked after the /session rule and before canGoBack, only for /history/:id"
requirements-completed: [PLAT-03, HIST-02]
duration: 10min
completed: 2026-12-09
status: complete
---

# Phase 6 Plan 02: Finish opens the just-finished recap Summary

**Finish, from the Finish sheet and from the stale-session dialog, now opens `#/history/{id}` as a just-finished recap (history.state marker) with a footer Done, and Done, the header back arrow, Android Back and Delete all go to Train.**

## Performance

- **Duration:** about 10 min
- **Started:** 2026-12-09T16:03Z (approx)
- **Completed:** 2026-12-09T16:13Z
- **Tasks:** 3
- **Files modified:** 13 (2 created, 11 modified)

## Accomplishments

- `inAppHistory.ts` gains `RECAP_FROM_KEY`, the strict `recapAfterFinish()` reader and `openFinishedRecap(sessionId, navigate)`, the only writer of the marker. Both Finish entry points call it, so route, `replace` and marker cannot drift apart.
- `SessionHeader.confirmFinish` opens the recap right after the backup request and before `appRestService.clear()`; a recorded-history test proves Train never appears between the confirm and the recap. Discard and `not_active` paths are unchanged.
- `StaleSessionDialog.finishAtLastSet` opens the same recap on a 'finished' outcome, then closes. Resume, Discard and a failed finish are unchanged.
- `RecapDoneFooter` (non-scrolling footer, full-width accent Done, inset-aware) and the just-finished variant in `DetailBody`: footer hidden in edit mode, back arrow and all three delete navigations go to Train, History variant untouched.
- `dispatchBack` gains the `'replace-train'` action (flag honoured only on `/history/:id`, after the `/session` rule, below any open handler); `installBackButton` reads the flag at press time through an optional third argument and replaces with the fixed root `/`; `App.tsx` passes `recapAfterFinish`.
- Finish tests migrated by outcome (three 'finished' finishSheet cases, the lifecycleFlow Finish case, the stale Finish case); every discard-path assertion is byte-identical.

## Task Commits

1. **Task 1: Finish -> recap -> Done -> Train (marker, navigation, footer, variant)** - `7093a41` (feat)
2. **Task 2: Android Back matrix 'replace-train'** - `e492ded` (feat; test and implementation in one commit, see Deviations)
3. **Task 3: Stale-dialog Finish, variant edge cases, Finish test migration** - `478fe02` (feat)

## Files Created/Modified

- `src/platform/inAppHistory.ts` - marker key, strict reader, shared Finish navigation
- `src/platform/backButton.ts` - `'replace-train'` action, optional `recapAfterFinish` ctx field and third installer argument
- `src/ui/history/RecapDoneFooter.tsx` - the just-finished footer
- `src/ui/screens/SessionDetail.tsx` - `justFinished` state, `toTrain`, `afterDelete`, footer and scroller padding
- `src/ui/session/SessionHeader.tsx`, `src/ui/session/StaleSessionDialog.tsx` - the two Finish entry points
- `src/ui/App.tsx` - passes `recapAfterFinish` to the Back bridge
- `src/ui/history/recapFinish.test.tsx` - Finish -> recap -> Done -> Train, no Train flash, back arrow, Android Back dispatch, Exercise history round trip, delete to Train, edit mode footer, History variant, `'other'` marker
- Migrated: `lifecycleFlow.test.tsx`, `finishSheet.test.tsx`, `resumeFlow.test.tsx`; extended: `inAppHistory.test.ts`, `backButton.test.ts`

## Decisions Made

Followed the plan as specified (see key-decisions). The stale dialog deliberately does not call `appRestService.clear()`: it never did, and the navigate-before-clear ordering only matters for the live `/session` Redirect, which cannot race a dialog shown over Train.

## Deviations from Plan

### Auto-fixed Issues

None for correctness.

### Process notes

**1. [Process] Task 2 TDD RED and GREEN committed together**
- **Found during:** Task 2
- **Issue:** The plan marks Task 2 `tdd="true"`. RED was run and observed failing (3 failed, 22 passed) before the implementation, but splitting it into separate test and feat commits would have left a deliberately failing test commit on the branch.
- **Fix:** One `feat(06-02)` commit holding both; RED evidence is the pre-implementation run.
- **Commit:** `e492ded`

**2. [Process] Task 1 tracer left three existing Finish tests failing until Task 3**
- Task 1 changes the Finish destination, so the unmigrated lifecycleFlow, finishSheet and resumeFlow assertions failed between commits `7093a41` and `478fe02`, as the plan's task split implies. `npm run check` is green at the final commit.

**Total deviations:** 0 auto-fixed, 2 process notes. **Impact on plan:** none.

## Issues Encountered

None. `npm run check` (biome, tsc, vitest: 127 files, 1822 passed, 1 skipped) and the plan's region-scoped acceptance greps all pass; the zero-set discard case in finishSheet and the stale Discard case in resumeFlow show no diff against `353330d`.

## Known Stubs

None.

## Threat Flags

None. The `history.state` and Back-target surfaces are the ones in the plan's threat model (T-06-05, T-06-06, T-06-07), mitigated as planned: strict `=== 'finish'` reader, constant `'/'` Back target, navigate before clear.

## Authentication Gates

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

The recap screen has its Finish entry, footer and Back behaviour. `docs/screenshots/*.png` were not touched (plan 06-09 owns the regeneration). The reloaded just-finished recap (A6) is a device checklist item in 06-09.

## Self-Check: PASSED

- Created files present: `src/ui/history/RecapDoneFooter.tsx`, `src/ui/history/recapFinish.test.tsx`
- Commits present on HEAD: `7093a41`, `e492ded`, `478fe02`
- `npm run check` exits 0

---
*Phase: 06-workout-recap*
*Completed: 2026-12-09*
