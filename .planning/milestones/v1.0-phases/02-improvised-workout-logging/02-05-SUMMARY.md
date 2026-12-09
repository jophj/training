---
phase: 02-improvised-workout-logging
plan: 05
subsystem: database
tags: [dexie, minisearch, seeding, exercise-search, import, tdd]

requires:
  - phase: 02-improvised-workout-logging
    provides: "02-02 BUNDLED_EXERCISES (739 rows, aliases, boost), BUNDLED_DATASET_VERSION and the bundledDatasetVersion MetaKey; 02-04 normalizeKey"
  - phase: 01-foundation
    provides: "Dexie schema v1, ImportFlow and importBackup, Settings data section"
provides:
  - "seedBundledExercises / bundledExerciseId / SeedOutcome: idempotent bundled catalogue seed, run at boot and after import"
  - "createExerciseIndex, searchExercises: MiniSearch 7.2.0 index (names plus aliases, prefix, fuzzy, AND)"
  - "partitionResults, shouldOfferCreate, highlightRanges, SearchDoc, ResultRow: sections, Create rule and highlight ranges for the search UI"
  - "loadSearchDocs, loadDoneBefore, DoneBefore: search documents and the done-before map"
  - "Settings counts custom exercises only (label 'Custom exercises')"
affects: [02-06, 02-08, 02-09, 02-10, 02-11]

plan_head_before: 15ce021fe1810066101699ac6abe9b0841dbdece
plan_head_after: 754ac1217632b6ee18cc5eb57f92a832db336988

actuals:
  tokens: 11800
  tasks: 3
  commits: 5

tech-stack:
  added: ["minisearch 7.2.0 (exact pin, MIT)"]
  patterns:
    - "Seeding is a separate command started from onDatabaseReady (not bootDatabase), skip-guarded by marker AND bundled row count"
    - "Search ranking is a pure domain module over SearchDoc[]; the DB layer only builds docs and the done-before map"
    - "Tests that feed the RED classifier use single-value assertions (toBe on strings or numbers) and expect.poll for async reads, because RTL waitFor errors dump the DOM into the TAP report"

key-files:
  created:
    - src/app/commands/seedExercises.ts
    - src/app/commands/seedExercises.test.ts
    - src/db/exerciseRepo.ts
    - src/db/exerciseRepo.test.ts
    - src/domain/exercises/search.ts
    - src/domain/exercises/search.test.ts
  modified:
    - package.json
    - package-lock.json
    - THIRD_PARTY_NOTICES.md
    - src/main.tsx
    - src/ui/settings/ImportFlow.tsx
    - src/ui/settings/ImportFlow.test.tsx
    - src/ui/screens/Settings.tsx
    - src/ui/copy/settings.ts

key-decisions:
  - "An empty query yields only the Done before section (most recently done first, max 8) and no database rows, matching UI-SPEC and the 02-04 decision, even though the plan's behaviour line says 'the rest in database'"
  - "A done-before exercise ranked beyond the 8 shown falls into the database section instead of vanishing"
  - "lastDoneAt is the time of the exercise's own last set in its newest finished session (the plan wording 'that session's last loggedAt' read as the session's last set of that exercise)"
  - "The Create rule looks at every ranked result, not only the capped rows"
  - "Seed updates write only rows whose catalogue fields differ, so 'updated' counts real changes"
  - "No alias or boost change was needed: all eight fixture queries pass with the Pattern 6 configuration unchanged"

patterns-established:
  - "Reseed after any operation that replaces the exercises table"
  - "highlightRanges marks typed-word prefixes of name words only; fuzzy and alias matches carry no highlight"

requirements-completed: [EXER-01, EXER-02, SESS-01]

