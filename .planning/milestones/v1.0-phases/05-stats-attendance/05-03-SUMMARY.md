---
phase: 05-stats-attendance
plan: 03
subsystem: ui
tags: [react, dexie, wouter, chakra, history, vitest]

requires:
  - phase: 03-session-logging
    provides: "volumeCentikg, bodyweightOnOrBefore, loadBodyweights, formatLoad, sessionCopy markers"
  - phase: 04-saved-workouts-history
    provides: "HISTORY_SET_ROW_COLUMNS, HistorySetGridHeader, BackIcon, ChevronRightIcon, historyCopy.list.showMore, #/history/:sessionId"
provides:
  - "Route #/exercises/:exerciseId outside TabLayout (HIST-03)"
  - "loadExerciseHistory: read-only per-exercise loader through [exerciseId+loggedAt]"
  - "exerciseSessions: per-session fold, newest first, with bodyweight and working volume"
  - "groupOf / MUSCLE_GROUP / GROUP_ORDER: 17 dataset muscles to 10 display groups plus Other"
  - "exerciseHistoryCopy (complete page catalog, including the e1RM and Best sets strings for 05-06) and muscleGroupLabel"
  - "exerciseHistoryPath / exerciseIdFromParam route helpers"
  - "ExerciseHistory screen and ExerciseSessionCard"
affects: [05-06, 05-07, 05-08, 05-09, 05-10]

actuals:
  tokens: 46000
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Live query with LOADING / FAILED sentinels and a catching querier (as SessionDetail)"
    - "Route params decoded through a guarded decodeURIComponent after wouter's decodeURI"
    - "Plain index range read plus bulkGet, sorted in memory (no reverse or filter on the collection)"

key-files:
  created:
    - src/db/exerciseHistoryRepo.ts
    - src/db/exerciseHistoryRepo.test.ts
    - src/domain/stats/exerciseHistory.ts
    - src/domain/stats/exerciseHistory.test.ts
    - src/domain/stats/muscleGroups.ts
    - src/domain/stats/muscleGroups.test.ts
    - src/ui/copy/exerciseHistory.ts
    - src/ui/copy/muscleGroups.ts
    - src/ui/stats/routes.ts
    - src/ui/stats/ExerciseSessionCard.tsx
    - src/ui/screens/ExerciseHistory.tsx
    - src/ui/stats/exerciseHistoryPage.test.tsx
  modified:
    - src/ui/App.tsx

key-decisions:
  - "The not-found state is 'no exercise row and no finished session'; the loader input has no field for unfinished sets, so a deleted row whose only sets belong to the active session reads as not found rather than Unknown exercise"
  - "The header always renders (Back only while pending, failing or not found); the title and meta appear once the exercise or its sessions are known"
  - "Per-card volume uses the exercise's current loadType for every session, as the live card does"
  - "The inner body is keyed by the decoded exercise id so the 20-session page counter resets when the route param changes"

patterns-established:
  - "Exercise ids go into links through exerciseHistoryPath and come out through exerciseIdFromParam"
  - "Non-interactive set rows reuse HISTORY_SET_ROW_COLUMNS; the W / D marker is role=img with the Warm-up / Drop name from sessionCopy.card.tags"

requirements-completed: [HIST-03]

coverage:
  - id: D1
    description: "#/exercises/{id} opens a full-screen page (no bottom nav) listing every finished session of the exercise newest first, each as a card with date, label, working volume and every set, linking to #/history/{sessionId}"
    requirement: HIST-03
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/exerciseHistoryPage.test.tsx#lists the finished sessions newest first with every set and a link into History"
        status: pass
    human_judgment: false
  - id: D2
    description: "Paging, empty, not-found, deleted-row, archived, pending, failed-query and bad-link states, Back behaviour, and live updates"
    requirement: HIST-03
    verification:
      - kind: automated_ui
        ref: "src/ui/stats/exerciseHistoryPage.test.tsx (15 further cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Read-only loader through [exerciseId+loggedAt] that keeps only finished sessions and sorts sets by index"
    requirement: HIST-03
    verification:
      - kind: integration
        ref: "src/db/exerciseHistoryRepo.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Per-session fold ordering and volume, and the 17-to-10 muscle group lookup"
    requirement: HIST-03
    verification:
      - kind: unit
        ref: "src/domain/stats/exerciseHistory.test.ts, src/domain/stats/muscleGroups.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Page layout at 360px (header and session card widths, long labels with ellipsis) and one-handed ergonomics"
    verification: []
    human_judgment: true
    rationale: "happy-dom has no layout; the 360px widths are covered by the 05-10 e2e backstop and the phone check"

duration: 25min
completed: 2026-12-05
status: complete
plan_head_before: ef01d30e37bd85a1a4d0f6c06fb53094b2f1fb8d
plan_head_after: c8f12ef15739e69abc9c292f9a5f5d2b1b80f3f1
commits: 3
---

# Phase 5 Plan 03: Exercise history page Summary

**Full-screen `#/exercises/:exerciseId` page: a read-only loader through `[exerciseId+loggedAt]`, a per-session fold, session cards with every set linking into History, the 17-to-10 muscle group lookup, and the complete page copy catalog.**

## Performance

- **Duration:** about 25 min
- **Completed:** 2026-12-05
- **Tasks:** 3
- **Files modified:** 13 (12 created, 1 modified)

## Accomplishments

