---
phase: 02-improvised-workout-logging
reviewed: 2026-12-05T00:00:00Z
depth: standard
files_reviewed: 58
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
  - src/ui/components/icons.tsx
  - src/ui/copy/exercises.ts
  - src/ui/copy/logging.ts
  - src/ui/copy/relative.ts
  - src/ui/copy/session.ts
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
  - src/ui/session/StartSheet.tsx
  - src/ui/settings/ImportFlow.tsx
  - src/ui/theme/insets.ts
  - src/ui/theme/system.ts
  - src/vite-env.d.ts
findings:
  critical: 0
  warning: 4
  info: 8
  total: 12
  necessity: 1
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-05
**Depth:** standard
**Files Reviewed:** 58
**Status:** issues_found

## Summary

All 58 in-scope source files were read in full. `src/domain/exercises/bundled.generated.ts` was excluded as instructed. No structural (fallow) findings were supplied, so there is no `## Structural Findings (fallow)` section. The necessity rubric (`necessity-review.md`) was read and applied.

The data layer is carefully built. Every command (`logSet`, `startSession`, `finishSession`, `discardSession`, `sessionExercises`, `createExercise`) runs in one Dexie read-write transaction. Each has a single-flight guard in the UI, and logs only error names. I traced these paths and found no data-loss or logic defect:
- the set `index` computation and the duplicate-id guard in `logSet`;
- the swap and remove invariants;
- the `[labelKey+startedAt]` range query;
- the prefill grid snapping (201 kg items, reps 1..50, RIR 0..10 line up with `logSet` validation);
- the wheel scroll geometry (`padding = (rows-1)/2 * pitch` gives `scrollTop = i * pitch`).

`db.version(1)` is unchanged against `diff_base`, so the existing install is not orphaned. I found no critical issues, no secrets, no injection surface and no RPE terminology. The copy contains no motivational text.

The findings below are one destructive-default risk in a developer script, a dataset-refresh hazard, two silent-failure paths in the UI, and smaller quality items.

## Warnings

### WR-01: `fetch-exercise-dataset.sh` runs `rm -rf` on an arbitrary caller-supplied path

**File:** `scripts/fetch-exercise-dataset.sh:14-43`
**Issue:** `DEST` comes from `$1` and is only checked against the empty string and `/`. If the destination does not already verify (the normal case on a first run, or any run after the pinned hashes change), line 42 runs `rm -rf -- "$DEST"`. `bash scripts/fetch-exercise-dataset.sh ~`, `.../Documents` or a repo-relative path such as `src` would delete that whole tree before downloading. The header describes DEST as "a fresh directory outside the repo", but nothing enforces that. A typo or an unquoted variable in a wrapper script is enough to cause data loss. The failure cleanups at lines 47, 56 and 60 carry the same risk.
**Fix:** Only delete a directory this script created or recognises. For example:
```bash
if [ -e "$DEST" ] && [ -n "$(ls -A -- "$DEST" 2>/dev/null)" ] \
   && [ ! -f "$DEST/.fetched-by-fetch-exercise-dataset" ]; then
  fail "refusing to overwrite non-empty $DEST that this script did not create"
fi
rm -rf -- "$DEST"
mkdir -p -- "$DEST"
: > "$DEST/.fetched-by-fetch-exercise-dataset"
```
Alternatively, drop the `$1` override and always use a `mktemp -d` directory.

### WR-02: A catalogue refresh is skipped unless `DATASET_VERSION` is bumped by hand, and nothing enforces the bump

**File:** `scripts/build-exercise-dataset.mjs:16`, `src/app/commands/seedExercises.ts:47-53`
**Issue:** `DATASET_VERSION` is a hard-coded `1` in the generator. The seed's fast path returns `skipped` when the device marker equals `BUNDLED_DATASET_VERSION` and the bundled row count equals `BUNDLED_EXERCISES.length`. If the pinned upstream commit or `exercise-overrides.json` changes a name, equipment or primary muscle (the fields the update branch refreshes), the row count usually stays the same. A developer who forgets to bump the constant ships a catalogue that never reaches existing installs, so stored names, `nameKey` and `primaryMuscle` stay stale and the stats muscle groupings drift. The generator already has `DATA_SHA`, so a content-derived version is available at no cost.
**Fix:** Derive the version from content, so a changed catalogue always re-runs the transaction. For example, emit `export const BUNDLED_DATASET_VERSION = '${sha256(JSON.stringify(rows)).slice(0, 12)}';`, widen the meta and `datasetVersion` types to `string`, and compare strings. At minimum, make the generator fail when the generated rows differ from the existing `bundled.generated.ts` while `DATASET_VERSION` is unchanged.

