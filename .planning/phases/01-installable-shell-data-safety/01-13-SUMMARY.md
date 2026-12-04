---
phase: 01-installable-shell-data-safety
plan: 13
subsystem: data-safety
tags: [capacitor, android, saf, documentfile, r8, dexie, chakra, backup]

requires:
  - phase: 01-installable-shell-data-safety
    provides: "01-05 Android project and signing guard; 01-07 export format (exportData, names, toPrune); 01-10 parseBackup; Chakra UI rewrite and UI-SPEC"
provides:
  - "BackupFolder Capacitor plugin (pick, status, write, list, remove, release) over a persisted SAF tree grant"
  - "BackupFolderPort and the registered plugin adapter (src/platform/backupFolder.ts)"
  - "flushBackup: today's export-format file, newest 14 kept, lastBackupAt recorded"
  - "createFakePort in-memory port with failNextWrite, dropPermission, setNextPick, seed"
  - "Automatic backup card in Settings (Android only) and backupCopy strings"
  - "R8 keep rules, verified in the release mapping"
affects: [01-14 scheduler and import trigger, 01-15 release procedure, UI reconciliation quick task]

actuals:
  tokens: 11000
  tasks: 2
  commits: 2
plan_head_before: 091a1cd9b79d614a2635f3b2ea9fd7ad088d3dc1
plan_head_after: 839fe568c1e5fbd0c8eb420bea46d2fa0712f0ae

tech-stack:
  added: ["androidx.documentfile:documentfile:1.1.0 (Gradle, official AndroidX artifact, pinned)"]
  patterns:
    - "Native plugin only touches names matching the two backup patterns and only inside a tree URI that still holds a persisted write grant (ownedFolder)"
    - "Truncating 'wt' stream plus DocumentFile.length() comparison on every write"
    - "UI tests mock the platform module with delegates to a per-test FakePort held in vi.hoisted"
    - "Shared SettingsRow component for DataList label/value rows"

key-files:
  created:
    - android/app/src/main/java/com/jophj/training/BackupFolderPlugin.java
    - src/platform/backupFolder.ts
    - src/app/backup/fakePort.ts
    - src/app/backup/flush.ts
    - src/app/backup/flush.test.ts
    - src/ui/settings/BackupSection.tsx
    - src/ui/settings/BackupSection.test.tsx
    - src/ui/components/SettingsRow.tsx
    - src/ui/copy/backup.ts
  modified:
    - android/app/src/main/java/com/jophj/training/MainActivity.java
    - android/app/build.gradle
    - android/app/proguard-rules.pro
    - src/ui/screens/Settings.tsx

key-decisions:
  - "flushBackup returns null (writes nothing) while no folder is stored, instead of throwing, so the 01-14 scheduler never records an error for the off state"
  - "flushBackup reuses exportData for the file text, so the manual export and the rolling backup share one code path (D-05)"
  - "Pruning is best effort after a successful write: a list or remove failure is warned and retried on the next flush, the backup still counts"
  - "Choose records backupLastError = 'write_failed' when the immediate first write fails; 01-14 routes this through the scheduler"
  - "The native plugin refuses every operation unless the exact tree URI holds a persisted write grant, on top of the file-name guard"

patterns-established:
  - "Backup folder access goes through BackupFolderPort only; UI and flush never import the Capacitor plugin directly"

requirements-completed: [DATA-04]

coverage:
  - id: D1
    description: "Choosing a folder writes today's export-format backup there and Settings shows the folder name, Change and the Last backup time"
    requirement: DATA-04
    verification:
      - kind: unit
        ref: "src/ui/settings/BackupSection.test.tsx#writes today's file as soon as a folder is chosen and shows the folder and time"
        status: pass
    human_judgment: false
  - id: D2
    description: "One file per day, overwritten within the day, newest 14 kept, unrelated files untouched; the file parses with parseBackup"
    requirement: DATA-04
    verification:
      - kind: unit
        ref: "src/app/backup/flush.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Lost permission or deleted folder shows the backup as off with Choose; web renders no section"
    requirement: DATA-04
    verification:
      - kind: unit
        ref: "src/ui/settings/BackupSection.test.tsx#shows the backup as off again when the permission is gone"
        status: pass
    human_judgment: false
  - id: D4
    description: "The plugin compiles and survives R8 under its own name and method names"
    requirement: DATA-04
    verification:
      - kind: other
        ref: "./gradlew :app:compileReleaseJavaWithJavac and :app:minifyReleaseWithR8; mapping.txt keeps com.jophj.training.BackupFolderPlugin and its methods"
        status: pass
    human_judgment: false
  - id: D5
    description: "The SAF picker, persisted grant across a reboot, and write-long-then-short truncation behave correctly on the phone"
    requirement: DATA-04
    verification: []
    human_judgment: true
    rationale: "The Java bodies are composed from documentation (RESEARCH A4) and can only be proven against a real document provider; the device checks sit in 01-14's human check"

