---
phase: 04-saved-workouts-history
reviewed: 2026-12-05T00:00:00Z
depth: standard
files_reviewed: 47
files_reviewed_list:
  - src/app/backup/scheduler.ts
  - src/app/commands/finishSession.ts
  - src/app/commands/historyEdit.ts
  - src/app/commands/logSet.ts
  - src/app/commands/reorderSessionExercises.ts
  - src/app/commands/startFromTemplate.ts
  - src/app/commands/startSession.ts
  - src/app/commands/templates.ts
  - src/db/historyRepo.ts
  - src/db/labelRepo.ts
  - src/db/templateRepo.ts
  - src/domain/history/figures.ts
  - src/domain/history/invariants.ts
  - src/domain/lists.ts
  - src/domain/session/sets.ts
  - src/domain/templates/apply.ts
  - src/domain/templates/diff.ts
  - src/platform/backButton.ts
  - src/ui/App.tsx
  - src/ui/components/BottomNav.tsx
  - src/ui/components/ExerciseSearch.tsx
  - src/ui/components/icons.tsx
  - src/ui/copy/history.ts
  - src/ui/copy/session.ts
  - src/ui/copy/shell.ts
  - src/ui/copy/workouts.ts
  - src/ui/history/EditSetSheet.tsx
  - src/ui/history/HistoryExerciseCard.tsx
  - src/ui/history/HistoryList.tsx
  - src/ui/history/HistorySetRow.tsx
  - src/ui/history/LastSessionCard.tsx
  - src/ui/history/RenameLabelSheet.tsx
  - src/ui/history/SaveAsWorkoutSheet.tsx
  - src/ui/history/SessionStats.tsx
  - src/ui/screens/Session.tsx
  - src/ui/screens/SessionDetail.tsx
  - src/ui/screens/Train.tsx
  - src/ui/screens/WorkoutEditor.tsx
  - src/ui/screens/Workouts.tsx
  - src/ui/session/ExerciseSearchSheet.tsx
  - src/ui/session/FinishSheet.tsx
  - src/ui/session/ReorderSheet.tsx
  - src/ui/session/SessionHeader.tsx
  - src/ui/workouts/EditorExerciseRow.tsx
  - src/ui/workouts/SavedWorkoutList.tsx
  - src/ui/workouts/WorkoutsSegments.tsx
findings:
  critical: 0
  warning: 4
  info: 5
  total: 9
  necessity: 1
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-12-05
**Depth:** standard
**Files Reviewed:** 47
**Status:** issues_found

## Summary

Reviewed the Phase 4 source (saved workouts, start from template, reorder, finish sheet with template-change switches, history list/detail/edit, save-as-workout). Phase 5 wave 1 commits were out of scope. Test files were not reviewed. No structural findings (fallow) were supplied. The necessity rubric (`necessity-review.md`) was read.

The command layer is in good shape. Every write runs in one read-write transaction with an explicit table list, single-flight is handled on the UI side, only error names are logged, and `finishSession` recomputes the offered changes inside the transaction, so a stale sheet cannot apply a wrong change. I found no security issues. All data is local, rendered through React text nodes, and the only trust boundary (import) is outside Phase 4.

What remains is one logic gap in the template-change apply path, a few error-handling and navigation edge cases in the UI, and some dead or duplicated code.

Verified and dropped. `useOfferedChanges` depends on `session.baseSlots` by identity, which changes on every live emission. I checked `dexie-react-hooks` (`useObservable`), and it keeps the previous result while resubscribing, so the Finish sheet does not flicker to the plain dialog.

## Warnings

### WR-01: Offered swaps and additions can be silently dropped on apply, while the sheet promises them

**File:** `src/domain/templates/apply.ts:46-52` (with `src/domain/templates/diff.ts:156-160`, `src/app/commands/finishSession.ts:76`)
**Issue:** `offeredChanges` offers a `swapped` change whenever its slot still exists. It never checks whether the target exercise already sits in another current slot. `applyTemplateChanges` then skips the swap with `slots.some(slot => slot.exerciseId === change.to)`. That test runs against the template as it is at that step, not the final state. Two cases follow.

1. Exchanging two exercises between two slots. Session cards are slot1 holding B (base A) and slot2 holding A (base B). Both swaps are offered and the user switches both on. Swap 1 is skipped because B is still in slot2. Swap 2 is skipped because A is still in slot1. Nothing is applied, although the end state would have been valid.
2. A swap whose target was added to the workout after the session started. It is offered but can never apply.

In both cases the sheet footer says "2 of 2 changes will be saved to X", `finishSession` reports `appliedChanges` from `offered.filter(keys.has)`, and the workout is unchanged or only partly changed. The user is told a change was saved when it was not.
**Fix:** Resolve swaps against the final slot set. Apply all accepted swaps in one pass by building the target exercise list first, then skipping only a swap that would create a real duplicate in the end result. Also make `offeredChanges` drop (or flag) swaps whose `to` is held by a different current slot, and compute `appliedChanges` from the changes `applyTemplateChanges` actually applied (return them, or diff the slots), not from the accepted key count.

### WR-02: `onPick` in the workout editor can reject unhandled and lose the pick

