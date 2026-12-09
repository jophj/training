---
phase: 01-installable-shell-data-safety
reviewed: 2026-12-09T00:00:00Z
depth: standard
files_reviewed: 88
files_reviewed_list:
  - .github/workflows/pages.yml
  - .gitignore
  - android/app/build.gradle
  - android/app/proguard-rules.pro
  - android/app/src/main/java/com/jophj/training/BackupFolderPlugin.java
  - android/app/src/main/java/com/jophj/training/MainActivity.java
  - biome.json
  - capacitor.config.test.ts
  - capacitor.config.ts
  - e2e/export-import.spec.ts
  - e2e/offline.spec.ts
  - index.html
  - package.json
  - playwright.config.ts
  - pwa-assets.config.ts
  - RELEASING.md
  - scripts/build-android.sh
  - scripts/extract-design.mjs
  - scripts/verify-apk.sh
  - spikes/device-spike/build.sh
  - spikes/device-spike/patch-manifest.mjs
  - spikes/device-spike/www/spike.js
  - src/app/backup/fakePort.ts
  - src/app/backup/flush.test.ts
  - src/app/backup/flush.ts
  - src/app/backup/scheduler.test.ts
  - src/app/backup/scheduler.ts
  - src/app/commands/exportData.ts
  - src/app/commands/importBackup.test.ts
  - src/app/commands/importBackup.ts
  - src/db/backupRepo.ts
  - src/db/boot.ts
  - src/db/schema.test.ts
  - src/db/schema.ts
  - src/domain/backup/backup.test.ts
  - src/domain/backup/format.ts
  - src/domain/backup/migrations.ts
  - src/domain/backup/names.test.ts
  - src/domain/backup/names.ts
  - src/domain/backup/parse.test.ts
  - src/domain/backup/parse.ts
  - src/domain/backup/serialize.ts
  - src/domain/backup/summary.ts
  - src/domain/ids.test.ts
  - src/domain/ids.ts
  - src/domain/time.test.ts
  - src/domain/time.ts
  - src/main.tsx
  - src/platform/appInfo.ts
  - src/platform/backupFolder.ts
  - src/platform/fileExport.test.ts
  - src/platform/fileExport.ts
  - src/platform/snapshotStore.test.ts
  - src/platform/snapshotStore.ts
  - src/platform/storage.ts
  - src/pwa/manifest.test.ts
  - src/pwa/manifest.ts
  - src/ui/App.test.tsx
  - src/ui/App.tsx
  - src/ui/BootGate.test.tsx
  - src/ui/BootGate.tsx
  - src/ui/components/BottomNav.tsx
  - src/ui/components/ScreenHeader.tsx
  - src/ui/components/SettingsRow.tsx
  - src/ui/components/TabLayout.tsx
  - src/ui/components/UpdatePrompt.test.tsx
  - src/ui/components/UpdatePrompt.tsx
  - src/ui/copy/backup.ts
  - src/ui/copy/copy.test.ts
  - src/ui/copy/data.ts
  - src/ui/copy/rules.ts
  - src/ui/copy/settings.ts
  - src/ui/copy/shell.ts
  - src/ui/screens/Settings.tsx
  - src/ui/screens/Stats.tsx
  - src/ui/screens/Train.tsx
  - src/ui/screens/Workouts.tsx
  - src/ui/settings/BackupSection.test.tsx
  - src/ui/settings/BackupSection.tsx
  - src/ui/settings/DataSection.test.tsx
  - src/ui/settings/DataSection.tsx
  - src/ui/settings/ImportFlow.test.tsx
  - src/ui/settings/ImportFlow.tsx
  - src/ui/shell.test.tsx
  - src/ui/theme/global.css
  - src/vite-env.d.ts
  - tsconfig.json
  - vite.config.ts
findings:
  critical: 0
  warning: 4
  info: 9
  total: 13
  necessity: 1
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-09
**Depth:** standard
**Files Reviewed:** 88
**Status:** issues_found

