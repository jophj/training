---
phase: 01-installable-shell-data-safety
verified: 2026-12-04T23:40:00Z
status: human_needed
score: 5/9 must-haves verified
covered_files:
  - .github/workflows/pages.yml
  - .planning/phases/01-installable-shell-data-safety/01-01-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-01-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-02-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-02-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-03-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-03-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-04-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-04-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-05-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-05-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-06-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-06-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-07-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-07-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-08-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-08-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-09-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-09-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-10-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-10-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-11-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-11-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-12-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-12-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-13-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-13-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-14-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-14-SUMMARY.md
  - .planning/phases/01-installable-shell-data-safety/01-15-PLAN.md
  - .planning/phases/01-installable-shell-data-safety/01-15-SUMMARY.md
  - RELEASING.md
  - android/app/build.gradle
  - android/app/src/main/java/com/jophj/training/BackupFolderPlugin.java
  - capacitor.config.ts
  - e2e/export-import.spec.ts
  - e2e/offline.spec.ts
  - package.json
  - src/app/backup/flush.ts
  - src/app/backup/scheduler.ts
  - src/app/commands/importBackup.ts
  - src/db/schema.ts
  - src/domain/backup/format.ts
  - src/domain/backup/parse.ts
  - src/platform/fileExport.ts
  - src/platform/snapshotStore.ts
  - src/ui/copy/copy.test.ts
  - vite.config.ts
covered_digest: "v4:sha256:b38082d8fadaca2a83b83e3d816baab10fa21d78b134dc4fbcb880abfc0b4a2e"
behavior_unverified: 3
overrides_applied: 0
behavior_unverified_items:
  - truth: "With the phone in airplane mode the app cold-starts into the dark shell, both as the Android app and as an installed PWA"
    test: "Android: install the release APK, force-stop, enable airplane mode, launch. PWA: open the Pages site in Chrome on the phone once online, install it, enable airplane mode, open the installed PWA."
    expected: "Dark Train screen with Train / Workouts / Stats navigation in both cases, First opened unchanged."
    why_human: "Offline cold start was device-checked only for the 0.1.1 APK (adb, driven by the orchestrator). The 0.2.x APKs and the installed PWA have no device evidence. The Playwright offline spec exists but this verification could not re-run it (see Behavioral Spot-Checks)."
  - truth: "User exports all data through the Android share sheet or file system"
    test: "On the 0.2.x APK: Settings, Export, choose Files or Drive in the share sheet; import that file; then share the pre-import copy."
    expected: "Share sheet opens with the JSON file, the file arrives intact, import of it restores the same counts."
    why_human: "The Filesystem.writeFile to cache followed by Share.share path is unit-tested only with mocked Capacitor plugins. The share sheet and FileProvider cache path exist only on a device."
  - truth: "On Android a rolling backup file is written to device storage after data changes and can be imported like a manual export"
    test: "On the release (R8-minified) APK: Settings, choose Documents/Training as the backup folder; import fixtures/export-v1-sample.json; check the folder in Files; reboot; import fixtures/export-v1-empty.json; import the folder's training-backup-<today>.json; delete the folder and reopen the app."
    expected: "training-backup-<today>.json appears after choosing and after each import, survives a reboot (persisted grant), is overwritten without stale trailing bytes, imports cleanly; deleting the folder turns the setting off."
    why_human: "BackupFolderPlugin.java (SAF tree URI, persisted grant, 'wt' truncation) was composed from documentation and has never run on a device; scheduler and flush logic are tested only against a fake port. Summary 01-13 and 01-14 both defer this to the end-of-phase check."
