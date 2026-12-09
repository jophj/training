---
phase: 01-installable-shell-data-safety
plan: 12
subsystem: data
tags: [import, dexie, indexeddb, capacitor-filesystem, capacitor-share, snapshot, react]

requires:
  - phase: 01-installable-shell-data-safety
    provides: "01-07 export (backupRepo.readAllData, serialize, names, fileExport.downloadText); 01-10 import pipeline (parseBackup, checkImportSize, summarizeBackup); 01-02 Dexie schema and meta rows"
provides:
  - "replaceAllData: one rw transaction clearing and bulk-adding the seven data tables, meta untouched"
  - "importBackup command: D-09 active-session guard, snapshot first, replace, afterImport hook, typed ImportOutcome"
  - "snapshotStore: writePreImportSnapshot (web download D-16, native app-private D-08), newest-3 retention, shareLastSnapshot on the exact recorded file, SnapshotRef"
  - "ImportFlow in Settings: file pick, size gate, neutral file-vs-current summary, Confirm/Cancel, outcome and rejection lines"
  - "Settings 'Pre-import copy: <time>' row with Share (Android, private location only)"
affects: [01-13, 01-14, 01-15]

actuals:
  tokens: 12700
  tasks: 3
  commits: 5

tech-stack:
  added: []
  patterns:
    - "Snapshot-then-replace: every destructive write is preceded by a reachable snapshot and aborts if the snapshot fails"
    - "meta.lastSnapshotRef records the exact snapshot file; consumers act on that file and never scan a directory"
    - "Dexie rw transaction with only Dexie awaits inside; failure aborts and rolls back"

key-files:
  created:
    - src/app/commands/importBackup.ts
    - src/app/commands/importBackup.test.ts
    - src/platform/snapshotStore.ts
    - src/platform/snapshotStore.test.ts
    - src/ui/settings/ImportFlow.tsx
    - src/ui/settings/ImportFlow.test.tsx
    - src/ui/settings/DataSection.module.css
  modified:
    - src/db/backupRepo.ts
    - src/ui/settings/DataSection.tsx
    - src/ui/settings/DataSection.test.tsx
    - src/ui/copy/data.ts

key-decisions:
  - "Prune after a native snapshot is best effort and can never delete the file just written; a listing or delete failure does not fail the import"
  - "An afterImport hook that throws is logged and swallowed: the import already committed, so it still reports success"
  - "Import status line is rendered only when non-empty so the existing Export status role=status stays unique"
  - "shareLastSnapshot returns 'none' on the web and for location 'download' (the snapshot is already in the user's downloads)"

patterns-established:
  - "Command layer (src/app/commands) takes the database and platform effects as arguments, so tests inject spies"
  - "In-memory Capacitor Filesystem mock keyed by directory/path for platform tests"

requirements-completed: [DATA-03]