- Route `#/exercises/:exerciseId` sits in the top-level `Switch` outside `TabLayout`, so there is no bottom nav. The header has Back, the name (up to 2 lines) and `{Equipment} · {group}` with ` · Bodyweight` for bodyweight lifts whose equipment label is not already Bodyweight.
- `loadExerciseHistory` does one plain range read on `[exerciseId+loggedAt]`, one `sessions.bulkGet`, keeps finished sessions, sorts sets by index and returns the exercise row and bodyweights in one read transaction. It writes nothing and requests no backup.
- `exerciseSessions` orders sessions by `startedAt` descending then id descending (two sessions on one day stay separate) and computes each session's working volume with the bodyweight in force on that date.
- `ExerciseSessionCard` is a header link `Open session {date}, {label}` to `#/history/{id}` with date, label (ellipsis) and working volume, then every set on `HISTORY_SET_ROW_COLUMNS` with W / D markers named Warm-up / Drop and BW / BW+10 loads.
- Page states: 20 sessions then 'Show more sessions' (focus stays on the button), empty line, not found with Back to Stats (replace to `#/stats`), 'Unknown exercise' for a deleted row with sets, archived exercises as normal, error line, header-only while pending.
- `exerciseIdFromParam` guards `decodeURIComponent`, so `bundled:...` ids round-trip and a malformed escape lands in the not-found state.
- `groupOf` maps exactly per 05-CONTEXT, with an own-property check; `GROUP_ORDER` lists the ten groups.
- `exerciseHistoryCopy` carries the complete catalog, including the e1RM and Best sets strings 05-06 will use.

## Task Commits

1. **Task 1: tracer, route, loader, fold, page, card, copy** - `83c0a72` (feat)
2. **Task 2: loader, fold and muscle lookup tests** - `cef88df` (test)
3. **Task 3: page states, paging and Back tests** - `c8f12ef` (test)

**Plan metadata:** the SUMMARY commit follows this file (docs).

## Files Created/Modified

- `src/db/exerciseHistoryRepo.ts` - read-only per-exercise loader and `ExerciseHistoryInput`
- `src/domain/stats/exerciseHistory.ts` - `exerciseSessions` fold and `ExerciseSessionView`
- `src/domain/stats/muscleGroups.ts` - `MuscleGroup`, `MUSCLE_GROUP`, `GROUP_ORDER`, `groupOf`
- `src/ui/copy/exerciseHistory.ts`, `src/ui/copy/muscleGroups.ts` - page copy and group names
- `src/ui/stats/routes.ts` - `exerciseHistoryPath`, `exerciseIdFromParam`
- `src/ui/stats/ExerciseSessionCard.tsx` - one past session of one exercise
- `src/ui/screens/ExerciseHistory.tsx` - the page
- `src/ui/App.tsx` - the route
- Tests: `exerciseHistoryRepo.test.ts` (9), `exerciseHistory.test.ts` (7), `muscleGroups.test.ts` (29 assertions across table rows), `exerciseHistoryPage.test.tsx` (16)

## Decisions Made

See `key-decisions` in the frontmatter. The one with a visible effect: the loader input is binding (no field for unfinished sets), so 'Unknown exercise' needs at least one finished session; a deleted row whose only sets are in the active session shows the not-found state.

## Deviations from Plan

None to the code the plan specified. One note on process, recorded as a TDD gate point below.

## TDD Gate Compliance

The plan makes Task 1 a tracer whose action already contains the full loader, fold, lookup, page states, paging and route helpers, and Tasks 2 and 3 are `tdd="true"` tasks over those same files with "Tests first (RED)". The two orders cannot both hold: when Tasks 2 and 3 began, the behaviour under test already existed from the tracer commit.

- **RED:** not obtainable for Tasks 2 and 3. Every behaviour test passed on first run (unexpected green, expected here because the tracer implemented it). No `INVALID_RED` record was fabricated and no RED evidence file exists.
- **Substitute evidence that the tests assert the behaviour:** I mutated the implementation and confirmed the targeted tests fail, then restored the files (git checkout of the committed version): loader without the `finished` filter (1 failure, active-session case); `groupOf` without the own-property check (5 failures); id tie-break removed from the fold (1 failure); `exerciseIdFromParam` without the decode (6+ failures); Back condition inverted (1 failure); 'Show more' never hiding (1 failure).
- **Commits:** `test(05-03)` commits `cef88df` and `c8f12ef` come after the `feat(05-03)` commit `83c0a72`. The gate check "no `feat` follows a `test`" will therefore flag this plan; it is the plan's structure, not skipped discipline.

## Issues Encountered

None. Phone-only checks for `05-MANUAL-TESTS.md`:
- 360px: header with a long exercise name (2 lines then ellipsis) and a long session label (one line, ellipsis) next to a date with a year and a 5-digit volume.
- One-handed reach of Back and the 48px 'Show more sessions' button on a 45-session history.
- Hardware Back from the exercise page returns to the opener (the Back matrix is owned by 05-07).

## User Setup Required

None - no external service configuration required.

## Known Stubs

None. The e1RM trend and Best sets cards are 05-06's scope; their copy strings exist here but nothing renders them yet (intentional, listed in the plan).

## Threat Flags

None. The only new input boundary is the route parameter, covered by T-05-08 (guarded decode, tested with `%E0%A4%A`), and the loader keeps `status === 'finished'` only (T-05-10, tested).

## Next Phase Readiness

- 05-06 can extend `exerciseHistory.ts` and `ExerciseHistory.tsx` and use the existing e1RM and Best sets copy.
- 05-07 and 05-08 link to the page through `exerciseHistoryPath`; 05-09 imports `groupOf`, `GROUP_ORDER` and `muscleGroupLabel`.
- Verified: `npm run check` (95 files, 1315 tests passed, 1 skipped) and `npm run build` pass in the worktree. No e2e spec was added or touched by this plan.

## Self-Check: PASSED

- Created files present on disk (all 12), route line in `src/ui/App.tsx` present.
- Commits `83c0a72`, `cef88df`, `c8f12ef` are ancestors of HEAD.

---
*Phase: 05-stats-attendance*
*Completed: 2026-12-05*