### WR-03: Removing an empty exercise card fails silently

**File:** `src/ui/screens/Session.tsx:154-158`
**Issue:** `onRemove` calls `void removeCard(...)` for a card with no sets and ignores the boolean result. `removeCard` returns `false` when `removeSessionExercise` reports `failed`, and also when the single-flight guard `editing.current` is set (a concurrent add or swap is in flight). In both cases the trash button does nothing and shows nothing. The with-sets path shows `sessionCopy.dialogs.failed`, so this path is inconsistent with it. The user cannot tell a failed tap from an ignored one, mid-workout.
**Fix:** Surface the failure. For example, reuse `searchError`-style state, or open the confirm dialog with its error text when the quick remove returns `false`:
```ts
void removeCard(card.sessionExercise.id).then((gone) => {
  if (!gone) {
    setRemoveTarget({ id: card.sessionExercise.id, name: cardName, sets: 0 });
    setRemoveError(sessionCopy.dialogs.failed);
    setRemoveOpen(true);
  }
});
```

### WR-04: Import file selection can reject unhandled and leave the flow in a dead state

**File:** `src/ui/settings/ImportFlow.tsx:86`
**Issue:** `onFileChosen` is an async event handler. `await db.sessions.count()` sits outside any try/catch, unlike `file.text()` directly above it. If IndexedDB fails (the same condition `BootGate` treats as a storage error), the handler rejects as an unhandled promise rejection. The user gets no status line, because `state` stays `idle` or whatever it was, and the file input has already been reset (line 64), so there is no feedback at all. Import is the app's only restore path.
**Fix:**
```ts
let current: number;
try {
  current = await db.sessions.count();
} catch {
  setState({ kind: 'outcome', outcome: { ok: false, reason: 'write_failed' } });
  return;
}
```

## Info

### IN-01: Impossible-state guard in the Log button handler

**File:** `src/ui/session/LogSetSheet.tsx:263-269`
**Category:** necessity
**Issue:** `onLog` filters the three wheel refs for `null`, and sets `failed` when fewer than three remain. That state cannot occur. `LogSetForm` renders all three `<Wheel ref=...>` elements unconditionally (lines 319-354). `onLog` is only reachable from the Log button in that same render, so the refs are assigned before any click. After an unmount no click can arrive. The `failed` branch is unreachable, and the filter exists only to narrow the TypeScript type. It also shows a misleading "Set not saved" message if it ever fired.
**Fix:** Narrow with a small assertion instead of a user-visible failure path (for example `const [kg, reps, rir] = [kgRef.current, repsRef.current, rirRef.current]` and `if (!kg || !reps || !rir) return;`). The assertion form is cheaper to read, and the guard still never fires.

### IN-02: Hard-coded colour bypasses the theme token

**File:** `src/ui/session/LogSetSheet.tsx:389`
**Issue:** The failure text uses the literal `#FF7B7F`. The same value is already the `danger.fg` semantic token (`src/ui/theme/system.ts:62`), and the other error texts in the app (`ConfirmDialog`, `CreateExerciseSheet`, `StaleSessionDialog`) use `color="danger.fg"`. The project convention is theme tokens, not literals. A palette change will miss this one.
**Fix:** `color="danger.fg"`.

### IN-03: Duplicated helpers and limits

