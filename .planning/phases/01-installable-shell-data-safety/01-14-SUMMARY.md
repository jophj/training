---
phase: 01-installable-shell-data-safety
plan: 14
subsystem: data-safety
tags: [backup, scheduler, dexie, capacitor, saf, debounce, snapshot]

requires:
  - phase: 01-installable-shell-data-safety
    provides: "01-12 importBackup with afterImport hook and writePreImportSnapshot; 01-13 BackupFolderPort, flushBackup, createFakePort, BackupSection, backupCopy"
provides:
  - "createBackupScheduler: debounced (3000 ms), single-flight rolling backup with a persisted backupDirtySince flag"
  - "requestBackup, flushBackupNow, reconcileBackup bound to the app db and the backup folder port (no-ops on web)"
  - "BackupReason with the reserved triggers 'session-finished', 'history-edit', 'settings-change' for Phases 2 to 4"
  - "Import trigger, boot reconcile, background flush, Choose through the scheduler"
  - "Pre-import snapshot written into the backup folder (newest 3 kept) with the app-private fallback"
affects: [01-15 release APK and device checks, Phase 2 session finish trigger, Phase 4 history edit trigger]

actuals:
  tokens: 9800
  tasks: 3
  commits: 5
plan_head_before: e7411e3450e52d1833d546d376b2d696dad9229d
plan_head_after: 9e496865e66ac26b4ea04b30d4fb94197031bf2a

tech-stack:
  added: []
  patterns:
    - "Scheduler with injected now/setTimer/clearTimer; a generation counter decides whether a finished write may clear the dirty flag"
    - "Dirty-flag set and clear run inside Dexie rw transactions on meta, so a request racing a finishing flush never loses its flag"
    - "Tests mock the platform port through vi.hoisted delegates to a per-test FakePort (snapshotStore now uses the BackupSection pattern)"

key-files:
  created:
    - src/app/backup/scheduler.ts
    - src/app/backup/scheduler.test.ts
  modified:
    - src/main.tsx
    - src/ui/settings/BackupSection.tsx
    - src/ui/settings/BackupSection.test.tsx
    - src/ui/settings/ImportFlow.tsx
    - src/ui/settings/ImportFlow.test.tsx
    - src/ui/settings/DataSection.test.tsx
    - src/ui/copy/data.ts
    - src/platform/snapshotStore.ts
    - src/platform/snapshotStore.test.ts

key-decisions:
  - "flushBackup returning null (no folder) is treated as nothing to do: no lastBackupAt, no backupLastError, dirty flag left alone"
  - "A request during a write restarts the debounce; if it fires while the write is in flight a follow-up flag runs exactly one more write"
  - "reconcile and flushNow cancel a pending debounce before flushing, so a pending change is never written twice"
  - "BackupSection skips its Settings-open reconcile for a folder it just picked, so Choose writes exactly once"
  - "reconcile and the visibilitychange listener are registered from BootGate onReady, so nothing touches Dexie before bootDatabase resolves"
  - "requestBackup('folder-chosen') is fired without awaiting in the card, so the button is not held busy by the write (UI-SPEC: never blocks the UI)"

patterns-established:
  - "Data changes call requestBackup(reason); nothing calls flushBackup directly outside the scheduler"

requirements-completed: [DATA-04, DATA-03]

coverage:
  - id: D1
    description: "A confirmed import requests a backup; the write lands once after 3000 ms; three requests collapse into one; a request during a write gives exactly one more"
    requirement: DATA-04
    verification:
      - kind: unit
        ref: "src/app/backup/scheduler.test.ts#backup scheduler: debounce and single flight"
        status: pass
      - kind: unit
        ref: "src/ui/settings/ImportFlow.test.tsx"
        status: pass
    human_judgment: false
  - id: D2
    description: "A rejected file, a kept-current-data choice and a failed snapshot never request a backup"
    requirement: DATA-04
    verification:
      - kind: unit
        ref: "src/ui/settings/ImportFlow.test.tsx"
        status: pass
    human_judgment: false
  - id: D3
    description: "No folder: nothing written, nothing recorded (D-02)"
    requirement: DATA-04
    verification:
      - kind: unit
        ref: "src/app/backup/scheduler.test.ts#writes nothing and records nothing when no folder is stored (D-02)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Write failure keeps the dirty flag, records backupLastError (the card shows the failure caption), the next request retries and clears it"
    requirement: DATA-04
    verification:
      - kind: unit
        ref: "src/app/backup/scheduler.test.ts#keeps the dirty flag and records the error on a write failure, and the next request retries"
        status: pass
      - kind: unit
        ref: "src/ui/settings/BackupSection.test.tsx#shows the neutral failure line when the first write fails, and keeps the folder"
        status: pass
    human_judgment: false
  - id: D5
    description: "Start-up and Settings-open reconcile: unavailable folder turns the backup off; a leftover dirty flag is flushed once; flushNow on background"
    requirement: DATA-04
    verification:
      - kind: unit
        ref: "src/app/backup/scheduler.test.ts#backup scheduler: failures, flushNow, reconcile, folder-chosen"
        status: pass
      - kind: unit
        ref: "src/ui/settings/BackupSection.test.tsx#flushes a backup left pending when Settings opens"
        status: pass
    human_judgment: false
  - id: D6
    description: "Pre-import snapshot goes to the folder (newest 3 kept, backups untouched), falls back to app-private on failure, web keeps the download"
    requirement: DATA-03
    verification:
      - kind: unit
        ref: "src/platform/snapshotStore.test.ts#writePreImportSnapshot on Android with a backup folder (D-08)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Spike S4 / checklist H8 on the minified release APK: SAF picker, persisted grant across reboot, write-long-then-short, snapshot file in the folder, deleted folder shows Off"
    requirement: DATA-04
    verification: []
    human_judgment: true
    rationale: "Device-only behaviour; deferred to the 01-15 release APK / end of phase per the orchestrator"

