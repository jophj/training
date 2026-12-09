---
phase: 02-improvised-workout-logging
plan: 09
subsystem: ui
tags: [dexie, durability, wouter, chakra-ui, react, resume, stale-session, android-back]

requires:
  - phase: 02-improvised-workout-logging
    provides: "02-02 localDaysBetween, relativeDay; 02-03 useBackClose, BackButtonBridge; 02-04 loadActiveSessionView, SessionView, /session route, sessionCopy; 02-07 isStale, lastActivityAt, finishSession, discardSession, ConfirmDialog, useNow"
provides:
  - "Dexie opened with chromeTransactionDurability 'strict' (version(1) untouched)"
  - "ResumeGate: once-per-load routing of a recent active session to /session (replace), or the stale dialog"
  - "StaleSessionDialog: Session still open with Resume session, Finish at last set, Discard session"
  - "Train Active session card with an accent Resume session button, replacing the Improvise block"
affects: [02-11 e2e reload and kill checks, 02-MANUAL-TESTS force-stop check]

actuals:
  tokens: 7000
  tasks: 2
  commits: 3
plan_head_before: 146d4b8ca06cdb76bdc1dd1e7c42f46cc3231107
plan_head_after: 7477fd67b454b45e7908a793351f3061a997f4b5

tech-stack:
  added: []
  patterns:
    - "Once-per-load boot logic uses a module-level flag plus a reset helper for tests, so StrictMode double effects and remounts cannot redirect twice"
    - "Boot-time state only ever opens a dialog; finishing or discarding needs an explicit tap (T-02-17)"
    - "Nested dialogs: the stale dialog stays mounted under the discard ConfirmDialog; the confirmation registers its own Back handler on top, so Back closes only the confirmation first"

key-files:
  created:
    - src/ui/session/ResumeGate.tsx
    - src/ui/session/StaleSessionDialog.tsx
    - src/ui/session/resumeFlow.test.tsx
  modified:
    - src/db/schema.ts
    - src/db/schema.test.ts
    - src/ui/App.tsx
    - src/ui/screens/Train.tsx

key-decisions:
  - "chromeTransactionDurability is a Dexie constructor option, asserted in tests through db._options; no schema version bump"
  - "ResumeGate sets its once-per-load flag before the async read and never cancels the result on cleanup, so a StrictMode effect replay cannot drop the redirect"
  - "A stale session found while on /session moves to '/' with replace before the dialog shows, so the user never sees the live screen behind a question about whether to resume"
  - "The stale dialog is a Chakra Dialog with three stacked buttons (not ConfirmDialog.extraAction) because the copy has no secondary cancel label; Back, Escape and the backdrop are the dismiss path"
  - "Train reads loadActiveSessionView through a live query so the card's set count follows each logged set; LOADING renders neither block, null renders the Improvise block"

requirements-completed: [SESS-10, SESS-12]

coverage:
  - id: D1
    description: "Database opens with strict transaction durability and schema version 1 unchanged"
    requirement: SESS-10
    verification:
      - kind: unit
        ref: "src/db/schema.test.ts#opens with chromeTransactionDurability 'strict' so a logged set survives a kill (SESS-10)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A recent active session is resumed once per load on /session with every set, not redirected again after going back to Train, and no session means no redirect or dialog"
    requirement: SESS-10
    verification:
      - kind: integration
        ref: "src/ui/session/resumeFlow.test.tsx#Resume on open (SESS-10)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A session idle more than 6 h opens the Session still open dialog; resume, finish at last set (with backup request), confirmed discard, Back and the zero-set case behave as specified and nothing changes without a tap"
    requirement: SESS-12
    verification:
      - kind: integration
        ref: "src/ui/session/resumeFlow.test.tsx#Stale session guard (SESS-12)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Train shows the Active session card with Resume session instead of the Improvise block while a session is open"
    requirement: SESS-10
    verification:
      - kind: integration
        ref: "src/ui/session/resumeFlow.test.tsx#Train Active session card"
        status: pass
    human_judgment: false
  - id: D5
    description: "A set logged just before an app force-stop or phone restart is still there on reopen"
    requirement: SESS-10
    verification: []
    human_judgment: true
    rationale: "Real process kill and OS flush behaviour cannot be exercised in happy-dom or a Playwright reload; needs the phone (02-MANUAL-TESTS.md)"

duration: 12min
completed: 2026-12-05
status: complete
---

# Phase 2 Plan 09: Resume and stale-session guard Summary

**Strict Dexie write durability, a once-per-load resume to /session, a stale-session dialog that asks before touching a forgotten session, and a Train Active session card that always offers the way back in.**

## Performance

- **Duration:** about 12 min
- **Tasks:** 2 of 2 (one tracer, one TDD)
- **Files:** 3 created, 4 modified
- **Commits:** 3 (tracer feat, RED test, GREEN feat), plus the SUMMARY commit

