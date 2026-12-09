---
phase: 02-improvised-workout-logging
plan: 08
subsystem: ui
tags: [react, chakra, dexie, minisearch, exercise-search, custom-exercise]

requires:
  - phase: 02-improvised-workout-logging
    provides: "02-05 search engine (loadSearchDocs, loadDoneBefore, createExerciseIndex, partitionResults), 02-04 ExerciseSearch shell and exercises copy, 02-06 logSet"
provides:
  - "ExerciseSearch ranked by MiniSearch with Done before (last top set and when) above Exercise database, highlighted matches, status lines and a Create row (props unchanged)"
  - "createExercise command with CreateExerciseOutcome"
  - "CreateExerciseSheet nested bottom sheet; the new exercise is selected immediately"
affects: [02-09, 02-10, 02-11]

actuals:
  tokens: 11200
  tasks: 2
  commits: 3
plan_head_before: 146d4b8ca06cdb76bdc1dd1e7c42f46cc3231107
plan_head_after: 90e0ee259dec60754ec457c4ecdea86c6f3fa022

tech-stack:
  added: []
  patterns:
    - "Search body reads two live queries (docs, done-before), builds the index with useMemo and ranks per keystroke with no debounce"
    - "Sheet = outer Drawer.Root plus an inner form component that only mounts while open, so form state resets on every open"
    - "Custom and bundled exercises share one path; an invariant test proves it"

key-files:
  created:
    - src/app/commands/createExercise.ts
    - src/app/commands/createExercise.test.ts
    - src/ui/components/CreateExerciseSheet.tsx
    - src/ui/components/ExerciseSearch.test.tsx
  modified:
    - src/ui/components/ExerciseSearch.tsx

key-decisions:
  - "Create exercise selects the new exercise at once: the Create sheet closes, then onSelect(newId) runs so the parent starts, adds or swaps as usual"
  - "Matched-name spans are display:inline so the button's accessible name stays contiguous (happy-dom inserted spaces between block spans and broke /Test Press/ lookups)"
  - "Duplicate check ignores archived rows and runs inside the same rw transaction as the add, so parallel creates yield one row"

patterns-established:
  - "createExercise returns an outcome union, logs only the error name, never an exercise name"

requirements-completed: [EXER-02, EXER-03, SESS-01]

coverage:
  - id: D1
    description: "Typing in the exercise search shows Done before (up to 8, last top set and relative day) above Exercise database (up to 30) with accent-highlighted matches, ranked offline by the 02-05 engine"
    requirement: "EXER-02"
    verification:
      - kind: unit
        ref: "src/ui/components/ExerciseSearch.test.tsx#shows the done-before exercise with its top set and a relative day, others under the database"
        status: pass
      - kind: unit
        ref: "src/ui/components/ExerciseSearch.test.tsx#highlights the matched part of a name in the accent colour"
        status: pass
    human_judgment: false
  - id: D2
    description: "Status lines: empty query shows only Done before or 'Type an exercise name.', no match shows the no-match line, an empty bundled catalogue shows 'Exercise database not loaded', archived exercises never appear"
    requirement: "EXER-02"
    verification:
      - kind: unit
        ref: "src/ui/components/ExerciseSearch.test.tsx (empty query, no history, zzzz, catalogMissing, archived cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A Create row appears whenever the query is non-empty and no result has the same normalized name; the New exercise sheet writes one custom row and the exercise is selected immediately; empty and duplicate names show their errors"
    requirement: "EXER-03"
    verification:
      - kind: unit
        ref: "src/app/commands/createExercise.test.ts (10 cases incl. duplicate, parallel, 60 code points, vocabulary)"
        status: pass
      - kind: unit
        ref: "src/ui/components/ExerciseSearch.test.tsx#creates a custom exercise from the Create row and selects it"
        status: pass
      - kind: integration
        ref: "src/ui/components/ExerciseSearch.test.tsx#starts a session on the new exercise when used inside the Start sheet"
        status: pass
    human_judgment: false
  - id: D4
    description: "Custom and bundled exercises behave identically through search, startSession and logSet"
    requirement: "SESS-01"
    verification:
      - kind: unit
        ref: "src/app/commands/createExercise.test.ts#searches, starts a session and logs a set identically for both"
        status: pass
    human_judgment: false
  - id: D5
    description: "Layout feel of the nested New exercise sheet on a phone (thumb reach, keyboard overlap, long names at 360px)"
    verification: []
    human_judgment: true
    rationale: "No browser layout in happy-dom and no Playwright in this plan; 02-11 covers the 360px long-name row, the rest is a phone check"

duration: 15min
completed: 2026-12-05
status: complete
---

# Phase 02 Plan 08: Ranked search, Done before and custom exercises Summary

**ExerciseSearch now ranks with the 02-05 MiniSearch engine, shows Done before (last top set and when) above Exercise database with accent-highlighted matches, and a Create row opens a New exercise sheet whose result is selected immediately.**

## Performance

- **Duration:** about 15 min
- **Completed:** 2026-12-05
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 5 (4 created, 1 modified)

## Accomplishments