coverage:
  - id: D1
    description: "Import shows the neutral 'This file: N sessions, last D. Current data: M sessions.' summary and changes nothing until Confirm"
    requirement: DATA-03
    verification:
      - kind: automated_ui
        ref: "src/ui/settings/ImportFlow.test.tsx#shows the neutral summary, changes nothing until Confirm, then replaces the data"
        status: pass
    human_judgment: false
  - id: D2
    description: "Foreign, malformed, oversized, too-new and invalid files are rejected with a neutral line and current data untouched"
    requirement: DATA-03
    verification:
      - kind: automated_ui
        ref: "src/ui/settings/ImportFlow.test.tsx#refuses a file of another app with the neutral line and changes nothing"
        status: pass
      - kind: unit
        ref: "src/domain/backup/parse.test.ts (01-10 rejection reasons)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A confirmed import writes a snapshot first, then replaces all data in one transaction; meta rows survive; rollback on failure"
    requirement: DATA-03
    verification:
      - kind: unit
        ref: "src/app/commands/importBackup.test.ts#replaces every data table ... leaves device-local meta unchanged"
        status: pass
      - kind: unit
        ref: "src/app/commands/importBackup.test.ts#returns write_failed and keeps every previous row when the replace fails part-way"
        status: pass
      - kind: unit
        ref: "src/app/commands/importBackup.test.ts#saves the current data as a snapshot before replacing it (D-08)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Import refused while a session is active (D-09); snapshot failure stops the import"
    requirement: DATA-03
    verification:
      - kind: unit
        ref: "src/app/commands/importBackup.test.ts#refuses while a session is active ... (D-09)"
        status: pass
      - kind: unit
        ref: "src/app/commands/importBackup.test.ts#returns snapshot_failed and changes nothing when the snapshot cannot be written (D-08)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Round trip of the sample fixture and import of the empty fixture over existing data"
    requirement: DATA-03
    verification:
      - kind: unit
        ref: "src/app/commands/importBackup.test.ts#round-trips the sample"
        status: pass
      - kind: unit
        ref: "src/app/commands/importBackup.test.ts#importing the empty fixture over existing rows empties every data table and keeps meta"
        status: pass
    human_judgment: false
  - id: D6
    description: "Snapshot retention (newest 3), exact-file reference in meta.lastSnapshotRef, Share on the recorded file only, 'missing' without fallback"
    requirement: DATA-03
    verification:
      - kind: unit
        ref: "src/platform/snapshotStore.test.ts (14 cases)"
        status: pass
      - kind: automated_ui
        ref: "src/ui/settings/DataSection.test.tsx#Settings Data section: pre-import copy"
        status: pass
    human_judgment: false
  - id: D7
    description: "Android share sheet, system file chooser and browser download behavior of Import and the pre-import copy on real surfaces"
    verification: []
    human_judgment: true
    rationale: "The Android share sheet, system file chooser and browser download UI exist only on a device or in a real browser (deferred to the 01-15 APK and e2e)"

duration: 8min
completed: 2026-12-04
status: complete
plan_head_before: 29d7067eb7b3f1e317be628bb6ce0d7e9c90ecdd
plan_head_after: a254ba11d98c0b9e9602fd6be17e0312dd78df59
---

# Phase 1 Plan 12: Import with Pre-Import Snapshot Summary

**Settings Import (DATA-03): pick a file, see the neutral file-vs-current summary, confirm, save a snapshot of current data (browser download on web, app-private file on Android), then replace all data in one rollback-safe Dexie transaction that keeps device-local meta.**

## Performance

- **Duration:** about 8 min
- **Completed:** 2026-12-04
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files modified:** 11 (7 created, 4 modified)

## Accomplishments

- `replaceAllData` clears and bulk-adds the seven data tables in one `rw` transaction; the `meta` table is outside the scope. A duplicate primary key aborts the transaction and every previous row is still present (tested, and the test fails if the transaction is removed).
- `importBackup` orders the work: active-session guard (D-09), snapshot of current data (D-08), replace, `afterImport` hook. Returns `active_session`, `snapshot_failed` or `write_failed` with data untouched.
- `snapshotStore.writePreImportSnapshot`: web download through `downloadText` (D-16), native `Filesystem.writeFile` to `Directory.Data/snapshots/` with `recursive: true`. Both record `meta.lastSnapshotAt` and `meta.lastSnapshotRef` in one meta transaction; a native write failure leaves both unchanged and rejects.
- Retention keeps the newest 3 private snapshots via `toPruneSnapshots`, never touches other files and never deletes the file just written.
- `shareLastSnapshot` acts on the exact recorded file: `none` (no record or web), `in_folder` (01-14 location), `missing` (stat fails, no fallback, no directory listing), otherwise copies to `Directory.Cache` and opens the share sheet (`shared` or `cancelled`).
- `ImportFlow` in the Data section: `checkImportSize` before reading, `parseBackup`, summary card with Confirm/Cancel (single-flight), outcome and rejection lines, all copy in `dataCopy`, imported strings rendered as React text only.
- Settings shows `Pre-import copy: 4 Dec 2026, 18:42` plus a Share button on Android for a private copy; a missing file shows `Pre-import copy not found.`