**File:** `src/ui/screens/WorkoutEditor.tsx:245`
**Issue:** `onPick` awaits `db.exercises.get(exerciseId)` with no try/catch and is called as `void onPick(...)`. If the IndexedDB read throws (quota or abort, which the rest of the app treats as a real failure mode), the promise rejects unhandled. The search sheet has already closed (`setSearchOpen(false)` runs first), and no row is added, with no message. Every other async path in the phase catches and shows a failure line or falls back (compare `HistoryExerciseCard.exerciseName`).
**Fix:** Wrap the read so a failure still adds the row, which the editor already renders as "Unknown exercise". Alternatively show a failure line.
```ts
let row: Exercise | undefined;
try {
  row = await db.exercises.get(exerciseId);
} catch {
  row = undefined; // the row still lists; its name shows as Unknown exercise
}
if (row) setKnown((current) => new Map(current).set(row.id, row));
```

### WR-03: `already_active` from Start is shown as a failure

**File:** `src/ui/workouts/SavedWorkoutList.tsx:107-111`
**Issue:** `startFromTemplate` returns `{ kind: 'already_active', sessionId }` precisely so the UI can resume the live session. `onStart` treats every outcome other than `started` as failure and shows "Session could not be started. Try again." (`sessionCopy.start.failed`). `StartSheet` handles the same case correctly (`started || already_active` navigates). This is reachable with two tabs open, or by tapping Start before the active-session live query has refreshed. The user is told the start failed when a session is running.
**Fix:**
```ts
if (outcome.kind === 'started' || outcome.kind === 'already_active') {
  navigate('/session');
} else {
  setStartFailed(true);
}
```

### WR-04: `window.history.length > 1` is not a reliable "can go back" test

**File:** `src/ui/screens/WorkoutEditor.tsx:76-81`, `src/ui/screens/SessionDetail.tsx:83-86`
**Issue:** Both full-screen routes use `window.history.length > 1` to choose between `history.back()` and a replace to the list. `history.length` counts every entry in the tab, including pages before the app (new-tab page, a link the PWA was opened from). It also counts forward entries. On the web or an installed PWA opened onto a deep link, the length is often above 1, so the in-screen Back or a Save lands outside the app instead of on the list. `backButton.ts` already receives the accurate `canGoBack` from Capacitor for hardware Back, so the two Back paths can disagree. The logic is also copy-pasted in two files.
**Fix:** Track in-app navigation depth, for example pass a marker through wouter navigation state when opening these routes, or keep a module-level "has navigated in-app" flag set by the router. Use that single signal in a shared `useLeave(fallback)` hook, and use it for both screens.

## Info

### IN-01: `baseTemplateUpdatedAt` is written, exported and validated, but never read

**File:** `src/app/commands/startFromTemplate.ts:68`
**Category:** necessity
**Issue:** Phantom requirement (judgment, not provable). `grep` over `src` (tests excluded) shows `baseTemplateUpdatedAt` only in `startFromTemplate.ts` and `startSession.ts` (writers), `schema.ts`, and the backup `format.ts` and `serialize.ts` (round trip). Nothing compares it. The finish path deliberately does not use it: it recomputes `offeredChanges` against the live template, and the `startFromTemplate` doc comment says "Finish later diffs against those slots" with no staleness check. It is part of the strict backup schema, so removal is a schema decision. It may be reserved for a later phase.
**Fix:** Either use it (for example to tell the Finish sheet the workout changed since the session started) or record the intent in a comment on the schema field. If it has no planned reader, drop it before it is baked into exported backups.

### IN-02: `appliedChanges` counts accepted changes, not applied ones

**File:** `src/app/commands/finishSession.ts:76`
**Issue:** `appliedChanges = offered.filter(change => keys.has(change.key)).length` runs only when `next !== template`. It still counts changes `applyTemplateChanges` skipped, for example a swap into an existing exercise or an addition already present. The value is returned in `FinishOutcome` but is not shown by any current caller, so the effect today is nil.
**Fix:** Have `applyTemplateChanges` return the keys it applied, or drop the field until it is used. This is the same fix as WR-01.

### IN-03: Dead `workoutsCopy.exerciseCount` property

**File:** `src/ui/copy/workouts.ts:28`
**Issue:** `exerciseCount` is exported as a function and also re-exposed as `workoutsCopy.exerciseCount`. `history.ts` imports the named function, and no code reads `workoutsCopy.exerciseCount`.
**Fix:** Remove the object property.

### IN-04: Stale doc comment on `BackupReason`

**File:** `src/app/backup/scheduler.ts:5-7`
**Issue:** The comment says "Phase 1 calls 'folder-chosen' and 'import'; the last three are reserved for the phases that add those data changes". `session-finished`, `history-edit` and `settings-change` are now all called, and the newly added `workout-change` is not described.
**Fix:** Update the comment to list the callers, or drop the phase narrative.

### IN-05: Repeated blocks that will drift

**File:** `src/ui/screens/WorkoutEditor.tsx:493-531` and `src/ui/history/RenameLabelSheet.tsx:174-208` (recent-label chips); `EditSetSheet.tsx:105-110`, `RenameLabelSheet.tsx:53-58`, `SaveAsWorkoutSheet.tsx:41-46` (the `wasOpen` / `openCount` remount counter); `diff.ts:23`, `invariants.ts:12`, `reorderSessionExercises.ts:35`, `templates.ts:240`, `templateRepo.ts:25` (the `a.order - b.order || (a.id < b.id ? -1 : …)` comparator)
**Issue:** The same logic is copied across files. The editor and rename sheet already differ slightly: only the rename sheet clears `labelError` on chip tap. The tie-break comparator exists in five places, and the rule "equal orders break by id" has to stay identical in all of them.
**Fix:** Extract a `LabelChips` component, a `useOpenCount(open)` hook, and one `byOrderThenId` comparator (`domain/lists.ts` is a natural home). Optional, low risk.

---

_Reviewed: 2026-12-05_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
