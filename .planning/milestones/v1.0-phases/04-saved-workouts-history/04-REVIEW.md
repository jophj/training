---
phase: 04-saved-workouts-history
reviewed: 2026-12-09T00:00:00Z
depth: standard
files_reviewed: 28
files_reviewed_list:
  - src/app/backup/scheduler.ts
  - src/app/commands/finishSession.ts
  - src/app/commands/historyEdit.ts
  - src/app/commands/startFromTemplate.ts
  - src/app/commands/startSession.ts
  - src/app/commands/templates.ts
  - src/db/labelRepo.ts
  - src/domain/templates/apply.ts
  - src/domain/templates/diff.ts
  - src/platform/backButton.ts
  - src/ui/App.tsx
  - src/ui/copy/history.ts
  - src/ui/copy/session.ts
  - src/ui/copy/shell.ts
  - src/ui/copy/workouts.ts
  - src/ui/history/EditSetSheet.tsx
  - src/ui/history/HistoryExerciseCard.tsx
  - src/ui/history/HistoryList.tsx
  - src/ui/history/LastSessionCard.tsx
  - src/ui/history/SaveAsWorkoutSheet.tsx
  - src/ui/screens/Session.tsx
  - src/ui/screens/SessionDetail.tsx
  - src/ui/screens/Train.tsx
  - src/ui/screens/WorkoutEditor.tsx
  - src/ui/screens/Workouts.tsx
  - src/ui/session/FinishSheet.tsx
  - src/ui/session/SessionHeader.tsx
  - src/ui/workouts/SavedWorkoutList.tsx
findings:
  critical: 0
  warning: 1
  info: 3
  total: 4
  necessity: 1
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-12-09T00:00:00Z
**Depth:** standard
**Files Reviewed:** 28
**Status:** issues_found

## Summary

Reviewed the 28 non-test Phase 4 source files changed since the previous review (60e9efb). The necessity rubric (`necessity-review.md`) was read and applied.

Project conventions were checked against every file and held:

- Every history edit and delete in `historyEdit.ts` runs in one `rw` transaction with an explicit table list, and refuses the live session (`session_active`) before any write.
- `finishSession`, `startFromTemplate`, `startSession` and all four `templates.ts` commands also pass explicit table lists.
- Every `console.*` call logs only `error.name` or a fixed string. No error object, label, workout name or exercise name reaches the console.
- No RPE wording appears anywhere. Copy is neutral (no praise, no exclamation marks), and kg only.
- UI is Chakra-only.

One real defect was found: the Finish flow can write a saved workout with zero exercises, which every other write path refuses. The rest is dead code, a stale comment, and a write-only field.

No security issues. The data crossing a trust boundary (imported templates) is handled defensively in `startFromTemplate` and `updateTemplate`.

## Warnings

### WR-01: Finish can save a workout with zero exercises

**File:** `src/domain/templates/apply.ts:53-148` (consumed by `src/app/commands/finishSession.ts:79-89`)
**Issue:** `resolveTemplateChanges` applies accepted removals first and never checks that any slot survives. Take a workout `[A]` and a session that removed card A and added exercise B with sets. The diff offers `removed:A` and `added:B`.

- If the user switches on only "Remove A" and leaves "Add B" off, `slots` ends as `[]`.
- `sameSlots([], [A])` is false, so a template with an empty `slots` array is written via `database.templates.put`.

The same applies to any workout whose every slot is removed while the added exercises are not accepted.

Every other write path refuses this state: `createTemplate` returns `no_exercises` (`templates.ts:41`), `updateTemplate` returns `no_exercises` (`templates.ts:106`), the editor shows `exercisesRequired`, and `startFromTemplate` returns `empty` (`startFromTemplate.ts:50`). The result is a workout listed as "0 exercises · not done yet" whose Start pill fails with the generic "Session could not be started. Try again." (`SavedWorkoutList.tsx:120-123`; the `empty` outcome falls into the else branch). The user can recover only by opening the editor and adding exercises. No test covers this case (`apply.test.ts` and `finishSession.test.ts` have no empty-result assertion).
**Fix:** Refuse an empty result in the domain function, so the Finish sheet's count (`appliedChangeKeys`) and the transaction agree:
```ts
  if (slots.length === 0) return unchanged;
  if (sameSlots(slots, template.slots)) return unchanged;
```
Add a test in `apply.test.ts` (accept only the removals of a one-slot workout with an offered addition) and one in `finishSession.test.ts` asserting `appliedChanges === 0` and the stored template unchanged.

## Info

### IN-01: Stale reference to a deleted component

**File:** `src/ui/workouts/SavedWorkoutList.tsx:119`
**Issue:** The comment says an already-running session is resumed "as StartSheet does". `src/ui/session/StartSheet.tsx` was deleted in this phase and no non-test code references it, so the comment points at nothing.
**Fix:** Reword to describe the behaviour, for example "an already-running session is resumed, as the Improvise block does (Train.tsx)".

### IN-02: `applyTemplateChanges` has no production caller

**File:** `src/domain/templates/apply.ts:150-159`
**Issue:** `applyTemplateChanges` is a thin wrapper around `resolveTemplateChanges`. `finishSession` calls `resolveTemplateChanges` and `SessionHeader`/`FinishSheet` use `appliedChangeKeys`. A repo-wide search finds no other non-test use of `applyTemplateChanges`. It is dead code kept only for tests.
**Fix:** Delete it and point any tests at `resolveTemplateChanges(...).template`.

### IN-03: Write-only `baseTemplateUpdatedAt`, and a comment that describes a comparison that does not exist

**File:** `src/app/commands/startFromTemplate.ts:69`, `src/app/commands/templates.ts:151-152`
**Category:** necessity
**Issue:** Phantom requirement. `startFromTemplate` records `baseTemplateUpdatedAt`, and `updateTemplate` bumps `updatedAt` with the comment "The editor and a running session compare updatedAt, so it must move on a fast clock too." A repo-wide search finds no reader of `baseTemplateUpdatedAt` outside the schema, the backup serializer and validator (`src/db/schema.ts:62`, `src/domain/backup/serialize.ts:111`, `src/domain/backup/format.ts:81`), the dev seed and the writers above. `finishSession` does its own fresh `offeredChanges` recomputation instead of a staleness check (`finishSession.ts:61-78`). So no comparison against `updatedAt` happens in the editor or a running session. The monotonic `updatedAt` bump is harmless, but the stated reason for it is not true of this code. Removing the field would change the backup format, so that is a scope decision for a human.
**Fix:** At minimum correct the comment in `templates.ts:151` so it does not claim a consumer that does not exist (the strict-forward stamp is still a reasonable ordering guarantee). Decide separately whether `baseTemplateUpdatedAt` should be read (for example to detect a workout edited mid-session) or dropped in a later schema version.

---

_Reviewed: 2026-12-09T00:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
