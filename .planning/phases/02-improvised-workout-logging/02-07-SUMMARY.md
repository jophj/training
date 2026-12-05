---
phase: 02-improvised-workout-logging
plan: 07
subsystem: ui
tags: [dexie, chakra-ui, react, session-lifecycle, confirm-dialog, android-back]

requires:
  - phase: 02-improvised-workout-logging
    provides: "02-03 useBackClose, insetTop, MoreIcon; 02-04 SessionView, Session.tsx header slot, sessionCopy"
  - phase: 01-foundation
    provides: "requestBackup('session-finished') scheduler reason, importBackup active-session guard"
provides:
  - "Lifecycle rules: STALE_SESSION_MS, lastActivityAt, isStale, finishEndedAt, elapsedMinutes"
  - "finishSession (finish at last set, or discard when there are no sets) and discardSession, each one rw transaction"
  - "ConfirmDialog (accent or danger, Back-wired, single-flight primary, optional extra action and inline error)"
  - "SessionHeader (label, '{min} min · {n} sets', Finish session, Session menu with Discard session)"
  - "useNow hook and the danger colour palette (colorPalette=\"danger\")"
affects: [02-09 boot resume and stale dialog, 02-05 remove-exercise dialog, 02-10]

actuals:
  tokens: 11000
  tasks: 2
  commits: 3
plan_head_before: 15ce021fe1810066101699ac6abe9b0841dbdece
plan_head_after: 53055731cf1864611b0cf1231b3a73d794db9231

tech-stack:
  added: []
  patterns:
    - "Destructive commands are one rw transaction over sessions + sessionExercises + sets that re-check status 'active' inside it (T-02-18)"
    - "Confirmation dialogs register with useBackClose so Back equals the secondary choice"
    - "Command outcomes are a discriminated union ('finished' | 'discarded' | 'not_active' | 'failed'); only the error name is logged"

key-files:
  created:
    - src/domain/session/lifecycle.ts
    - src/domain/session/lifecycle.test.ts
    - src/app/commands/finishSession.ts
    - src/app/commands/finishSession.test.ts
    - src/app/commands/discardSession.ts
    - src/app/commands/discardSession.test.ts
    - src/ui/components/ConfirmDialog.tsx
    - src/ui/session/SessionHeader.tsx
    - src/ui/session/lifecycleFlow.test.tsx
    - src/ui/hooks/useNow.ts
  modified:
    - src/ui/screens/Session.tsx
    - src/ui/copy/session.ts
    - src/ui/theme/system.ts
    - src/ui/theme/system.test.ts
    - src/ui/session/startFlow.test.tsx

key-decisions:
  - "A finished session ends at the largest loggedAt (not the last index), so the duration is measured to the last set"
  - "Finishing with zero sets deletes the session and its cards (never saved empty); the dialog shows the discard texts in danger tone"
  - "ConfirmDialog lays out the secondary and primary buttons in one row (56px each) with an optional full-width extra action above, so 02-09's three-button stale dialog fits without a new component"
  - "One neutral failure line ('Session was not changed. Try again.') keeps the dialog open when a finish or discard transaction fails"
  - "useNow also refreshes on visibilitychange, so the minutes never lag after the phone was locked"

requirements-completed: [SESS-12]

coverage:
  - id: D1
    description: "Finish with logged sets asks once, ends the session at the last set's loggedAt in one transaction, returns to Train and requests the 'session-finished' backup"
    requirement: SESS-12
    verification:
      - kind: integration
        ref: "src/ui/session/lifecycleFlow.test.tsx#finishes at the last set after one confirmation, lands on Train and requests the backup"
        status: pass
      - kind: unit
        ref: "src/app/commands/finishSession.test.ts#ends at the largest loggedAt even when a later index has an earlier loggedAt"
        status: pass
    human_judgment: false
  - id: D2
    description: "Finish with zero sets asks to discard and deletes the session and its cards instead of saving an empty session"
    requirement: SESS-12
    verification:
      - kind: unit
        ref: "src/app/commands/finishSession.test.ts#discards a session with zero sets and leaves no session or card rows"
        status: pass
      - kind: integration
        ref: "src/ui/session/lifecycleFlow.test.tsx#asks to discard, and confirming deletes the session and its cards instead of saving it"
        status: pass
    human_judgment: false
  - id: D3
    description: "Discard session from the menu deletes sets, cards and the session in one transaction after one confirmation; the import guard then clears"
    requirement: SESS-12
    verification:
      - kind: unit
        ref: "src/app/commands/discardSession.test.ts#lets importBackup run again: active_session no longer blocks the import"
        status: pass
      - kind: integration
        ref: "src/ui/session/lifecycleFlow.test.tsx#deletes sets, cards and the session after one confirmation and returns to Train"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every confirmation closes on Back or its secondary button with no change; the primary button is single-flight; the menu closes on Back"
    verification:
      - kind: integration
        ref: "src/ui/session/lifecycleFlow.test.tsx#closes the dialog on Back with no change, then the next Back minimises"
        status: pass
      - kind: integration
        ref: "src/ui/session/lifecycleFlow.test.tsx#runs once for a double tap while the first call is pending"
        status: pass
    human_judgment: false
  - id: D5
    description: "Danger palette (solid #E5484D, contrast #0E0F11, fg #FF7B7F) in the theme"
    verification:
      - kind: unit
        ref: "src/ui/theme/system.test.ts#has a danger palette for destructive actions, the same in light and dark"
        status: pass
    human_judgment: false
  - id: D6
    description: "Header layout and look on a phone: label ellipsis, Finish pill plus 48px menu button fit at 360-390px wide, danger red reads clearly, dialog and menu feel right one-handed"
    verification: []
    human_judgment: true
    rationale: "Pixel layout, tap comfort and colour contrast on the real device are not asserted by happy-dom tests"