human_verification:
  - test: "Publish: create the public repository, push main, set Pages source to GitHub Actions, tag v0.2.0 at 923fa069f406dea61a5f30686a9391842b7035d2 and v0.2.1 at 64d7db9eb9ce92903d6bd75a78f5fd962307699c, create both GitHub Releases with APK and .sha256 (plan 01-15 Task 3)"
    expected: "Pages site live under /training/, Releases v0.2.0 and v0.2.1 downloadable"
    why_human: "No git remote exists in this checkout (git remote -v and git tag -l are empty). Publishing needs the user's own GitHub account."
  - test: "Install-over-update from the release page: install 0.2.0 from the GitHub Release, import fixtures/export-v1-sample.json, note counts and First opened, install 0.2.1 over it"
    expected: "No INSTALL_FAILED_UPDATE_INCOMPATIBLE, counts and First opened unchanged, Settings shows 0.2.1 / 201"
    why_human: "Depends on the publish step and a physical phone. Only 0.1.0 to 0.1.1 over adb was proven (Summary 01-05)."
  - test: "Offline cold start (Android 0.2.x APK and installed PWA), see behavior_unverified_items"
    expected: "Dark shell appears offline in both"
    why_human: "Device and browser install UI"
  - test: "Android export through the share sheet and import of that file in the installed PWA (cross-silo), see behavior_unverified_items"
    expected: "Same counts on the PWA as on the phone"
    why_human: "Share sheet and cross-origin data move exist only on the device"
  - test: "Rolling backup folder checks on the release APK (H8, spike S4), see behavior_unverified_items"
    expected: "As listed"
    why_human: "SAF picker, persisted grant across reboot, Files app"
  - test: "Plan 01-06 shell visual check: npm run dev at 390x844 next to specs/design/start-a-workout.html"
    expected: "Dark Train screen matching the prototype header and bottom nav; Workouts and Stats each show header and one neutral line; gear opens Settings without the nav; tap targets thumb-sized"
    why_human: "Visual fidelity to the prototype"
  - test: "Plan 01-08 two-build PWA update check in desktop Chrome (install, offline, waiting worker, Later, manual reload, Reload)"
    expected: "Prompt shows the neutral update line, the page never reloads by itself, Reload applies the new version once"
    why_human: "A real waiting service worker and the browser install UI"
  - test: "Read every screen of the release build for motivational copy, then import fixtures/export-v1-empty.json on the phone to clear test data (plan 01-15 steps f and g)"
    expected: "No praise, streak, badge wording, exclamation marks or emoji; all counts 0, backup folder setting still present"
    why_human: "Final reading pass and test-data hygiene on the real device"
---

# Phase 1: Installable Shell & Data Safety Verification Report

**Phase Goal:** The app installs on the Android phone as a signed APK (and in the browser as a PWA), cold-starts offline, and can export, import and automatically back up all its data, with the storage schema, app identity and signing key fixed before any real data exists
**Verified:** 2026-12-04T23:40:00Z
**Status:** human_needed
**Re-verification:** No, initial verification

No code gap was found. Everything that can be proven from the repository and this machine holds. What remains is publishing (no git remote exists) and device or browser-install checks that were deliberately deferred to an end-of-phase check by plans 01-07, 01-12, 01-13, 01-14 and 01-15. Plan 01-15 Task 3 is a designed stop (`status: halted` in its SUMMARY).

## Goal Achievement

### Observable Truths