duration: 25min
completed: 2026-12-04
status: complete
---

# Phase 1 Plan 14: Automatic backup scheduler Summary

**A debounced (3 s), single-flight backup scheduler with a persisted dirty flag, triggered by a confirmed import, flushed on backgrounding and at start, turning itself off when the folder is gone; the pre-import snapshot now lands in the backup folder with an app-private fallback.**

## Performance

- **Duration:** about 25 min
- **Tasks:** 3 of 3
- **Files:** 11 changed (2 created, 9 modified)

## Accomplishments

- `src/app/backup/scheduler.ts`: `createBackupScheduler({ database, port, now, setTimer, clearTimer, debounceMs = 3000 })` returns `request`, `flushNow` and `reconcile`. `request` returns early without a folder (D-02), otherwise sets `backupDirtySince` if absent (in a meta transaction) and restarts the debounce. `'folder-chosen'` writes at once. One write at a time: a flush requested while one is running sets a follow-up flag and runs exactly one more write. A generation counter stops a write from clearing the dirty flag when a request arrived during it. On failure the dirty flag stays and `backupLastError = 'write_failed'` is stored (error class only). None of the three methods throws to callers.
- Module-level `requestBackup`, `flushBackupNow` and `reconcileBackup` are bound to `db`, the `backupFolder` port and the global timers, and do nothing when `backupFolder.isSupported()` is false.
- `ImportFlow.tsx` passes `afterImport: () => { void requestBackup('import'); }`.
- `main.tsx` passes `onReady` to `BootGate`: it runs `reconcileBackup()` without awaiting it and registers the `visibilitychange` listener that calls `flushBackupNow()` when the page is hidden.
- `BackupSection.tsx`: Choose/Change stores the uri and fires `requestBackup('folder-chosen')`. The Settings-open status check is now `reconcileBackup()`. The failure caption was already wired to `backupLastError` in 01-13 and stays as it was.
- `snapshotStore.ts`: on Android with a stored folder whose status is `ok`, the snapshot goes in through `port.write`, is recorded as `{ location: 'folder', fileName, folderName }`, and is pruned with `toPruneSnapshots(names, 3)`. Any folder failure falls back to the 01-12 app-private branch. The web keeps the D-16 download. `lastSnapshotAt` is set in every successful branch.
- Tracer gate (Task 1): the verify was automated only and the mode is end-of-phase, so the Task 1 vitest run was repeated after its commit. It passed before expansion.

## Task Commits

1. **Task 1: scheduler core and import trigger (tracer)** - `a9ccc44` (feat)
2. **Task 2: failure handling, flushNow, reconcile, folder-chosen** - `4fb1424` (test, RED), `248dcb6` (feat, GREEN)
3. **Task 3: pre-import snapshot to the folder** - `4e4e037` (test, RED), `9e49686` (feat, GREEN)

## TDD Gate Compliance

- Task 2: RED `4fb1424` failed 5 of 12 on assertions (the behaviour was missing, not a syntax error). GREEN `248dcb6` passed 12 of 12.
- Task 3: RED `4e4e037` failed 3 of 20 on assertions. GREEN `9e49686` passed 20 of 20. Two fallback cases already passed at RED because the existing app-private path covers them; they guard the new branch from regressions.

## Verification

- `npx vitest run src/app/backup src/ui/settings src/platform`: all pass.
- `npm run check`: biome, tsc and vitest pass (22 files, 204 passed, 1 skipped), including the copy guard.
- `npm run build` and `npm run build:android`: exit 0.
- Acceptance greps: `requestBackup('import')` 1, `3000` 1, `backupDirtySince` 4, `'session-finished'` 1 (scheduler); `visibilitychange` 1 and `reconcileBackup` 2 (main.tsx); `requestBackup('folder-chosen')` 1 (BackupSection); `backupLastError` 3 (scheduler); `backupFolderUri` 1 and `toPruneSnapshots` 4 (snapshotStore).

## Deviations from Plan

The orchestrator supplied six corrections, and all six were applied. The other entries are fixes or choices made while executing.