coverage:
  - id: D1
    description: "Every boot leaves the 739 bundled rows in the exercises table (ids 'bundled:' + upstream id, source bundled, loadType from equipment, datasetVersion 1) and the meta marker; a second run is skipped; a stale marker with missing rows reseeds; custom rows (including a colliding nameKey) and archivedAt/loadType of existing rows are never touched; nothing is deleted"
    requirement: EXER-01
    verification:
      - kind: unit
        ref: "src/app/commands/seedExercises.test.ts (10 tests)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The ranking engine puts the expected lift in the top 3 for bench, benhc press, db press, ohp, rdl (first), squat, pullup and incl; '  BENCH  ' ranks like 'bench'; an empty query returns nothing"
    requirement: EXER-02
    verification:
      - kind: unit
        ref: "src/domain/exercises/search.test.ts#exercise ranking fixtures (EXER-02, SESS-01) (10 tests) and 'exercise search over a seeded database'"
        status: pass
    human_judgment: true
    rationale: "Ranking quality beyond the eight fixture queries depends on the curated aliases; the user reviews the override list (02-MANUAL-TESTS.md)"
  - id: D3
    description: "partitionResults sections (done-before up to 8 above database up to 30, empty query lists only done-before most recent first), Create rule and highlight ranges"
    requirement: EXER-02
    verification:
      - kind: unit
        ref: "src/domain/exercises/search.test.ts#partitionResults, #shouldOfferCreate, #highlightRanges"
        status: pass
    human_judgment: false
  - id: D4
    description: "The done-before map uses only finished sessions; top set is the heaviest non-warm-up set of the newest session containing the exercise (ties by more reps; warm-ups only gives the heaviest warm-up)"
    requirement: SESS-01
    verification:
      - kind: unit
        ref: "src/db/exerciseRepo.test.ts#loadDoneBefore (6 tests) and #loadSearchDocs"
        status: pass
    human_judgment: false
  - id: D5
    description: "After an ok import the bundled rows are reseeded before 'Import complete' shows; a rejected or failed import does not reseed; Settings shows 'Custom exercises' (0 on a seeded fresh database, 1 after importing the sample fixture)"
    requirement: EXER-01
    verification:
      - kind: integration
        ref: "src/ui/settings/ImportFlow.test.tsx#Settings Data section: Import and the bundled catalogue (EXER-01) (4 tests); src/ui/App.test.tsx"
        status: pass
      - kind: e2e
        ref: "e2e/export-import.spec.ts (expects Custom exercises 0 then 1) on E2E_PORT=4174"
        status: pass
    human_judgment: false

duration: 14min
completed: 2026-12-05
status: complete
---

# Phase 2 Plan 05: Bundled catalogue seeding and the search engine Summary

**The 739-row bundled catalogue is seeded into IndexedDB at every boot and after every import, and a MiniSearch 7.2.0 engine (prefix plus fuzzy over names and aliases, done-before sections, Create rule, highlight ranges) ranks it offline; Settings now counts only custom exercises**

## Performance

- **Duration:** about 14 min
- **Tasks:** 3 (tracer, TDD, TDD)
- **Files modified:** 14 (6 created, 8 modified)

## Accomplishments

- `seedBundledExercises(database)` reads the meta marker and the bundled row count and skips when both match; otherwise one `rw` transaction over exercises and meta `bulkGet`s the catalogue ids, `bulkAdd`s the missing rows and `bulkPut`s only rows whose name, nameKey, equipment, primaryMuscle or datasetVersion differ, then writes the marker. It never deletes and never throws (error name only in the log). `main.tsx` starts it, not awaited, in `onDatabaseReady`; the 02-01 harness branch is unchanged.
- `search.ts` builds the index from `SearchDoc[]` (fields name and alias, tokenizer splitting on whitespace, hyphen, underscore, slash, parentheses, comma and period, NFKC-lowercase `processTerm`) and searches with `prefix: true`, fuzzy 0.4 / 0.25 / none by term length, `combineWith: 'AND'`, `boost: { name: 4, alias: 1 }` and the per-document boost. Queries go through `normalizeKey`, so `'  BENCH  '` ranks exactly like `'bench'`.
- `partitionResults` caps Done before at 8 and the database at 30, offers Create whenever the query is non-empty and no ranked result has the same nameKey, and attaches highlight ranges; `loadDoneBefore` reads only finished sessions in one pass over the sets.
- `ImportFlow` awaits the reseed after an ok import before the done line; Settings counts `source = 'custom'` and the row label is `Custom exercises` (copy key unchanged, so App.test and the export-import e2e kept working).

## Task Commits

1. **Task 1: Boot seeds the catalogue and 'bench' finds Barbell Bench Press offline (tracer)** - `518b6a5` (feat)
2. **Task 2: Ranking cases, done-before, sections, Create rule and highlights (TDD)**
   - RED - `18b4314` (test)
   - GREEN - `2e5c42c` (feat)
   - REFACTOR - none needed