duration: 30min
completed: 2026-12-05
status: complete
---

# Phase 2 Plan 07: Finish and Discard Summary

**Session lifecycle close-out: the live header with elapsed minutes and set count, Finish with one neutral confirmation (duration measured to the last set, session-finished backup), zero-set finish as discard, Discard from the session menu, all as single Dexie transactions behind a Back-aware ConfirmDialog and a new danger palette.**

## Performance

- **Duration:** about 30 min
- **Started:** 2026-12-05T01:20:00Z
- **Completed:** 2026-12-05T01:30:00Z
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 15 (10 created, 5 modified)

## Accomplishments

- Tracer: tapping Finish session opens one confirmation ("{n} sets · {min} min, measured to the last set."); confirming sets `status: 'finished'` and `endedAt` to the largest `loggedAt` in one rw transaction, requests `requestBackup('session-finished')` and replaces the route with Train.
- Zero-set Finish never saves an empty session: it shows the "Discard session?" texts in danger tone and deletes the session and its cards.
- Session menu (48px three-dot button) with "Discard session" in danger text, registered with Back; confirming deletes sets, cards and the session in one transaction. After it, `importBackup` no longer returns `active_session` (tested).
- `ConfirmDialog` is reusable for 02-05 (Remove exercise) and 02-09 (stale dialog via `extraAction`).
- Header shows `{min} min · {n} sets`, refreshed every 30 s and on returning to the foreground.
- `danger` semantic palette so `colorPalette="danger"` works on Button and Menu items.

## Task Commits

1. **Task 1: tracer, Finish session end to end** - `1dde997` (feat)
2. **Task 2 RED: failing tests for discard, zero-set finish, danger palette** - `c0da266` (test)
3. **Task 2 GREEN: discard, zero-set finish, danger palette** - `5305573` (feat)

**Plan metadata:** committed with this SUMMARY (docs: complete plan).

## TDD Gate Compliance

- **RED:** `test(02-07)` commit `c0da266`. Targets that failed on their own assertions: all five `discardSession` command tests (`expected { kind: 'failed' } to deeply equal { kind: 'discarded', sets: 3 }` and siblings, against a signature-only stub that returns `failed`), the `danger palette` theme test (`expected undefined to be '#E5484D'`), and six `lifecycleFlow` tests (zero-set finish and menu discard, Back and keep paths: no `Session menu` button yet, no `alertdialog` for zero sets). Semantic assessment: each target executed and failed for the planned reason (missing behaviour), not for a syntax, import or fixture fault; the stub was added so the missing-module load error did not stand in for the assertion. The formal `check tdd-red-evidence` classifier was not run (this plan is `type: execute`, not `type: tdd`).
- **Tests green at RED time (disclosed):** the `lifecycle.test.ts` cases, the `finishSession.test.ts` cases and the ConfirmDialog single-flight test passed immediately, because Task 1 (tracer) had already implemented `lifecycle.ts`, `finishSession.ts` and `ConfirmDialog.tsx`. They pin the behaviour-block cases rather than driving new code. Two `discardSession` cases that assert "nothing changed" (other sessions untouched) also passed against the stub for the same trivial reason; the remaining discard cases are the real RED.
- **GREEN:** `feat(02-07)` commit `5305573`; all 55 targeted tests pass, then `npm run check` (364 passed, 1 skipped) and `npm run build`.
- **REFACTOR:** none.

## Files Created/Modified

- `src/domain/session/lifecycle.ts` - stale rule (strictly more than 6 h), last activity, finish end time, elapsed minutes
- `src/app/commands/finishSession.ts` - finish or discard-when-empty in one rw transaction
- `src/app/commands/discardSession.ts` - discard in one rw transaction, returns the set count
- `src/ui/components/ConfirmDialog.tsx` - Chakra `Dialog`, alertdialog for danger, `useBackClose`, single-flight primary, `extraAction`, inline `error`
- `src/ui/session/SessionHeader.tsx` - header, Finish and the session menu with both dialogs
- `src/ui/screens/Session.tsx` - inline header replaced by `SessionHeader`
- `src/ui/hooks/useNow.ts` - 30 s clock that also refreshes on visibilitychange
- `src/ui/copy/session.ts` - one added key, `dialogs.failed`
- `src/ui/theme/system.ts` - `danger` palette
- Tests: `lifecycle.test.ts`, `finishSession.test.ts`, `discardSession.test.ts`, `lifecycleFlow.test.tsx`, `system.test.ts`, `startFlow.test.tsx` (one fix)