Roadmap Success Criteria are the contract. SC1 to SC4 are split where the code half and the device half have different evidence.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Schema, app identity and signing key are fixed before real data exists (goal clause) | VERIFIED | `capacitor.config.ts`: appId `com.jophj.training`, `androidScheme: 'https'`, no remote URL. `capacitor.config.test.ts` guards these plus applicationId, signing-guard message and `allowBackup="true"`. `src/db/schema.ts`: `DB_NAME = 'training'`, `db.version(1)` with ULID string keys, centi-kg, half-RIR, `localDate` + `timezone`, `kind`, `labelKey`, `baseSlots`, `loadType` including assisted, `archivedAt`, `sourceId`/`datasetVersion`. `format.ts` `CURRENT_FORMAT_VERSION = 1` with strict Zod schema and a compile-time two-way type check against the Dexie row types. Keystore is outside the repo: `git ls-files -- '*.jks' '*.keystore' '*keystore.properties'` is empty, `.gitignore` excludes them. |
| 2 | SC1 code half: release APKs are signed with the pinned key and fail hard without it | VERIFIED | `android/app/build.gradle` attaches a `GradleException` guard to `packageRelease`, `packageReleaseBundle`, `packageReleaseUniversalApk` and `sign*Release*`, and never assigns the debug signing config. I ran `scripts/verify-apk.sh` on `dist-release/training-0.2.0.apk` (0.2.0 / 200) and `training-0.2.1.apk` (0.2.1 / 201): both exit 0, package `com.jophj.training`, not debuggable, certificate SHA-256 `91073a61...8531` equal to `release/CERT_SHA256.txt`. `shasum -a 256 -c` on both `.sha256` files: OK. APK 0.2.1 contains `assets/public/index.html`, `capacitor.config.json` with the pinned scheme, and `BackupFolder` in `classes.dex` (R8 keep rules held). |
| 3 | SC1 release half: user downloads the APK from a GitHub Release and installs a newer build over it with data intact | UNCERTAIN (human) | No remote, no tags, no Release exists (`git remote -v`, `git tag -l` empty). Install-over-update with IndexedDB intact is device-proven only for 0.1.0 to 0.1.1 over adb (Summary 01-05, orchestrator-observed). The 0.2.0 to 0.2.1 install from a release page is the user's step. |
| 4 | SC2 code half: dark Train / Workouts / Stats shell, PWA manifest and precaching service worker, no service worker in the Android bundle | VERIFIED | `npm run build` (run by me) succeeds: `dist/manifest.webmanifest` (standalone, icons 192/512/maskable), `dist/sw.js`, 25 precache entries. `vite.config.ts`: prompt-mode update, `disable: mode === 'android'`; `App.tsx` lazy-loads `UpdatePrompt` only when `__PWA_ENABLED__ && !Capacitor.isNativePlatform()`. `BottomNav.tsx` has the three tabs with hash routing. Shell tests pass in `npm run check`. |
| 5 | SC2 behavior: with airplane mode on, the app cold-starts into the shell as Android app and as installed PWA | PRESENT_BEHAVIOR_UNVERIFIED | Android 0.1.1 was cold-started in airplane mode on the OnePlus 7 Pro (Summary 01-05, adb screenshot). `e2e/offline.spec.ts` is substantive (waits for SW control, `setOffline(true)`, asserts an un-precached fetch fails, reloads, navigates, compares First opened) and Summary 01-15 reports it passing, but I could not re-run it: port 4173 is held by a stale `vite preview` (pid 42417, started 22:38, not mine) and `playwright-core/.local-browsers` is absent (`npm ci` in the APK build script removes it). No evidence for the 0.2.x APKs or the PWA installed on the phone. |
| 6 | SC3 logic: versioned JSON export, import into a clean install gives the same data, malformed or newer-format file is rejected with current data untouched | VERIFIED | `serialize.ts` deterministic builder; `format.ts` strict schema with duplicate-id and reference checks; `parse.ts` gates in order (size, JSON, app, version, migration chain, schema) and returns a rejection reason for `too_new` / `invalid` / `not_json` / `wrong_app` / `too_large`; `importBackup.ts` refuses while a session is active, writes the pre-import snapshot first (a failed snapshot stops the import), then `replaceAllData` runs in one Dexie `rw` transaction with `clear()` plus `bulkAdd()` so a failure rolls back; `ImportFlow.tsx` calls `parseBackup` before any write. `npm run check` (run by me): biome clean, `tsc --noEmit` clean, 22 files, 204 passed, 1 skipped (the gitignored synced-config case). Export/import fixtures `export-v1-empty.json`, `export-v1-sample.json`, `export-v99-too-new.json` are tracked. |
| 7 | SC3 device: export reaches Files or Drive through the Android share sheet | PRESENT_BEHAVIOR_UNVERIFIED | `fileExport.ts` writes to `Directory.Cache` then `Share.share({ files: [uri] })` on native, browser download on web; `file_paths.xml` has a `cache-path`. Only mocked-plugin unit tests exist. Deferred to the end-of-phase check by 01-07, 01-12 and 01-15. |
| 8 | SC4 / DATA-04: rolling backup file is written to device storage automatically after data changes and imports like a manual export | PRESENT_BEHAVIOR_UNVERIFIED | Code is wired and substantive: `BackupFolderPlugin.java` (ACTION_OPEN_DOCUMENT_TREE, persisted grant, `"wt"` truncate, own-file-name allowlist, size check), `backupFolder.ts` bridge, `flush.ts` writes the exact manual-export text via `exportData` as `training-backup-YYYY-MM-DD.json` and keeps 14, `scheduler.ts` debounced single-flight with a `backupDirtySince` flag recovered by `reconcileBackup` at start. Triggers wired: `ImportFlow.tsx` (`requestBackup('import')`), `BackupSection.tsx` (`folder-chosen`), `main.tsx` (start-up reconcile and `visibilitychange` flush). `session-finished`, `history-edit` and `settings-change` are reserved for later phases, which add those data changes. Native SAF code has never run on a device (Summary 01-13 and 01-14 say so). No test can prove it without a real document provider. |
| 9 | SC5 / PLAT-04: no exclamation marks, emoji, praise, streak or badge language, and a copy check fails the build if any is added | VERIFIED | `package.json`: `"build": "vitest run src/ui/copy && vite build"` and the same prefix on `build:android`, so a violation stops both builds (the `npm run build` I ran executed it). `copy.test.ts` walks every `src/ui/copy/*.ts` catalog (including function leaves), `index.html`, the manifest module and Android `strings.xml` through `findCopyViolations` (`!`, emoji, banned terms with inflections), has negative tests proving it rejects "Great job!", streak plus emoji, badge, and forbids literal `aria-label`/`title`/`alt`/`placeholder`/`label` in TSX. Biome `noJsxLiterals` is set to `error`, so JSX text must come from the catalog. |

