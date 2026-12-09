---
phase: 01-installable-shell-data-safety
plan: 07
subsystem: data
tags: [export, backup-format, zod, dexie, capacitor-share, filesystem, vitest]

requires:
  - phase: 01-installable-shell-data-safety
    provides: "Dexie v1 schema and DATA_TABLE_NAMES, time helpers, Settings route, theme primitives (plans 01-01, 01-02), copy guard (01-03)"
provides:
  - "BackupSchema: strict Zod v1 export format with cross-reference integrity rules, CURRENT_FORMAT_VERSION = 1"
  - "buildBackup / toBackupJson / flattenBackup: deterministic serialisation and the table split import will reuse"
  - "exportName / backupName / snapshotName, BACKUP_RE, SNAPSHOT_RE, toPrune, toPruneSnapshots"
  - "readAllData: all seven data tables in one read transaction, meta excluded"
  - "exportData command and saveExport adapter (web download, Android cache file plus share sheet), downloadText helper"
  - "Settings Backup card with a single-flight Export button and dataCopy catalog"
  - "fixtures/export-v1-empty.json"
affects: [01-10, 01-12, 01-13, 01-14, 01-15]

actuals:
  tokens: 11900
  tasks: 2
  commits: 3
plan_head_before: 49d4b914d77f612138f70970ce01b1d94bf17a79
plan_head_after: 788306df29feeacf7bf2830429ca31c896cf9cde

tech-stack:
  added: []
  patterns:
    - "Export rows are rebuilt field by field in a fixed key order, so the JSON text depends only on stored values"
    - "Compile-time two-way assignability (RowTypeDriftChecks) between each Zod row type and its Dexie entity type"
    - "Native-only Capacitor plugins are loaded with dynamic import inside saveExport"
    - "Schema integrity tests edit one field of a valid document so a rejection can only come from the rule under test"

key-files:
  created:
    - src/domain/backup/format.ts
    - src/domain/backup/serialize.ts
    - src/domain/backup/names.ts
    - src/domain/backup/names.test.ts
    - src/domain/backup/backup.test.ts
    - src/db/backupRepo.ts
    - src/app/commands/exportData.ts
    - src/platform/fileExport.ts
    - src/platform/fileExport.test.ts
    - src/ui/settings/DataSection.tsx
    - src/ui/settings/DataSection.test.tsx
    - src/ui/copy/data.ts
    - fixtures/export-v1-empty.json
  modified:
    - src/ui/screens/Settings.tsx

key-decisions:
  - "saveExport takes an optional third argument dialogTitle (passed from dataCopy by DataSection), so the platform layer imports nothing from ui/"
  - "Web download revokes the object URL after a 1 second timer rather than synchronously, because an immediate revoke can cancel the download in some browsers"
  - "A share rejection whose message matches /cancel/i (the Android plugin rejects with 'Share canceled') resolves 'cancelled'; every other rejection is rethrown and shown as the failure line"
  - "buildBackup leaves out rows that name a session missing from the sessions table (the nested format has nowhere to put them); the app never writes such rows"
  - "Header datasetVersion is null in Phase 1 (no bundled dataset yet)"

patterns-established:
  - "Reference rule: an exercise id in a file is valid only if it is a custom exercise in that file or starts with bundled:"
  - "Same-minute exports share a file name by design (cache copy overwritten on Android, browser de-duplicates)"

requirements-completed: [DATA-02, DATA-01]

coverage:
  - id: D1
    description: "Export reads a populated database and yields a document that parses with BackupSchema, holds the stored rows and settings, and contains no meta row"
    requirement: DATA-02
    verification:
      - kind: integration
        ref: "src/domain/backup/backup.test.ts#export of a populated database"
        status: pass
    human_judgment: false
  - id: D2
    description: "Two exports with the same clock are byte-identical; rows follow the documented order whatever the insertion order"
    requirement: DATA-02
    verification:
      - kind: integration
        ref: "src/domain/backup/backup.test.ts#export determinism and ordering"
        status: pass
    human_judgment: false
  - id: D3
    description: "An empty database exports a valid file equal to fixtures/export-v1-empty.json after normalising the header, and the fixture text equals the serialiser output"
    requirement: DATA-02
    verification:
      - kind: integration
        ref: "src/domain/backup/backup.test.ts#export of an empty database"
        status: pass
    human_judgment: false
  - id: D4
    description: "BackupSchema rejects duplicate ids, wrong parent session, set whose sessionExerciseId is in another session, set whose exerciseId differs from its session exercise, and unknown non-bundled exercise ids in sessionExercises, sets, template slots, baseSlots and swappedFromExerciseId; accepts custom and bundled: ids and null"
    requirement: DATA-02
    verification:
      - kind: unit
        ref: "src/domain/backup/backup.test.ts#BackupSchema integrity rules"
        status: pass
    human_judgment: false
  - id: D5
    description: "File names (minute precision for exports, seconds for snapshots), BACKUP_RE and SNAPSHOT_RE, and prune rules keeping 14 backups and 3 snapshots"
    requirement: DATA-02
    verification:
      - kind: unit
        ref: "src/domain/backup/names.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "Android path in TypeScript: Filesystem.writeFile to Directory.Cache then Share.share with the returned uri; cancel resolves 'cancelled'; other errors propagate; no share when the write fails (mocked plugins)"
    requirement: DATA-02
    verification:
      - kind: unit
        ref: "src/platform/fileExport.test.ts#saveExport on Android"
        status: pass
    human_judgment: false
  - id: D7
    description: "Web path: anchor download with the file name, object URL revoked after the click"
    requirement: DATA-02
    verification:
      - kind: unit
        ref: "src/platform/fileExport.test.ts#saveExport on the web"
        status: pass
    human_judgment: false
  - id: D8
    description: "Settings Export button is single-flight, shows the exported file name, the cancelled line or the failure line, and can be retried"
    requirement: DATA-02
    verification:
      - kind: integration
        ref: "src/ui/settings/DataSection.test.tsx"
        status: pass
    human_judgment: false
  - id: D9
    description: "The share sheet actually opens on the phone and the shared file is receivable by Drive or Files; the PWA download lands in the browser's download folder; visual look of the Backup card"
    verification: []
    human_judgment: true
    rationale: "Needs the Android project (plan 01-05, not executed yet) and a real device; checked in 01-15. No test asserts rendered appearance."

