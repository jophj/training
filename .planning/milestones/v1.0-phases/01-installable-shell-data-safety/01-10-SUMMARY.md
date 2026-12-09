---
phase: 01-installable-shell-data-safety
plan: 10
subsystem: data-safety
tags: [import, validation, migrations, zod, ulid, fixtures]
requires:
  - phase: 01-07
    provides: BackupSchema, CURRENT_FORMAT_VERSION, serialize helpers, export-v1-empty fixture
provides:
  - parseBackup pipeline (size, JSON, app, version gate, migrations, Zod) with five rejection reasons
  - migration registry and migrateToCurrent (D-07 mechanism)
  - summarizeBackup for the D-08 import confirmation
  - newId monotonic ULID helper
  - export-v1-sample.json and export-v99-too-new.json fixtures
affects: [01-12, 01-13, 01-15]
tech-stack:
  added: []
  patterns:
    - "Pure import pipeline returning a discriminated result, no throws across the boundary"
    - "Migration registry keyed by source version, injected in tests"
key-files:
  created:
    - src/domain/backup/parse.ts
    - src/domain/backup/migrations.ts
    - src/domain/backup/summary.ts
    - src/domain/backup/parse.test.ts
    - src/domain/ids.ts
    - src/domain/ids.test.ts
    - fixtures/export-v1-sample.json
    - fixtures/export-v99-too-new.json
  modified: []
key-decisions:
  - "migrateToCurrent looks steps up with Object.hasOwn so an inherited registry key cannot act as a migration"
  - "A non-object root or app other than 'training' is wrong_app; a missing or non-integer or below-1 formatVersion is invalid"
requirements-completed: [DATA-03, DATA-01]
duration: 10 min
completed: 2026-12-04
status: complete
actuals:
  tokens: 14000
  tasks: 2
  commits: 3
plan_head_before: ab6cb0952f44096a2dc2fd3da8fe3b8b49dfcbfc
plan_head_after: 527967c
coverage:
  - deliverable: "parseBackup turns valid v1 text into a validated BackupV1"
    human_judgment: false
    verification:
      - kind: test
        ref: "src/domain/backup/parse.test.ts#parseBackup, valid files"
        status: pass
  - deliverable: "Every rejection reason (not_json, wrong_app, too_large, invalid, too_new)"
    human_judgment: false
    verification:
      - kind: test
        ref: "src/domain/backup/parse.test.ts#parseBackup, rejections / checkImportSize"
        status: pass
  - deliverable: "Migration chain runs each step once in order"
    human_judgment: false
    verification:
      - kind: test
        ref: "src/domain/backup/parse.test.ts#migrateToCurrent"
        status: pass
  - deliverable: "Prototype pollution via __proto__ root key ruled out"
    human_judgment: false
    verification:
      - kind: test
        ref: "src/domain/backup/parse.test.ts#prototype pollution"
        status: pass
  - deliverable: "Monotonic ids sort in creation order"
    human_judgment: false
    verification:
      - kind: test
        ref: "src/domain/ids.test.ts#newId"
        status: pass
---

# Phase 1 Plan 10: Import Validation Pipeline Summary

**Pure `parseBackup` pipeline (50 MiB cap, JSON, app, version gate, migration chain, strict Zod) with five tested rejection reasons, a summary helper, a monotonic ULID `newId`, and two fixtures.**

## Accomplishments

- `parseBackup(text)` runs JSON, app, version, migration and `BackupSchema` gates in order and returns `{ ok, backup }` or `{ ok: false, reason }`. `checkImportSize` and `MAX_IMPORT_BYTES` (50 MiB) cover the size gate for the caller to apply before reading the file.
- `migrateToCurrent(raw, to?, registry?)` applies `registry[n]` one version at a time and sets `formatVersion` after each step. `MIGRATIONS` is empty while the format is v1, with the D-07 comment that each future format change adds a step and a fixture test.
- `summarizeBackup` returns the session count and latest `startedAt` (null when empty).
- `fixtures/export-v1-sample.json`: 1 custom exercise, 1 template (custom and `bundled:` slots), 2 finished sessions in Europe/Amsterdam (2026-11-30 and 2026-12-02, the latter already 2026-12-03 in Pacific/Auckland), 3 session exercises, 6 sets (one warm-up), 1 bodyweight, 1 setting. Timestamps verified against both zones. `fixtures/export-v99-too-new.json` is the same file at formatVersion 99.
- `newId()` wraps one module-level `ulid` `monotonicFactory`.

## Tracer gate

Task 1 was a tracer. Its verify (parse test plus `npm run check`) passed and was re-run before expansion: "Tracer verified end-to-end, expanding".

## TDD Gate Compliance

Task 2 was TDD. RED commit `0301ee8` (`test(01-10)`) added the rejection, migration, pollution and id tests; `ids.test.ts` failed (module `./ids` missing). The rejection and migration cases passed immediately in the RED run because Task 1 (tracer) had already implemented `parse.ts` and `migrations.ts` as the plan prescribes; only the id behavior was genuinely red. GREEN commit `527967c` (`feat(01-10)`) added `ids.ts`; all 121 tests pass. No refactor commit was needed.

## Task Commits

1. Task 1 (tracer): `8277e4e` feat(01-10) parse pipeline, migration chain, sample fixture
2. Task 2 RED: `0301ee8` test(01-10) rejection reasons, migration order, pollution, ids
3. Task 2 GREEN: `527967c` feat(01-10) monotonic ULID newId

## Deviations from Plan

None - plan executed exactly as written. (Task 2's source files `parse.ts` and `migrations.ts` needed no change because the tracer's implementation already satisfied every behavior bullet.)

## Verification

- `npx vitest run src/domain/backup/parse.test.ts src/domain/ids.test.ts`: 2 files passed.
- `npm run check`: Biome, `tsc --noEmit`, 13 test files / 121 tests pass.
- `npm run build`: succeeds.
- Acceptance greps: `50 * 1024 * 1024` 1, `migrateToCurrent` 2, `bundled:` 7, Europe/Amsterdam timezone 3, `eval(` 0, `"formatVersion": 99` 1, `monotonicFactory` present, `too_new` present in tests.

## Known Stubs

None.

## Threat Flags

None. T-01-13 mitigations (size cap, JSON.parse only, app and version gate, strict Zod, prototype-pollution test) are in place; rendering imported strings as React text only remains for 01-12.

## Deferred human verification

None.

## Next Phase Readiness

01-12 (import write path) and 01-13 can consume `parseBackup`, `checkImportSize`, `summarizeBackup` and `newId`; 01-15 can use the sample fixture for the cross-timezone round trip.

## Self-Check: PASSED

All created files exist on disk; commits 8277e4e, 0301ee8 and 527967c are on the branch.
