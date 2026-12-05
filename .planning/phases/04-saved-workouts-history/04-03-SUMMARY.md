---
phase: 04-saved-workouts-history
plan: 03
subsystem: history-data
tags: [dexie, history-edit, invariants, figures, volume, tdd]

requires:
  - phase: 03-volume-to-beat-rest-timer
    provides: volumeCentikg, isWorkingSet, bodyweightOnOrBefore, findBaseline, lastTimeSets
provides:
  - seven history edit commands (updateSet, addSetToPastSession, deleteSet, changeSessionExerciseExercise, deleteSessionExercise, renameSessionLabel, deleteSession)
  - pure invariants (renumberedSets, renumberedOrders, pastSetStamp, changedSetFields)
  - figures adapter (sessionFigures, workingSetCount, durationMinutes, sessionBodyweightCentikg, volumeOf, loadTypeLookup)
  - shared isValidSetValues and newestWithKey (db/labelRepo)
affects: [04-04, 04-05, 04-07, 04-09, 04-10, 04-11]

actuals:
  tokens: 13500
  tasks: 3
  commits: 5
plan_head_before: 44473b15554b777ae6387b0d1f73886867fc01a4
plan_head_after: 12029d2e34e4a82b6e9e46dbc40936cdca8b71a6

tech-stack:
  added: []
  patterns:
    - "Every history command: editableSession gate (not_found / session_active) before any write, one rw transaction with an explicit table list, only error.name logged"
    - "Past-session edits never write a timestamp: added sets copy the card's highest-index loggedAt, endedAt is recomputed through finishEndedAt"
    - "figures.ts is the single adapter over Phase 3 volume and bodyweight math"

key-files:
  created:
    - src/app/commands/historyEdit.ts
    - src/app/commands/historyEdit.test.ts
    - src/domain/history/invariants.ts
    - src/domain/history/invariants.test.ts
    - src/domain/history/figures.ts
    - src/domain/history/figures.test.ts
    - src/db/labelRepo.ts
  modified:
    - src/domain/session/sets.ts
    - src/app/commands/logSet.ts
    - src/app/commands/startSession.ts

key-decisions:
  - "SetPatch is defined in domain/history/invariants.ts and re-exported from historyEdit.ts, so the pure domain module does not import from the app layer"
  - "Check order in the card and set commands: row lookup (not_found), session gate (session_active), then duplicate, invalid. The live session therefore wins over a duplicate id or a bad value"
  - "deleteSessionExercise deletes the session only when the card actually removed sets and none remain; a zero-set card never deletes it, even in a session with no sets at all"
  - "renameSessionLabel returns unchanged when both the resolved label and the labelKey equal the stored ones (so a re-casing to an adopted casing still counts as renamed)"

patterns-established:
  - "history edit outcome unions carry session_active and not_found uniformly"

requirements-completed: [HIST-02]

coverage:
  - id: D1
    description: "Editing a past set changes the next lastTimeSets (prefill) and findBaseline read, and nothing else about the set (loggedAt, index, exerciseId unchanged)"
    requirement: HIST-02
    verification:
      - kind: integration
        ref: "src/app/commands/historyEdit.test.ts#updateSet shows an edit of a past set in the next prefill and the next volume baseline"
        status: pass
    human_judgment: false
  - id: D2
    description: "Add, delete set, change exercise, delete card, rename and delete session keep loggedAt, endedAt, 0..n-1 numbering and the no-empty-session rule, and refuse the live session with nothing written"
    requirement: HIST-02
    verification:
      - kind: integration
        ref: "src/app/commands/historyEdit.test.ts (addSetToPastSession, deleteSet, changeSessionExerciseExercise, deleteSessionExercise, renameSessionLabel, deleteSession, the live session)"
        status: pass
      - kind: unit
        ref: "src/domain/history/invariants.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "figures adapter gives volume, working-set count and nearest-minute duration through the Phase 3 functions"
    requirement: HIST-02
    verification:
      - kind: unit
        ref: "src/domain/history/figures.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "startSession casing adoption and logSet validation still behave identically after the extraction of newestWithKey and isValidSetValues"
    verification:
      - kind: unit
        ref: "src/app/commands/startSession.test.ts, src/app/commands/logSet.test.ts (unchanged)"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-05
status: complete
---

# Phase 4 Plan 03: History edit commands and figures adapter Summary

**Seven Dexie history edit commands that keep loggedAt, endedAt, set and card numbering and the no-empty-session rule (refusing the live session), plus one figures adapter over Phase 3 volume and bodyweight math.**

## Performance

- **Duration:** about 25 min
- **Completed:** 2026-12-05T02:50Z
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files modified:** 10 (7 created, 3 modified)

## Accomplishments

