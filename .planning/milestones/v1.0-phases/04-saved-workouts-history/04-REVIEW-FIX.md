---
phase: 04-saved-workouts-history
fixed_at: 2026-12-05T05:10:00Z
review_path: .planning/phases/04-saved-workouts-history/04-REVIEW.md
iteration: 1
findings_in_scope: 7
fixed: 7
skipped: 0
status: all_fixed
---

# Phase 04: Code Review Fix Report

**Fixed at:** 2026-12-05
**Source review:** .planning/phases/04-saved-workouts-history/04-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 7 (WR-01 to WR-04, IN-02 to IN-04, as requested)
- Fixed: 7
- Skipped: 0 of the in-scope findings. IN-01 and IN-05 were left out of scope on request and are listed below.

**Verification:** `npm run check` (biome, `tsc --noEmit`, vitest: 108 files, 1568 passed, 1 skipped) and `npm run build` both pass. Both ran in the main checkout on branch `main`, with no worktree. Each WR fix has a test that was run against the pre-fix source and failed there.

## Fixed Issues

### WR-01: Offered swaps and additions can be silently dropped on apply

**Files modified:** `src/domain/templates/apply.ts`, `src/domain/templates/diff.ts`, `src/app/commands/finishSession.ts`, `src/ui/session/FinishSheet.tsx`, `src/ui/session/SessionHeader.tsx`, `src/domain/templates/apply.test.ts`, `src/app/commands/finishSession.test.ts`, `src/ui/session/finishSheet.test.tsx`
**Commit:** 012a9b6
**Status:** fixed: requires human verification (logic change)
**Applied fix:** Both approaches were used, because neither covers every case alone.
- Resolved against the final slot set (chosen for the exchange case). `resolveTemplateChanges` applies all accepted swaps as one set. A swap is dropped only if its target would still sit in another slot in the end result. Two swaps that clash on the same target keep the first. Exchanging A and B between two slots now applies. Accepting only one half of the exchange applies neither, since it would list an exercise twice.
- Dropped from `offeredChanges` (chosen for swaps that can never apply). A swap whose target is held by another current slot that no offered removal or swap empties, for example an exercise added to the workout after the session started, is no longer offered. So are later swaps that duplicate an earlier swap's target.
- Whether a removal that frees the holder is switched on cannot be known when offering, so apply resolves it. The sheet footer therefore takes an optional `appliedCount`. `SessionHeader` passes `appliedChangeKeys(...)`, so "N of M changes will be saved" matches what `finishSession` applies. `FinishSheet` without the prop keeps the old count.
- `applyTemplateChanges` still exists and returns the template. The new `resolveTemplateChanges` also returns the keys it applied.
- Tests: the exchange, one half of the exchange, clashing swaps, a swap into a later-added exercise, the applied keys, the `finishSession` exchange, and the sheet count line.

### WR-02: `onPick` in the workout editor can reject unhandled and lose the pick

**Files modified:** `src/ui/screens/WorkoutEditor.tsx`, `src/ui/copy/workouts.ts`, `src/ui/workouts/editWorkout.test.tsx`
**Commit:** 5f1c89d
**Applied fix:** The `db.exercises.get` read is wrapped in try/catch. On failure only the error name is logged, the pick is not added, and a role="alert" line shows `workoutsCopy.editor.pickFailed` ("Exercise not added. Try again.") under the Add row. This follows the `saveFailed` pattern, so the failure line was chosen over the reviewer's alternative of adding an "Unknown exercise" row. The next edit clears the line. The test rejects the read, expects the alert and no new row, and expects the line to clear. Before the fix it failed with an unhandled rejection.

### WR-03: `already_active` from Start is shown as a failure

**Files modified:** `src/ui/workouts/SavedWorkoutList.tsx`, `src/ui/workouts/startFromWorkout.test.tsx`
**Commit:** 01d389f
**Applied fix:** `started` and `already_active` both navigate to `/session`, like `StartSheet`. Only the other outcomes show `sessionCopy.start.failed`. The test makes the command report `already_active` for a tap that really created the session, then expects `#/session` and no failure line.

### WR-04: `window.history.length > 1` is not a reliable "can go back" test

**Files modified:** `src/platform/inAppHistory.ts` (new), `src/platform/inAppHistory.test.ts` (new), `src/ui/hooks/useTrackedHashLocation.ts` (new), `src/ui/App.tsx`, `src/ui/screens/WorkoutEditor.tsx`, `src/ui/screens/SessionDetail.tsx`, `src/ui/workouts/editWorkout.test.tsx`, `src/ui/history/sessionDetail.test.tsx`
**Commit:** 3d733d6
**Status:** fixed: requires human verification (navigation logic)
**Applied fix:** The router now uses `useTrackedHashLocation`. It wraps wouter's hash hook, and every in-app navigation stamps the history entry it creates with its depth (`history.state`). A push goes one deeper than the current entry, and a replace keeps the current depth. Going back or forward restores the stamp with the entry. An entry the app did not create reads as depth 0. The shared `useLeave()` calls `leaveRoute(path, navigate)`. It goes back one step if depth is above 0. Otherwise it replaces the route with `backFallback(path) ?? '/'`, the same table hardware Back uses. The two copies in `WorkoutEditor` and `SessionDetail` are gone.
- Tests: unit tests for depth, push and replace stamping, and the fallback table. Component tests open the editor and the history detail as deep links with a long tab history and expect the parent list with no `history.back()`. A further test opens the editor from the Saved list and expects one `history.back()`.
- Two existing editor tests opened the editor as a deep link and expected `#/` after leaving. They now expect `#/workouts`, which is the corrected behaviour.
- `ExerciseHistory.tsx` (Phase 5 territory, not in the review) has the same `history.length` heuristic. It was left untouched to avoid a clash with the Phase 5 executor, and can switch to `useLeave()` later.

### IN-02: `appliedChanges` counts accepted changes, not applied ones

**Files modified:** `src/app/commands/finishSession.ts` (with WR-01)
**Commit:** 012a9b6
**Applied fix:** `appliedChanges` is now `resolved.applied.length`, the changes that took effect. It shares WR-01's commit as agreed.

### IN-03: Dead `workoutsCopy.exerciseCount` property

**Files modified:** `src/ui/copy/workouts.ts`, `src/ui/workouts/startFromWorkout.test.tsx`
**Commit:** 9e98498
**Applied fix:** Removed the object property. One test still read it, so it now imports the named `exerciseCount`.

### IN-04: Stale doc comment on `BackupReason`

**Files modified:** `src/app/backup/scheduler.ts`
**Commit:** 1a9e2e0
**Applied fix:** The comment now lists the callers of each reason, including `workout-change`.

## Skipped Issues

### IN-01: `baseTemplateUpdatedAt` is written, exported and validated, but never read

**File:** `src/app/commands/startFromTemplate.ts:68`
**Reason:** Left unfixed on request. The reviewer calls it a schema decision (a strict backup field) that may be reserved for a later phase.
**Original issue:** Nothing reads the field, and it is baked into the backup format.

### IN-05: Repeated blocks that will drift

**File:** `src/ui/screens/WorkoutEditor.tsx:493-531` and others
**Reason:** Left unfixed on request. Optional refactor (a `LabelChips` component, a `useOpenCount` hook, one `byOrderThenId` comparator) with no behaviour change.
**Original issue:** The same logic is copied across several files and may drift.

---

_Fixed: 2026-12-05_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