## Accomplishments

- `createDb` constructs Dexie with `{ chromeTransactionDurability: 'strict' }`; `version(1)` is byte-identical (SESS-10).
- `ResumeGate` (mounted in `App.tsx` next to `BackButtonBridge`) reads the active session once per page load. A session whose last activity (last set, else start) is at most 6 h old routes to `/session` with `replace`; going back to Train later in the same load does not redirect again. With no session nothing redirects and no dialog shows.
- `StaleSessionDialog` shows "Session still open" with "{label}, last activity {relative time}.". Resume session navigates to `/session`; Finish at last set (hidden with zero sets) calls `finishSession` and then `requestBackup('session-finished')` once; Discard session opens the existing discard `ConfirmDialog` and only a confirm deletes. Back, Escape and the backdrop close the dialog with the session still active (SESS-12, T-02-17).
- A stale session found while on `/session` moves to `/` (replace) before the dialog shows.
- `Train` replaces the Improvise block with the Active session card (`{label} · {sets} · {min} min`, accent 56px Resume session) while a session is active; while the live query is loading neither block renders. No new `<section>` appears without a session, so the shell test's section count holds.

## Task Commits

1. **Task 1 (tracer): durable writes, gate, mount** - `200e6aa` (feat)
2. **Task 2 RED: failing stale-dialog and Train card tests** - `2dd8912` (test)
3. **Task 2 GREEN: StaleSessionDialog, ResumeGate stale branch, Train card** - `7477fd6` (feat)

Tracer feedback gate: the tracer `<verify>` (`vitest` on schema, resumeFlow, App, shell; then `npm run check`) was re-run end to end and passed before expansion.

## TDD notes (Task 2)

- **RED:** 9 of the 14 `resumeFlow.test.tsx` tests failed on the planned assertions: 8 with `Unable to find role="dialog" and name "Session still open"` and 1 with `Unable to find an element with the text: Active session`. The 5 Task 1 tests kept passing. The failures are missing planned UI, not syntax, import or fixture errors (semantic assessment: valid RED). The `gsd_run check tdd-red-evidence` classifier was not run: the plan is `type: execute` (task-level TDD) and this run did not capture a TAP/JUnit evidence record.
- **GREEN:** all 14 pass; repeated three times with no flake.
- **REFACTOR:** none needed.

## Verification

- `npx vitest run src/db/schema.test.ts src/ui/session/resumeFlow.test.tsx src/ui/App.test.tsx src/ui/shell.test.tsx` passes.
- `npm run check`: Biome clean, `tsc --noEmit` clean, 45 files / 513 tests passed (1 pre-existing skip).
- `npm run build` succeeds.
- Existing Playwright suite run on `E2E_PORT=4175` as a regression check (this plan adds no e2e): 5 of 5 passed (export-import, offline, wheel-flick). The server was stopped afterwards.
- Acceptance greps: `chromeTransactionDurability: 'strict'` 1, `ResumeGate` in App.tsx 2, `isStale(` in ResumeGate 1, `activeHeading` in Train 1, `StaleSessionDialog` in ResumeGate 2, `requestBackup('session-finished')` in StaleSessionDialog 1, resumeFlow tests 14 (>= 9).

## Deviations from Plan

None - plan executed exactly as written.

One test-only note: in the Back test the dialog is in the DOM one commit before `useBackClose` registers its handler (passive effect), so the test waits 50 ms before calling `dispatchBack`. A user cannot press Back that fast; no production change was needed.

## Known Stubs

None.

## Threat Flags

None. No new endpoints, auth paths or schema changes. T-02-16 and T-02-17 mitigations are in place (strict durability plus per-set transaction from 02-06; stale state only opens a dialog and every destructive action needs a tap).

## Issues Encountered

None.

## For 02-MANUAL-TESTS.md (phone only)

- Log a set, then force-stop the app from Android settings, reopen: the app lands on `/session` with the set present.
- Log a set, restart the phone, reopen: same result (strict durability).
- With a session idle for more than 6 h (or a seeded old session), reopen: Train shows "Session still open"; press the hardware Back button: the dialog closes, the Active session card shows, the session is still active.
- Tap Finish at last set on a stale session: Duration ends at the last set, not now; the rolling backup runs.
- Check the stale dialog's three buttons are at least 48px high and readable at 360px width.

## Next Phase Readiness

02-11 can add the reload e2e: log a set, reload, land on `/session` with the set. `resetResumeGateForTests` is exported for any component test that renders `App` more than once in a file.

## Self-Check: PASSED

- Files exist: ResumeGate.tsx, StaleSessionDialog.tsx, resumeFlow.test.tsx, schema.ts, Train.tsx, App.tsx.
- Commits `200e6aa`, `2dd8912`, `7477fd6` are ancestors of HEAD; `git rev-list --count` from the plan base measured 3.