**Score:** 5/9 truths verified (rows 1, 2, 4, 6, 9). 3 are present and wired but behavior-unverified (rows 5, 7, 8); 1 is UNCERTAIN and needs the user (row 3). No truth FAILED.

### Deferred Items

None. Later phases (2 to 5) do not cover any of the open items; the open items are Phase 1 verification steps, not missing features.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `capacitor.config.ts` | Pinned identity | VERIFIED | appId, https scheme, no remote URL; guarded by test |
| `src/db/schema.ts` | Dexie v1 schema | VERIFIED | Read in full; ULID-keyed tables, indexes, never-edit-v1 note |
| `src/domain/backup/{format,parse,migrations,serialize}.ts` | Versioned format and import pipeline | VERIFIED | Substantive, tested, wired into export, import and flush |
| `src/app/commands/{exportData,importBackup}.ts`, `src/db/backupRepo.ts` | Export and one-transaction import | VERIFIED | Wired from `DataSection.tsx` and `ImportFlow.tsx` |
| `src/platform/{fileExport,snapshotStore,backupFolder}.ts` | Share sheet, snapshot, SAF bridge | VERIFIED (code), device untested | Wired; device behavior in human items |
| `src/app/backup/{flush,scheduler}.ts` | Rolling backup | VERIFIED (code), device untested | Wired from `ImportFlow`, `BackupSection`, `main.tsx` |
| `android/app/src/main/java/com/jophj/training/BackupFolderPlugin.java` | SAF plugin | VERIFIED (code), device untested | Registered in `MainActivity` before `super.onCreate`; kept by R8 rules in `proguard-rules.pro`; present in the 0.2.1 dex |
| `android/app/build.gradle`, `scripts/build-android.sh`, `scripts/verify-apk.sh`, `release/CERT_SHA256.txt` | Fail-hard signing and verified build | VERIFIED | `verify-apk.sh` run on both 0.2.x APKs, exit 0 |
| `dist-release/training-0.2.0.apk`, `training-0.2.1.apk` (+ `.sha256`) | Signed release APKs | VERIFIED | Gitignored local artifacts; checksums OK, signer matches pinned certificate |
| `vite.config.ts`, `src/pwa/manifest.ts`, `src/ui/components/UpdatePrompt.tsx` | PWA shell, prompt-only update | VERIFIED | Build output confirms manifest and `sw.js`; no SW code path in android mode |
| `src/ui/copy/copy.test.ts`, `rules.ts`, `package.json` build scripts | Copy guard in every build | VERIFIED | See truth 9 |
| `e2e/offline.spec.ts`, `e2e/export-import.spec.ts`, `playwright.config.ts` | PWA e2e | VERIFIED (exist, substantive) | Not re-run by me |
| `.github/workflows/pages.yml` | Pages-only deploy | VERIFIED (content) | `PWA_BASE: /training/`, `id-token: write`, no secrets, no Android step; cannot run without a remote |
| `RELEASING.md` | Release, key backup and recovery procedure | VERIFIED | 138 lines, sections for signing key, restore drill, key loss, data hygiene, silos, shared origin |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `DataSection.tsx` | `exportData` then `saveExport` | `onExport` | WIRED | Result drives the status line, cancel handled |
| `ImportFlow.tsx` | `parseBackup` then `importBackup` | file input, confirm button | WIRED | Rejection stays in `rejected` state, no write before confirm |
| `importBackup` | `writePreImportSnapshot` then `replaceAllData` | `deps.writeSnapshot` | WIRED | Snapshot failure returns `snapshot_failed` before any write |
| `ImportFlow.tsx` | rolling backup | `afterImport: requestBackup('import')` | WIRED | |
| `BackupSection.tsx` | scheduler | `requestBackup('folder-chosen')`, `reconcileBackup()` | WIRED | |
| `main.tsx` | scheduler | `reconcileBackup` on ready, `flushBackupNow` on hidden | WIRED | |
| `flushBackup` | `exportData` | same text as manual export | WIRED | Backup is importable by the same pipeline |
| `backupFolder.ts` | `BackupFolderPlugin.java` | `registerPlugin('BackupFolder')`, `MainActivity.registerPlugin` | WIRED | Method names and result wrappers match |
| `App.tsx` | `UpdatePrompt` / `useRegisterSW` | gated lazy import | WIRED | Absent on native and in android mode |
| `npm run build` / `build:android` | copy guard | `vitest run src/ui/copy &&` | WIRED | |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `DataSection` export | `json` | `readAllData` over seven Dexie tables in one read transaction | Yes | FLOWING |
| `ImportFlow` confirm summary | `sessions`, `current` | `summarizeBackup(parsed.backup)`, `db.sessions.count()` | Yes | FLOWING |
| Settings counts | live query | Dexie `useLiveQuery` | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Lint, types and all unit tests | `npm run check` | exit 0; 22 files, 204 passed, 1 skipped | PASS |
| Production PWA build includes copy guard, manifest and SW | `npm run build` | built; `manifest.webmanifest`, `sw.js`, 25 precache entries | PASS |
| APK 0.2.0 signature, identity, version | `bash scripts/verify-apk.sh dist-release/training-0.2.0.apk 0.2.0 200` (ANDROID_HOME set to the local SDK) | verified, cert matches pinned fingerprint | PASS |
| APK 0.2.1 signature, identity, version | `bash scripts/verify-apk.sh dist-release/training-0.2.1.apk 0.2.1 201` | verified, cert matches | PASS |
| APK checksums | `shasum -a 256 -c training-0.2.0.apk.sha256 training-0.2.1.apk.sha256` | both OK | PASS |
| APK carries bundled web assets, pinned config, plugin class | `unzip -l`, `unzip -p capacitor.config.json`, `strings classes.dex` | present | PASS |
| Playwright offline and export/import e2e | `npm run test:e2e` | Not run: 4173 occupied by a stale preview server not started by this verification (left untouched), no local Chromium (would require a browser download into `node_modules`) | SKIPPED (routed to human) |