3. **Task 3: Reseed after import and the custom-only count (TDD)**
   - RED - `39e9410` (test)
   - GREEN - `754ac12` (feat)
   - REFACTOR - none needed

Tracer gate: the tracer `<verify>` (vitest for the seed and search tests, then `npm run check` and `npm run build`) was re-run after Task 1 and passed ("Tracer verified end-to-end, expanding").

## RED evidence

- **Task 2:** `vitest run --reporter=tap-flat src/domain/exercises/search.test.ts src/db/exerciseRepo.test.ts`, exit 1, 32 tests, 14 failed. `gsd_run check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`) for target `partitionResults > caps done-before at 8 rows and the database at 30`. Semantic assessment: the target ran and failed on its planned assertion (`expected [] to have a length of 8 but got +0`) because `partitionResults`, `shouldOfferCreate` (true case), `highlightRanges` and `loadDoneBefore` were signature stubs; the other 13 failures are the same missing behaviour. The eight ranking fixture tests and the `loadSearchDocs` test passed already, because the tracer shipped the engine; the plan's Task 2 RED therefore covers the new behaviour only, as in 02-04.
- **Task 3:** same command shape over `ImportFlow.test.tsx` and `App.test.tsx`, exit 1, 9 tests, 2 failed. `RED_EVIDENCE_OK` for target `reseeds the bundled rows before the done line shows` (`expected +0 to be 1`: the seed was never called after the import). Semantic assessment: planned assertion, intended reason (ImportFlow did not reseed); the second failure is the missing `Custom exercises` label. The reject and fail "does not reseed" tests passed already (nothing seeds there yet) and stay as regression guards.
- Evidence files live under the ignored `.gsd/tdd-evidence/02-05/` and go away with the worktree. The RED commit for Task 2 also carries the three signature stubs so the tests fail on assertions rather than on missing exports.

## Files Created/Modified

- `src/app/commands/seedExercises.ts`, `.test.ts` - seed command (10 tests)
- `src/db/exerciseRepo.ts`, `.test.ts` - `loadSearchDocs`, `loadDoneBefore`, `DoneBefore` (7 tests)
- `src/domain/exercises/search.ts`, `.test.ts` - index, ranking, sections, Create rule, highlights (25 tests)
- `src/main.tsx` - `seedBundledExercises(db)` in `onDatabaseReady`
- `src/ui/settings/ImportFlow.tsx`, `.test.tsx` - reseed after an ok import (4 new tests)
- `src/ui/screens/Settings.tsx`, `src/ui/copy/settings.ts` - custom-only count and label
- `package.json`, `package-lock.json`, `THIRD_PARTY_NOTICES.md` - minisearch 7.2.0 exact pin and its MIT licence text

## Decisions Made

See `key-decisions`. The two that 02-08 must know: an empty query returns only Done before (no database rows), and `ResultRow.doneBefore` can be non-null in the database section when more than 8 matching exercises have history.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Test bug] Wrong expected highlight offset**
- **Found during:** Task 2 GREEN
- **Issue:** My own RED test expected `'Press'` in `'Barbell Bench Press'` to start at 15; it starts at 14.
- **Fix:** Corrected the expectation to `[[0,3],[14,17]]`; no production change.
- **Files modified:** `src/domain/exercises/search.test.ts`
- **Committed in:** `2e5c42c`

**2. [Rule 3 - Blocking] RED report shape for the TAP classifier**
- **Found during:** Task 2 and Task 3 RED
- **Issue:** Object and array `toEqual` failures and Testing Library `waitFor` errors put multi-line text (and the DOM) into the TAP YAML, which the classifier rejects as "Non-TAP data". Also, `npx` banners at the top of the report made it "Unsupported report format".
- **Fix:** Rewrote the failing assertions as single-value `toBe` checks (`join(',')`, `JSON.stringify`, `.length`), used `expect.poll` for the async reads, and captured the report with `node_modules/.bin/vitest` so it starts at `TAP version 13`.
- **Files modified:** `src/domain/exercises/search.test.ts`, `src/db/exerciseRepo.test.ts`, `src/ui/settings/ImportFlow.test.tsx`
- **Committed in:** `18b4314`, `39e9410`