**1. [Plan correction 1 - flushBackup contract] null means nothing to do**
- When `flushBackup` returns `null`, the scheduler writes no `lastBackupAt`, no `backupLastError`, and leaves the dirty flag alone. The early return in `request` when no uri is stored is kept as well. `flush.ts` builds its text through `exportData`, and `BackupSection` returns `null` itself when the folder is unsupported. Both were left as they were.

**2. [Plan correction 2 - UI-SPEC contract change] `import.cancel` renamed to `import.keep`**
- `src/ui/copy/data.ts` now has `keep: 'Keep current data'`. `ImportFlow.tsx` renders `dataCopy.import.keep`, and the `ImportFlow.test.tsx` case queries the button by that name (renamed to "Keep current data leaves the data untouched..."). `copy.test.ts` does not list keys, so it needed no change. Behaviour is unchanged. Done in the Task 1 commit `a9ccc44`.

**3. [Plan correction 3 - Chakra only] No new UI elements**
- No CSS classes and no class-name greps. The failure caption (`backupCopy.failed`, shown while `backupLastError` is set) was already in 01-13. This plan only routes the error through the scheduler.

**4. [Plan correction 4 - typography] Untouched**
- No typography was added. The Settings `?? 0` count line (A7) was left alone.

**5. [Plan correction 5 - SDK platform] Not exercised**
- This plan only needed `build:android` (a Vite build). No Gradle step ran, so `JAVA_HOME` and `ANDROID_HOME` were not needed, and no machine paths were committed.

**6. [Plan correction 6 - human check] Deferred**
- Spike S4 / checklist H8 (SAF picker, persisted grant after a reboot, write-long-then-short, the snapshot file appearing in the folder, a deleted folder showing Off) is deferred to the 01-15 release APK / end of phase. Recorded as coverage D7.

**7. [Rule 3 - blocking] DataSection.test.tsx mocks the scheduler**
- **Found during:** Task 1.
- **Issue:** `DataSection.test.tsx` mocks `@capacitor/core` without `registerPlugin`. `ImportFlow` now imports the scheduler, which imports `backupFolder` and calls `registerPlugin` at module load, so the suite failed to load.
- **Fix:** that test (Export only) mocks `../../app/backup/scheduler`.
- **Files:** `src/ui/settings/DataSection.test.tsx`
- **Commit:** `a9ccc44`

**8. [Rule 1 - bug] Choose wrote twice and swallowed the failure caption**
- **Found during:** Task 2.
- **Issue:** once the Settings-open check became `reconcileBackup()`, the uri change after Choose re-ran the check. That check flushed the still-dirty flag a second time. On a failed first write, the retry succeeded at once and cleared the failure caption.
- **Fix:** the card remembers the uri it just picked and skips the check for it. `reconcile` and `flushNow` also cancel a pending debounce before they flush. Two tests were added to `BackupSection.test.tsx`: "writes exactly once when a folder is chosen" and "flushes a backup left pending when Settings opens".
- **Files:** `src/ui/settings/BackupSection.tsx`, `src/ui/settings/BackupSection.test.tsx`, `src/app/backup/scheduler.ts`
- **Commit:** `248dcb6`

**9. [Design choice] Boot hooks go through BootGate `onReady`**
- The plan says to call `reconcileBackup()` after boot and render. `BootGate` already has an `onReady` prop for exactly this ("backup reconcile hooks in here"). `main.tsx` registers both the reconcile and the `visibilitychange` listener there, so nothing reads Dexie before `bootDatabase` resolves.

**10. [Design choice] Task 1 shipped stub `flushNow`/`reconcile`**
- To keep the Task 2 RED commit honest, Task 1 committed the scheduler with empty `flushNow`/`reconcile` bodies and no failure recording. Task 2 filled them in. The binding interface was present from the first commit.

**Total deviations:** 6 orchestrator corrections, 1 blocking fix, 1 bug fix, 2 design choices. No scope creep and no new packages.

## Auth Gates

None.

## Known Stubs

None. The reserved reasons `'session-finished'`, `'history-edit'` and `'settings-change'` are intentional. They are D-03 trigger names that Phases 2 to 4 call, and they behave exactly like `'import'`.

## Deferred Issues

- Device verification (coverage D7) on the 01-15 release APK.

## Threat Flags

None beyond the plan's register. T-01-29 is mitigated by the persisted `backupDirtySince`, the boot reconcile flush and the hidden-page flush. T-01-30 is mitigated by `toPruneSnapshots` (keep 3) in the folder branch, which never returns backup names (covered by a test), plus the app-private fallback. T-01-SC: no packages were added.

## Self-Check: PASSED

- Files exist: scheduler.ts, scheduler.test.ts and the nine modified files.
- Commits `a9ccc44`, `4fb1424`, `248dcb6`, `4e4e037` and `9e49686` are ancestors of HEAD.
- `commits:` is measured from the ledger: 5, from `e7411e3` to `9e49686`, before this SUMMARY commit.