### Probe Execution

Step 7c: no `scripts/*/tests/probe-*.sh` files exist and no plan declares a probe. SKIPPED.

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|--------------|-------------|--------|----------|
| DATA-01 | 01-01, 01-02, 01-05, 01-06 to 01-08, 01-10, 01-15 | Local storage, fully offline incl. cold start | SATISFIED in code; device offline check partly human | Dexie only, no network dependency in boot; PWA precache; assets inside APK. See truth 5. |
| DATA-02 | 01-07, 01-15 | Export to versioned JSON (Android via file system or share sheet) | SATISFIED in code; share sheet on device human | Truths 6 and 7 |
| DATA-03 | 01-10, 01-12, 01-14 | Import replaces data; validated first, one transaction, older versions migrated | SATISFIED | Truth 6. Migration chain exists and is empty at v1, which is correct (`migrateToCurrent` unit-tested with fake registries). |
| DATA-04 | 01-13, 01-14 | Android rolling backup file to device storage | NEEDS HUMAN | Truth 8 |
| PLAT-01 | 01-01, 01-05, 01-09, 01-11, 01-15 | Signed APK sideloaded from GitHub Releases; update installs over previous | SATISFIED for signing and install-over (0.1.0 to 0.1.1 on device); release hosting NEEDS HUMAN | Truths 2 and 3 |
| PLAT-02 | 01-04, 01-06, 01-08, 01-09, 01-15 | Same codebase installable as PWA | SATISFIED in code; install on phone human | Truth 4 and 5 |
| PLAT-04 | 01-01, 01-03, 01-06 | No motivational copy | SATISFIED | Truth 9 |

