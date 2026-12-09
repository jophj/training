---
phase: 03-volume-to-beat-rest-timer
fixed_at: 2026-12-05T03:52:00Z
review_path: .planning/phases/03-volume-to-beat-rest-timer/03-REVIEW.md
iteration: 1
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 3: Code Review Fix Report

**Fixed at:** 2026-12-05
**Source review:** .planning/phases/03-volume-to-beat-rest-timer/03-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 4 (WR-01, WR-02, IN-01, IN-02, as directed by the caller)
- Fixed: 4
- Skipped: 0 in scope. IN-03 was left unfixed by instruction, listed below.

**Verification:** run in the main checkout (no worktree, as instructed) on branch `main`:
`npm run check` (biome, tsc, vitest: 71 files, 949 passed, 1 skipped) and `npm run build` both pass.
Each new test was confirmed to fail with the fix reverted and pass with it applied.

## Fixed Issues

### WR-01: Android `schedule()` returns early without cancelling the pending alert

**Files modified:** `src/platform/restAlerts.ts`, `src/platform/restAlerts.test.ts`
**Commit:** 5372824
**Applied fix:** `schedule()` now cancels the pending alert (id 3201) as its first step after the
`available()` check, before the under-one-second lead exit, the notification-permission exit and any
throw. The later cancel call inside the `try` was removed, so a successful schedule still cancels
exactly once, before `createChannel` and `schedule`. New tests (fail without the fix): cancel
happens on a lead under 1 s, on `prompt`, `prompt-with-rationale` and `denied` permission (cancel
ordered before `checkPermissions`), and when `checkExactNotificationSetting` rejects. A further test
confirms a rejecting cancel does not stop scheduling.

### WR-02: Concurrent `acquire()` calls can leak a web wake lock

**Files modified:** `src/platform/keepAwake.ts`, `src/platform/keepAwake.test.ts`
**Commit:** f84d652
**Applied fix:** `acquireWeb` tracks the in-flight request (`inFlight`, with the epoch it started
in) so overlapping calls share one `lock.request('screen')`. The reviewer's sketch was adapted in
two ways: a request is shared only when its epoch still equals the current one, so an `acquire()`
made after a `release()` starts a fresh request instead of joining one that will drop its own lock
on grant; and `inFlight` is registered before the request body runs and cleared only by the request
that set it, so a synchronously throwing `request()` cannot leave a stale slot. New tests: two
overlapping `acquire()` calls make one request and hold one sentinel, and `release()` releases it
(fails without the fix); an acquire after a release does not join the pre-release request; a
synchronous request failure still allows a later request.
**Status note:** concurrency logic, fixed: requires human verification.

### IN-01: A failed or missing load-type change gives the user no feedback

**Files modified:** `src/ui/copy/session.ts`, `src/ui/session/ExerciseCard.tsx`, `src/ui/session/sessionEdit.test.tsx`
**Commit:** 912db9f
**Applied fix:** New string `sessionCopy.card.loadTypeFailed` ("Load type was not changed. Try again.",
in the `as const` object, neutral wording). `toggleBodyweight` now sets a local error for the
`failed` and `not_found` outcomes and clears it on `updated`; the card renders it as a
`role="alert"` danger-coloured line, the same pattern as the other failure lines in the phase. Two
new tests (command rejects, command finds no row) assert the alert text, the unchanged stored
`loadType` and no backup request. The test cleanup now restores spies after each test in that block.

### IN-02: A bodyweight exercise with no bodyweight entry shows "0.0" e1RM and "0 kg" volume

**Files modified:** `src/ui/session/ExerciseComparison.tsx`, `src/ui/session/ExerciseComparison.test.tsx`
**Commit:** 3aa48a4
**Applied fix:** When `loadType === 'bodyweight'` and `bodyweight.known` is false, an e1RM side that
computes to exactly 0 is treated as missing (it reads the existing dash, or the line is absent when
both sides are missing), and a standalone volume line of 0 reads "— kg" instead of "0 kg". Nonzero
figures built from added load only are unchanged, matching the documented "bodyweight sets count
added load only" behaviour. Once a bodyweight entry exists, figures are unchanged (tested). Three
new tests; the two covering the unknown state fail without the fix.
**Status note:** display logic, fixed: requires human verification (the scope of "unknown" for
nonzero added-load figures was a judgement call, see above).

## Skipped Issues

### IN-03: Duplicated constant and formatter that can drift

**File:** `src/app/rest/restService.ts:46` and `src/platform/restAlerts.ts:26`; `src/ui/copy/settings.ts:10-11` and `src/domain/session/restTimer.ts:65-70`
**Reason:** left unfixed by instruction from the caller (out of scope for this run). Not attempted.
**Original issue:** `MIN_LEAD_MS = 1000` is defined twice and `settingsCopy.session.restOption`
re-implements `formatMmSs`. Note: with WR-01 fixed, a drift between the two `MIN_LEAD_MS` copies no
longer leaves a stale alert behind (the adapter cancels first), which lowers the severity.

---

_Fixed: 2026-12-05_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
