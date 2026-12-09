---
phase: 02-improvised-workout-logging
reviewed: 2026-12-09T00:00:00Z
depth: standard
files_reviewed: 54
files_reviewed_list:
  - scripts/build-exercise-dataset.mjs
  - scripts/fetch-exercise-dataset.sh
  - src/app/commands/createExercise.ts
  - src/app/commands/discardSession.ts
  - src/app/commands/finishSession.ts
  - src/app/commands/logSet.ts
  - src/app/commands/seedExercises.ts
  - src/app/commands/sessionExercises.ts
  - src/app/commands/startSession.ts
  - src/db/exerciseRepo.ts
  - src/db/prefillRepo.ts
  - src/db/schema.ts
  - src/db/sessionRepo.ts
  - src/domain/exercises/defaults.ts
  - src/domain/exercises/search.ts
  - src/domain/exercises/types.ts
  - src/domain/keys.ts
  - src/domain/session/lifecycle.ts
  - src/domain/session/prefill.ts
  - src/domain/session/sets.ts
  - src/domain/time.ts
  - src/domain/units.ts
  - src/main.tsx
  - src/platform/backButton.ts
  - src/platform/haptics.ts
  - src/ui/App.tsx
  - src/ui/BootGate.tsx
  - src/ui/components/BottomNav.tsx
  - src/ui/components/ConfirmDialog.tsx
  - src/ui/components/CreateExerciseSheet.tsx
  - src/ui/components/ExerciseSearch.tsx
  - src/ui/components/TabLayout.tsx
  - src/ui/components/Wheel.tsx
  - src/ui/copy/exercises.ts
  - src/ui/copy/logging.ts
  - src/ui/copy/relative.ts
  - src/ui/copy/settings.ts
  - src/ui/dev/WheelHarness.tsx
  - src/ui/hooks/useBackClose.ts
  - src/ui/hooks/useNow.ts
  - src/ui/screens/Session.tsx
  - src/ui/screens/Settings.tsx
  - src/ui/screens/Train.tsx
  - src/ui/session/ExerciseCard.tsx
  - src/ui/session/ExerciseSearchSheet.tsx
  - src/ui/session/LogSetSheet.tsx
  - src/ui/session/ResumeGate.tsx
  - src/ui/session/SessionHeader.tsx
  - src/ui/session/SetRow.tsx
  - src/ui/session/StaleSessionDialog.tsx
  - src/ui/settings/ImportFlow.tsx
  - src/ui/theme/insets.ts
  - vite.config.ts
  - playwright.config.ts
findings:
  critical: 0
  warning: 1
  info: 11
  total: 12
  necessity: 1
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-09
**Depth:** standard
**Files Reviewed:** 54 (test files, planning artifacts, lockfiles, generated Android gradle files and `bundled.generated.ts` were excluded)
**Status:** issues_found

## Summary

This is a fresh review of the phase 02 source files at the current HEAD. The scope came from the `key-files` lists of the twelve `02-*-SUMMARY.md` files; the phase base is `765172a` (the first commit touching `02-01-PLAN.md`). Several of these files were changed by later phases (rest timer, history edit, templates, recap), so the code was read as it stands now. `src/ui/session/StartSheet.tsx` is named in a summary but no longer exists. No structural (fallow) findings were supplied, so there is no `## Structural Findings (fallow)` section. The necessity rubric (`necessity-review.md`) was read and applied.

The four warnings of the previous review (WR-01 `rm -rf` in the fetch script, WR-02 hand-bumped dataset version, WR-03 silent quick remove, WR-04 unhandled `db.sessions.count()` in the import flow) are fixed in the current code and are not repeated. I confirmed each fix in source: the marker-file guard at `scripts/fetch-exercise-dataset.sh:41-49`, the content-derived version at `scripts/build-exercise-dataset.mjs:164-167`, `quickRemoveError` at `src/ui/screens/Session.tsx:70,170-178`, and the try/catch at `src/ui/settings/ImportFlow.tsx:86-93`.

I traced these paths and found no data-loss or logic defect:
- Every command (`logSet`, `startSession`, `finishSession`, `discardSession`, `sessionExercises`, `createExercise`) runs in one Dexie read-write transaction. The set `index` is computed inside it, so racing logs cannot collide, and the swap and remove invariants hold.
- Finish with no sets deletes the empty session only after the UI has asked for a discard confirmation. Discard asks twice from the stale dialog.
- The Log sheet single-flight (`writing` ref plus the id minted per open) makes a double tap or a retry idempotent.
- `Wheel` settle logic: `readSettled` never returns a value while a wheel is moving or a finger is down, and the safety timer bounds the wait.
- The Dexie schema blocks (v1 unchanged, v2 and v3 upgrades return only Dexie promises) and the back-button stack.

There are no secrets, no injection surface, no `eval`, and no RPE terminology. The import path validates with Zod and a size check. The dataset scripts verify SHA-256 before reading anything, and the files are only parsed as text and JSON.

One warning remains: the catalogue seed can skip a refresh after an import. The info items are leftovers from the previous review that are still present, plus a few dead-code and stale-state items.

