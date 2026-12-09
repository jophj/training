# Phase 1: Installable Shell & Data Safety - Research

**Researched:** 2026-12-04
**Domain:** Local-first React/Dexie PWA wrapped with Capacitor 9 for Android: signing, install-over-update, versioned JSON export/import, SAF rolling backup, copy guard
**Confidence:** MEDIUM-HIGH (HIGH on versions, Android SAF/signing semantics and Capacitor config; MEDIUM on Capacitor 9 maturity and everything that only a physical phone can confirm)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Rolling backup (DATA-04, Android)
- **D-01:** The rolling backup is written to a folder the user picks once through Android's folder picker (Storage Access Framework tree URI with a persisted permission), not a fixed path and not app-private storage. This needs a native folder-pick + write path; Capacitor Filesystem alone does not write to SAF tree URIs, so research must pick a plugin (e.g. `@capawesome/capacitor-file-picker` directory pick) or a small custom Capacitor plugin (DocumentFile writes).
- **D-02:** The rolling backup is **off until a folder is chosen**. No app-private fallback for rolling backups, no first-launch prompt. If Android revokes access to the folder (or after a reinstall, when the persisted permission is gone), rolling backup is off again and Settings shows that neutrally with a Choose button.
- **D-03:** Write triggers: when a session is finished, and after data edits outside a live session (history edits, import, settings changes). Not after every logged set: live sets are already committed to the database (SESS-10). Writes are debounced and never block the UI.
- **D-04:** Retention: one file per local day (`training-backup-YYYY-MM-DD.json`), overwritten within the same day, pruned to the newest 14 files. Only files matching the app's own name pattern are ever pruned.
- **D-05:** The rolling backup file uses exactly the same format as a manual export and can be imported the same way (roadmap success criterion 4).

#### Export / import (DATA-02, DATA-03)
- **D-06:** Manual Export on Android writes the JSON with Filesystem and opens the Android share sheet (no Blob download in the WebView). In the PWA, Export is a normal file download.
- **D-07:** An export contains all user data **and settings** (weekly target, hard-set threshold, wake-lock toggle, etc.) in one versioned file (`formatVersion`). File name: `training-export-YYYY-MM-DD-HHmm.json` (local time). — **Reversibility:** costly — once real exports exist, every later format change needs a migration step in the importer (DATA-03 requires older versions to be migrated).
- **D-08:** Import flow: pick file → validate (Zod; reject malformed or newer `formatVersion` with current data untouched) → show a neutral summary of file vs current data (e.g. "This file: 212 sessions, last 3 Dec 2026. Current data: 198 sessions.") → user confirms → the app writes an automatic snapshot of the current data (to the backup folder if one is set, otherwise to app-private storage) → replace everything in one transaction.
- **D-09:** Import is blocked while a session is active, with a neutral note ("Finish or discard the active session before importing."). The active-session concept arrives in Phase 2, but the import command implements the guard now.

#### Shell & Settings
- **D-10:** Settings opens from a gear icon in the Train screen header as a full-screen page. The bottom nav stays the prototype's three tabs: Train / Workouts / Stats.
- **D-11:** Train, Workouts and Stats show their real header/layout from `specs/app.html` with one plain neutral empty-state line each (e.g. "No sessions yet."). No sample/mock data on the device.
- **D-12:** Phase 1 Settings contains: Export, Import, backup folder (status + Choose/Change), last backup time (absolute timestamp, e.g. "Last backup: 4 Dec 2026, 18:42"; no "N days ago" wording, which is DATA-06 in v2), app version + build number, storage status (persisted or not, usage estimate), and data counts (sessions, sets, exercises).
- **D-13:** App display name "Training", Android `appId` `com.jophj.training`, `server.androidScheme: 'https'`, both pinned in the first commit with a guard test. — **Reversibility:** one-way — changing `appId` installs a different app and changing the scheme/origin orphans the IndexedDB, so existing on-device data would be lost.

#### Signing key storage
- **D-14:** 1Password is not used anywhere in this project (this supersedes the ROADMAP Phase 1 note "store it in 1Password"). The release keystore and its passwords live outside the repo (`keystore.properties` and the `.jks` stay gitignored); research proposes the storage and backup approach. No plan, script or doc may reference 1Password or the `op` CLI.

