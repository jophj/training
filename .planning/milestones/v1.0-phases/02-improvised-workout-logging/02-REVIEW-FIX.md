---
phase: 02-improvised-workout-logging
fixed_at: 2026-12-05T02:02:00Z
review_path: .planning/phases/02-improvised-workout-logging/02-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 2: Code Review Fix Report

**Fixed at:** 2026-12-05
**Source review:** .planning/phases/02-improvised-workout-logging/02-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 5 (WR-01, WR-02, WR-03, WR-04, IN-02, as set by the caller)
- Fixed: 5
- Skipped: 0 in scope (7 further info findings left unfixed by instruction, listed below)

Verification ran in the main checkout (`use_worktrees` was bypassed at the caller's request): `npm run check` (biome, tsc, vitest: 49 files, 565 passed, 1 skipped) and `npm run build` both pass after the last fix.

## Fixed Issues

### WR-01: `fetch-exercise-dataset.sh` runs `rm -rf` on an arbitrary caller-supplied path

**Files modified:** `scripts/fetch-exercise-dataset.sh`
**Commit:** 4563632
**Applied fix:** The script now refuses to continue when DEST exists, is non-empty and lacks the `.fetched-by-fetch-exercise-dataset` marker. It writes that marker after creating the directory, so the later failure cleanups only ever remove a directory the script made. A verified existing download still takes the fast path. Checked by running the script against a non-empty unmarked directory (exit 1, contents kept).

### WR-02: Catalogue refresh skipped unless `DATASET_VERSION` is bumped by hand

**Files modified:** `scripts/build-exercise-dataset.mjs`, `src/domain/exercises/bundled.generated.ts`, `src/domain/exercises/bundled.test.ts`, `src/app/commands/seedExercises.test.ts`
**Commit:** b7c138e
**Applied fix:** The generator now sets the version to `2 + parseInt(sha256(rows text).slice(0, 7), 16)`, so any content change changes the version. It stays an integer, so `Exercise.datasetVersion`, the backup schema and the Dexie schema are untouched. It is always at least 2, so installs holding the old marker `1` re-seed exactly once; the seed never deletes or touches custom rows. Regenerating from the pinned download changed only the version line (rows identical, so the generator is reproducible). Tests: `bundled.test.ts` recomputes the hash and asserts the version; a new seed test covers an install with the legacy marker `1` (stale row refreshed, custom row untouched, second run `skipped`); existing seed tests now compare against `BUNDLED_DATASET_VERSION` instead of a literal `1`. The version is now 106212858.

### WR-03: Removing an empty exercise card fails silently

**Files modified:** `src/ui/screens/Session.tsx`, `src/ui/copy/session.ts`
**Commit:** aeda151
**Applied fix:** A failed quick remove now shows `sessionCopy.card.removeFailed` ("Exercise could not be removed. Try again.") as a `role="alert"` line in `danger.fg` above the Add exercise button. The review suggested reusing the confirm dialog, but its body text ("Its 0 logged sets ... will be deleted") would be misleading for an empty card, so an inline status line was used instead. The line is cleared on the next remove tap. Status: fixed; the line is not cleared by other actions, so it may remain until the next remove attempt.

### WR-04: Import file selection can reject unhandled

**Files modified:** `src/ui/settings/ImportFlow.tsx`
**Commit:** de16aaa
**Applied fix:** `db.sessions.count()` is wrapped in try/catch. On failure the flow sets the existing outcome state with `write_failed`, which shows `dataCopy.import.stopped` ("Import stopped. Current data was not changed."). No new copy was needed.

### IN-02: Hard-coded colour bypasses the theme token

**Files modified:** `src/ui/session/LogSetSheet.tsx`
**Commit:** fdc9fba
**Applied fix:** `color="#FF7B7F"` replaced with `color="danger.fg"`.

## Skipped Issues

These were left unfixed by instruction (outside the requested scope), not because of a failed fix.

### IN-01: Impossible-state guard in the Log button handler (necessity)

**File:** `src/ui/session/LogSetSheet.tsx:263-269`
**Reason:** out of scope for this run (necessity finding; removing code is a human decision)
**Original issue:** The null-ref filter and its `failed` branch in `onLog` cannot be reached.

### IN-03: Duplicated helpers and limits

**File:** `src/app/commands/createExercise.ts`, `src/domain/keys.ts`, `src/ui/dev/WheelHarness.tsx`, `src/ui/session/LogSetSheet.tsx`, `src/app/commands/logSet.ts`
**Reason:** out of scope for this run
**Original issue:** Duplicated clean-text helper, load-type list, wheel constants and settle loop, and magic validation limits.

### IN-04: Unused copy keys

**File:** `src/ui/copy/exercises.ts`, `src/ui/copy/session.ts`
**Reason:** out of scope for this run
**Original issue:** Several copy exports have no reader.

### IN-05: "Newest finished session" defined two ways

**File:** `src/db/exerciseRepo.ts`, `src/db/prefillRepo.ts`
**Reason:** out of scope for this run
**Original issue:** Search row and Log sheet prefill can disagree after out-of-order timestamps.

### IN-06: Build script does not validate override value types

**File:** `scripts/build-exercise-dataset.mjs`
**Reason:** out of scope for this run
**Original issue:** Mistyped override `name` or `aliases` produce obscure errors.

### IN-07: Log failure message hides terminal outcomes

**File:** `src/ui/session/LogSetSheet.tsx:288-296`
**Reason:** out of scope for this run
**Original issue:** `not_active` and `not_found` show a retry message although retry cannot succeed.

### IN-08: Native haptics do nothing until plan 02-12 lands

**File:** `src/platform/haptics.ts`
**Reason:** out of scope for this run (tracked by plan 02-12)
**Original issue:** `@capacitor/haptics` is not installed yet.

---

_Fixed: 2026-12-05_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
