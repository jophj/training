---
phase: 04-saved-workouts-history
plan: 04
subsystem: ui
tags: [dexie, react, chakra, live-query, history]

requires:
  - phase: 04-saved-workouts-history
    provides: "04-03 sessionFigures, loadTypeLookup, historyEdit commands; 04-01 SavedWorkoutList and ChevronRightIcon"
  - phase: 03-volume-comparison
    provides: "loadBodyweights, wholeKg, formatVolumeKg, formatSessionDate"
provides:
  - "historyRepo: HistorySummary, summarizeSessions, lastFinishedSession"
  - "copy/history: historyCopy (stats, last, list), formatDuration, formatStatDuration"
  - "SessionStats three-cell figures row, shared with the history detail"
  - "LastSessionCard on Train linking to #/history/{id}"
  - "Train without the Phase 1 No sessions yet. card"
affects: [04-07, 04-09, 04-11]

actuals:
  tokens: 22000
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Optional Train blocks render nothing while loading and on a failed read (querier returns an 'error' sentinel)"
    - "Figures computed in the live query on every read, never stored on a row"

key-files:
  created:
    - src/db/historyRepo.ts
    - src/db/historyRepo.test.ts
    - src/ui/copy/history.ts
    - src/ui/history/SessionStats.tsx
    - src/ui/history/LastSessionCard.tsx
    - src/ui/history/lastSessionCard.test.tsx
  modified:
    - src/ui/screens/Train.tsx
    - src/ui/copy/shell.ts
    - src/ui/shell.test.tsx

key-decisions:
  - "lastFinishedSession uses reverse startedAt index order, so equal startedAt breaks to the larger id, matching findBaseline"
  - "summarizeSessions returns [] without reading when given no sessions; otherwise one sets read, one exercises bulkGet, one bodyweights read"
  - "LastSessionCard renders nothing for loading, no finished session and a failed read"

patterns-established:
  - "SessionStats: Grid of three role=group cells with accessible labels from historyCopy.stats"
  - "History strings and duration formats live in copy/history.ts; list strings are ready for 04-09"

requirements-completed: [SESS-04]

coverage:
  - id: D1
    description: "Train shows the newest finished session as 'Last session · {date} · {label}' with volume, working sets and minutes, linking to #/history/{id}"
    requirement: SESS-04
    verification:
      - kind: automated_ui
        ref: "src/ui/history/lastSessionCard.test.tsx#summarizes the newest finished session with volume, working sets and minutes"
        status: pass
    human_judgment: false
  - id: D2
    description: "Last-session pick (newest startedAt, larger id on ties, never the active session), per-session figures and both duration formats"
    requirement: SESS-04
    verification:
      - kind: unit
        ref: "src/db/historyRepo.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Phase 1 'No sessions yet.' card and shellCopy.train.empty removed; empty Train shows Improvise and Saved workouts only"
    requirement: SESS-04
    verification:
      - kind: automated_ui
        ref: "src/ui/shell.test.tsx#shows on Train the Improvise block and empty Saved workouts, with no placeholder or card"
        status: pass
    human_judgment: false
  - id: D4
    description: "The card volume follows a history edit without a reload; no card with only an active session"
    requirement: SESS-04
    verification:
      - kind: automated_ui
        ref: "src/ui/history/lastSessionCard.test.tsx#shows the new volume after a history edit without a reload"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/lastSessionCard.test.tsx#renders no card when only an active session exists"
        status: pass
    human_judgment: false
  - id: D5
    description: "At 360px the SessionStats cells fit '11,400' and '1 h 12' on one line each with no overflow"
    requirement: SESS-04
    verification: []
    human_judgment: true
    rationale: "Backstop truth: happy-dom has no layout. Verified by 04-11's 360px e2e check and the manual list (04-MANUAL-TESTS.md)."

duration: 14min
completed: 2026-12-05
status: complete
plan_head_before: 4712b29907105940a0ef724955454ec08c5b78e1
plan_head_after: 61b97f65b99c324e9c9f63ff3d9d5bb314c88338
---

# Phase 4 Plan 04: Last-session card Summary

**Train shows the newest finished session as a linked card with volume, working sets and duration, computed live from the sets through a new `historyRepo` read model, and the Phase 1 empty card is gone.**

## Performance

- **Duration:** 14 min
- **Tasks:** 3
- **Files modified:** 9 (6 created, 3 modified)

## Accomplishments