## Summary

Reviewed the Phase 1 surface as it stands today: Dexie schema and boot, the versioned backup format (parse, migrations, serialize), the import and export commands, the rolling Android backup (scheduler, flush, native plugin), the pre-import snapshot store, the release scripts and the Pages workflow. Source files were read in full. Test files were skimmed for reliability only (no `.only`, `.skip` or `.todo` found). The necessity rubric was read and applied. The pipeline rubric was read for `pages.yml`.

The data-safety core is sound. I traced the scheduler's dirty-flag and generation logic through the interleavings (request during a write, write failure, follow-up flush) and found no lost-update path. Import ordering is correct: active-session refusal, then snapshot, then a single replace transaction. The round-trip invariants that the import schema enforces (nested ownership, set/card exercise agreement) are kept by the app's own write paths: the swap, change-exercise and delete commands maintain them. No Critical issues.

The four warnings are: a non-atomic overwrite of the same-day backup file in the native plugin, missing job timeouts and over-broad token permissions in the Pages workflow, and an import-schema gap around the single-active-session invariant.

T-01-39 (second-tab write between the import snapshot read and the replace) was not raised as a finding. It is real but a narrow race for a single-user app, and the known open item already tracks it.

## Warnings

### WR-01: Same-day rolling backup is truncated in place before the new bytes are written

**File:** `android/app/src/main/java/com/jophj/training/BackupFolderPlugin.java:109-120`
**Issue:** `write()` opens the existing `training-backup-YYYY-MM-DD.json` with mode `"wt"`, which truncates it, then writes. If the write fails part-way (storage full, provider error, process killed mid-write), today's previous good backup is already destroyed and the file is empty or partial. The post-write `file.length() != bytes.length` check then rejects the call, but nothing restores the old content. The scheduler keeps the dirty flag and retries, but if the process was killed there is no retry until the next launch. Other days' files survive, so the exposure is at most one day of changes. Still, this is the one place where a good backup is replaced with a bad one, in the feature whose whole purpose is data safety.
**Fix:** Write to a sibling temp file and replace only after the write is verified, or keep the old file until the new one is complete. The name allowlist must then admit the temp name, for example:

```java
// allow "training-backup-YYYY-MM-DD.json.tmp" in isOwnFileName
DocumentFile tmp = dir.createFile("application/octet-stream", fileName + ".tmp");
// write + verify length on tmp, then:
DocumentFile old = dir.findFile(fileName);
if (old != null) old.delete();
tmp.renameTo(fileName);
```

If an atomic swap is not practical on SAF providers, at minimum have the TypeScript side keep the last verified text and re-write it on failure. Prune stale `.tmp` files in `list`/`flush`.

### WR-02: Pages workflow jobs have no `timeout-minutes`

**File:** `.github/workflows/pages.yml:21` and `:43`
**Issue:** Neither the `build` job (`runs-on: ubuntu-latest`, line 21) nor the `deploy` job (line 43) sets `timeout-minutes`. A hung `npm ci`, a stuck vitest run or a stalled Pages deploy holds the runner for the 6-hour default. The `pages` concurrency group has `cancel-in-progress: false`, so every later push to `main` queues behind the stuck run. The Pages deploy would then stall until the 6-hour timeout.
**Fix:**
```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    timeout-minutes: 15
  deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 10
```

### WR-03: Pages `build` job runs dependency install scripts with `pages: write` and `id-token: write`

**File:** `.github/workflows/pages.yml:10-13`
**Issue:** Permissions are declared once at workflow level, so the `build` job gets `pages: write` and `id-token: write` too. That job runs `npm ci` and `npm run check`, which execute lifecycle scripts of the whole dependency tree. A compromised transitive dependency could therefore mint an OIDC token or write Pages content. Only the `deploy` job needs those two scopes. The header comment's claim that no secrets are involved does not cover the OIDC token.
**Fix:** Move the broad scopes to the job that needs them and keep the workflow default minimal:
```yaml
permissions:
  contents: read

jobs:
  build:
    permissions:
      contents: read
  deploy:
    permissions:
      pages: write
      id-token: write
```
`actions/configure-pages` in the `build` job needs `pages: read` at most. Add it at job level if the step fails.