**3. [Rule 2 - Missing critical] Overflow done-before rows stay findable**
- **Found during:** Task 2 GREEN
- **Issue:** Capping Done before at 8 and sending only non-history ids to the database would silently drop a ninth matching exercise with history.
- **Fix:** Done-before ids beyond the 8 shown go to the database section (still capped at 30).
- **Files modified:** `src/domain/exercises/search.ts`
- **Committed in:** `2e5c42c`

---

**Total deviations:** 3 auto-fixed (1 test bug, 1 blocking, 1 missing critical)
**Impact on plan:** No scope change.

## Issues Encountered

- The worktree shell guard rejects compound commands that mention `git`; commands were split into plain steps.
- `npm run e2e:install` printed that it downloaded a headless shell build; the project config uses the full Chromium channel (as 02-01 recorded) and the existing e2e specs ran fine.
- The plan runs no Playwright, but the boot seed and the label change touch what `e2e/export-import.spec.ts` asserts (Custom exercises 0 then 1), so I ran the whole existing suite once on `E2E_PORT=4174`: 5 of 5 passed. Port 4174 was free beforehand and nothing was left listening; pid 42417 and port 4410 were not touched.

## Known Stubs

None. The search UI wiring (sections, Create row, highlight rendering, done-before relative time) is 02-08; `ExerciseSearch` still uses its thin 02-04 body until then.

## User Setup Required

None - no external service configuration required.

## Threat Flags

None new. T-02-12 (seed overwriting user data): only the five catalogue fields of 'bundled:' rows are updated, nothing is deleted, custom rows are untouched, with tests (colliding custom nameKey, retired bundled row kept, loadType and archivedAt preserved). T-02-14 (empty catalogue after import): the reseed is awaited before the done line, and a failed seed is retried on the next boot. T-02-SC (npm install): minisearch 7.2.0 exact pin, audit verdict OK, lockfile committed. No query text or exercise name is logged (error names only), nothing leaves the device.

## Phone checks for 02-MANUAL-TESTS.md

- Fresh install on the OnePlus 7 Pro: first launch seeds 739 rows without a visible stall on Train; Settings shows `Custom exercises` 0.
- Import a backup on the phone, then confirm the Start sheet's search still finds bundled exercises offline (airplane mode) once 02-08 lands.
- Review `scripts/exercise-overrides.json` aliases and boosts: ranking beyond the eight fixture queries (`bench`, `benhc press`, `db press`, `ohp`, `rdl`, `squat`, `pullup`, `incl`) is an unreviewed assumption.

## Next Phase Readiness

- 02-08 builds the index with `createExerciseIndex(await loadSearchDocs(db))` in `useMemo`, merges `loadDoneBefore(db)`, calls `searchExercises` then `partitionResults`, and renders `highlight` ranges and `showCreate`.
- The Start sheet from 02-04 finds database exercises as soon as the boot seed completes.

## Self-Check: PASSED

- Files created exist: seedExercises.ts and .test.ts, exerciseRepo.ts and .test.ts, search.ts and .test.ts (verified before commit).
- Commits `518b6a5`, `18b4314`, `2e5c42c`, `39e9410`, `754ac12` are ancestors of HEAD; `git rev-list --count 15ce021..HEAD` = 5 before this SUMMARY.
- Acceptance criteria re-run: `"minisearch": "7.2.0"` 1, `seedBundledExercises` in main.tsx 2, `MiniSearch` in THIRD_PARTY_NOTICES.md 2, `combineWith` in search.ts 1, seed tests 10 (>= 5), `benhc` in search.test.ts 2, `loadDoneBefore` export 1, `equals('custom')` in Settings.tsx 1, `Custom exercises` in copy 1, `seedBundledExercises` in ImportFlow.tsx 2.
- Plan verification: `npm run check` (Biome, tsc, 34 files, 379 tests passed, 1 skipped) and `npm run build` exit 0; existing e2e 5/5 on `E2E_PORT=4174`.
- TDD gate: `test(02-05)` commits `18b4314` and `39e9410` precede `feat(02-05)` commits `2e5c42c` and `754ac12`; RED_EVIDENCE_OK recorded for both.

---
*Phase: 02-improvised-workout-logging*
*Completed: 2026-12-05*
