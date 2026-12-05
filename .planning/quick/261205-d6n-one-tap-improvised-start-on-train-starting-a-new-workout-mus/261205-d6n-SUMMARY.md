---
phase: quick-261205-d6n
plan: 01
subsystem: session-start
tags: [train, session, label, improvise, dexie]
requires: []
provides:
  - one-tap improvised start (Train Start session, no label, no exercise)
  - setSessionLabel command and SessionLabelSheet (live session menu)
  - unlabeled-safe label lookups and a neutral 'Workout' title
key-files:
  created:
    - src/app/commands/sessionLabel.ts
    - src/app/commands/sessionLabel.test.ts
    - src/ui/session/SessionLabelSheet.tsx
  modified:
    - src/app/commands/startSession.ts
    - src/app/commands/templates.ts
    - src/db/comparisonRepo.ts
    - src/db/labelRepo.ts
    - src/db/sessionRepo.ts
    - src/ui/screens/Train.tsx
    - src/ui/session/SessionHeader.tsx
    - e2e/phase3-data.ts
    - e2e/session.spec.ts
  deleted:
    - src/ui/session/StartSheet.tsx
decisions:
  - Unlabeled is the string '' (label '' and labelKey ''); no Dexie version, no backup formatVersion change
  - Add label / Change label sits after Reorder exercises in the session menu
metrics:
  tasks: 3
  commits: 4
  completed: 2026-12-05
status: complete
plan_head_before: 6a298241ecfb5dab981e0272ddd05b83d1b43eee
plan_head_after: 0c2bf2d48284d4b2e8e01a4990dd77110cc6c3df
---

# Quick 261205-d6n: One-tap improvised start

One tap on Train's Start session button now opens /session on a new, unlabeled, empty active session. Exercises are added from the live screen, and the label can be set, changed or cleared from the session menu.

## What changed

- `startSession(db, input = {})`: label and exerciseId are optional. An empty label stores `label: ''` and `labelKey: ''`. The `invalid_label` outcome is gone. Existing callers that pass both still work.
- Train: `ImproviseBlock` is a 56px accent Start session button with a single-flight ref. It navigates on `started` or `already_active`. On any other outcome it shows `sessionCopy.start.failed` in a `role="alert"` Text. `StartSheet.tsx` is deleted.
- Label lookups treat `''` as no label: `findBaseline`, `newestWithKey` and `recentLabels`. Unlabeled sessions are never compared, never adopt casing and never appear as recent chips.
- `sessionCopy.displayLabel` turns `''` into 'Workout'. It is used in the live header, Train active card, History row, session detail, last-session card, exercise-history card and stale-session dialog.
- Volume card: shows 'Add a label from the session menu to compare with an earlier session.' for an unlabeled session.
- `setSessionLabel` (active session only, one transaction, casing adoption, 40-character cut, error name only in logs) and `SessionLabelSheet` (field, recent chips, Close, Save label). The menu shows Add label or Change label.
- `saveSessionAsTemplate` on an unlabeled session uses the workout name as the label of the new workout and of that session, in the same transaction, with casing adoption. Labelled sessions are unchanged. `SaveAsWorkoutSheet` uses `helperUnlabeled` for that case.
- Tests: new and updated unit tests (startSession, sessionLabel, comparisonRepo, backup round-trip, templates, historyList, SessionVolumeCard, startFlow, ExerciseSearch). The e2e `startSession(page, label, exercise)` helper keeps its signature and behaviour (labelled session with that exercise added) but now taps Start session and labels through the menu. New e2e test 'one tap starts an unlabeled session and exercises are added on the fly'.

## Verification

- `npm run check`: Biome, `tsc --noEmit` and Vitest pass (116 files, 1717 tests, 1 skipped).
- `npm run build`: passes.
- `E2E_PORT=4176 npm run test:e2e`: 25 of 25 pass.
- `git diff 6a29824 -- src/db/schema.ts src/domain/backup/format.ts` is empty.
- `StartSheet.tsx` is gone and `sessionLabel.ts` exists.

## Deviations from Plan

**1. [Rule 1 - Bug] Label menu item moved below Reorder exercises**
- **Found during:** full `npm run check` after Task 3
- **Issue:** The plan asked for Add label / Change label as the first menu item. `src/ui/session/reorderSheet.test.tsx` (outside `files_modified`) asserts that Reorder exercises is the first menu item, and it failed.
- **Fix:** Placed the label item right after the conditional Reorder item and before Keep screen on. With fewer than two cards Reorder is hidden, so the label item is first then.
- **Files modified:** `src/ui/session/SessionHeader.tsx`
- **Commit:** dc22b45

**2. [Process] TDD red commits not split out.** The tests of Task 2 were written before the implementation, but each task is one commit rather than separate RED and GREEN commits.

## Known Stubs

None.

## Threat Flags

None. The label writes go through `cleanLabel` and `maxLength`, logs carry only the error name, and the Start button has a single-flight guard.

## Phone-only checks

- One tap on Start session on a real phone: the live screen opens with the 'Workout' title and no sheet; the 56px button is reachable one-handed.
- Session menu, Add label: the keyboard opens over the sheet without hiding Save label; chips scroll horizontally.
- Hardware Back closes the label sheet before leaving the session (useBackClose).
- Save as workout from a finished unlabeled session: the workout name field starts empty and the keyboard behaves.

## Commits

- 4786e77 feat: one tap on Train starts an unlabeled live session
- 1beffdd feat: set, change or clear the session label from the live menu
- dc22b45 fix: keep Reorder exercises the first session menu item
- 0c2bf2d feat: show Workout for unlabeled sessions, label on save-as, one-tap e2e

## Self-Check: PASSED

Created files exist (`sessionLabel.ts`, `sessionLabel.test.ts`, `SessionLabelSheet.tsx`), `StartSheet.tsx` is deleted, and all four commits are ancestors of HEAD.