duration: 40min
completed: 2026-12-04
status: complete
---

# Phase 1 Plan 13: Rolling backup folder Summary

**A custom Capacitor BackupFolder plugin over a persisted SAF tree grant, a flush that keeps one export-format file per day (newest 14), and an Android-only Automatic backup card built from Chakra primitives.**

## Performance

- **Duration:** about 40 min
- **Tasks:** 2 of 2
- **Files:** 13 changed (9 created, 4 modified)

## Accomplishments

- `BackupFolderPlugin.java`: `pick` (`ACTION_OPEN_DOCUMENT_TREE` with `takePersistableUriPermission`), `status`, `write` (`"wt"` plus length check), `list`, `remove`, `release`. Names outside `training-backup-YYYY-MM-DD.json` and `training-pre-import-YYYY-MM-DD-HHmmss.json` are rejected, and every call is refused unless the tree URI still holds a persisted write grant. Registered in `MainActivity` before `super.onCreate`; the `EdgeToEdge.enable` line is kept.
- `flushBackup(database, port, now)`: text from `exportData` (same header, same one-transaction read), `backupName(now)`, prune via `toPrune(names, 14)`, then `lastBackupAt` set and `backupLastError` cleared.
- Automatic backup card: DataList rows "Backup folder" and "Last backup", accent Choose while off, subtle Change when set, the hint caption, and the failure caption only while a folder is set and `backupLastError` exists. Opening Settings runs `status(uri)`; `unavailable` deletes the uri and name so the card shows Off.
- R8 keep rules added; `minifyReleaseWithR8` ran without signing material and the mapping keeps `com.jophj.training.BackupFolderPlugin` and its method names.
- Tracer gate: automated-only verification (vitest, `build:android`, `cap sync`, Java compile, `npm run check`) re-run end to end after Task 1 before Task 2; all green.

## Task Commits

1. **Task 1: choose a folder, a dated backup file appears, Settings shows when** - `1437bef` (feat)
2. **Task 2: R8 keep rules and minified-build check** - `839fe56` (chore)

## Verification

- `npx vitest run src/app/backup src/ui/settings/BackupSection.test.tsx`: 15 passed (7 flush, 8 section), repeated three times without flakes.
- `npm run build:android && npx cap sync android && ./gradlew :app:compileReleaseJavaWithJavac`: success.
- `./gradlew :app:minifyReleaseWithR8`: success; mapping line `com.jophj.training.BackupFolderPlugin -> com.jophj.training.BackupFolderPlugin:` present.
- `npm run check`: biome, tsc and vitest pass (21 files, 184 passed, 1 skipped), including the copy guard.
- Acceptance greps: `takePersistableUriPermission` 1+, `"wt"` 1+, `registerPlugin(BackupFolderPlugin.class)` 1, `androidx.documentfile:documentfile:1.1.0` 1, signing guard string `refusing to fall back to the debug key` still present, `BackupFolderPlugin` and `ActivityCallback` in `proguard-rules.pro`.

## Deviations from Plan

The orchestrator supplied five plan corrections (the plan predates the Chakra rewrite and the approved UI-SPEC). All five were applied.

**1. [Plan correction - removed CSS classes] BackupSection built from Chakra primitives**
- **Plan said:** `.row`, `.btn-primary`, `.btn-secondary`, `.muted`, and a "Backup folder: off" / "Last backup: none" line.
- **Done:** `SectionCard` with heading "Automatic backup", `DataList` rows "Backup folder" (Off or the folder name) and "Last backup" (None or `formatDateTime`), `Button colorPalette="accent"` for Choose and `variant="subtle" colorPalette="gray"` for Change at the default xl (48px) size, hint and error `Text` at 13px `fg.muted`.
- **Replaced assertions:** tests no longer look for class names or the literal "Backup folder: off". They query the label then its sibling value (`getByText(label).closest('dt')` then `nextElementSibling`, UI-SPEC A4).
- **Files:** `src/ui/settings/BackupSection.tsx`, `src/ui/settings/BackupSection.test.tsx`