## Decisions Made

- End time is the max `loggedAt`, not the last index (an edit or late-added earlier-timed set cannot shorten the session).
- Zero-set Finish = discard (danger tone). Back-to-back, the Finish dialog's copy and tone are chosen from the current set count.
- ConfirmDialog buttons: secondary and primary share a 56px row; `extraAction` sits full width above them.
- Added one copy key (`dialogs.failed`) so a failed transaction is visible instead of a silent dialog that does not close. Neutral wording, no praise.
- `useNow` adds a `visibilitychange` refresh on top of the 30 s interval (a locked phone throttles timers).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Existing live-screen card test broke on the new menu button**
- **Found during:** Task 2 (full `npm run check` after GREEN)
- **Issue:** `startFlow.test.tsx` ("shows one expanded card and collapses it when another is tapped") counted `getAllByRole('button', { expanded: false })`. The Session menu trigger carries `aria-expanded="false"`, so the count became 2.
- **Fix:** added a `collapsedCards()` helper that ignores buttons with `aria-haspopup`; no behaviour change.
- **Files modified:** `src/ui/session/startFlow.test.tsx` (not in the plan's `files_modified`, a 02-04 test touched by this plan's header)
- **Verification:** `npm run check` green (364 passed)
- **Committed in:** `5305573`

**2. [Rule 2 - Missing critical] Visible failure state for the confirmation dialogs**
- **Found during:** Task 1
- **Issue:** the plan says `failed` "keeps the dialog open" but gives no copy; the user would see a dialog that silently does nothing.
- **Fix:** optional `error` prop on `ConfirmDialog` and the key `dialogs.failed` ("Session was not changed. Try again.", danger text, `role="alert"`).
- **Files modified:** `src/ui/components/ConfirmDialog.tsx`, `src/ui/copy/session.ts`
- **Committed in:** `1dde997`, `5305573`

**3. [Rule 3 - Blocking] RED stub for `discardSession`**
- **Found during:** Task 2 RED
- **Issue:** with no module, the test file fails on load (not a valid RED).
- **Fix:** a signature-only stub in the RED commit, replaced in GREEN. See TDD Gate Compliance.
- **Committed in:** `c0da266`, `5305573`

---

**Total deviations:** 3 auto-fixed (1 bug, 1 missing critical, 1 blocking)
**Impact on plan:** no scope creep; the only file outside `files_modified` is the one-line-class test fix in `startFlow.test.tsx`.

## Issues Encountered

None. The tracer and GREEN passed first time; the only failure was the `aria-expanded` count above.

## Known Stubs

None. No placeholder values or unwired data in the files of this plan.

## Threat Flags

None. No new network, auth, file or schema surface. T-02-15 (accidental deletion) mitigated by the confirmation dialogs with set counts, single transactions, and tests that Back and the secondary button change nothing. T-02-18 (set logged after finish) mitigated by `finishSession` and `discardSession` checking `status === 'active'` inside the rw transaction (`logSet` is 02-06's). No new packages (T-02-SC).

## Phone-only checks for 02-MANUAL-TESTS.md

- Header at 360 and 390 px wide: long label ellipsis, Finish pill plus the 48px menu button do not overlap or wrap.
- Danger red (#E5484D with dark ink, #FF7B7F text) reads clearly on the dialog and menu; the Finish confirm is the only lime button in the dialog.
- Android Back with a dialog open closes only the dialog; Back with the menu open closes only the menu; Back on `/session` with nothing open minimises and never ends the session.
- Finish then reopen the app: Train shows no active session; with a backup folder chosen, `training-backup` is written about 3 s after Finish (session-finished reason).
- One-handed reach of the Finish and Discard flow, and that the menu opens below the three-dot button without clipping at the right edge.

## Next Phase Readiness

- 02-09 can reuse `STALE_SESSION_MS`, `isStale`, `lastActivityAt`, `finishSession`, `discardSession` and `ConfirmDialog` (`extraAction` for the third stale-dialog button) as specified.
- 02-05 and 02-06 are not blocked; the only shared file touched is `Session.tsx` (header swap), which the plan declared single-editor for wave 3.

## Self-Check: PASSED

Created files verified on disk; commits `1dde997`, `c0da266`, `5305573` are ancestors of HEAD; `npm run check` and `npm run build` pass.

---
*Phase: 02-improvised-workout-logging*
*Completed: 2026-12-05*