- Tracer: `updateSet` on the newest finished session changes what `lastTimeSets` and `findBaseline` return on the next read, with `loggedAt`, `index` and `exerciseId` untouched; the live session returns `session_active` and keeps its value.
- Six more commands (`addSetToPastSession`, `deleteSet`, `changeSessionExerciseExercise`, `deleteSessionExercise`, `renameSessionLabel`, `deleteSession`) with the D-11..D-15 invariants, each tested including `not_found`, replay and live-session refusal.
- A set added to an older session copies its card's highest-index `loggedAt` (session start for an empty card), so the newer session stays "last time" (Pitfall 5 test).
- `figures.ts`: working-set count, nearest-minute duration with last-set fallback, bodyweight in force on the session's own date and zone, volume through `volumeCentikg`.
- `isValidSetValues` (sets.ts) and `newestWithKey` (db/labelRepo.ts, with `excludeSessionId`) extracted; `logSet` and `startSession` tests pass unchanged.

## Task Commits

1. **Task 1: tracer, shared checks, updateSet, read paths** - `f50e601` (feat)
2. **Task 2 RED: invariants and six commands** - `e87758b` (test)
3. **Task 2 GREEN** - `03bf450` (feat)
4. **Task 3 RED: figures** - `2e8baff` (test)
5. **Task 3 GREEN** - `12029d2` (feat)

**Plan metadata:** the docs commit that adds this file.

## TDD Gate Compliance

- Task 2: `test(04-03)` e87758b precedes `feat(04-03)` 03bf450. Task 3: `test(04-03)` 2e8baff precedes `feat(04-03)` 12029d2. No refactor commits (nothing to clean).
- RED evidence (semantic assessment): `workflow.tdd_mode` is not enabled and `gsd_run check tdd-red-evidence` was not run. The RED commits carry stub exports that throw `Error('not implemented')`, so the files compile and typecheck and each target test fails when executed. Task 2 RED: 37 failing tests (invariants and historyEdit), all with `Error: not implemented`, none from import, syntax or fixture faults. Task 3 RED: 12 of 12 failing, same cause. The only tests that stayed green in the Task 2 RED run were the pre-existing tracer cases.
- The stubs are throw-only, not wrong-value implementations, so a RED test cannot pass by accident.

## Files Created/Modified

- `src/app/commands/historyEdit.ts` - the seven commands and their outcome types
- `src/domain/history/invariants.ts` - `renumberedSets`, `renumberedOrders`, `pastSetStamp`, `changedSetFields`, `SetPatch`
- `src/domain/history/figures.ts` - the figures adapter
- `src/db/labelRepo.ts` - `newestWithKey`
- `src/domain/session/sets.ts` - `isValidSetValues`
- `src/app/commands/logSet.ts`, `src/app/commands/startSession.ts` - now import the shared helpers
- Tests: `historyEdit.test.ts` (32 cases), `invariants.test.ts` (11), `figures.test.ts` (12)

## Decisions Made

See `key-decisions` in the frontmatter. Notable: the live-session check precedes duplicate and value checks, and `SetPatch` lives in the domain module with a re-export from `historyEdit.ts`.

## Deviations from Plan

None - plan executed exactly as written. Two interpretation choices, neither a deviation:

- Task 1 kept `changedSetFields` out (inline diffing) as the plan said, and Task 2 switched `updateSet` to `changedSetFields`.
- The RED commits use throw-only stubs (plan said "tests first"; without them the tests fail on import, which is not a valid RED).

## Issues Encountered

None.

## Verification

- `npm run check` (biome, tsc, vitest): 74 files, 990 passed, 1 skipped (pre-existing skip).
- `npm run build`: passes (copy tests, vite build, PWA).
- Acceptance greps: `isValidSetValues` export 1, logSet uses it 2x; `updateSet` export 1; historyEdit exports 7 async functions; `kind: 'session_active'` appears 8 times; `newestWithKey` exported once from labelRepo and absent from startSession; figures imports `'../stats/volume'` once and exports `sessionFigures` once.
- No Playwright in this plan (04-11 covers editing a past set end to end).

## Known Stubs

None. (The throw-only RED stubs were all replaced in the GREEN commits.)

## Threat Flags

None. No new network, auth, file or schema surface; T-04-07..T-04-10 are mitigated as planned (shared value checks, `session_active` before any write, `pastSetStamp` with no timestamp writes on edit, only `error.name` logged).

## Notes for the morning review

- Pitfall 13: `figures.durationMinutes` rounds to the nearest minute (UI-SPEC) while Phase 2 `elapsedMinutes` floors; both exist, so the live session timer and a finished session's duration can differ by one minute for the same span.
- No phone-only checks in this plan; nothing to add to 04-MANUAL-TESTS.md.

## Next Phase Readiness

04-04, 04-05, 04-07, 04-09 and 04-10 can import the commands and `sessionFigures` as specified in the plan's interfaces block. UI callers should call `requestBackup('history-edit')` after a successful command (RESEARCH Pattern 8); these commands do not do it themselves.

## Self-Check: PASSED

- All 7 created files and 3 modified files exist; commits f50e601, e87758b, 03bf450, 2e8baff, 12029d2 are ancestors of HEAD.

---
*Phase: 04-saved-workouts-history*
*Completed: 2026-12-05*