- Task 1 (tracer, `b80edaa`): ExerciseSearch replaced the 02-04 substring query with `loadSearchDocs` and `loadDoneBefore` live queries, a memoised index and `partitionResults` per keystroke. Done before rows (min-height 64) show `{kg} × {reps}` over a relative day; database rows (56) share the name and meta. Matched ranges are accent text. Status lines: `typeName`, `noMatch(query)`, `catalogMissing`; nothing renders while either live query is loading. Props are unchanged, the input stays pinned and only the list scrolls.
- Task 2 (TDD, `bd0ac5c` RED, `90e0ee2` GREEN): `createExercise` (NFKC, trim, collapse, 60 code point cut via `Array.from`, vocabulary check, duplicate lookup and add in one `transaction('rw'…)`), `CreateExerciseSheet` (Name 56px, Equipment and Primary muscle `NativeSelect`, Load type `SegmentGroup` following equipment until touched, single-flight Create exercise, Back to search), and the Create row in ExerciseSearch. No new copy keys were needed: every key already existed from 02-04.
- The tracer gate ran in default mode: the tracer's `<verify>` is automated-only, was re-run and passed, expansion continued.

## TDD

- RED: `createExercise.test.ts` (10 cases) plus UI cases in `ExerciseSearch.test.tsx`, with a stub `createExercise` returning `failed` so every case failed on its own assertion (for example `expected 'failed' to be 'created'`). Evidence classified `RED_EVIDENCE_OK` / `target_test_failed` from a TAP report (two multi-line toEqual diffs were rewritten as single-line assertions first, because the TAP adapter rejects multi-line messages). Semantic assessment: the target ran and failed on the planned assertion, no import, fixture or load fault.
- GREEN: the real `createExercise`, the sheet and the Create row; all 16 UI cases and 10 command cases pass.
- REFACTOR: none.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Highlight spans broke accessible names in tests**
- **Found during:** Task 1 (`npm run check`, startFlow.test.tsx)
- **Issue:** the accent span made the row's computed accessible name read "Test Pr ess", so the existing `findByRole('button', { name: /Test Press/ })` lookups in startFlow.test.tsx failed.
- **Fix:** `display="inline"` on the highlight span so the name stays contiguous.
- **Files modified:** src/ui/components/ExerciseSearch.tsx
- **Commit:** b80edaa

**2. [Rule 3 - Blocking] Acceptance grep needs `transaction('rw'` on one line**
- **Found during:** Task 2 acceptance check
- **Issue:** Biome wrapped the call across lines, so `grep -c "transaction('rw'"` returned 0.
- **Fix:** moved the body into a local `write()` function and called `database.transaction('rw', database.exercises, write)`.
- **Files modified:** src/app/commands/createExercise.ts
- **Commit:** 90e0ee2

**3. [Rule 2 - Missing critical] Nested-sheet integration test**
- **Found during:** Task 2
- **Issue:** the Create sheet is a Drawer inside the Start sheet's Drawer; the plan's tests only rendered ExerciseSearch alone, so a parent closing on the nested interaction would go unseen.
- **Fix:** added a test that renders StartSheet, creates an exercise from it and asserts the session starts on the new custom row.
- **Files modified:** src/ui/components/ExerciseSearch.test.tsx
- **Commit:** 90e0ee2

**Total deviations:** 3 auto-fixed (1 bug, 1 blocking, 1 missing critical). **Impact:** none on scope.

## Verification

- `npx vitest run src/ui/components/ExerciseSearch.test.tsx src/ui/session/startFlow.test.tsx src/ui/copy`: pass
- `npx vitest run src/app/commands/createExercise.test.ts src/ui/components src/ui/copy`: pass
- `npm run check` (biome, tsc, 523 tests passed, 1 skipped) and `npm run build`: pass
- Acceptance greps: `partitionResults(` 1, `loadDoneBefore` 2, `catalogMissing` in test 2, `transaction('rw'` 1, `CreateExerciseSheet` 2, `duplicate` in test 8; ExerciseSearch tests 16, createExercise tests 10
- No Playwright run (the plan runs none; 02-11 owns the e2e suite)

## Known Stubs

None.

## Manual phone checks (for 02-MANUAL-TESTS.md)

- Open Start, type a name with no match, tap Create, confirm the New exercise sheet is reachable one-handed with the keyboard open and Create exercise is not hidden by it.
- Android Back inside the New exercise sheet closes only that sheet and keeps the search and typed text.
- Pick Bodyweight equipment: Load type switches to Bodyweight and the helper line shows; pick External load by hand, change equipment again, and Load type stays as picked.
- Done before right column reads correctly against a real previous session ("82.5 × 7", "3 days ago").
- Nested sheet focus: after creating, the Start sheet closes and the live screen opens on the new exercise.

## Threat Flags

None. Custom names are stored as text, capped at 60 code points, NFKC-normalised and de-duplicated in the transaction (T-02-13); search and exercise data never leave the device and no query text or exercise name is logged (only error names).

## Next Phase Readiness

02-09 and 02-10 can reuse ExerciseSearch unchanged (same props, now with ranking, Done before and Create). 02-11 should cover the longest bundled name at 360px.

## Self-Check: PASSED

- FOUND: src/app/commands/createExercise.ts, src/app/commands/createExercise.test.ts, src/ui/components/CreateExerciseSheet.tsx, src/ui/components/ExerciseSearch.test.tsx, src/ui/components/ExerciseSearch.tsx
- FOUND commits: b80edaa, bd0ac5c, 90e0ee2
- TDD gate: test(02-08) bd0ac5c precedes feat(02-08) 90e0ee2
