---
phase: 01-installable-shell-data-safety
verified: 2026-12-09T19:20:00Z
status: passed
score: 9/9 must-haves verified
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
  - src/domain/backup/migrations.ts
  - src/domain/backup/parse.ts
  - src/platform/fileExport.ts
  - src/platform/snapshotStore.ts
  - src/ui/copy/copy.test.ts
  - vite.config.ts
covered_digest: "v4:sha256:cb01fd6bc176c59ed971ebcc792073be9292fa26bf7226aeabe816ba0daa284e"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 5/9
  gaps_closed:
    - "SC1 release half: a remote, Pages deployment and GitHub Releases now exist; install-over-update confirmed by 01-UAT test 2"
    - "SC2 behavior: offline cold start of the APK and the installed PWA confirmed by 01-UAT test 3"
    - "SC3 device: share-sheet export and cross-silo import confirmed by 01-UAT test 4"
    - "SC4: rolling backup folder checks on the release APK confirmed by 01-UAT test 5"
  gaps_remaining: []
  regressions: []
---

# Phase 1: Installable Shell & Data Safety Verification Report

**Phase Goal:** The app installs on the Android phone as a signed APK (and in the browser as a PWA), cold-starts offline, and can export, import and automatically back up all its data, with the storage schema, app identity and signing key fixed before any real data exists
**Verified:** 2026-12-09T19:20:00Z
**Status:** passed
**Re-verification:** Yes. The earlier report (human_needed, 5/9) went stale because later phases and quick tasks changed covered files. Every truth was re-checked against the current code (HEAD 4dbcf7d, release v0.5.0).

The earlier report was blocked on publication and on device-only checks. Both are now closed: the repository is published (`origin` is `github.com/jophj/training`), the Pages workflow runs green on every release push, GitHub Releases v0.3.1, v0.4.0, v0.4.1 and v0.5.0 exist with APK and `.sha256`, and `01-UAT.md` records 8/8 passed. Caveat on the UAT evidence: tests 1 to 3 were observed by the user, while tests 4 to 8 are marked `user-asserted` ("assumed pass by user on 2026-12-07, not individually observed"). That weaker provenance applies to the share-sheet export, the rolling-backup folder checks (DATA-04 device half), the shell visual check, the PWA update check and the copy reading pass.

## Goal Achievement

### Observable Truths