### WR-04: Import schema does not enforce the single-active-session invariant or status/field consistency

**File:** `src/domain/backup/format.ts:69-84` and `:121-216`
**Issue:** `startSession` guarantees at most one `status: 'active'` row (`src/app/commands/startSession.ts`, "a double tap or a second tab cannot leave two active sessions"). The import schema accepts any number of active sessions. It also accepts a `status: 'active'` row with non-null `endedAt` or `durationSeconds`, and a `status: 'finished'` row with null `endedAt`. Import is the one place untrusted data enters, per the project stack notes. After such an import, `where('status').equals('active').first()` shows one session and the rest are invisible orphans. Each blocks the next import (`active_session`) until the user finishes or discards it. Stats code that assumes a finished session has `endedAt` can also break.
**Fix:** Add cross-row refinements in `BackupSchema.superRefine`:
```ts
const active = backup.sessions.filter((s) => s.status === 'active');
if (active.length > 1) ctx.addIssue({ code: 'custom', message: 'More than one active session', path: ['sessions'] });
backup.sessions.forEach((s, i) => {
  const finished = s.status === 'finished';
  if (finished !== (s.endedAt !== null) || finished !== (s.durationSeconds !== null)) {
    ctx.addIssue({ code: 'custom', message: 'status disagrees with endedAt/durationSeconds', path: ['sessions', i, 'status'] });
  }
});
```
Confirm against the live `finishSession` path first that a finished session always has both fields set, and an active one has neither. Add a fixture test for each rejection.

## Info

### IN-01: Frozen migrations depend on mutable live code

**File:** `src/domain/backup/migrations.ts:1-3,34,75` and `src/db/schema.ts:3,167-203`
**Issue:** The historical steps (backup MIGRATIONS[1] and [2], Dexie `version(2)` and `version(3)` upgrades) call `sessionDurationSeconds` and read `BODYWEIGHT_SETTING_KEY` from live modules. The migration comment calls the format "costly, settled". If either symbol is later renamed or its behavior changes, an old migration silently changes what it does for old files, and the fixture tests only catch it for the inputs they cover. This also makes `domain/backup` and `db/schema` import from `db/settingsRepo` and `domain/session`, which inverts the layering (domain depends on db).
**Fix:** Inline the literal key `'bodyweightCentikg'` and a local `Math.floor(Math.max(0, end - start) / 1000)` in each frozen migration, with a comment that they must never import from live code.

### IN-02: Folder grant is released before the new folder is persisted

**File:** `src/ui/settings/BackupSection.tsx:71-80`
**Issue:** `onPick` releases the old folder's persisted grant, then writes the new URI to `meta`. If `db.meta.bulkPut` rejects, the old URI stays stored but its grant is gone. The next `reconcile` then turns the backup off and the user has to choose again. The `catch` comment says "nothing changed", which is not true in that case.
**Fix:** Persist the new URI first, then release the old grant:
```ts
await db.meta.bulkPut([...]);
if (uri !== null && uri !== picked.uri) await backupFolder.release(uri).catch(() => {});
```

### IN-03: Web pre-import snapshot is an unverifiable download

**File:** `src/platform/snapshotStore.ts:91-95`
**Issue:** On the web the "snapshot" is `downloadText(...)` followed by `recordSnapshot`, and the import proceeds. The code cannot know whether the browser blocked the download, the user cancelled a save dialog, or the click lost its user activation after the preceding awaits. The UI says "A copy of the current data is saved first." This is a documented decision (D-16). The risk is only that a silent failure leaves the import destructive with no copy. The web build is not the device of record (RELEASING.md "Data silos"), which limits it.
**Fix:** Optional: soften the web wording to "A copy is downloaded first" and, on the web, require the user to tap the confirm button a second time after the download starts. No code change is needed if D-16 stands.