## Task Commits

1. **Task 1: tracer, pick, summary, confirm, snapshot, replace** - `4f45932` (feat)
2. **Task 2: guards, rollback, meta preservation, round trip** - `288d3de` (test)
3. **Task 3: snapshot retention and reachable pre-import copy** - `26562ef` (test, RED), `8bf0451` (feat, GREEN snapshotStore), `a254ba1` (feat, DataSection row)

**Plan metadata:** committed with this SUMMARY (docs: complete plan)

## Tracer feedback gate

Tracer `<verify>` is automated-only and `human_verify_mode` is `end-of-phase`: re-ran `npx vitest run src/ui/settings/ImportFlow.test.tsx`, `npm run check`, `npm run build`, `npm run build:android` after commit `4f45932`. All passed. Tracer verified end-to-end, expansion proceeded.

## TDD Gate Compliance

- **Task 3 (snapshot retention and share):** RED commit `26562ef`, GREEN commit `8bf0451`. RED evidence: `npx vitest run src/platform/snapshotStore.test.ts` gave 8 failed, 6 passed. `keeps only the newest 3 snapshots and never touches other files` failed on its assertion (7 files left, expected 5). The seven `shareLastSnapshot` cases failed with `TypeError: shareLastSnapshot is not a function` because the symbol did not exist yet. Semantic assessment: the prune case is a genuine assertion failure; the share cases are missing-symbol failures, an accepted weak RED because `workflow.tdd_mode` is not enabled in this project and no `tdd-red-evidence` classifier run was required or made.
- **Task 2 (guards, rollback, meta, round trip):** no failing RED commit exists. The plan makes Task 1 (a tracer) implement `replaceAllData` and `importBackup` completely, so the Task 2 tests passed on first run (the unexpected-GREEN rule was investigated: the behavior already existed by plan design, the tests are not wrong). To prove the tests are not vacuous I mutated the implementation twice and restored it: replacing the Dexie transaction with a plain async function failed the two rollback tests; changing the active-session check to `active > 99` failed the D-09 test. The commit is `test(01-12)` with no matching `feat` commit under Task 2.
- No REFACTOR commits.

## Files Created/Modified

- `src/db/backupRepo.ts` - adds `replaceAllData` next to `readAllData`
- `src/app/commands/importBackup.ts` - `importBackup`, `ImportOutcome`, `ImportDeps`
- `src/app/commands/importBackup.test.ts` - 10 cases: replace, rollback, D-09, snapshot-first, snapshot failure, round trip, empty import, afterImport
- `src/platform/snapshotStore.ts` - `SNAPSHOT_DIR`, `SnapshotRef`, `writePreImportSnapshot`, `shareLastSnapshot`
- `src/platform/snapshotStore.test.ts` - 14 cases with an in-memory Filesystem mock
- `src/ui/settings/ImportFlow.tsx` and `.test.tsx` - Import UI and 4 UI tests against the real Settings screen
- `src/ui/settings/DataSection.tsx`, `.test.tsx`, `DataSection.module.css` - renders ImportFlow and the pre-import row; 4 new row tests; stacked layout
- `src/ui/copy/data.ts` - import, rejection, outcome and pre-import copy

## Decisions Made

- Pruning after a native snapshot is best effort and excludes the file just written, so a clock that went backwards cannot delete the new snapshot, and a listing failure cannot fail the import.
- A throwing `afterImport` hook is logged and swallowed; the import has already committed, so the outcome stays `ok`.
- The import status line renders only when non-empty, so the existing Export `role="status"` stays unique and the 01-07 DataSection tests are unchanged.
- `isShareCancelled` is duplicated in `snapshotStore.ts` instead of exported from `fileExport.ts`, which is outside this plan's file list.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] happy-dom `import.meta.url` is not a file URL**
- **Found during:** Task 1 (`ImportFlow.test.tsx`)
- **Issue:** `readFileSync(new URL('../../../fixtures/...', import.meta.url))` throws `The URL must be of scheme file` under the happy-dom environment.
- **Fix:** read the fixture with `resolve(process.cwd(), 'fixtures/export-v1-sample.json')`.
- **Files modified:** `src/ui/settings/ImportFlow.test.tsx`
- **Committed in:** `4f45932`