Roadmap Success Criteria are the contract. SC1 to SC4 are split where the code half and the device half have different evidence.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Schema, app identity and signing key are fixed before real data exists (goal clause) | VERIFIED | Identity is unchanged since first install. `capacitor.config.ts`: appId `com.jophj.training`, appName `Training`, webDir `dist`, `server.androidScheme: 'https'`, no `server.url`. `capacitor.config.test.ts` guards all of it plus the Gradle applicationId, the signing-guard message and `allowBackup="true"`. `src/db/schema.ts`: `DB_NAME = 'training'` (test-guarded in `schema.test.ts`), ULID string keys, centi-kg, half-RIR, frozen `localDate` + `timezone`, `kind`, `labelKey`, `baseSlots`, `loadType` incl. assisted, `archivedAt`, `sourceId`/`datasetVersion`. The shipped `db.version(1)` block is untouched; later changes were added as `version(2)` and `version(3)` with data upgrades, and `schema.test.ts` ("schema v2 and v3 upgrade") proves rows and indexes survive. The export format moved 1 to 3 through a numbered migration chain (`migrations.ts` keys 1 and 2) with v1 fixtures still imported by the tests, so a file exported before those changes still imports. Signing key: certificate SHA-256 `91073a61...8531` in `release/CERT_SHA256.txt` is the signer of the 0.5.0 APK (same fingerprint as the 0.2.x APKs in the earlier report). `git ls-files -- '*.jks' '*.keystore' '*keystore.properties'` is empty. |
| 2 | SC1 code half: release APKs are signed with the pinned key and fail hard without it | VERIFIED | `android/app/build.gradle` throws `GradleException('Release signing config missing; refusing to fall back to the debug key')` (line 85) and uses `signingConfigs.release`. Ran `scripts/verify-apk.sh dist-release/training-0.5.0.apk 0.5.0 500`: exit 0, package `com.jophj.training`, version 0.5.0 / code 500, not debuggable, certificate SHA-256 equals the pinned value, permission allowlist matches. `shasum -a 256 -c` OK for 0.5.0 and 0.4.1. The `.sha256` published on the v0.5.0 GitHub Release is byte-identical to the local one (`1c8a267a...997b4e`). I did not read the keystore. |
| 3 | SC1 release half: user downloads the APK from a GitHub Release and installs a newer build over it with data intact | VERIFIED | Releases exist (`gh release list`: v0.5.0 Latest, v0.4.1, v0.4.0, v0.3.1; v0.5.0 is not draft or prerelease and carries `training-0.5.0.apk` and `.sha256`). Install-over-update from the release page: `01-UAT.md` test 2, pass, observed. Note: no Release exists for 0.2.0 or 0.2.1 (the versions the earlier report named); the first published release is 0.3.1, so UAT test 2 evidently used later builds. The truth (install newer over older, no signature mismatch, data kept) is satisfied; the same signer across every version rules out a mismatch. |
| 4 | SC2 code half: dark Train / Workouts / Stats shell, PWA manifest and precaching service worker, no service worker in the Android bundle | VERIFIED | `npm run build` (run by me) succeeds: `dist/manifest.webmanifest` (standalone, `#0E0F11`, icons 192, 512 and maskable 512), `dist/sw.js`, 25 precache entries. `vite.config.ts`: `registerType: 'prompt'` and `disable: mode === 'android'`; `base` is `/` for android and `PWA_BASE` otherwise. The live PWA answers on Pages: `https://jophj.github.io/training/manifest.webmanifest` and `/sw.js` both return 200. |
| 5 | SC2 behavior: with airplane mode on, the app cold-starts into the shell as the Android app and as an installed PWA | VERIFIED | `01-UAT.md` test 3, pass (observed), covers the 0.x release APK and the installed PWA. `e2e/offline.spec.ts` still exists and is substantive (waits for service-worker control, `setOffline(true)`, asserts an un-precached fetch fails, reloads, compares First opened). I did not re-run it: no Playwright Chromium is installed locally (`node_modules/playwright-core/.local-browsers` absent) and installing one needs a download. |
| 6 | SC3 logic: versioned JSON export, import into a clean install gives the same data, malformed or newer-format file is rejected with current data untouched | VERIFIED | `parse.ts` gates in order (JSON, `app === 'training'`, integer `formatVersion >= 1`, `too_new` when above `CURRENT_FORMAT_VERSION = 3`, migration chain, strict Zod schema) and returns a rejection reason; no write happens on rejection. `importBackup.ts` refuses while a session is active, writes the pre-import snapshot first (failure returns `snapshot_failed` before any write), then `replaceAllData` runs one Dexie `rw` transaction over the six data tables (`clear()` then `bulkAdd()`); `importBackup.test.ts` has a duplicate-key case proving rollback. `exportData.ts` reads all tables in one `r` transaction. Fixtures `export-v1-empty.json`, `export-v1-sample.json` (imported through the v1 to v3 chain) and `export-v99-too-new.json` are tracked and used by `parse.test.ts` and `importBackup.test.ts`. `npm run check` (run by me): biome clean (388 files), `tsc --noEmit` clean, 135 test files, 1931 tests passed. |
| 7 | SC3 device: export reaches Files or Drive through the Android share sheet | VERIFIED (user-asserted) | `fileExport.ts` writes to `Directory.Cache` and calls `Share.share({ files: [uri] })` on native, a Blob download on web, and maps a closed share sheet to `cancelled`. Unit-tested with mocked plugins. Device behavior: `01-UAT.md` test 4 pass, `source: user-asserted`, so not individually observed. |
| 8 | SC4 / DATA-04: rolling backup file is written to device storage automatically after data changes and imports like a manual export | VERIFIED (code wired; device half user-asserted) | `flush.ts` writes the same text as manual export (`exportData`) as `training-backup-YYYY-MM-DD.json`. `scheduler.ts` is a debounced (3 s) single-flight scheduler with a persisted `backupDirtySince` flag recovered by `reconcile()` at start; `main.tsx` calls `reconcileBackup()` on load and `flushBackupNow()` on `visibilitychange` hidden. All reasons now have callers: `ImportFlow.tsx` (`import`), `BackupSection.tsx` (`folder-chosen`), `SessionHeader.tsx` and `StaleSessionDialog.tsx` (`session-finished`), many `history-edit`, `settings-change` and `workout-change` sites. `BackupFolderPlugin.java` is registered in `MainActivity` before `super.onCreate`. Per D-03 live sets are not a trigger (they are committed to Dexie with strict durability and covered at Finish). Device behavior of the SAF folder: `01-UAT.md` test 5 pass, `source: user-asserted`. See Warnings: review finding WR-01 (same-day file truncated in place). |
| 9 | SC5 / PLAT-04: no exclamation marks, emoji, praise, streak or badge language, and a copy check fails the build if any is added | VERIFIED | `package.json`: `"build": "vitest run src/ui/copy && vite build"`, the same prefix on `build:android`, plus `check:copy`; the `npm run build` I ran executed the guard. `copy.test.ts` auto-discovers every `src/ui/copy/*.ts` module via `import.meta.glob` (so catalogs added by later phases are covered), calls function leaves with sample arguments, and has negative tests proving it rejects "Great job!", streak plus emoji, badge, plurals and flag or keycap emoji. Biome `noJsxLiterals` is `error`. A manual grep of `src/ui/copy/*.ts` for `!` outside code idioms found nothing. |