duration: 20min
completed: 2026-12-04
status: complete
---

# Phase 1 Plan 07: Manual Export Summary

**Settings now exports every data table as `training-export-YYYY-MM-DD-HHmm.json` on one strict, versioned Zod format (a browser download in the PWA, cache file plus share sheet on Android), read in a single transaction, byte-identical for the same data and clock, with cross-reference integrity rules for the importer to reuse.**

## Performance

- **Duration:** about 20 min
- **Completed:** 2026-12-04
- **Tasks:** 2 (Task 1 tracer, Task 2 TDD-flagged)
- **Files:** 14 (13 created, 1 modified)

## Accomplishments

- `BackupSchema` (strict Zod 4 objects, `superRefine`) enforces: unique ids per table (nested tables unique across the whole file), nested rows keep their parent's `sessionId`, a set's `sessionExerciseId` exists in the same session, a set's `exerciseId` equals its session exercise's `exerciseId` (T-01-40), and every exercise reference (session exercises, sets, template slots, `baseSlots`, non-null `swappedFromExerciseId`) is a custom exercise in the file or `bundled:`-prefixed. Each issue path names the offending row (for example `sessions.0.sets.0.exerciseId`). `RowTypeDriftChecks` makes `tsc` fail if a row schema and its Dexie entity type stop being mutually assignable.
- `buildBackup` rebuilds every row in a fixed key order and sorts: exercises, templates, bodyweights by id; sessions by `startedAt` then id; nested session exercises by `order` then id; nested sets by `index` then id; settings keys sorted. `toBackupJson` is two-space JSON plus a trailing newline. `flattenBackup` returns the seven table arrays for the 01-12 replace.
- `readAllData` reads the seven `DATA_TABLE_NAMES` tables in one `transaction('r', ...)`; `meta` is never touched (test seeds `meta.firstLaunchAt` and asserts it is absent from the file).
- `saveExport`: on native, `Filesystem.writeFile` to `Directory.Cache` then `Share.share({ files: [uri], dialogTitle })`; a cancelled share resolves `'cancelled'`. On web, `downloadText` (Blob, temporary anchor, delayed revoke) resolves `'downloaded'`. Plugins load by dynamic import so the web bundle does not need them at startup.
- Settings gets a Backup card (`DataSection`): 48px primary Export button, disabled and relabelled "Exporting" while running (ref-guarded single flight), `role="status"` line with the file name, the cancelled line or the failure line.
- Name helpers (`exportName`, `backupName`, `snapshotName`, both regexes, `toPrune`, `toPruneSnapshots`) and `fixtures/export-v1-empty.json` for 01-10, 01-12, 01-13 and 01-15.

## Task Commits

1. **Task 1: tap Export, get the full data file (tracer)** - `2b7edf7` (feat)
2. **Task 2: determinism, empty fixture, names, integrity rules (TDD)**
   - RED `a14fc29` (test), GREEN `788306d` (feat)

## Tracer feedback gate

Task 1 is `type="tracer"`, automated-only `<verify>`, no `blocking-human` gate. After the commit the full verify (`npx vitest run src/domain/backup`, `npm run check`, `npm run build`, `npm run build:android`) passed: "Tracer verified end-to-end — expanding".

## TDD Gate Compliance