### IN-04: Setting-up copy and constants duplicate each other

**File:** `src/ui/copy/data.ts:31-33,40` and `src/domain/backup/parse.ts:4`
**Issue:** `too_large` copy hard-codes "50 MB" while the limit is `MAX_IMPORT_BYTES` in `parse.ts`; the two can drift. `fileSummary` and `done` also print "1 sessions" for a single session.
**Fix:** Build the too-large line from `MAX_IMPORT_BYTES / (1024 * 1024)`, and use a small plural helper, or a count-neutral wording such as "Sessions: 1".

### IN-05: `verify-apk.sh` grep gates run under `pipefail` through `printf | grep -q`

**File:** `scripts/verify-apk.sh:76,84,85,259`
**Issue:** With `set -o pipefail`, `printf '%s\n' "$BADGING" | grep -q 'application-debuggable'` returns non-zero if `grep -q` exits on the first match and `printf` takes SIGPIPE before finishing. For output below the pipe buffer (about 64 KB, which these dumps are today) this does not happen. If badging output ever grows past that, the debuggable check would silently pass. The permission `grep -Fxq` tests have the same shape but fail closed ("missing").
**Fix:** Capture the match without a pipeline early exit:
```bash
case "$BADGING" in *application-debuggable*) echo "APK is debuggable" >&2; exit 1 ;; esac
```

### IN-06: `versionCode` formula has no range check

**File:** `scripts/build-android.sh:58-64` and `vite.config.ts:11-12`
**Issue:** `MAJOR*10000 + MINOR*100 + PATCH` collides once a component reaches 100 (1.0.100 and 1.1.0 both give 10100). The "must be greater than the last tag" guard only compares against the newest tag, so the collision is not caught if tags are not strictly increasing. `package.json` is checked only against `[0-9]*.[0-9]*.[0-9]*`.
**Fix:** In `build-android.sh`, reject `minor` or `patch` of 100 or more before computing the code. Optionally add the same assertion in `vite.config.ts` so `__APP_BUILD__` cannot drift from the Gradle value.

### IN-07: Icon links carry the accessible name twice

**File:** `src/ui/screens/Settings.tsx:53-77` and `src/ui/screens/Train.tsx:106-131`
**Issue:** The link has `aria-label` and the nested `<svg role="img">` has the same `aria-label`. Some screen readers announce the name twice.
**Fix:** Mark the SVG decorative (`aria-hidden="true"`, no `role` or `aria-label`), as `BottomNav.tsx` already does.

### IN-08: `getAppInfo()` rejection is unhandled

**File:** `src/ui/screens/Settings.tsx:31-36`
**Issue:** `getAppInfo().then(...)` and `getStorageStatus().then(...)` have no `.catch`. `getAppInfo` does a dynamic import and a native call on Android, so a failure becomes an unhandled promise rejection and the Version and Build rows stay empty. `getStorageStatus` swallows its own errors, so only `getAppInfo` is exposed.
**Fix:** Add `.catch(() => {})` to the `getAppInfo` chain (the empty row already means "unknown").

### IN-09: Duplicate ProGuard keep rule for the BackupFolder plugin

**File:** `android/app/proguard-rules.pro:26-27`
**Category:** necessity
**Issue:** `-keep class com.jophj.training.BackupFolderPlugin { *; }` is already covered by `-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }` on the next line, because `BackupFolderPlugin.java:32` carries `@CapacitorPlugin`. Whether the explicit line is needed rests on a judgment call: it is a safety net if the annotation rule is ever dropped or R8 stops retaining the annotation. Hence Info, not Warning.
**Fix:** Keep it as a deliberate belt-and-braces rule and say so in the comment, or remove the explicit line and let the annotation rule own it.

---

_Reviewed: 2026-12-09_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