**Score:** 9/9 truths verified (0 behavior-unverified, 0 failed, 0 overrides).

### Deferred Items

None.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `capacitor.config.ts`, `capacitor.config.test.ts` | Pinned identity and guard | VERIFIED | Read in full; guard tests run in `npm run check` |
| `src/db/schema.ts` | Dexie schema, v1 shipped block untouched, v2 and v3 upgrades | VERIFIED | Read in full; `schema.test.ts` covers identity, tables, indexes, upgrade |
| `src/domain/backup/{format,parse,migrations,serialize}.ts` | Versioned format, strict parse, migration chain | VERIFIED | Substantive, tested, wired into export, import and flush |
| `src/app/commands/{exportData,importBackup}.ts`, `src/db/backupRepo.ts` | Export and one-transaction import | VERIFIED | Read in full |
| `src/platform/{fileExport,snapshotStore,backupFolder}.ts` | Share sheet, snapshot, SAF bridge | VERIFIED | Wired; device behavior per UAT |
| `src/app/backup/{flush,scheduler}.ts` | Rolling backup | VERIFIED | Read scheduler in full; wired from `main.tsx` and UI |
| `android/app/src/main/java/com/jophj/training/BackupFolderPlugin.java` | SAF plugin | VERIFIED | Present, registered in `MainActivity` |
| `android/app/build.gradle`, `scripts/verify-apk.sh`, `release/CERT_SHA256.txt` | Fail-hard signing, verification | VERIFIED | `verify-apk.sh` exit 0 on 0.5.0 |
| `dist-release/training-0.5.0.apk` (+ `.sha256`) and the GitHub Release v0.5.0 | Signed release APK, published | VERIFIED | Local and published checksums match |
| `vite.config.ts`, `src/pwa/manifest.ts`, `UpdatePrompt.tsx` | PWA shell, prompt-only update | VERIFIED | Build output and live Pages URLs confirm |
| `src/ui/copy/copy.test.ts`, `rules.ts`, `package.json` scripts | Copy guard in every build | VERIFIED | See truth 9 |
| `e2e/offline.spec.ts`, `e2e/export-import.spec.ts`, `playwright.config.ts` | PWA e2e | VERIFIED (exist, substantive) | Not re-run by me (no local browser) |
| `.github/workflows/pages.yml` | Pages-only deploy | VERIFIED | Last three runs on `main` completed with success; no secrets, no Android step |
| `RELEASING.md` | Release, key backup and recovery | VERIFIED | Present, 119 lines |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `DataSection.tsx` | `exportData` then `saveExport` | export button | WIRED | |
| `ImportFlow.tsx` | `parseBackup` then `importBackup` | file input, confirm | WIRED | Rejection leaves data untouched |
| `importBackup` | `writeSnapshot` then `replaceAllData` | `deps.writeSnapshot` | WIRED | Snapshot failure stops the import |
| `ImportFlow.tsx`, `BackupSection.tsx`, `SessionHeader.tsx`, `StaleSessionDialog.tsx` and others | `requestBackup(...)` | scheduler | WIRED | Grep of callers |
| `main.tsx` | `reconcileBackup`, `flushBackupNow` | load, visibility hidden | WIRED | |
| `flushBackup` | `exportData` | same text as manual export | WIRED | Backup imports through the same pipeline |
| `backupFolder.ts` | `BackupFolderPlugin.java` | `registerPlugin('BackupFolder')` | WIRED | `MainActivity.registerPlugin(BackupFolderPlugin.class)` |
| `npm run build`, `build:android` | copy guard | `vitest run src/ui/copy &&` | WIRED | |
| `App.tsx` | `UpdatePrompt` | gated lazy import | WIRED | Disabled in android mode |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| Export | `AllData` | `readAllData`, six Dexie tables in one read transaction | Yes | FLOWING |
| Import confirm summary | parsed backup | `summarizeBackup`, `db.sessions.count()` | Yes | FLOWING |
| Rolling backup file | JSON text | `exportData(database)` inside `flushBackup` | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Lint, types and all unit tests | `npm run check` | exit 0; 135 files, 1931 tests passed | PASS |
| Production build with copy guard, manifest and SW | `npm run build` | built; `manifest.webmanifest`, `sw.js`, 25 precache entries | PASS |
| APK 0.5.0 signature, identity, version | `bash scripts/verify-apk.sh dist-release/training-0.5.0.apk 0.5.0 500` (ANDROID_HOME set to the local SDK) | verified; cert matches pinned fingerprint | PASS |
| APK checksums | `shasum -a 256 -c` for 0.5.0 and 0.4.1 | OK | PASS |
| Published checksum equals local | `gh release download v0.5.0 --pattern '*.sha256'` then compare | identical | PASS |
| Live PWA reachable | `curl` of `/training/manifest.webmanifest` and `/training/sw.js` on Pages | 200, 200 | PASS |
| Playwright e2e | `npm run test:e2e` | Not run: no local Chromium | SKIPPED (covered by UAT test 3 and test 4) |

