# Phase 1: Installable Shell & Data Safety - Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

The app installs on the Android phone as a signed Capacitor APK (sideloaded from GitHub Releases) and in the browser as a PWA, cold-starts offline into the dark Train / Workouts / Stats shell, and can export, import and automatically back up all its data. The storage schema (v1), app identity (`appId`, `androidScheme`), signing key and export format are fixed in this phase, before any real data exists. Requirements: DATA-01, DATA-02, DATA-03, DATA-04, PLAT-01, PLAT-02, PLAT-04.

Not in this phase: any session/logging/workout/stats feature (tabs show empty states only), back-button and keyboard handling (PLAT-03, Phase 2), CSV export (DATA-05, v2), the "last backup N days ago" reminder (DATA-06, v2).

</domain>

<decisions>
## Implementation Decisions

### Rolling backup (DATA-04, Android)
- **D-01:** The rolling backup is written to a folder the user picks once through Android's folder picker (Storage Access Framework tree URI with a persisted permission), not a fixed path and not app-private storage. This needs a native folder-pick + write path; Capacitor Filesystem alone does not write to SAF tree URIs, so research must pick a plugin (e.g. `@capawesome/capacitor-file-picker` directory pick) or a small custom Capacitor plugin (DocumentFile writes).
- **D-02:** The rolling backup is **off until a folder is chosen**. No app-private fallback for rolling backups, no first-launch prompt. If Android revokes access to the folder (or after a reinstall, when the persisted permission is gone), rolling backup is off again and Settings shows that neutrally with a Choose button.
- **D-03:** Write triggers: when a session is finished, and after data edits outside a live session (history edits, import, settings changes). Not after every logged set: live sets are already committed to the database (SESS-10). Writes are debounced and never block the UI.
- **D-04:** Retention: one file per local day (`training-backup-YYYY-MM-DD.json`), overwritten within the same day, pruned to the newest 14 files. Only files matching the app's own name pattern are ever pruned.
- **D-05:** The rolling backup file uses exactly the same format as a manual export and can be imported the same way (roadmap success criterion 4).

### Export / import (DATA-02, DATA-03)
- **D-06:** Manual Export on Android writes the JSON with Filesystem and opens the Android share sheet (no Blob download in the WebView). In the PWA, Export is a normal file download.
- **D-07:** An export contains all user data **and settings** (weekly target, hard-set threshold, wake-lock toggle, etc.) in one versioned file (`formatVersion`). File name: `training-export-YYYY-MM-DD-HHmm.json` (local time). — **Reversibility:** costly — once real exports exist, every later format change needs a migration step in the importer (DATA-03 requires older versions to be migrated).
- **D-08:** Import flow: pick file → validate (Zod; reject malformed or newer `formatVersion` with current data untouched) → show a neutral summary of file vs current data (e.g. "This file: 212 sessions, last 3 Dec 2026. Current data: 198 sessions.") → user confirms → the app writes an automatic snapshot of the current data (to the backup folder if one is set, otherwise to app-private storage) → replace everything in one transaction.
- **D-09:** Import is blocked while a session is active, with a neutral note ("Finish or discard the active session before importing."). The active-session concept arrives in Phase 2, but the import command implements the guard now.

### Shell & Settings
- **D-10:** Settings opens from a gear icon in the Train screen header as a full-screen page. The bottom nav stays the prototype's three tabs: Train / Workouts / Stats.
- **D-11:** Train, Workouts and Stats show their real header/layout from `specs/app.html` with one plain neutral empty-state line each (e.g. "No sessions yet."). No sample/mock data on the device.
- **D-12:** Phase 1 Settings contains: Export, Import, backup folder (status + Choose/Change), last backup time (absolute timestamp, e.g. "Last backup: 4 Dec 2026, 18:42"; no "N days ago" wording, which is DATA-06 in v2), app version + build number, storage status (persisted or not, usage estimate), and data counts (sessions, sets, exercises).
- **D-13:** App display name "Training", Android `appId` `com.jophj.training`, `server.androidScheme: 'https'`, both pinned in the first commit with a guard test. — **Reversibility:** one-way — changing `appId` installs a different app and changing the scheme/origin orphans the IndexedDB, so existing on-device data would be lost.

### Signing key storage
- **D-14:** 1Password is not used anywhere in this project (this supersedes the ROADMAP Phase 1 note "store it in 1Password"). The release keystore and its passwords live outside the repo (`keystore.properties` and the `.jks` stay gitignored); research proposes the storage and backup approach. No plan, script or doc may reference 1Password or the `op` CLI.