## Warnings

### WR-01: Catalogue refresh is skipped after an import of a backup from another catalogue version

**File:** `src/app/commands/seedExercises.ts:47-53`, `src/ui/settings/ImportFlow.tsx:112-116`
**Issue:** The seed's fast path returns `skipped` when the device-local marker equals `BUNDLED_DATASET_VERSION` and the count of `source = 'bundled'` rows equals `BUNDLED_EXERCISES.length`. The doc comment says the count check exists because "an import can replace the exercises table while the device-local marker stays". But the count is the only protection, and a backup contains the full exercises table including the bundled rows (`src/db/backupRepo.ts:13,35`, `src/domain/backup/serialize.ts:37-52`). Take a device on the current build and import a backup exported by an older build. If the catalogue row count is unchanged (a renamed exercise, or a corrected equipment or primary muscle, which is exactly what the content-derived version is meant to propagate), the marker still equals the current version, the count matches, and `seedBundledExercises` (called right after a successful import at `ImportFlow.tsx:115`) returns `skipped`. The imported rows keep their old `name`, `nameKey`, `equipment`, `primaryMuscle` and old `datasetVersion`. Nothing repairs them until the catalogue changes again. Stale `primaryMuscle` values flow into the stats muscle grouping, and a stale `nameKey` can defeat the duplicate check in `createExercise`. `importBackup.ts` does not touch the marker (no `meta` reference in that file).
**Fix:** Make the import invalidate the marker, or make the skip test look at the rows. The smallest change is in the import flow, before seeding:
```ts
if (outcome.ok) {
  // The imported table may hold rows from another catalogue version: force a full seed pass.
  await db.meta.delete('bundledDatasetVersion');
  await seedBundledExercises(db);
}
```
Alternatively, in the seed, replace the count check with "no bundled row has `datasetVersion !== BUNDLED_DATASET_VERSION`", which also covers a backup whose count happens to match.

## Info

### IN-01: Impossible-state guard in the Log button handler

**File:** `src/ui/session/LogSetSheet.tsx:282-288`
**Category:** necessity
**Issue:** `onLog` filters the three wheel refs for `null` and sets `failed` when fewer than three remain. That state cannot occur. `LogSetForm` renders all three `<Wheel ref=...>` elements unconditionally (lines 339-374). `onLog` is only reachable from the Log button of that same render, so the refs are assigned before any click, and an unmounted form receives no click. The `failed` branch is unreachable and exists to narrow the TypeScript type. If it ever fired it would show a misleading "Set not saved" message. The same guard is copied in `src/ui/dev/WheelHarness.tsx:35-40`.
**Fix:** Narrow with a plain assertion and no user-visible failure path, for example `const [kg, reps, rir] = [kgRef.current, repsRef.current, rirRef.current]; if (!kg || !reps || !rir) return;`. Or drop the branch and record the invariant in a comment. Removal is a human scope decision.

### IN-02: Duplicated helpers, type lists and limits

**File:** `src/app/commands/createExercise.ts:19,22-25` and `src/domain/keys.ts:22-24`; `src/app/commands/createExercise.ts:19` and `src/ui/components/CreateExerciseSheet.tsx:23-24`; `src/ui/dev/WheelHarness.tsx:19-27,34-52` and `src/ui/session/LogSetSheet.tsx:42-52,282-296`; `src/domain/session/sets.ts:42-44` and `src/domain/units.ts:7-10`
**Issue:**
- `cleanName` repeats `cleanLabel` with a different maximum.
- The `['external', 'bodyweight']` list is declared in the command and again in the sheet, which also declares a local `LoadType` that shadows the exported one in `db/schema.ts`.
- The wheel formatters, numeric helpers and the "wait for all wheels, then read all three" loop are copied between the harness and the Log sheet. The harness exists to test that loop, so a fix in one copy will not reach the other.
- `isValidSetValues` hard-codes `50000`, `1..50` and `0..10`, which must stay in step with `KG_ITEMS`, `KG_STEP_CENTI`, `REPS_ITEMS` and `RIR_ITEMS` in `units.ts`. The prefill snapping relies on those grids matching the validation.
**Fix:** Export a shared `cleanText(text, max)` from `domain/keys.ts`. Export the create-time load types from one module. Extract the wheel constants and a `readAllSettled(handles)` helper for both consumers. Derive the validation limits from the `units.ts` constants.

### IN-03: Unused copy keys

**File:** `src/ui/copy/exercises.ts:54,69-72,91-92`
**Issue:** A grep of non-test source finds no reader for `exercisesCopy.search.close`, `exercisesCopy.search.titles.start`, or the re-exports `exercisesCopy.equipmentLabels` and `exercisesCopy.muscleLabels`. Callers use `equipmentLabel()` and `muscleLabel()` instead. They are dead exports that look like live copy. (`sessionCopy.setCount`, named in the previous review, is now used by `copy/history.ts` and is not dead.)
**Fix:** Remove them, or keep them only where a plan names the consumer. The `titles.start` entry belongs to the removed Start sheet.