- `historyRepo.ts`: `summarizeSessions` (one sets read, one exercise `bulkGet`, one bodyweights read for any number of sessions) and `lastFinishedSession`; both reuse 04-03 `sessionFigures`, so nothing is stored on a row (D-24).
- `copy/history.ts`: `formatDuration` / `formatStatDuration`, and the `stats`, `last` and `list` strings (the list strings are for 04-09). The copy guard passes.
- `SessionStats` (shared with the history detail in 04-07) and `LastSessionCard` (whole-card link, accessible name `Open last session, {label}, {date}`), rendered after `SavedWorkoutList`.
- Train: removed the session-count query, the Phase 1 card and `shellCopy.train.empty`; every Train block renders nothing until its query answers.

## Task Commits

1. **Task 1 (tracer): Last session on Train end to end** - `ee93cdd` (feat)
2. **Task 2: Table tests for pick, figures, duration formats** - `2aeae05` (test)
3. **Task 3: Remove Phase 1 card, rewrite shell test, live update**
   - RED `52d15dd` (test), GREEN `61b97f6` (feat)

**Plan metadata:** the docs commit that adds this file.

## Tracer gate

The tracer's `<verify>` (`lastSessionCard.test.tsx` summary case with 8,120 / 17 / 58, then `npm run check`) passed before expansion: 80 files, 1102 tests.

## TDD Gate Compliance

- **Task 3 RED:** target `shows on Train the Improvise block and empty Saved workouts, with no placeholder or card` ran against the unchanged source and failed on `expect(main.textContent).not.toContain('No sessions yet.')`. `gsd-tools check tdd-red-evidence` (tap-flat report) returned `RED_EVIDENCE_OK` / `target_test_failed`. Semantic assessment: the target executed, the failure is the planned assertion (the Phase 1 placeholder is still rendered), not a load or syntax fault. The assertion was first written with `queryByText(...).toBeNull()`, which put multi-line DOM text into the TAP report and was classified `invalid_record` (report not parseable); it was rewritten to a single-line message before the RED commit.
- **Task 3 GREEN:** `61b97f6`; the same target and the whole suite pass.
- **Task 2 has no RED commit.** The behaviors (pick, figures, duration formats) are implemented by the Task 1 tracer, which the plan orders first, so the Task 2 tests passed on first run (unexpected green by construction, not a wrong test). Instead of a RED commit I checked the tests have teeth: with `.reverse()` removed and the status filter loosened in `lastFinishedSession`, three of them failed (newest by `startedAt`, equal-`startedAt` tie, active-only returns null); the file was restored before commit. Committed as `test(...)`, so a `feat` for Task 2 is absent from the git gate check.
- Task 3's live-update and active-only rows also passed at RED (they exercise Task 1 behavior); only the placeholder row was RED.

## Decisions Made

- Tie rule for the last session: reverse index order (larger id) like the 04-05 list and the Phase 3 baseline.
- `LastSessionCard` swallows a failed read into a sentinel and renders nothing (T-04-12); the optional card must never break Train.
- Duration is shown through `formatDuration` in meta lines and the aria label, `formatStatDuration` in the cell value ('58' / '1 h 12').

## Deviations from Plan

None - plan executed exactly as written, apart from the Task 2 TDD note above (plan ordering made RED impossible; recorded, not a code deviation).

## Issues Encountered

- Bash in this worktree refuses compound commands that contain `git` inside substitutions, so the plan-commit ledger was written with a plain `echo` of the known base SHA.

## Known Stubs

None.

## Threat Flags

None. No new endpoints, auth paths or schema changes. T-04-11 (imported session with `endedAt` null) is covered by the `no endedAt` and `no endedAt, no sets` tests; T-04-12 by the error sentinel.

## Phone-only checks for 04-MANUAL-TESTS.md

- At 360px the Last-session card shows `11,400` and `1 h 12` on one line each without overflow, and the heading ellipsizes on a long label (happy-dom has no layout; 04-11 e2e also covers 360px).
- The whole card is a 48px-or-taller tap target and its focus ring shows with a keyboard or switch.
- (Depends on 04-07) tapping the card opens `#/history/{id}`; until that route exists the link target is unrouted.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `SessionStats`, `summarizeSessions`, `historyCopy` and the duration formats are ready for 04-07 (detail) and 04-09 (history list).
- Verification: `npm run check` (81 files, 1128 tests), `npm run build`, and `e2e/session.spec.ts` plus `e2e/volume.spec.ts` on port 4174 all pass.

## Self-Check: PASSED

Created files exist (`src/db/historyRepo.ts`, `src/db/historyRepo.test.ts`, `src/ui/copy/history.ts`, `src/ui/history/SessionStats.tsx`, `src/ui/history/LastSessionCard.tsx`, `src/ui/history/lastSessionCard.test.tsx`); commits `ee93cdd`, `2aeae05`, `52d15dd`, `61b97f6` are ancestors of HEAD; task acceptance greps and plan verification pass.

---
*Phase: 04-saved-workouts-history*
*Completed: 2026-12-05*