All seven phase requirement IDs (DATA-01 to DATA-04, PLAT-01, PLAT-02, PLAT-04) appear in at least one plan's `requirements` frontmatter and in REQUIREMENTS.md. No ORPHANED requirements: REQUIREMENTS.md maps exactly these seven to Phase 1. Note for bookkeeping: REQUIREMENTS.md marks only PLAT-04 Complete; the other six should stay Pending until the human checks pass.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (none) | - | `TBD` / `FIXME` / `XXX` / `TODO` / `HACK` / `PLACEHOLDER` grep over `src`, `e2e`, `scripts`, Java sources, `build.gradle`, `RELEASING.md`, workflows | - | Clean |

Stub classification found no hollow props or static returns in the artifacts above. The placeholder launcher icon is intentional (D-18) and documented in `RELEASING.md`.

### Human Verification Required

See the `human_verification` and `behavior_unverified_items` frontmatter lists, which are the single source. In order of risk:

1. **Rolling backup on the release APK.** Highest risk: the native plugin has never executed on hardware and DATA-04 and SC4 depend on it.
2. **Publish, then install 0.2.0 over to 0.2.1 from the release page.** No remote exists, so this is the user's step; it closes SC1.
3. **Airplane-mode cold start of the 0.2.x APK and of the installed PWA**, and the share-sheet export plus cross-silo import.
4. **Visual shell check, PWA update-prompt check, copy reading pass, test-data clean-up.**

### Gaps Summary

No gaps. The phase's code, tests, build outputs, signed artifacts and release procedure are all present and wired, and the schema, app identity and signing key are fixed and guarded. The status is `human_needed` rather than `passed` because four of the five success criteria contain a device, browser-install or publication step that cannot be proven from the repository: nothing has been published (no remote), the native backup-folder plugin and the share sheet have only been exercised through mocks, and the 0.2.x builds have not been installed on the phone. Two housekeeping notes: a stale `vite preview` process (pid 42417) is still listening on 127.0.0.1:4173 and will make `npm run test:e2e` fail until it is stopped (the e2e config does not reuse servers), and Chromium must be reinstalled with `npm run e2e:install` after any `scripts/build-android.sh` run because its `npm ci` deletes it.

---

_Verified: 2026-12-04T23:40:00Z_
_Verifier: Claude (gsd-verifier)_