### Claude's Discretion
- **Releases & PWA hosting** (the user didn't select this area): defaults are a public GitHub repo with signed APKs as GitHub Release assets, a local build script (no CI in Phase 1; keystore outside the repo per D-14, `keystore.properties` gitignored), semver `versionName` with a monotonically increasing `versionCode` injected at build, and the PWA hosted on GitHub Pages with hash routing. If the repo is private, the planner must flag that downloading release assets on the phone needs auth and propose an alternative.
- Rolling-backup UI in the PWA: DATA-04 is Android-only, so the backup-folder controls can be hidden or shown as unavailable on web.
- Exact copy of empty states, Settings labels and import summary, within the no-motivational-copy rule (PLAT-04).
- How the copy check is implemented (lint script over UI strings that fails the build).
- Schema v1 details already listed in the ROADMAP Phase 1 notes (ULID keys, centi-kg, half-RIR, frozen `localDate` + timezone, set `kind`, `labelKey`, `baseSlots`, `loadType` incl. assisted, `archivedAt`, dataset `sourceId`/`datasetVersion`, export `formatVersion`). Not rediscussed.

### Deferred Ideas (OUT OF SCOPE)
None. The discussion stayed within phase scope. (The relative "last backup N days ago" line remains DATA-06 in v2; Phase 1 shows an absolute timestamp only.)

Not in this phase (from CONTEXT domain): any session/logging/workout/stats feature (tabs show empty states only), back-button and keyboard handling (PLAT-03, Phase 2), CSV export (DATA-05, v2), the "last backup N days ago" reminder (DATA-06, v2).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DATA-01 | All data local, fully offline incl. airplane-mode cold start | Dexie v1 in WebView IndexedDB; assets bundled in APK (no SW in Capacitor); PWA precache incl. fonts; Playwright offline e2e + human airplane-mode check (sections Architecture Patterns 6, 7; Human/Device checklist) |
| DATA-02 | Export all data to versioned JSON (Android: file system / share sheet) | Export format v1, `buildExport` in one read tx, Filesystem(Cache)+Share on Android, `<a download>` on web (Pattern 2, FileExport port) |
| DATA-03 | Import JSON replacing data: validate first, one transaction, migrate older versions | Pipeline: size cap -> parse -> version gate -> migrate chain -> Zod -> summary -> snapshot -> single `rw` transaction; `meta` device-local rows preserved (Pattern 2, Pitfalls 4, 5) |
| DATA-04 | Android rolling backup file to device storage | Custom `BackupFolder` Capacitor plugin (SAF tree URI, persisted permission, DocumentFile write/list/delete) + debounced scheduler + 14-file prune (Pattern 3). Existing plugin evaluated and rejected |
| PLAT-01 | Signed APK sideloaded from GitHub Releases; updates install over previous | Release keystore outside repo, fail-hard signing config, versionCode injection, cert-fingerprint guard, build script, install-over-update spike (Pattern 4, 5) |
| PLAT-02 | Same codebase installable as PWA | vite-plugin-pwa 2.0.0 `registerType: 'prompt'`, manifest, hash routing, GitHub Pages base path, dual build target (Pattern 6) |
| PLAT-04 | No motivational copy; copy check fails build | Central copy catalog + vitest copy-lint (`!`, emoji, banned words) over catalog, JSX, attributes, HTML/manifest/strings.xml; wired into `build` (Pattern 8) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Directives extracted from `/Users/jop/Documents/Projects/jophj/training/.claude/CLAUDE.md` and the user's global `~/.claude/CLAUDE.md`. Treat as locked.

- Platform: web + Android from one codebase; offline must work fully; one-handed, thumb-reachable; local-only storage with export/import; kg only; no motivational copy anywhere in UI.
- Stack is fixed: TypeScript 7.0.2 (type-check only), React 19.3.1, Vite 8.4.1, `@vitejs/plugin-react` 6.3.1, Dexie 4.4.7 + dexie-react-hooks 4.4.0, vite-plugin-pwa 2.0.0 + workbox-window 7.4.1, Capacitor 9.0.0 (fallback `@capacitor/*@8`), Zod 4.6.7, wouter 3.13.0 with hash routing, Biome 2.6.10 (NOT ESLint/typescript-eslint), Vitest 5.1.2 + fake-indexeddb 6.2.8, Playwright 1.65.2, `@fontsource-variable/*` self-hosted.
- Never: Google Fonts/CDN assets; `localStorage` for workout data (trivial UI prefs only); SQLite WASM/OPFS/PGlite; a service worker inside the Capacitor app (guard with `Capacitor.isNativePlatform()`); `registerType: 'autoUpdate'` silent reload; component libraries (MUI/Mantine/shadcn); chart libraries; changing `androidScheme`/origin/`appId` after first install; `@capacitor/ios`; the word "RPE".
- Keep `android:allowBackup="true"` (do NOT copy Jellybeam's `false`); pin `androidScheme: 'https'` and `appId` now; plain CSS (CSS Modules + custom properties).
- Jellybeam is a release-hygiene reference only (local script, gitignored `keystore.properties`, signed APK as GitHub Release asset). Its fallback to the debug keystore when `keystore.properties` is absent must NOT be copied (see Pitfall 1).
- Signing-key storage follows D-14 (approach in Pattern 4); older project docs that name a different storage location are superseded.
- Global: never add `Co-Authored-By`/Claude attribution to commits; macOS = BSD tools (`sed -i ''`), quote variables for zsh; port 4410 is often taken by another project's Vite server, so use `127.0.0.1` and an explicit non-4410 port for preview/e2e; never hardcode or invent secret values.
- GSD workflow: file edits go through a GSD command; no direct repo edits outside a GSD workflow.
- Config: `workflow.nyquist_validation` is `false` (Validation Architecture section intentionally omitted); `security_enforcement` is `true`, `security_asvs_level` 1.

## Summary

Phase 1 is a tracer-bullet phase: scaffold the Vite/React/TS project, open a real Dexie v1 database, show a three-tab dark shell with a Settings page, and push a release-signed Capacitor 9 APK to the phone as early as possible. The costly-to-change items (schema v1 field shapes, `appId`, origin scheme, signing key, export `formatVersion`) are all decided here, so the plan should get the signed APK onto the phone and verify install-over-update before adding the export/import and backup code. The npm toolchain was verified live today: every version in STACK.md still matches the registry, and Capacitor 9.0.0 packages (`core`, `cli`, `android`, `filesystem`, `share`, `app`, `local-notifications`, `haptics`) all exist at 9.x with `>=9` peers.

The one genuine research decision (D-01) resolves to a **small custom Capacitor plugin** inside the app module. The only candidate, `@capawesome/capacitor-file-picker` 8.1.1, has `pickDirectory()` on Android, but its source launches `ACTION_OPEN_DOCUMENT_TREE` without ever calling `takePersistableUriPermission`, returns a `path` through `getPathFromUri`, and offers no way to write, list or delete inside the picked tree. A ~120-line Java `BackupFolder` plugin (pick, take persistable permission, status, write, list, delete, release) using `androidx.documentfile` 1.1.0 is the smaller and more reliable path. It lives in `android/app/src/main/java/...`, is registered in `MainActivity` before `super.onCreate()`, and avoids any plugin-vs-Capacitor-9 compatibility risk. It must be verified on a physical phone and in a release (R8-minified) build.

The release-key approach for D-14: keystore and `keystore.properties` live in `~/.training-signing/` (outside the repo, mode 700), the Gradle `release` signing config fails the build when they are missing (no debug fallback), the public certificate SHA-256 is committed and the build script checks the built APK against it, and the key is backed up as an encrypted disk image on two offline media with a tested restore. Losing the key means no future APK can install over the existing app: the user would have to uninstall (which deletes the WebView IndexedDB) and restore from an export or the rolling backup file.

**Primary recommendation:** Build the walking skeleton first (scaffold + Dexie v1 `settings`/`meta` read/write shown in Settings + three-tab shell + release-signed APK installed on the phone), then layer export/import (pure domain + Zod + one-transaction replace), then the custom SAF `BackupFolder` plugin with a debounced scheduler. Run the device spikes against a separate `.spike` application id so they never touch the real app identity or data.

## Architectural Responsibility Map

This is a client-only app (no backend). "Tiers" here are the layers in `.planning/research/ARCHITECTURE.md`.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Schema v1, versioned upgrades, `versionchange`/`blocked` handling | Storage (Dexie, `src/db`) | Boot (`main.tsx`) | One place owns table shapes and migrations |
| Export serialization, import validation, format migrations, prune selection | Domain (pure TS, `src/domain/backup`) | — | Pure, table-tested, no DB/Capacitor imports |
| One-transaction replace-all, counts, active-session guard | Command layer (`src/app/commands`) | Storage | Mutations are explicit transactions |
| File delivery (Android share sheet, web download, file read) | Platform port `FileExport` | UI Settings | The only web-vs-native difference for export |
| Rolling-backup folder pick/write/list/delete | Native Android (custom plugin) | Platform port `BackupFolder` | SAF is native-only; JS never sees a file path |
| Backup scheduling (dirty flag, debounce, flush on hide, prune) | App layer (`src/app/backup`) | Platform port | Needs clock + port injection for fake-clock tests |
| Persistent-storage request/status, storage estimate | Platform port `PersistStorage` | Settings | WebView behaviour unknown until spiked |
| Installability (manifest, SW, update prompt) | Browser/CDN static (Pages) | UI prompt component | PWA only; SW disabled in the Capacitor build |
| App identity, signing, versionCode | Android Gradle + `capacitor.config.ts` | Build script | Identity is build-time, guarded by a test |
| Copy guard | Build-time test/script | UI copy catalog | Fails the build, owns PLAT-04 |

## Standard Stack

All versions below were re-verified against the npm registry on 2026-12-04 (`npm view`). `[VERIFIED: npm registry]` is applied only where the legitimacy tool also returned a verdict and the package is named in the project's authoritative stack doc; see the Package Legitimacy Audit for the SUS flags.

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react / react-dom | 19.3.1 | UI | Locked by STACK.md |
| vite | 8.4.1 | Dev server + bundler | Locked; `@vitejs/plugin-react` 6.3.1 requires `vite ^8` |
| typescript | 7.0.2 | `tsc --noEmit` only | Locked. Capacitor CLI 9 loads `capacitor.config.ts` through Node's native type stripping when TS lacks `transpileModule` [VERIFIED: @capacitor/cli@9.0.0 `dist/util/node.js:9-30`, quote: "TypeScript 7 dropped the classic compiler API (transpileModule, ModuleKind, etc.) from its default export"]. Node 24 supports this, so `capacitor.config.ts` must use erasable-only syntax (no enums, `import type`) |
| dexie | 4.4.7 | IndexedDB + versioned schema | Locked; same engine in browser and WebView |
| dexie-react-hooks | 4.4.0 | `useLiveQuery` for Settings counts | Locked |
| zod | 4.6.7 | Import validation | Locked; import is the only untrusted input |
| ulid | 3.0.2 | ULID keys (`monotonicFactory`) | Sortable client IDs required by roadmap notes; tiny, official `ulid/javascript` repo. See assumption A3 |
| wouter | 3.13.0 | Hash routing | Locked (hash routing needs no host rewrites and works inside Capacitor) |
| vite-plugin-pwa | 2.0.0 | Manifest + Workbox SW | Locked. Peers: `vite ^8`, `workbox-build ^7.4.1`, `workbox-window ^7.4.1`; engines node `>=20.19.0` [VERIFIED: npm view vite-plugin-pwa@2.0.0] |
| workbox-window / workbox-build | 7.4.1 | Peers of the plugin | Install explicitly (peers) |
| @fontsource-variable/space-grotesk, /inter | 5.3.0 | Self-hosted fonts | Locked. Packages ship `files/<font>-latin-wght-normal.woff2`, so reference only the latin file to keep the precache small [VERIFIED: `npm pack` listing] |
| @capacitor/core, /android | 9.0.0 | Runtime + Android project | Locked |
| @capacitor/cli | 9.0.0 (dev) | `cap add/sync` | `engines.node >=24.0.0` [VERIFIED: npm view] |
| @capacitor/filesystem | 9.0.0 | Write export file to Cache | peer `core >=9.0.0` |
| @capacitor/share | 9.0.2 | Android share sheet | `files` option "Only supported on iOS and Android" [CITED: capacitorjs.com/docs/apis/share] |
| @capacitor/app | 9.0.2 | `App.getInfo()` -> version and build for Settings | `build` = versionCode, `version` = versionName on Android [CITED: capacitorjs.com/docs/apis/app]. Pulled forward from Phase 2 (back button comes later) |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @vite-pwa/assets-generator | 2.0.0 (dev) | PWA icon set | Needs one source icon (open question Q4) |
| @capacitor/assets | 4.0.0 (dev) | Android launcher icon + splash | Same source icon |
| @biomejs/biome | 2.6.10 (dev) | Lint/format; `style/noJsxLiterals` (since 2.2.4, not recommended by default) | Enable as `error` to force text through the copy catalog [CITED: biomejs.dev/linter/rules/no-jsx-literals] |
| vitest | 5.1.2 (dev) | Unit + guard + copy tests | Locked |
| fake-indexeddb | 6.2.8 (dev) | Dexie tests in Node | Locked |
| happy-dom | 21.0.4 (dev) | Component tests without layout | Locked |
| @playwright/test | 1.65.2 (dev) | Offline PWA e2e (Wave 3) | Use `127.0.0.1` and a non-4410 port |
| androidx.documentfile:documentfile | 1.1.0 (Gradle, Google Maven) | `DocumentFile` for the custom plugin | 1.1.0 is the latest stable listed in Google Maven metadata [VERIFIED: dl.google.com maven-metadata.xml] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Custom `BackupFolder` plugin | `@capawesome/capacitor-file-picker` 8.1.1 `pickDirectory()` | Rejected: source launches `ACTION_OPEN_DOCUMENT_TREE` with the persistable flag but "does not call `takePersistableUriPermission`", and no write/list/delete API exists in the plugin README; it also would need a second write plugin anyway. Peer is `core >=8.0.0` (not tested against 9) [VERIFIED: raw GitHub source summary + npm view] |
| Custom plugin | Filesystem `Directory.Documents` | Rejected by D-01: on Android 11+ the app only accesses files it created, and a reinstall loses ownership; not a user-chosen folder [CITED: capacitorjs.com/docs/apis/filesystem] |
| Custom plugin in Java | Kotlin plugin | Java matches Capacitor's documented local-plugin example; Kotlin works with AGP 9 built-in Kotlin but adds toolchain surface |
| `<input type="file">` import | `@capawesome/capacitor-file-picker` `pickFiles` | Plain input first; Android WebView file chooser is assumed to work (A5, verify in spike). Only add the plugin if it misbehaves |
| Hand-rolled ULID | `ulid` package | The package is 69 KB unpacked; hand-rolling needs a correct monotonic counter |

**Installation:**
```bash
# runtime
npm install react react-dom dexie dexie-react-hooks zod ulid wouter \
  @fontsource-variable/space-grotesk @fontsource-variable/inter \
  @capacitor/core @capacitor/android @capacitor/filesystem @capacitor/share @capacitor/app \
  workbox-window
# dev
npm install -D vite @vitejs/plugin-react typescript @biomejs/biome vitest fake-indexeddb happy-dom \
  vite-plugin-pwa workbox-build @vite-pwa/assets-generator @capacitor/cli @capacitor/assets @playwright/test
```
Pin exact versions (no `^`) for Capacitor packages until Capacitor 9 has had a few patch releases. `package.json` `engines.node: ">=24"` and a committed lockfile.

**Fallback if the first `cap sync` / Gradle build fails on Capacitor 9:** `@capacitor/*@8` (dist-tag `latest-8`: core 8.6.3; filesystem 8.1.6, share 8.0.3, app 8.1.2) [VERIFIED: npm dist-tags]. Capacitor 8's own toolchain requirements were not researched (A2). Decide at the first-APK gate, before any custom native code exists.

## Package Legitimacy Audit

`gsd-tools query package-legitimacy check --ecosystem npm ...` ran on 2026-12-04 for 29 packages. None is `SLOP`. All `SUS` verdicts have only reasons `too-new` (a version published in the last days) and/or `unknown-downloads` (the downloads lookup returned nothing), no package has a `postinstall` script, and every one has a real source repo under its official org. I judge these false positives for mainstream packages, but the protocol requires a human gate: **add ONE batched `checkpoint:human-verify` before the first `npm install`** (list below) instead of one per package.

| Package | Registry | Published | Downloads/wk | Source Repo | Verdict | Disposition |
|---------|----------|-----------|--------------|-------------|---------|-------------|
| react, react-dom | npm | 2026-10-14 | 262M / 248M | github.com/react/react | OK | Approved |
| dexie, dexie-react-hooks | npm | 2026-10-19 / 2026-03-18 | 3.6M / 714k | dexie/Dexie.js | OK | Approved |
| zod | npm | 2026-10-12 | 452M | colinhacks/zod | OK | Approved |
| ulid | npm | 2025-11-30 | 17.6M | ulid/javascript | OK | Approved |
| wouter | npm | 2026-09-30 | 2.9M | molefrog/wouter | OK | Approved |
| typescript | npm | 2026-07-08 | 448M | microsoft/TypeScript | OK | Approved |
| vite | npm | 2026-12-02 | 291M | vitejs/vite | SUS (too-new) | Flagged, batched checkpoint |
| @vitejs/plugin-react | npm | 2026-12-02 | 138M | vitejs/vite-plugin-react | SUS (too-new) | Flagged |
| @biomejs/biome | npm | 2026-12-03 | 29M | biomejs/biome | SUS (too-new) | Flagged |
| vitest, @vitest/browser-playwright | npm | 2026-11-25 | 192M / n/a | vitest-dev/vitest | SUS (too-new) | Flagged |
| fake-indexeddb | npm | 2026-11-08 | n/a | dumbmatter/fakeIndexedDB | SUS (too-new, unknown-downloads) | Flagged |
| @playwright/test | npm | 2026-12-01 | n/a | microsoft/playwright | SUS (too-new, unknown-downloads) | Flagged |
| vite-plugin-pwa, workbox-window, @vite-pwa/assets-generator | npm | 2026-10-03 / 2026-05-04 / 2026-09-12 | n/a | vite-pwa/*, googlechrome/workbox | SUS (unknown-downloads) | Flagged |
| @fontsource-variable/space-grotesk, /inter | npm | 2026-07-19 | n/a | fontsource/font-files | SUS (unknown-downloads) | Flagged |
| @capacitor/core, /cli, /android, /filesystem, /share, /app | npm | 2026-11-30 | n/a | ionic-team/capacitor(-plugins) | SUS (too-new, unknown-downloads) | Flagged |
| @capacitor/assets | npm | 2026-10-30 | n/a | ionic-team/capacitor-assets | SUS (unknown-downloads) | Flagged |
| happy-dom | npm | 2026-10-20 | n/a | capricorn86/happy-dom | SUS (unknown-downloads) | Flagged |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** all rows marked SUS above (reasons: too-new / unknown-downloads only). The planner inserts a single `checkpoint:human-verify` (confirm the lockfile resolves only these names from the official orgs) before `npm install`.
**Not recommended, therefore not audited for install:** `@capawesome/capacitor-file-picker` (see Alternatives), `@capacitor-community/keep-awake`, `@capacitor/local-notifications` (Phase 3; spike in a throwaway project only).

## Architecture Patterns

### System Architecture Diagram

```
                         ┌──────────────── Android APK (Capacitor 9, https://localhost, no SW) ───────────────┐
 build-android.sh        │  WebView                                                                            │
  vite build --mode ─────┼─> React shell (Train / Workouts / Stats / Settings)                                 │
  android                │       │ reads                      │ commands                                       │
  cap sync               │       v                            v                                                │
  gradlew assembleRelease│   queries (useLiveQuery)      commands (1 tx each)                                  │
  apksigner verify       │       │                            │                                                │
        │                │       └──────────> Dexie v1 (IndexedDB: data tables + settings + meta) <────────┐   │
        v                │                            │ requestBackup(reason)                              │   │
  GitHub Release (APK)   │   domain/backup: serialize ─┴─> BackupScheduler (dirty flag, debounce,          │   │
        │                │   validate/migrate/Zod          flush on visibilitychange, single-flight)       │   │
        │ sideload       │          │                                   │                                  │   │
        v                │   FileExport port ──> Filesystem(Cache) ──> Share sheet (manual export)         │   │
  Phone: install over    │   BackupFolder port ─> BackupFolder plugin (Java) ─> SAF tree URI ──> user folder│   │
  previous (same key)    └────────────────────────────────────────────────────────────────────────────────────┘
                                                                  training-backup-YYYY-MM-DD.json (x14)

 PWA path: vite build (base=/<repo>/) -> GitHub Pages -> browser install. SW (prompt mode) precaches shell+fonts.
           Export = <a download>; Import = <input type=file>; BackupFolder = unavailable (hidden).
 Import path: pick file -> size cap -> JSON.parse -> version gate -> migrate chain -> Zod -> summary UI -> confirm
              -> snapshot current data -> single rw transaction (clear data tables+settings, bulkAdd) -> requestBackup
```

### Recommended Project Structure
```
capacitor.config.ts            # appId/appName/webDir/server.androidScheme pinned, erasable TS only
android/                       # committed Capacitor project (generated assets gitignored per Capacitor default)
  app/src/main/java/com/jophj/training/{MainActivity,BackupFolderPlugin}.java
release/CERT_SHA256.txt        # PUBLIC signing-cert fingerprint, committed; build script compares
scripts/{build-android.sh,check-copy.test.ts?}  # local build + release procedure
src/
  domain/backup/{types,schema,migrations,serialize,prune}.ts   # pure
  domain/time.ts                                               # localDay/localStamp helpers (pure)
  db/{schema,boot,repos}.ts                                    # Dexie v1, versionchange/blocked
  app/{commands/importBackup.ts,backup/scheduler.ts,queries}   # transactions + scheduler
  platform/{ports,web,capacitor,index}.ts                      # FileExport, BackupFolder, PersistStorage, AppInfo
  ui/{copy.ts,screens/*,components/*,theme/*}                  # copy catalog = single UI-string source
fixtures/{export-v1-sample.json,export-v1-empty.json}          # golden files for tests and device checks
```

### Pattern 1: Walking skeleton (thinnest end-to-end slice)
**What:** scaffold + real Dexie write/read + one real UI interaction + installable signed build.
1. Vite/React/TS/Biome/Vitest scaffold, `.gitignore` (there is none yet; must ignore `node_modules`, `dist`, `android/**/build`, `android/local.properties`, `*.jks`, `keystore.properties`, `.DS_Store`), `npm run check` (biome + tsc + vitest + copy test).
2. `db.version(1)` with all tables; boot writes `meta.firstLaunchAt` once; Settings reads it plus `count()` of sessions/sets/exercises via `useLiveQuery`.
3. Shell: three tabs with empty-state line each, gear -> Settings page (hash routes).
4. Capacitor Android project, identity pinned, release-signed APK built by script, **installed on the phone by the human**.
This slice proves: build chain, signing, install, IndexedDB in the WebView, and (after a second build with a higher versionCode) install-over-update with `meta.firstLaunchAt` unchanged. Everything else in the phase layers on it.

### Pattern 2: Export format and import pipeline
**What:** one nested JSON document, validated before any write, replaced in one transaction.
Format (extends ARCHITECTURE.md sketch; values from CONTEXT D-07 and ROADMAP Phase 1 notes):
```jsonc
{ "app": "training", "formatVersion": 1, "exportedAt": 1764842000000, "appVersion": "0.1.0",
  "datasetVersion": null, "timezone": "Europe/London",
  "settings": { /* known keys only */ },
  "exercises": [ /* custom + archived rows in full; bundled referenced by id from sets/sessions */ ],
  "templates": [], "sessions": [ /* each with sessionExercises[] and sets[] nested */ ], "bodyweights": [] }
```
File names (verbatim from CONTEXT): `training-export-YYYY-MM-DD-HHmm.json` (local time, D-07 at CONTEXT.md:27) and `training-backup-YYYY-MM-DD.json` (D-04 at CONTEXT.md:23).

Pipeline (pure until the last step):
```ts
// Source: composed from ARCHITECTURE.md "Export / Import" + Dexie transaction semantics (A6: prove with the rollback test)
export type ImportRejection = 'too_large' | 'not_json' | 'wrong_app' | 'too_new' | 'invalid';
const MAX_BYTES = 50 * 1024 * 1024;               // reject before reading
export function parseBackup(text: string): Result<BackupV1, ImportRejection> {
  const raw = safeJsonParse(text);                // not_json
  if (raw?.app !== 'training') return err('wrong_app');
  if (!Number.isInteger(raw.formatVersion) || raw.formatVersion < 1) return err('invalid');
  if (raw.formatVersion > CURRENT_FORMAT_VERSION) return err('too_new'); // current data untouched
  const migrated = migrateToCurrent(raw);         // chain migrate_1_to_2 ... (pure)
  const parsed = BackupSchema.safeParse(migrated);// Zod 4, .strict() objects
  return parsed.success ? ok(parsed.data) : err('invalid');
}
// replace: ALL data tables + settings, but NOT device-local meta rows
await db.transaction('rw', [db.exercises, db.templates, db.sessions, db.sessionExercises, db.sets, db.bodyweights, db.settings], async () => {
  await Promise.all(tables.map(t => t.clear()));
  await db.exercises.bulkAdd(...); /* ... */
});  // no awaits on non-Dexie promises inside the callback
```
Rules: the active-session guard (D-09) is checked in the command before the snapshot; a `tooNew`/`invalid` result never touches the DB; `meta` holds device-local state (`backupFolderUri`, `lastBackupAt`, `backupDirtySince`, `firstLaunchAt`) that is neither exported nor cleared by import. Phase 1 import must not reject bundled-exercise ids it cannot resolve (the dataset arrives in Phase 2): only require that an `exerciseId` is a custom id in the file or has the `bundled:` prefix.

### Pattern 3: Rolling backup via custom `BackupFolder` plugin (resolves D-01)
**JS contract (platform port):**
```ts
export interface BackupFolderPort {
  isSupported(): boolean;                                   // false on web
  pick(): Promise<{ uri: string; name: string } | null>;    // null = user cancelled
  status(uri: string): Promise<'ok' | 'unavailable'>;       // persisted permission still held AND folder exists
  write(uri: string, fileName: string, text: string): Promise<{ bytes: number }>;
  list(uri: string): Promise<{ name: string; size: number; lastModified: number }[]>;
  remove(uri: string, fileName: string): Promise<void>;
  release(uri: string): Promise<void>;                      // on Change: release the old persisted grant
}
```
**Native skeleton (Java, app module).** Structure per Capacitor's documented local-plugin and `@ActivityCallback` patterns [CITED: capacitorjs.com/docs/android/custom-code, /docs/plugins/android]; method bodies are my composition and need device verification (A4):
```java
@CapacitorPlugin(name = "BackupFolder")
public class BackupFolderPlugin extends Plugin {
  @PluginMethod public void pick(PluginCall call) {
    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
             | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
    startActivityForResult(call, i, "pickResult");
  }
  @ActivityCallback private void pickResult(PluginCall call, ActivityResult r) {
    if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null) { /* resolve {cancelled:true} */ return; }
    Uri uri = r.getData().getData();
    int take = r.getData().getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
    getContext().getContentResolver().takePersistableUriPermission(uri, take);   // the step the file-picker plugin omits
    /* resolve { uri: uri.toString(), name: DocumentFile.fromTreeUri(getContext(), uri).getName() } */
  }
  // write: DocumentFile dir = DocumentFile.fromTreeUri(ctx, Uri.parse(u)); f = dir.findFile(name) or dir.createFile("application/json", name);
  //        try (OutputStream os = ctx.getContentResolver().openOutputStream(f.getUri(), "wt")) { os.write(bytes); }  // "wt" truncates
  // status: ContentResolver.getPersistedUriPermissions() contains uri with isWritePermission() AND DocumentFile.fromTreeUri(...).exists()
  // list/remove: dir.listFiles() filtered by name; f.delete()
}
// MainActivity.onCreate: registerPlugin(BackupFolderPlugin.class); super.onCreate(savedInstanceState);
// app/build.gradle: implementation "androidx.documentfile:documentfile:1.1.0"
```
Facts the design rests on: SAF files "remain on the device after your app is uninstalled" [CITED: developer.android.com/training/data-storage/shared/documents-files]; the permission grant otherwise "lasts until the user's device restarts", so `takePersistableUriPermission` is mandatory; access is lost "if the associated document is moved or deleted" [same page]; on Android 11+ `ACTION_OPEN_DOCUMENT_TREE` cannot select the internal-storage root, reliable SD roots or the `Download` directory [same page], so the picker will make the user choose a subfolder (neutral hint copy needed); iterating a large directory is slow [same page]; `DocumentFile.canWrite()` is not proof of editability (it is true for delete OR write support) so a failed write, not `canWrite()`, is the truth [same page].

**Scheduler (pure + injected clock/port, fake-clock tested):** `request(reason)` sets `meta.backupDirtySince` (persisted, so a kill before the flush is recovered at next start), debounces (suggest 3 s), single-flight, flushes on `visibilitychange === 'hidden'` and at boot if dirty. Flush = read all tables in one read transaction -> `serialize` -> `port.write(today's name)` -> `list` -> prune oldest names matching `^training-backup-\d{4}-\d{2}-\d{2}\.json$` beyond 14 -> `meta.lastBackupAt`. A failed write keeps the dirty flag and records a neutral error (never throws into the UI). `status()` runs at boot and when Settings opens; `unavailable` clears `meta.backupFolderUri` so Settings shows "off" with a Choose button (D-02).

**Phase 1 triggers that actually exist:** import success, folder just chosen (write one backup immediately), and a Settings "back up now"-equivalent is NOT in D-12. Because Phase 1 has no data-changing features other than import, success criterion 4 is verified via import (see Open Question Q2).

### Pattern 4: Signing key storage and release procedure (resolves D-14)
**Layout (outside the repo):**
```
~/.training-signing/            (chmod 700)
  training-release.jks          (chmod 600, PKCS12)
  keystore.properties           (chmod 600): storePassword / keyPassword / keyAlias / storeFile=<absolute path>
```
`keystore.properties` format and the "load before `android {}`" pattern come from Android's documented approach [CITED: developer.android.com/studio/publish/app-signing "Remove signing information from your build files"]; the docs also allow another location. The Gradle file reads the path from `TRAINING_KEYSTORE_PROPERTIES` with that default.

**Gradle (Groovy, matches the Capacitor 9 template which uses Groovy `app/build.gradle`):**
```groovy
def ksFile = new File(System.getenv('TRAINING_KEYSTORE_PROPERTIES') ?: "${System.getProperty('user.home')}/.training-signing/keystore.properties")
def ks = new Properties(); if (ksFile.exists()) ks.load(new FileInputStream(ksFile))
android {
  defaultConfig { versionName (project.findProperty('versionName') ?: '0.0.0'); versionCode ((project.findProperty('versionCode') ?: '1') as int) }
  signingConfigs { release { if (ks['storeFile']) { storeFile file(ks['storeFile']); storePassword ks['storePassword']; keyAlias ks['keyAlias']; keyPassword ks['keyPassword'] } } }
  buildTypes { release { signingConfig signingConfigs.release } }
}
gradle.taskGraph.whenReady { g -> if (g.allTasks.any { it.name.contains('Release') } && !ks['storeFile']) throw new GradleException('Release signing config missing; refusing to fall back to the debug key') }
```
(Composition of the documented pattern; A7.) **Do not copy Jellybeam's fallback to the debug keystore**: a debug-signed APK installed first forces an uninstall to ever install the release one, and uninstalling deletes the WebView IndexedDB (PITFALLS #14).

**Creation (HUMAN ACTION, never automated, never by an agent):** `keytool -genkeypair -v -keystore ~/.training-signing/training-release.jks -storetype PKCS12 -alias training -keyalg RSA -keysize 4096 -validity 10950 -dname "CN=Training"`; let `keytool` prompt for the password (do not pass it on the command line, which lands in shell history). Validity: Android recommends "25 years or more" [CITED: developer.android.com/studio/publish/app-signing "Signing considerations"]; 30 years (10950 days) clears that. Use the same password for store and key (PKCS12) as the docs' guidance on matching passwords [CITED, same page, "should be the same as your keystore password"].

**Backup (HUMAN ACTION):** (1) create an encrypted disk image on macOS containing the `.jks`, `keystore.properties` and a copy of `CERT_SHA256.txt` (e.g. `hdiutil create ... -encryption AES-256`; flags are an assumption, check `man hdiutil`, A8); (2) copy the `.dmg` to two independent offline media (for example two USB drives kept in different places); (3) write the image passphrase on paper kept separately from the media; (4) **restore drill**: mount the copy and run `keytool -list -keystore <copy>` to prove it opens; (5) do not rely on a single synced cloud copy. State in the release doc: the keystore is irreplaceable, because "the system allows the update if the certificates match" and otherwise the user "installs the new version as a completely new app" [CITED: developer.android.com/studio/publish/app-signing "Signing considerations"]. Losing the key = future APKs cannot install over the existing app; the only path is uninstall (deletes IndexedDB), reinstall under the new key, import the newest export or rolling backup.

**Public fingerprint guard:** commit `release/CERT_SHA256.txt` (a certificate fingerprint is public by design, "intended to be shared" [CITED: same page]). `build-android.sh` runs `apksigner verify --print-certs` on the built APK and aborts if the SHA-256 differs. `apksigner` is present locally in build-tools 35.0.0 [VERIFIED: ls]. This catches a debug-signed or wrong-key APK before it reaches a GitHub Release.

**Version numbers:** `versionName` = `package.json` version; `versionCode = MAJOR*10000 + MINOR*100 + PATCH` computed by the script and passed as `-PversionCode`; the script refuses to build when the new code is not greater than the last git tag's code. Android refuses installs with a lower versionCode, so this monotonic rule protects update installs. `App.getInfo()` returns `version` (versionName) and `build` (versionCode) for Settings (D-12).

**Release procedure (script + human):** `scripts/build-android.sh` (BSD/zsh-safe): require JDK 21 and `ANDROID_HOME`; `npm ci`; `npm run check`; `vite build --mode android`; `npx cap sync android`; `./gradlew assembleRelease -PversionName=... -PversionCode=...`; fingerprint check; copy to `dist-release/training-<version>.apk` + `.sha256`. Publishing (`gh release create vX.Y.Z dist-release/...`) is a **human step** (needs the user's `gh` authentication). On the phone: download the APK from the release page in the browser, allow "install unknown apps" for that browser/Files app, install. Updates: same procedure, install over the previous version.

### Pattern 5: Identity pin and guard test
`capacitor.config.ts` (erasable TS, `import type { CapacitorConfig }`):
```ts
import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'com.jophj.training', appName: 'Training', webDir: 'dist',
  server: { androidScheme: 'https' },   // default is already 'https' [CITED: capacitorjs.com/docs/config]; pin explicitly anyway
  android: { backgroundColor: '#0E0F11' },
};
export default config;
```
Guard test (`vitest`, runs in `npm run check`): import the config and assert `appId === 'com.jophj.training'`, `appName === 'Training'`, `server.androidScheme === 'https'`, `server.hostname` unset or `'localhost'`; read `android/app/build.gradle` and assert `applicationId "com.jophj.training"` and that `namespace` is unchanged; if the generated `android/app/src/main/assets/capacitor.config.json` exists, assert the same values. Add a comment in the config naming the one-way consequence. Capacitor's own default `server.hostname` is `localhost` and the docs say to keep it [CITED: capacitorjs.com/docs/config].

### Pattern 6: One codebase, two builds (PWA vs APK)
- `vite build` (PWA): `base` from `PWA_BASE` env (for example `/<repo>/` on Pages, unknown until the repo exists), `VitePWA({ registerType: 'prompt', manifest: {...}, workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'], navigateFallback: 'index.html', cleanupOutdatedCaches: true } })`. Manifest: `name`/`short_name` "Training", `display: 'standalone'`, `background_color`/`theme_color` `#0E0F11` (must match the `<meta name="theme-color">`), 192 and 512 icons plus a separate maskable 512 [CITED: vite-pwa-org.netlify.app/guide/pwa-minimal-requirements]. Option names `globPatterns`/`navigateFallback`/`cleanupOutdatedCaches` are Workbox generateSW options from my knowledge (A9).
- `vite build --mode android`: `base: '/'`, `VitePWA({ disable: true })`. `disable: boolean` ("Disable service worker registration and generation on `build`") exists in the 2.0.0 typings [VERIFIED: vite-plugin-pwa@2.0.0 `dist/index.d.ts:392-396`]. Additionally gate registration behind a build-time `__PWA_ENABLED__` define and a dynamic `import('virtual:pwa-register/react')` so the Android bundle contains no reference to the virtual module (A10), plus the `Capacitor.isNativePlatform()` guard from CLAUDE.md.
- Update flow: `useRegisterSW` from `virtual:pwa-register/react` returns `needRefresh`/`offlineReady` state and `updateServiceWorker(reload)`; show a neutral "Update available / Reload" prompt only (no auto reload). Hook options are not reactive [CITED: vite-pwa-org.netlify.app/frameworks/react]. Add `"types": ["vite-plugin-pwa/react"]` to tsconfig.
- Routing: wouter hash location (`useHashLocation`; import path `wouter/use-hash-location` is from my recollection, verify at install, A11).
- Fonts: define `@font-face` against only `@fontsource-variable/inter/files/inter-latin-wght-normal.woff2` and the Space Grotesk latin file; precache `woff2`. Kg, "×" and "·" are Latin.
- GitHub Pages deploy: default recommendation is a single minimal workflow (`actions/upload-pages-artifact` + `actions/deploy-pages@v4`, permissions `pages: write` and `id-token: write`, environment `github-pages` [CITED: github.com/actions/deploy-pages README]) that builds the PWA only. CONTEXT says "no CI in Phase 1" for the APK build; a Pages-only workflow is the lowest-friction deploy but is still CI, so it is flagged as Open Question Q3. GitHub Free allows Pages only for public repositories, and an unauthenticated phone download of release assets also needs a public repo [CITED: docs.github.com plans/pages via web search; weaker source, see A12].

### Pattern 7: Dexie boot and storage status
```ts
// Source: Dexie docs, versionchange default closes the DB; blocked fires when another tab holds a connection [CITED: dexie.org/docs/Dexie/Dexie.on.versionchange, /Dexie.on.blocked]
db.on('versionchange', () => { db.close(); location.reload(); return false; });
db.on('blocked', () => setStatus('blocked'));      // neutral notice: close other tabs
```
Boot order: open DB -> (upgrade runs) -> write `meta.firstLaunchAt` if absent -> `navigator.storage.persist()` (best-effort; Chromium decides without a prompt, WebView support unknown, spike S2) -> choose platform adapters -> reconcile backup folder status -> render. Never edit a shipped `db.version(n)` block; keep every block; add `fixtures/` golden exports and a migration test harness now even though only v1 exists.

### Pattern 8: Copy guard (PLAT-04)
1. All user-visible strings live in `src/ui/copy.ts` (const object; leaves are strings or functions of counts/dates).
2. A Vitest test walks the catalog (calls function leaves with sample args `0, 1, 2, 'x'`) and fails on: `!`; any `/\p{Extended_Pictographic}/u`; a banned-word list (case-insensitive: streak, badge, congrat, great, awesome, amazing, nice, crush, beast, keep it up, you got this, proud, milestone, achievement, unlock, level up).
3. Biome `style/noJsxLiterals` as `error` (default options flag JSX text children) forces text into the catalog; a second test greps `src/**/*.tsx` for string literals in `aria-label|title|alt|placeholder|label` attributes; a third scans `index.html` (`<title>`), the manifest `name/short_name/description`, and `android/app/src/main/res/values/strings.xml`. `noJsxLiterals` with `noStrings: true` would also flag `className="..."`, so do not enable it.
4. `npm run build` runs the copy test first (`"build": "vitest run copy && vite build"` or a dedicated script), and `build-android.sh` and the Pages workflow call `npm run check`. The check fails the build as success criterion 5 requires.

### Pattern 9: Schema v1 (fixed now; field shapes are the costly part, indexes can be added later)
Dexie stores (from SUMMARY.md line 42, "Proposed Dexie v1"): `exercises 'id, nameKey, primaryMuscle, source, archivedAt'`; `templates 'id, updatedAt'`; `sessions 'id, status, startedAt, localDate, [labelKey+startedAt], sourceTemplateId'`; `sessionExercises 'id, sessionId, exerciseId'`; `sets 'id, sessionId, sessionExerciseId, [exerciseId+loggedAt]'`; `bodyweights 'id, measuredAt'`; `settings 'key'`; `meta 'key'`.
Correction to apply: IndexedDB cannot index `null`/boolean values (A13), so an `archivedAt: null` row is simply absent from that index. Prefer leaving `archivedAt` unindexed (or absent when not archived) and filtering the ~1k exercises in memory.
Field decisions from the ROADMAP Phase 1 notes (verbatim list: "ULID keys, integer units (centi-kg, half-RIR), frozen `localDate` + timezone, set `kind`, `labelKey`, `baseSlots`, `loadType` (including assisted), `archivedAt`, dataset `sourceId`/`datasetVersion`, export `formatVersion`. No "prefilled RIR" flag"):
```ts
type LoadType = 'external' | 'bodyweight' | 'assisted';        // EXER-05 assisted math is v2; the value must exist now
type SetKind = 'normal' | 'warmup' | 'drop';                   // LOG-03; failure is RIR 0, not a kind
interface SetEntry { id: string /*ULID*/; sessionId: string; sessionExerciseId: string; exerciseId: string; // exerciseId denormalized
  index: number; weightCentikg: number /*2.5 kg = 250*/; reps: number; rirHalves: number /*0..10*/; kind: SetKind; loggedAt: number /*epoch ms*/ }
interface Session { id: string; label: string; labelKey: string; status: 'active'|'finished'; startedAt: number; endedAt: number|null;
  localDate: string /*YYYY-MM-DD frozen at start*/; timezone: string /*IANA, frozen*/; sourceTemplateId: string|null; baseSlots: {slotId:string;exerciseId:string}[]|null; baseTemplateUpdatedAt: number|null }
interface Exercise { id: string; name: string; nameKey: string; equipment: string|null; primaryMuscle: string; loadType: LoadType;
  source: 'bundled'|'custom'; sourceId: string|null; datasetVersion: number|null; archivedAt: number|null }
```
IDs: ULID for every user-created entity. Bundled exercises keep deterministic ids (`bundled:<sourceId>`, as in ARCHITECTURE.md) so seeding is an idempotent upsert; this is a small reading of "ULID keys" and is flagged as A14. Export carries these exact fields; the Zod schema is the contract and must be unit-tested against `fixtures/export-v1-sample.json`.

### Anti-Patterns to Avoid
- **Blob download for Android export:** use Filesystem(Cache) + Share (D-06).
- **Passing a Capacitor Filesystem path to the picked SAF tree:** Filesystem cannot write there; only the custom plugin does.
- **Wiping `meta` on import:** it holds the backup-folder URI and dirty flag.
- **Falling back to the debug keystore:** see Pattern 4.
- **Testing only a debug build:** R8 is on for release by default in the Capacitor 9 template (`minifyEnabled true`) and failures appear only in release [CITED: capacitorjs.com/docs/next/updating/9-0], so the custom plugin must be exercised in the release-signed APK.
- **Per-set backup triggers** (violates D-03).
- **Registering the service worker in the Capacitor build.**

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Import validation | Manual `typeof` checks | Zod 4 `.strict()` schema | Untrusted input; one schema doubles as the format spec |
| Client IDs | Custom ID/counter | `ulid` `monotonicFactory` | Sortable, collision-safe, monotonic within a millisecond |
| IndexedDB access/migrations | Raw IDB wrappers | Dexie versioned `stores()/upgrade()` | Atomic versionchange upgrade, live queries |
| Service worker + manifest | Hand-written SW | vite-plugin-pwa (Workbox) | Precache manifests, cleanup, update lifecycle |
| Share sheet / file write | Native intents for export | `@capacitor/filesystem` + `@capacitor/share` | Documented, FileProvider cache path configured by the template |
| APK signature check | Parsing the APK | `apksigner verify --print-certs` | Official tool, already installed |
| Version display | Build-time string hacks on native | `App.getInfo()` (native) / `define` (web) | Reads real versionName/versionCode |
| SAF write | A generic JS file plugin | The small custom plugin (this one is the exception: nothing existing fits) | See D-01 resolution |

**Key insight:** the only custom code worth writing is the pure backup domain (format, migrations, prune selection, scheduler logic) and the ~120-line SAF plugin. Everything else is configuration of standard tools.

## Runtime State Inventory

Not applicable. This is a greenfield phase (no rename/refactor/migration of existing runtime state). The only state that will exist before real data is the empty Dexie v1 and the `meta` rows; both are created by the phase itself.

## Common Pitfalls

### Pitfall 1: Debug-signed APK reaches the phone first
**What goes wrong:** install-over-update later fails with a signature mismatch; the only fix is uninstall, which deletes the WebView IndexedDB.
**Why:** early loops use the debug key; Jellybeam-style scripts fall back to it silently.
**How to avoid:** release signing config fails hard; the fingerprint guard compares the APK to `release/CERT_SHA256.txt`; never sideload a debug build on the real app id (spikes use `.spike`).
**Warning signs:** `INSTALL_FAILED_UPDATE_INCOMPATIBLE`, a signing report showing `debug.keystore`.

### Pitfall 2: SAF permission not persisted (or silently lost)
**What goes wrong:** backup works until the phone reboots, then every write fails.
**Why:** a plain tree grant "lasts until the user's device restarts" [CITED]; the existing file-picker plugin never takes the persistable permission.
**How to avoid:** `takePersistableUriPermission` in the plugin, `status()` at boot and when Settings opens, release the old grant on Change. Spike S4 must include a reboot.
**Warning signs:** `SecurityException` on write after reboot.

### Pitfall 3: Overwrite leaves stale bytes
**What goes wrong:** the second backup of the day is shorter than the first and the file ends with trailing old JSON, which fails to parse on import.
**Why:** opening the stream in mode `"w"` does not guarantee truncation on newer Android (A15); Android's own sample uses `"w"`.
**How to avoid:** open with `"wt"`; after writing, compare `DocumentFile.length()` with the byte count; test write-long-then-short on the device.

### Pitfall 4: Import clears device-local state or half-applies
**What goes wrong:** the backup folder setting vanishes after an import, or a failure mid-import leaves partial data.
**How to avoid:** replace only data tables + settings; run validation fully before the transaction; a unit test injects a failure inside the transaction and asserts the previous rows are intact (A6).

### Pitfall 5: Pre-import snapshot not reachable by the user
**What goes wrong:** D-08's fallback snapshot in app-private storage (when no backup folder is set) cannot be browsed by the system picker, so "restore the snapshot" is impossible without an in-app control.
**How to avoid:** store it under a name that never matches the 14-file prune pattern (for example `training-pre-import-YYYY-MM-DD-HHmmss.json`), keep the newest few, and offer a minimal Settings row to share/export the last snapshot (copy to Cache -> Share). Open Question Q1.

### Pitfall 6: Folder choice that Android rejects or that is huge
**What goes wrong:** the user picks `Download` or the storage root and the picker refuses; or picks a folder with thousands of files and listing is slow.
**How to avoid:** neutral hint text recommending a dedicated empty folder; only files matching the backup pattern are ever touched (D-04).

### Pitfall 7: Service worker and DB version skew; update prompt reloads mid-use
**How to avoid:** `registerType: 'prompt'`; `versionchange` handler; never edit shipped schema blocks. Phase 1 has no active session, but build the habit.

### Pitfall 8: Capacitor 9 toolchain surprises
**What goes wrong:** the first Gradle build fails (AGP 9.4.1, Gradle 9.8.2, compileSdk 37, JDK).
**How to avoid:** do the first APK build on day one of the phase (the gate for the 8.x fallback); use JDK 21; install `platforms;android-37` and matching build-tools; remove deprecated `gradle.properties` flags the migration guide lists; keep `EdgeToEdge.enable(this)` after `super.onCreate` in `MainActivity`; note System Bars `insetsHandling` now defaults to `'native'` and CSS `--safe-area-inset-*` variables are no longer injected [CITED: capacitorjs.com/docs/next/updating/9-0].

### Pitfall 9: `persist()` taken as a guarantee
**What goes wrong:** Settings says "persisted" and the user skips exports.
**How to avoid:** show the value neutrally; treat export + rolling backup as the real durability; WebView behaviour is unverified (spike S2).

### Pitfall 10: Seeded test data leaking into the real app
**What goes wrong:** the install-over-update check needs imported data, so sample data ends up as real history.
**How to avoid:** use `fixtures/export-v1-sample.json` for the check, then import `fixtures/export-v1-empty.json` to clear before real use (no sample data is ever bundled in the app, D-11).

## Code Examples

### Manual export on Android
```ts
// Source: Filesystem returns a uri from writeFile; Share files option; "only allow to share files from caches folder" [CITED: capacitorjs.com/docs/apis/filesystem, /docs/apis/share]
const { uri } = await Filesystem.writeFile({ path: fileName, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
await Share.share({ files: [uri], dialogTitle: copy.export.shareTitle });
```
### Web export / import
```ts
const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
Object.assign(document.createElement('a'), { href: url, download: fileName }).click(); URL.revokeObjectURL(url);
// import: <input type="file" accept="application/json,.json"> then if (file.size > MAX_BYTES) reject; await file.text()
```
### Filename helpers (local time, pure)
```ts
const p = (n: number) => String(n).padStart(2, '0');
export const exportName = (d: Date) => `training-export-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
export const backupName = (d: Date) => `training-backup-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}.json`;
export const BACKUP_RE = /^training-backup-\d{4}-\d{2}-\d{2}\.json$/;
export const toPrune = (names: string[], keep = 14) => names.filter(n => BACKUP_RE.test(n)).sort().reverse().slice(keep);
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `capacitor.config.ts` loaded via `ts.transpileModule` | Node native type stripping when TS 7 lacks the classic API | Capacitor CLI 9 | Config must be erasable TS; Node >= 24 required anyway |
| System Bars `insetsHandling: 'css'` | `'native'` default on Android | Capacitor 9 | No `--safe-area-inset-*` variables; use native insets or `env()` |
| Splash fade 200 ms | `launchFadeOutDuration` 0 | Capacitor 9 | Set explicitly if a fade is wanted |
| Standalone `kotlin-android` plugin | AGP 9 built-in Kotlin | AGP 9 | Remove old Kotlin plugin lines if Kotlin is ever added |
| `proguard-android.txt` | `proguard-android-optimize.txt`, R8 on in release | Capacitor 9 template | Test the release build |

**Deprecated/outdated:** the `capawesome-team/capacitor-file-picker` standalone repo is archived; the plugin lives in `capawesome-team/capacitor-plugins` (README of the old repo says deprecated) [CITED: github.com/capawesome-team/capacitor-file-picker via WebFetch].

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `keytool`, `hdiutil` flags and macOS encrypted-image workflow work as written | Pattern 4 | Backup step needs adjusting; low risk, human-run |
| A2 | Capacitor 8.x toolchain requirements (Node/AGP/SDK) were not researched | Standard Stack fallback | Fallback may need extra toolchain work |
| A3 | `ulid` 3.0.2 `monotonicFactory` works under Vite 8/ESM and `crypto.getRandomValues` in the WebView | Standard Stack | Swap to a 20-line hand-rolled generator |
| A4 | Java plugin method bodies (SAF write/list/status) compile and behave as sketched; plugin methods run off the main thread | Pattern 3 | Needs device iteration; mitigated by spike S4 |
| A5 | `<input type="file">` opens the system chooser in the Capacitor Android WebView | Pattern 2/Alternatives | Fall back to `@capawesome/capacitor-file-picker` `pickFiles` |
| A6 | Dexie `rw` transaction rolls back all writes when the callback throws | Pattern 2, Pitfall 4 | Mandatory rollback unit test would expose it |
| A7 | The Groovy signing snippet is correct on AGP 9.4.1 / Gradle 9.8.2 | Pattern 4 | Fix at first release build |
| A8 | `hdiutil create -encryption AES-256` syntax | Pattern 4 | Human adjusts |
| A9 | Workbox `globPatterns`, `navigateFallback`, `cleanupOutdatedCaches` options pass through `workbox:` in vite-plugin-pwa 2.0 | Pattern 6 | PWA offline e2e would fail visibly |
| A10 | `virtual:pwa-register*` imports resolve or no-op when `disable: true`; the dynamic-import + define gate avoids the question | Pattern 6 | Android build error at bundle time; trivial to fix |
| A11 | wouter hash hook import path is `wouter/use-hash-location` | Pattern 6 | Compile error, trivial |
| A12 | GitHub Pages needs a public repo on the Free plan; unauthenticated release download needs public repo (docs only partially confirmed) | Pattern 6 | Hosting/download plan changes if repo is private |
| A13 | IndexedDB cannot index `null`/boolean values | Pattern 9 | Wrong index choice; cheap to correct |
| A14 | Bundled exercises use deterministic `bundled:<sourceId>` ids while user-created entities use ULIDs | Pattern 9 | Phase 2 seeding design; confirm in discuss |
| A15 | `openOutputStream(uri, "w")` may not truncate on Android 10+, hence `"wt"` | Pitfall 3 | Device write-long-then-short test settles it |
| A16 | Android Auto Backup may or may not restore IndexedDB; not relied on | Keep `allowBackup="true"` | Only matters as a bonus |
| A17 | `INTERNET` permission (template default) can stay; removing it is optional hardening and untested | Security Domain | None if left as is |

## Open Questions (RESOLVED)

1. **Pre-import snapshot reachability (D-08).**
   - Known: with no backup folder set, the snapshot goes to app-private storage, which the system picker cannot browse.
   - Unclear: whether the user expects an in-app way to restore it.
   - Recommendation: keep D-08, name snapshots so they never match the prune pattern, keep the newest 3, add one Settings row to share the last snapshot. On web, trigger a normal download of the snapshot before replacing (there is no private store the user can reach).
   - **RESOLVED:** D-16 (user, 2026-12-04): in the PWA the pre-import snapshot is a browser file download made before the replace. D-08: on Android with no backup folder it stays in app-private storage. Planner assumption, adopted from the recommendation: snapshot names never match the backup prune pattern, the newest 3 are kept, and one native-only Settings row shares the last snapshot; with a backup folder set, the snapshot goes to that folder with an app-private fallback. Plans 01-12 (web download and app-private store) and 01-14 (folder branch).
2. **How is success criterion 4 verified when Phase 1 has no data-changing feature besides import?**
   - Known: triggers in D-03 are session finish, history edits, import, settings changes; only import exists now.
   - Recommendation: write a backup immediately after the folder is chosen and after every import; unit-test `requestBackup` with a fake clock; verify the folder file on the phone via import of a fixture.
   - **RESOLVED:** Planner assumption, adopted from the recommendation: Phase 1 backup triggers are "folder chosen" (immediate flush) and "import" (`requestBackup('import')` after a successful import); the scheduler is unit-tested with a fake clock and a fake folder port, and the folder file is checked on the phone after importing the sample fixture. Later phases add their own triggers through the same `requestBackup`. Plans 01-13 (plugin, flush, Choose) and 01-14 (scheduler, import trigger, device check).
3. **Pages deploy workflow vs "no CI in Phase 1".**
   - Recommendation: one Pages-only workflow (PWA build + `npm run check`), APK stays local. Needs the user's confirmation and a GitHub repo, which does not exist yet: `git remote -v` printed nothing.
   - **RESOLVED:** D-17 (user, 2026-12-04): a Pages-only GitHub Actions workflow is allowed in Phase 1; no keystore, signing secret or APK build ever runs in CI. The user creates the repository (D-15). Plan 01-15.
4. **Source icon.** No logo exists. Recommendation: a placeholder lime-on-near-black mark generated by the assets tools so PWA/Android icons can be produced; replaceable later without touching identity.
   - **RESOLVED:** D-18 (user, 2026-12-04): a plain placeholder, a solid #0E0F11 square with a simple lime #C6F432 mark (a filled circle is planned), generated from one source image for both the PWA and Android icons, no designed barbell or "Train" artwork, replaceable later without touching the app identity. Plan 01-09.
5. **Repository visibility and name.** Determines Pages `base`, the release download flow, and whether auth is needed on the phone. Default per CONTEXT: public.
   - **RESOLVED:** D-15 (user): the repository is public and named `training`; the PWA build uses base `/training/`, the Capacitor build keeps `/`; the owner is never hardcoded and any URL is taken verbatim from tool output. Plans 01-01 (bases), 01-15 (repository, Pages, releases).
6. **Folder URI is device-local.** Confirm it is stored in `meta` (not exported, not cleared by import); otherwise importing a backup on a new phone would carry a dead URI.
   - **RESOLVED:** Planner assumption: the folder URI, its display name and the last backup/snapshot times live in the device-local `meta` table, which exports never include and import never clears or overwrites. Plans 01-02 (`MetaKey` in the v1 schema), 01-07 (exports exclude meta), 01-12 (import preserves meta, tested).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Capacitor CLI 9 (`>=24`), Vite 8 | yes | v24.21.0 | none needed |
| npm | installs | yes | 12.2.0 | none needed |
| JDK 21 | AGP 9 / Gradle (AGP 9.5 minimum JDK 17 [CITED: developer.android.com AGP 9.5 notes]) | partial | only Homebrew OpenJDK 27.0.1.1 | Gradle supports running on Java 27 from 9.8.0 [CITED: docs.gradle.org compatibility], AGP 9.4.1 with JDK 27 is untested: install JDK 21 (human `brew install openjdk@21`) and set `JAVA_HOME` in the script |
| Android SDK (cmdline-tools) | Gradle build | partial | `/opt/homebrew/share/android-commandlinetools` has `platforms/android-35`, `build-tools/35.0.0`, `platform-tools`; `ANDROID_HOME`/`ANDROID_SDK_ROOT` unset | Human: `sdkmanager` install `platforms;android-37` and build-tools >= 36 (AGP 9.5 default 36.0.0; 9.4.1 not confirmed), accept licences, export `ANDROID_HOME` |
| Android Studio | Capacitor 9 docs (2026.1.4+) | no | not installed | Not required for CLI Gradle builds; needed only for IDE tooling/emulator |
| Gradle | wrapper | n/a | wrapper downloads 9.8.2 | `npx cap add android` generates the wrapper |
| `apksigner`, `keytool` | signing + fingerprint guard | yes | build-tools 35.0.0 / macOS keytool | none needed |
| `adb` | device installs (not used by agents) | yes (`/opt/homebrew/bin/adb`) | not probed | human runs it |
| Physical Android phone | spikes S1-S4, install checks | unknown | unknown | none: blocking for criteria 1, 2, 4 |
| GitHub remote / `gh` | releases, Pages | `gh` 2.106.0 present; no `origin` remote | n/a | human: create repo, authenticate |

**Missing dependencies with no fallback:** physical phone (human), GitHub repo (human).
**Missing dependencies with fallback:** JDK 21 (install), Android SDK 37 packages (install), Android Studio (skip).

## Security Domain

`security_enforcement` is enabled (ASVS level 1).

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | Single-user local app, no accounts |
| V3 Session Management | no | No server sessions |
| V4 Access Control | partial | SAF grant limited to the user-chosen folder; app never touches other files; only pattern-matching names are pruned |
| V5 Input Validation | yes | Zod strict schema, size cap before read, version gate, `JSON.parse` only; rendered values go through React (no `dangerouslySetInnerHTML`) |
| V6 Cryptography | yes (signing only) | Android keystore/apksigner; no hand-rolled crypto; backup JSON is plaintext by design in a user-chosen folder (user decides sync exposure) |
| V8 Data Protection | yes | Keep `android:allowBackup="true"` deliberately; no analytics or telemetry; neutral logs without payloads |
| V10 Malicious Code / supply chain | yes | Committed lockfile, `npm ci`, batched SUS checkpoint, no postinstall scripts found |
| V14 Configuration | yes | `webContentsDebuggingEnabled` default false (keep off in release) [CITED: capacitorjs.com/docs/config]; no `allowMixedContent`; keystore outside repo; `.gitignore` for `*.jks` and `keystore.properties` |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Malicious or corrupt import file | Tampering / DoS | Size cap, strict Zod, validate-before-write, single transaction |
| Leaked or lost signing key | Spoofing / Repudiation | Out-of-repo 700/600 files, encrypted offline backup, fingerprint guard, never in CI logs |
| Wrong-key or debug APK published | Spoofing | `apksigner verify --print-certs` against committed fingerprint |
| Backup folder pointed at a broad directory | Information disclosure / Tampering | Dedicated-folder hint; operate only on pattern-matching names |
| Stale SW against newer schema | Tampering (integrity) | Prompt update, `versionchange` close/reload |
| Exposed web debugging in release | Information disclosure | Leave `webContentsDebuggingEnabled` false; verify in release build |

## Human-Action and Physical-Device Checklist (for the planner)

| # | Item | Needs | Gate |
|---|------|-------|------|
| H1 | Install JDK 21, install Android SDK platform 37 + build-tools, accept licences, set `ANDROID_HOME` | human at terminal | before first APK build |
| H2 | Batched npm SUS checkpoint | human review | before `npm install` |
| H3 | Create release keystore, passwords, fingerprint file; encrypted offline backup x2; restore drill | human, interactive | before the first APK goes on the phone |
| H4 | Create the GitHub repo (and decide public/private), authenticate `gh` | human | before release/Pages |
| H5 | Sideload APK v1, enable "install unknown apps", install | phone | criterion 1 |
| H6 | Import fixture, build v2 with higher versionCode, install over v1, confirm Settings counts and `firstLaunchAt` unchanged | phone | criterion 1 |
| H7 | Airplane-mode cold start of the Android app and the installed PWA | phone | criterion 2 |
| H8 | SAF folder pick, write, reboot, write again; revoke folder access and see "off" | phone | criterion 4 / D-02 |
| H9 | Export through the share sheet to Files/Drive, import into a clean install | phone | criterion 3 |
| H10 | Import `export-v1-empty.json` to clear test data before real use | phone | hygiene |

### Spikes (physical phone, early; use build type `spike` with `applicationIdSuffix ".spike"`, debug-signed, so it can never collide with the real app identity or signature)
- **S1:** IndexedDB survives install-over-update (repeat for the real release-signed build via H6). Blocker if it fails.
- **S2:** `navigator.storage.persist()` / `persisted()` / `estimate()` in the WebView (the only evidence found is a 2017 Chromium thread saying WebView never implemented the grant path; treat `false` as normal and surface it neutrally).
- **S3:** Filesystem(Cache) + Share reaches Files/Drive; also verify `<input type="file">` import (A5).
- **S4:** `BackupFolder` plugin: pick, persisted permission across app restart AND phone reboot, write-long-then-short, list/prune, revoke detection, in a minified release build.
- **S5 (throwaway Capacitor 9 project outside the repo):** `@capacitor/local-notifications` 9.0.0 fires with the screen locked using `allowWhileIdle` (fires "once per 9 minutes" at most), needs `POST_NOTIFICATIONS` on Android 13+, exact alarms need `SCHEDULE_EXACT_ALARM`/`USE_EXACT_ALARM` [CITED: capacitorjs.com/docs/apis/local-notifications]. Do not add the plugin or its permissions to the shipping Phase 1 app.
- **S6:** Capacitor 9 plugin compatibility: official plugins are `core >=9` peers; community plugins (`keep-awake` 8.0.1, `file-picker` 8.1.1) declare `core >=8` and are untested on 9. Only relevant to Phase 3, record the result.

## Suggested Plan Decomposition (tracer-first)

1. **Plan A (Wave 1, walking skeleton, autonomous except H1/H2):** scaffold, Biome/Vitest, `.gitignore`, copy catalog + copy test, Dexie v1 + boot + Settings counts, three-tab shell + Settings route, PWA build config. Ends with `npm run check` green and a working `vite preview`.
2. **Plan B (Wave 1/2, Android shell; human gates H1, H3):** `cap add android`, identity pin + guard test, signing config (fail-hard), `build-android.sh`, fingerprint file, first signed APK, sideload (H5), spikes S1 (and S2/S3 stubs).
3. **Plan C (Wave 2, pure domain; parallel to B):** backup types/Zod/migrations/serialize/prune, fixtures, round-trip + too-new + malformed + rollback + `meta`-preserved tests.
4. **Plan D (Wave 3):** Settings content (D-12), FileExport adapters, import UI with summary, snapshot, D-09 guard, `requestBackup` hook; S3 check.
5. **Plan E (Wave 3):** `BackupFolder` plugin, scheduler, Settings folder controls, S4 and H8 on device, release-build check.
6. **Plan F (Wave 4):** Pages deploy, Playwright offline e2e, release procedure doc, install-over-update (H6), airplane-mode checks (H7), final copy audit.
Plans C and D/E only depend on A's DB module; B only depends on A's `dist` output.

## Sources

### Primary (HIGH confidence)
- npm registry (`npm view`, dist-tags, peers, engines) for all packages above, 2026-12-04; `gsd-tools query package-legitimacy check` output.
- `@capacitor/cli@9.0.0` tarball `dist/util/node.js` and `dist/config.js` (TS 7 handling) — read in scratch.
- Capacitor 9 Android template files fetched raw from `ionic-team/capacitor` tag 9.0.0 (`variables.gradle`, `app/build.gradle`, `build.gradle`, `gradle-wrapper.properties`, `AndroidManifest.xml`, `file_paths.xml`).
- `vite-plugin-pwa@2.0.0` tarball `dist/index.d.ts` (`disable`, `registerType`).
- developer.android.com: documents-files (SAF tree, restrictions, persist permission, DocumentFile caveat), app-signing (keystore.properties pattern, validity, key loss), autobackup (what is backed up, 25 MB), AGP 9.5 release notes (min JDK 17, min Gradle 9.6).
- docs.gradle.org compatibility (Java 27 from Gradle 9.8.0).
- capacitorjs.com: updating/9-0, config, plugins/android, android/custom-code, apis/filesystem, apis/share, apis/app, apis/local-notifications.
- dexie.org: Dexie.on.versionchange, Dexie.on.blocked.
- Repo files read this session: `.planning/phases/01-.../01-CONTEXT.md`, `REQUIREMENTS.md`, `STATE.md`, `ROADMAP.md` (Phase 1), `research/SUMMARY.md`, `research/ARCHITECTURE.md` (data model, export), `research/PITFALLS.md` (#2-4, #14, #15), `.planning/config.json`.

### Secondary (MEDIUM confidence)
- capawesome file-picker README and `FilePickerPlugin.java` (via WebFetch summaries; `pickDirectory` behaviour).
- vite-pwa-org (register, minimal requirements, React guide); biomejs.dev `noJsxLiterals`; github.com/actions/deploy-pages README.
- WebSearch: Chromium thread on WebView `persist()`; GitHub Pages plan availability.

### Tertiary (LOW confidence)
- Java plugin method bodies, Groovy signing snippet, `hdiutil` flags, Workbox option names (see Assumptions Log).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH on versions and Capacitor CLI/TS 7 behaviour; MEDIUM on Capacitor 9 Gradle toolchain until the first build runs.
- Architecture: MEDIUM-HIGH. Export/import and scheduler are pure and testable; the SAF plugin is the one unverified native piece.
- Pitfalls: MEDIUM-HIGH. Android SAF/signing statements are cited; WebView `persist()`, truncation behaviour and R8 effects need the phone.

**Research date:** 2026-12-04
**Valid until:** 2026-12-18 (Capacitor 9.0.0 is four days old; re-check dist-tags before pinning)