- **RED (`a14fc29`):** `npx vitest run src/domain/backup` gave 22 passed and 1 failed. The one failure was `export of an empty database > parses, holds empty arrays and settings {}, and equals the v1 fixture after normalising the header`, failing with `ENOENT` on `fixtures/export-v1-empty.json`.
- **Semantic assessment (RED is NOT machine-validated):** that failure is a missing-fixture fault, not an assertion on the planned behavior, which the evidence classifier rejects as `fixture_or_load_failure`; I did not submit a record to `gsd_run check tdd-red-evidence` and do not claim `RED_EVIDENCE_OK`. The other 22 tests passed at RED ("unexpected green") because the plan places the format, serialiser, name helpers and repository in the Task 1 tracer; Task 2's tests are guards over that code (same shape as plan 01-02 Task 2). The TAP report of the RED run was captured under `.gsd/tdd-evidence/01-07/red.tap` (ignored, removed with the worktree).
- **GREEN (`788306d`):** the fixture file added; `npm run check` 96 tests pass. No implementation change was needed in Task 2, so no test exposed a defect in the Task 1 code.
- **REFACTOR:** none.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] Added unit tests for the Android share path and the Settings Export button**
- **Found during:** Task 1
- **Issue:** The plan's Task 1 test covered only the export document. The orchestrator requires the Android Filesystem and Share path to be unit-tested with mocks, and the single-flight and status behavior had no coverage.
- **Fix:** Added `src/platform/fileExport.test.ts` (native write then share, cancel, non-cancel error, write failure, web anchor download and delayed revoke) and `src/ui/settings/DataSection.test.tsx` (single flight, done/cancelled/failed lines, retry). Neither file is in the plan's `files_modified`.
- **Files modified:** `src/platform/fileExport.test.ts`, `src/ui/settings/DataSection.test.tsx`
- **Commit:** `2b7edf7`

**2. [Rule 3 - Blocking] `saveExport` gained an optional `dialogTitle` parameter**
- **Found during:** Task 1
- **Issue:** The plan's signature is `saveExport(fileName, text)` but also asks for `Share.share({ files, dialogTitle })`. Importing the title from `ui/copy` into `platform/` would invert the layering.
- **Fix:** Optional third argument; `DataSection` passes `dataCopy.export.shareTitle`. Calls matching the planned two-argument signature still work.
- **Files modified:** `src/platform/fileExport.ts`, `src/ui/settings/DataSection.tsx`
- **Commit:** `2b7edf7`

**Total deviations:** 2 auto-fixed (1 missing critical, 1 blocking). **Impact:** no scope change beyond two extra test files; all production code is within the plan's files.

## Deferred Human Verification

- The Android share sheet on a real device (the file arrives in Drive or Files, opens as JSON) and the browser download of the PWA build. Needs the `android/` project (plan 01-05, not executed in this wave) and is checked in 01-15. The TypeScript path is unit-tested with mocked `@capacitor/filesystem` and `@capacitor/share`.
- Visual check of the Backup card (coverage D9).

## Issues Encountered

- The worktree command guard rejects compound shell commands that mention git and multi-line heredocs, so commands were split and file edits went through the Edit/Write tools. The optional commit-ledger and spawn-toplevel sentinel files in the shared git directory were not written; the verified spawn HEAD (`49d4b91`) is recorded as `plan_head_before`.

## Known Stubs

None.

## Threat Flags

None. T-01-40 is mitigated (rules (d) and (e), tested with two valid exercises in one session and every reference location). T-01-17 is accepted as planned: meta rows (folder URI, timestamps) are excluded and the file leaves the app only through the share sheet or a download the user starts. No new packages were installed.

## Next Phase Readiness

- 01-10 and 01-12 can validate imports with `BackupSchema` and replace tables from `flattenBackup`; 01-12 adds `replaceAllData` to `src/db/backupRepo.ts` and reuses `downloadText` for the web snapshot.
- 01-13 can use `backupName`, `BACKUP_RE`, `toPrune` (keep 14); 01-12 uses `snapshotName`, `SNAPSHOT_RE`, `toPruneSnapshots` (keep 3).
- `DataSection` is where 01-12 adds Import and the pre-import copy row.

## Self-Check: PASSED

- All 13 created files and the modified `Settings.tsx` exist and are committed (`git status` clean after the GREEN commit).
- Commits `2b7edf7`, `a14fc29`, `788306d` are ancestors of HEAD; `git rev-list --count 49d4b91..HEAD` was 3 before this SUMMARY.
- Acceptance greps: `transaction('r'` in `backupRepo.ts` 1, `Directory.Cache` in `fileExport.ts` 1, `superRefine` in `format.ts` 1, `DataSection` in `Settings.tsx` 2, `"formatVersion": 1` in the fixture 1, `training-pre-import-` in `names.ts` 3, `swappedFromExerciseId` in `format.ts` 3, `baseSlots` in `backup.test.ts` 9.
- `npm run check` (Biome, `tsc --noEmit`, Vitest: 10 files, 96 tests), `npm run build` and `npm run build:android` pass.

---
*Phase: 01-installable-shell-data-safety*
*Completed: 2026-12-04*