### Repository
- **D-15:** The GitHub repository is **public** and named `training`. Release assets download on the phone without auth; the PWA is served from GitHub Pages at the project-site base path `/training/` (hash routing). The owner account comes from the git remote the user adds; it is not hardcoded.
- **D-16:** In the PWA (web), the pre-import snapshot from D-08 is a browser file download made before the replace. On Android with no backup folder it stays in app-private storage as D-08 says.
- **D-17:** A GitHub Actions workflow that only builds the PWA and deploys it to GitHub Pages is allowed in Phase 1. APKs remain a local build; no keystore, signing secret or APK build ever runs in CI.
- **D-18:** No app icon exists yet. PWA and Android icons use a plain placeholder (solid #0E0F11 square with a simple lime #C6F432 mark, generated from one source image), replaceable later without touching app identity.

### Claude's Discretion
- **Releases & PWA hosting** (the user didn't select this area): defaults are a public GitHub repo with signed APKs as GitHub Release assets, a local build script (no CI in Phase 1; keystore outside the repo per D-14, `keystore.properties` gitignored), semver `versionName` with a monotonically increasing `versionCode` injected at build, and the PWA hosted on GitHub Pages with hash routing. If the repo is private, the planner must flag that downloading release assets on the phone needs auth and propose an alternative.
- Rolling-backup UI in the PWA: DATA-04 is Android-only, so the backup-folder controls can be hidden or shown as unavailable on web.
- Exact copy of empty states, Settings labels and import summary, within the no-motivational-copy rule (PLAT-04).
- How the copy check is implemented (lint script over UI strings that fails the build).
- Schema v1 details already listed in the ROADMAP Phase 1 notes (ULID keys, centi-kg, half-RIR, frozen `localDate` + timezone, set `kind`, `labelKey`, `baseSlots`, `loadType` incl. assisted, `archivedAt`, dataset `sourceId`/`datasetVersion`, export `formatVersion`). Not rediscussed.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope and requirements
- `.planning/ROADMAP.md` §Phase 1 — goal, success criteria, schema v1 notes, required spikes (IndexedDB across install-over-update, `persist()` in WebView, Filesystem + Share export, locked-screen notification, Capacitor 9 vs 8 plugin compatibility)
- `.planning/REQUIREMENTS.md` — DATA-01..04, PLAT-01, PLAT-02, PLAT-04 (and DATA-05/06 as v2 boundaries)
- `.planning/PROJECT.md` — constraints, Key Decisions (Android = device of record, no motivational copy, kg only)

### Research
- `.planning/research/SUMMARY.md` — stack, Phase 1 schema decisions, pitfalls (storage silos, eviction, signing, Blob export in WebView)
- `.planning/research/STACK.md` — versions (Vite 8, React 19, Dexie 4.4.7, vite-plugin-pwa 2.0 with `registerType: 'prompt'`, Capacitor 9 / fallback 8, Zod 4, fontsource)
- `.planning/research/ARCHITECTURE.md` — layered domain/storage/commands/queries, platform ports (FileExport, PersistStorage) with web and Capacitor adapters
- `.planning/research/PITFALLS.md` — IndexedDB upgrade/versionchange handling, signing mismatch, origin pinning
- `.claude/CLAUDE.md` — Technology Stack section (Jellybeam release-hygiene reference, `allowBackup` must stay true, no SW inside Capacitor)

### Design
- `specs/app.html` — design prototype (dark theme #0E0F11 / #17191C / #C6F432, Space Grotesk + Inter, bottom nav Train / Workouts / Stats). No Settings screen exists in it; Settings follows the same tokens.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- None. The repo has only planning docs and the prototype; Phase 1 creates the project scaffold.

### Established Patterns
- None yet. Phase 1 sets them: the architecture in `.planning/research/ARCHITECTURE.md` (pure domain, Dexie repos, one-transaction commands, live queries, platform ports) is the intended pattern.

### Integration Points
- The `specs/app.html` design tokens and nav structure are the visual source of truth for the shell.

</code_context>

<specifics>
## Specific Ideas

- The import confirmation is a factual summary comparing file and current data (session counts, date of the latest session), not a warning dialog with alarming copy.
- Settings includes data counts so the user can check at a glance that an import or an install-over-update kept everything.

</specifics>

<deferred>
## Deferred Ideas

None. The discussion stayed within phase scope. (The relative "last backup N days ago" line remains DATA-06 in v2; Phase 1 shows an absolute timestamp only.)

</deferred>

---

*Phase: 01-installable-shell-data-safety*
*Context gathered: 2026-12-04*