### Probe Execution

No `scripts/*/tests/probe-*.sh` exist and no plan declares a probe. SKIPPED.

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|--------------|-------------|--------|----------|
| DATA-01 | 01-01, 01-02, 01-05, 01-06 to 01-08, 01-10, 01-15 | Local storage, fully offline incl. cold start | SATISFIED | Truths 4, 5; UAT test 3 |
| DATA-02 | 01-07, 01-15 | Export to versioned JSON (Android via file system or share sheet) | SATISFIED | Truths 6, 7; UAT test 4 (user-asserted) |
| DATA-03 | 01-10, 01-12, 01-14 | Import replaces data; validated first, one transaction, older versions migrated | SATISFIED | Truth 6; v1 fixtures migrate through the v1 to v3 chain |
| DATA-04 | 01-13, 01-14 | Android rolling backup file to device storage | SATISFIED | Truth 8; UAT test 5 (user-asserted); WR-01 caveat |
| PLAT-01 | 01-01, 01-05, 01-09, 01-11, 01-15 | Signed APK sideloaded from GitHub Releases; update installs over previous | SATISFIED | Truths 2, 3; UAT test 2 |
| PLAT-02 | 01-04, 01-06, 01-08, 01-09, 01-15 | Same codebase installable as PWA | SATISFIED | Truths 4, 5; live Pages site |
| PLAT-04 | 01-01, 01-03, 01-06 | No motivational copy | SATISFIED | Truth 9 |

All seven phase requirement IDs appear in at least one plan's `requirements` frontmatter and in REQUIREMENTS.md; REQUIREMENTS.md maps exactly these seven to Phase 1 (PLAT-03 belongs to Phase 2). No ORPHANED requirements.

Bookkeeping (not verification gaps, recommended for the orchestrator): REQUIREMENTS.md still shows DATA-01 to DATA-04, PLAT-01 and PLAT-02 as `[ ]` / Pending, and ROADMAP.md still shows plan 01-15 unchecked, the phase unchecked and "14/15 plans executed". The 01-15 SUMMARY records `status: halted` at its publish task; that task was completed afterwards (remote, Pages, Releases exist), so the roadmap and requirements should be updated to Complete.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (none) | - | `TBD` / `FIXME` / `XXX` markers in covered files | - | Clean for unreferenced debt markers |

Stub classification found no hollow props or static returns in the artifacts above. The placeholder launcher icon is intentional (D-18) and documented.

### Human Verification Required

None open. Device-only checks are covered by `01-UAT.md` (status complete, 8/8 passed). See the provenance caveat at the top: tests 4 to 8 are user-asserted.

### Warnings (not gaps; carried from `01-REVIEW.md`, all dispositions still open)

- **WR-01** `BackupFolderPlugin.java:109-120`: the same-day backup file is opened with `"wt"` (truncate) before the new bytes are written, so a failure or kill mid-write destroys that day's last good backup (at most one day of changes; other days' files survive; the scheduler keeps the dirty flag and retries on the next launch). This is the one place in the data-safety feature where a good backup can be replaced by a bad one. It does not falsify SC4 but is worth fixing before the backup is relied on.
- **WR-04** `format.ts`: the import schema accepts more than one active session and status/endedAt/durationSeconds disagreements, which can leave orphan active sessions that block later imports.
- **WR-02 / WR-03** `pages.yml`: no `timeout-minutes`, and `pages: write` / `id-token: write` are granted to the `build` job that runs `npm ci`. Low risk (public repo, no secrets), but easy to tighten.
- Security: `01-SECURITY.md` is `verified`, `threats_open: 0`; T-01-24, T-01-33 and T-01-39 are open below the blocking threshold. UI review `01-UI-REVIEW.md` scored 17/24 (advisory, not a must-have of this phase).
- Not independently re-run: the Playwright e2e suite (no local Chromium). The unit suite plus UAT cover the same behavior.

### Gaps Summary

No gaps. The signed APK is built, verified against the pinned certificate and published on GitHub Releases; the PWA is live on Pages with manifest and service worker; export, import (validated, migrated, one transaction, pre-import snapshot) and the rolling backup are implemented, wired and unit-tested; the identity, schema (with versioned upgrades) and signing key are pinned and guarded by tests; and the copy guard runs in every build. The device-only items that blocked the earlier report are closed by the completed UAT.

---

_Verified: 2026-12-09T19:20:00Z_
_Verifier: Claude (gsd-verifier)_