### IN-04: "Newest finished session" is defined two different ways

**File:** `src/db/exerciseRepo.ts:8-10,35-45` and `src/db/prefillRepo.ts:18-41`
**Issue:** `loadDoneBefore`, which feeds the search row's top set, picks the newest finished session by `session.startedAt` and then `id`. `lastTimeSets`, which feeds the Log sheet prefill, walks `[exerciseId+loggedAt]` newest first and takes the session of the latest set. For sequential sessions the two agree. They can disagree after a device clock change or an imported backup with out-of-order timestamps. The search row would then show one "last time" and the wheels would open on another.
**Fix:** Use one rule in both places, for example a shared `newestFinishedSessionFor(exerciseId)` helper that resolves by `startedAt` the way `loadDoneBefore` does.

### IN-05: Build script does not validate override value types

**File:** `scripts/build-exercise-dataset.mjs:126-135,142-149`
**Issue:** The override loop checks keys and the `boost` range but not value types. `override.boost >= 1 && override.boost <= 2` accepts the string `"1.5"` through coercion, and that string would be emitted into the generated `BundledExercise.boost` (typed `number`). `[...(override.aliases ?? [])]` on a string spreads it into single characters, and a non-string `name` makes `normalizeKey` throw with a stack trace. The file is repo-controlled, so this is a developer-experience gap rather than a security one.
**Fix:** Add `typeof override.name === 'string'`, `typeof override.boost === 'number'` and `Array.isArray(override.aliases) && override.aliases.every((a) => typeof a === 'string')` checks beside the existing key check, each calling `fail(...)`.

### IN-06: Log failure message hides terminal outcomes

**File:** `src/ui/session/LogSetSheet.tsx:307-316`
**Issue:** `not_active`, `not_found` and `invalid` all fall into `setFailed(true)`, which shows "Set not saved. Try again." For `not_active` (the session was finished or discarded from another tab or window on the same origin) and `not_found` (the card was removed there) a retry can never succeed. The user retries and Cancel is the only way out.
**Fix:** For `not_active` and `not_found`, call `onClose()` (the live query redirects or collapses the card) instead of inviting a retry. Keep the retry message for `failed`.

### IN-07: Dead parameters on `startSession`

**File:** `src/app/commands/startSession.ts:13-16,31-32,41-43,45-48,65-74`
**Issue:** The only production caller is `src/ui/screens/Train.tsx:31`, which calls `startSession(db)` with no input. The `label` and `exerciseId` inputs, the `exercise_not_found` outcome and the first-card insert are reachable only from tests (templates start through `startFromTemplate`, and the label is set from the live menu through `sessionLabel`). This is dead code in a command that is otherwise tight. It still carries `newestWithKey` label adoption and a second table in the transaction.
**Fix:** Either remove the unused input and branch, or keep them and note the planned caller. Do not keep them as untested-in-production surface.

### IN-08: Unused `extraAction` option on `ConfirmDialog`

**File:** `src/ui/components/ConfirmDialog.tsx:16-17,36,101-112`
**Issue:** `extraAction` was added for the stale-session dialog, but that dialog is now its own `Dialog.Root` (`StaleSessionDialog.tsx:92-168`) and no caller passes `extraAction` (grep over `src` finds only the definition). The prop, its type and its render branch are dead.
**Fix:** Remove the prop and the branch.

### IN-09: Stale comment about the haptics plugin

**File:** `src/platform/haptics.ts:6-8`
**Issue:** The header says "The native plugin is installed in plan 02-12; until then the calls reject with UNIMPLEMENTED and are swallowed here." The plugin is installed now (`package.json:31`, `android/app/capacitor.build.gradle:14`, `android/capacitor.settings.gradle:15-16`). The comment describes a state that no longer exists and will mislead the next reader.
**Fix:** Reword to say that on the web the proxy calls throw or reject and are swallowed.

### IN-10: Quick-remove error line is never cleared except by another quick remove

**File:** `src/ui/screens/Session.tsx:170-178,228-232`
**Issue:** `quickRemoveError` is set when removing an empty card fails and cleared only at the start of the next quick remove. Adding or swapping an exercise, or removing a card that has sets, leaves the alert on screen. After the user has recovered, "Exercise could not be removed" stays above the Add button for the rest of the workout. The fix note for the earlier WR-03 already records this.
**Fix:** Clear it in `openAdd`, `openSwap` and `onRemove`, or after a successful `removeCard`.

### IN-11: Unhandled rejections when reading app info and storage status

**File:** `src/ui/screens/Settings.tsx:31-36`
**Issue:** `getAppInfo()` and `getStorageStatus()` are chained with `.then` and no `.catch`. `getAppInfo` awaits `import('@capacitor/app')` and `App.getInfo()` on native, and either can reject. That becomes an unhandled promise rejection, and the version rows stay blank with no log. `getStorageStatus` swallows its own errors, so only `getAppInfo` is exposed.
**Fix:** `getAppInfo().then(...).catch(() => {})`, or make `getAppInfo` catch and return the web build constants as a fallback.

---

_Reviewed: 2026-12-09_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