**2. [Plan correction - copy] backupCopy from the UI-SPEC Copywriting Contract**
- Keys `heading`, `folderLabel`, `folderOff`, `choose`, `change`, `lastBackupLabel`, `lastBackupNone`, `hint`, `failed`. The failure line is "Last backup attempt failed. The next data change tries again." The catalog is picked up by the copy guard (no exclamation marks, emoji or banned words); the guard passes.
- **Files:** `src/ui/copy/backup.ts`

**3. [Plan correction - typography] Only declared values used**
- New code uses 13px captions and the default weights. Settings.tsx lines not touched by this plan (the 34px bold `h1`, the `useLiveQuery(...) ?? 0` count lines, UI-SPEC A2 and A7) were left for the reconciliation quick task.

**4. [Plan correction - loading state] Rows render empty until the status read resolves**
- The card shows an empty string for both values and disables the button until `status(uri)` has resolved (immediately when no folder is stored). Covered by the test "renders empty values until the folder status has been read".

**5. [Plan correction - SDK platform name] android-37.0**
- The installed platform is `platforms/android-37.0`; the Task 1 and Task 2 preconditions were treated as satisfied by it, as 01-05 did. `JAVA_HOME` and `ANDROID_HOME` were exported only in shell commands; no machine path was committed.

**6. [Rule 2 - correctness and reuse] Shared SettingsRow component**
- **Found during:** Task 1 step 6.
- **Issue:** the DataList row component was private to `Settings.tsx`; the new card needs the identical row, and a copy would drift.
- **Fix:** extracted to `src/ui/components/SettingsRow.tsx` (adds `wordBreak="break-word"` on the value, UI-SPEC "Settings rows" and the long-folder-name backstop) and used it from Settings and the new card.
- **Files:** `src/ui/components/SettingsRow.tsx`, `src/ui/screens/Settings.tsx`

**7. [Design choice - contract detail] flushBackup returns null with no folder**
- The binding interface listed `Promise<{ fileName; bytes; pruned }>`; the plan text requires "writes nothing when no backupFolderUri is stored". Returning `null` keeps that state distinct from an error. 01-14's scheduler already returns early without a folder, so it is unaffected.

**8. [Design choice - key link] flush.ts reaches `toBackupJson` through `exportData`**
- The plan's key link greps for `toBackupJson` in `flush.ts`. The file instead calls `exportData`, which calls `readAllData`, `buildBackup` and `toBackupJson`; this is the same path by construction and removes a second copy of the header fields. A literal grep for `toBackupJson` in `flush.ts` finds nothing.

**9. [Design choice - BackupSection guard] isSupported check lives in the section**
- UI-SPEC says Settings renders the card only when supported. `Settings.tsx` renders `<BackupSection />` unconditionally and `BackupSection` returns `null` when `backupFolder.isSupported()` is false, so the "renders nothing on web" test targets the component directly. The visible result is the same.

**Total deviations:** 5 orchestrator corrections plus 4 small implementation choices. No scope creep.

## Auth Gates

None.

## Known Stubs

None.

## Deferred Issues

- Device verification of the Java bodies (picker, persisted grant after reboot, write-long-then-short truncation, a provider that renames a created file) is deferred to 01-14's human check, as the plan states.
- `Settings.tsx` still carries the A2 and A7 reconciliation items (34px bold heading, `?? 0` counts); left for the quick task.

## Threat Flags

None beyond the plan's register. T-01-18 (name guard and tree-grant check), T-01-20 (status at Settings open), T-01-21 (`"wt"` plus length check) and T-01-22 (R8 mapping) are mitigated as planned; T-01-SC uses the pinned official AndroidX artifact and adds no npm package.

## Self-Check: PASSED

- Files exist: BackupFolderPlugin.java, backupFolder.ts, fakePort.ts, flush.ts, flush.test.ts, BackupSection.tsx, BackupSection.test.tsx, SettingsRow.tsx, backup.ts, and the four modified files.
- Commits `1437bef` and `839fe56` are ancestors of HEAD.
- `commits:` measured from the ledger: 2.