**File:** `src/app/commands/createExercise.ts:22-25` and `src/domain/keys.ts:22-24`; `src/app/commands/createExercise.ts:19` and `src/ui/components/CreateExerciseSheet.tsx:23-24`; `src/ui/dev/WheelHarness.tsx:19-27,39-58` and `src/ui/session/LogSetSheet.tsx:41-49,257-286`; `src/app/commands/logSet.ts:30-33`
**Issue:**
- `cleanName` repeats `cleanLabel` with a different maximum.
- The `['external','bodyweight']` list and its type are declared twice, and a third `LoadType` already exists in `db/schema.ts`.
- The wheel formatter and numeric constants and the "wait for all wheels, read all three" loop are copied between the harness and the real sheet. A fix to the settle loop in one will not reach the other, and the harness exists to test that behaviour.
- `logSet` validation limits (`50000`, `1..50`, `0..10`) are magic numbers that must stay in step with `KG_ITEMS` / `REPS_ITEMS` / `RIR_ITEMS` in `domain/units.ts`.
**Fix:**
- Export a shared `cleanText(text, max)` from `domain/keys.ts`.
- Import the load-type values from one place.
- Extract the wheel constants and a `readAllSettled(handles)` helper into a shared module used by both files.
- Derive the `logSet` limits from the `units.ts` constants.

### IN-04: Unused copy keys

**File:** `src/ui/copy/exercises.ts:58,69,91-92`, `src/ui/copy/session.ts:35`
**Issue:** A repo-wide grep (excluding tests) finds no reader for `exercisesCopy.search.close`, `exercisesCopy.search.titles.start`, `exercisesCopy.equipmentLabels`, `exercisesCopy.muscleLabels` or `sessionCopy.setCount`. They are dead exports that look like live copy and invite drift.
**Fix:** Remove them, or keep them only if a plan names the consumer.

### IN-05: "Newest finished session" is defined two different ways

**File:** `src/db/exerciseRepo.ts:35-45` and `src/db/prefillRepo.ts:18-41`
**Issue:** `loadDoneBefore` (the search row's top set) picks the newest session by `session.startedAt`, then `id`. `lastTimeSets` (the Log sheet prefill) walks `[exerciseId+loggedAt]` newest-first, so it picks by the latest set time. For normal sequential sessions the two agree. They can disagree after a device clock change or an imported backup with out-of-order timestamps. The search row would then show one "last time", and the wheels would open on another.
**Fix:** Use one rule in both places. For example, have `lastTimeSets` resolve the session by `startedAt` the way `loadDoneBefore` does, or share a single `newestFinishedSessionFor(exerciseId)` helper.

### IN-06: Build script does not validate override value types

**File:** `scripts/build-exercise-dataset.mjs:60-63,127-137,143-151`
**Issue:** The override loop checks keys and the `boost` range, but not that `name` is a string or that `aliases` is an array of strings. `[...(override.aliases ?? [])]` on a mistyped string value spreads it into single characters, and `normalizeKey` throws on a non-string name. The file is repo-controlled, so this is a developer-experience gap rather than a security one. The failure arrives as an obscure stack trace instead of the clear `fail(...)` message the rest of the script gives.
**Fix:** Add `typeof override.name === 'string'` and `Array.isArray(override.aliases) && override.aliases.every((a) => typeof a === 'string')` checks beside the existing key check.

### IN-07: Log failure message hides terminal outcomes

**File:** `src/ui/session/LogSetSheet.tsx:288-296`
**Issue:** `not_active`, `not_found` and `invalid` all fall into `setFailed(true)`, which shows "Set not saved. Try again." For `not_active` (the session was finished or discarded from another context) and `not_found` (the card was removed) a retry can never succeed. The user retries at the gym and Cancel is the only way out.
**Fix:** For `not_active` and `not_found`, close the sheet (the live query will redirect or collapse the card) rather than inviting a retry. Keep the retry message for `failed`.

### IN-08: Native haptics do nothing until plan 02-12 lands

**File:** `src/platform/haptics.ts:22-87`
**Issue:** `@capacitor/haptics` is not in `package.json`. On the native platform every call goes to `registerPlugin('Haptics')`, rejects with UNIMPLEMENTED and is swallowed by `reportOnce`. The web `navigator.vibrate` fallback is skipped when `Capacitor.isNativePlatform()` is true, so the Android app has no tick or logged-set feedback in the meantime. The file header documents this and plan `02-12-PLAN.md` is open, so it is not a defect today. It matters if a release is cut before 02-12 executes.
**Fix:** Close 02-12 before any Android build ships. As a stopgap, fall back to `vibrate()` when the native call rejects UNIMPLEMENTED.

---

_Reviewed: 2026-12-05_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