**2. [Rule 2 - Missing Critical] Prune must not delete the new snapshot or fail the import**
- **Found during:** Task 3
- **Issue:** `toPruneSnapshots` keeps the newest 3 by name; with a backwards clock the snapshot just written could be a deletion target, and a readdir or delete error after a successful write would have failed the import and left a stale ref context.
- **Fix:** filter the just-written name out of the delete list and wrap pruning in try/catch with a neutral warning; two tests added.
- **Files modified:** `src/platform/snapshotStore.ts`, `src/platform/snapshotStore.test.ts`
- **Committed in:** `8bf0451`

**3. [Rule 2 - Missing Critical] afterImport hook failure must not turn a committed import into a failure**
- **Found during:** Task 1
- **Fix:** guarded the hook call; test added in Task 2.
- **Files modified:** `src/app/commands/importBackup.ts`
- **Committed in:** `4f45932`

---

**Total deviations:** 3 auto-fixed (1 blocking, 2 missing critical)
**Impact on plan:** All three are hardening of behavior the plan specified; no scope change.

## Issues Encountered

None beyond the deviations above. A first mutation attempt for the rollback sanity check produced a syntactically wrong variant (the function returned instead of called); it was discarded and redone cleanly, and the source was restored byte-for-byte (verified by `git status` showing no tracked-file changes).

## Deferred human verification

Per `workflow.human_verify_mode: end-of-phase`, these were not run here and are recorded for the end-of-phase UAT:

1. On the 01-15 APK: Settings, Export, choose Files or Drive in the share sheet; then Import that file; then Import `fixtures/export-v1-sample.json` copied to the phone; then share the pre-import copy (spike S3, checklist H9).
2. Expected on Android: the share sheet opens with the JSON file; the system file chooser opens for Import (RESEARCH A5); the summary matches the file; counts change after confirm; the `Pre-import copy` row appears and Share opens the share sheet.
3. In the browser PWA: Import the sample and confirm a `training-pre-import-*.json` download appears before the counts change (D-16).
4. The android/ project (01-05) does not exist yet, so `Directory.Data` writes, `Filesystem.stat/copy` and `Share.share` were exercised only against mocks.

## Known Stubs

None.

## Threat Flags

None. The only new trust-boundary surface is the user-chosen file input and the snapshot share and download, both covered by the plan's threat model (T-01-14, T-01-15, T-01-16, T-01-39 accepted).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 01-13 and 01-14 can consume `replaceAllData` (add the options argument), `importBackup`'s `afterImport` hook, `SnapshotRef` with the `'folder'` location and `shareLastSnapshot`'s `in_folder` result.
- 01-15 e2e should cover the web path: import into a context with data, capture the `training-pre-import-*.json` download, restore it in a fresh context and compare counts.
- Accepted risk T-01-39 (second PWA tab writing between snapshot and replace) remains open until Phase 2+ adds logging writes.

## Self-Check: PASSED

- Files exist: `src/app/commands/importBackup.ts`, `src/platform/snapshotStore.ts`, `src/ui/settings/ImportFlow.tsx`, `src/ui/settings/DataSection.module.css` and the three test files.
- Commits are ancestors of HEAD: `4f45932`, `288d3de`, `26562ef`, `8bf0451`, `a254ba1`.
- Final run: `npm run check` (biome, tsc, 165 tests), `npm run build` and `npm run build:android` exit 0.

---
*Phase: 01-installable-shell-data-safety*
*Completed: 2026-12-04*
