# Walking Skeleton — Training

**Phase:** 1
**Generated:** 2026-12-04

## Capability Proven End-to-End

A release-signed APK installed on the user's Android phone cold-starts offline into the dark shell, and its Settings page reads and writes the on-device IndexedDB database (first-launch time, counts), with that data surviving an install-over-update to a newer signed build.

Plans: 01-01 builds the web slice (scaffold, Dexie v1, boot, Train screen, gear, Settings with live data, copy guard). 01-03 carries the same slice onto the phone as a release-signed APK and proves install-over-update on the device. Plans 01-02, 01-04, 01-05 and 01-07 expand from it (shell and PWA, export/import, rolling backup, delivery).

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | React 19 + Vite 8 + TypeScript 7 (type-check only), wouter hash routing | One web codebase for PWA and Android; hash routing needs no server fallback on GitHub Pages and works identically inside Capacitor |
| Data layer | IndexedDB through Dexie 4, schema v1 fixed in this phase (ULID keys, centi-kg, half-RIR, frozen localDate + timezone, set kind, labelKey, baseSlots, loadType incl. assisted, archivedAt, sourceId/datasetVersion); `meta` table for device-local state | Same engine in the browser and the Android WebView, live queries for the UI, versioned migrations; field shapes are the expensive part to change once real data exists |
| Auth | None | Single user, local-only data, no backend |
| App identity | appId `com.jophj.training`, appName Training, `androidScheme: 'https'`, DB name `training`, guarded by a test in `npm run check` (D-13) | Changing any of them installs a different app or orphans the on-device IndexedDB (one-way, settled by the user) |
| Android packaging | Capacitor 9 (8.x fallback pre-approved), Groovy Gradle, R8 on in release, `allowBackup="true"` | Assets ship inside the APK so offline works from first launch; native bridge for share sheet, file system and the custom backup-folder plugin |
| Signing | Release keystore and `keystore.properties` outside the repo in `~/.training-signing/` (700/600), encrypted offline backups with a restore drill, Gradle fails hard instead of falling back to the debug key, committed public certificate fingerprint checked on every build (D-14) | A debug-signed or wrong-key first install would force an uninstall later, which deletes the user's data |
| Deployment target | Android: local `scripts/build-android.sh`, APK published by the user as GitHub Release assets. PWA: GitHub Pages project site of the public `training` repository under `/training/` via a Pages-only workflow (D-15) | No backend; the keystore never meets CI; public repo means release downloads need no auth on the phone |
| Export format | One versioned JSON document (`app: 'training'`, `formatVersion: 1`, nested sessions), strict Zod validation, migration chain, same format for manual export and rolling backup (D-05, D-07) | Export/import is the only bridge between the PWA and APK data silos and the real durability story |
| Directory layout | `src/domain` (pure logic), `src/db` (Dexie schema, repositories), `src/app` (commands, backup scheduler), `src/platform` (ports and web/Capacitor adapters), `src/ui` (screens, components, copy catalog, theme) | Pure domain is unit-testable; platform ports keep web and Android differences in one place |
| Styling | Plain CSS Modules plus design tokens copied from `specs/app.html`; bundled `@fontsource-variable` Inter and Space Grotesk (latin only) | Matches the prototype 1:1, no component library, fonts work offline |
| Copy | Every user-visible string in `src/ui/copy/<area>.ts`; a Vitest copy guard runs before every build and fails on exclamation marks, emoji, praise, streak or badge wording (PLAT-04) | The no-motivational-copy rule is enforced by the build, not by review |
| Testing and lint | Vitest 5 + fake-indexeddb + happy-dom for unit and component tests; Playwright for PWA offline and export/import e2e; Biome 2 for lint and format | Stats and data logic are the highest-value test surface; Biome avoids the typescript-eslint/TS 7 incompatibility |

## Stack Touched in Phase 1

- [x] Project scaffold (framework, build, lint, test runner) — 01-01
- [x] Routing — real hash routes `#/`, `#/workouts`, `#/stats`, `#/settings` — 01-01, 01-02
- [x] Database — real write (`meta.firstLaunchAt` once at boot) and real reads (Settings live counts) — 01-01
- [x] UI — gear opens Settings with live IndexedDB values; Export, Import and backup-folder controls — 01-01, 01-04, 01-05
- [x] Deployment — release-signed APK on the phone (01-03), GitHub Releases and Pages (01-07); local run command `npm run dev` (127.0.0.1:5180)

## Out of Scope (Deferred to Later Slices)

- Sessions, set logging, wheels, exercise search and the bundled exercise dataset (Phase 2)
- Back-button and keyboard handling (PLAT-03, Phase 2)
- Last-time values, volume to beat, rest timer, wake lock, local notifications in the shipping app (Phase 3; device facts from spike plan 01-06)
- Saved workouts and history editing (Phase 4)
- Stats and attendance (Phase 5)
- CSV export (DATA-05, v2) and the "last backup N days ago" reminder (DATA-06, v2)
- CI builds of the APK, Play Store distribution, iOS

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering its architectural decisions:

- Phase 2: Improvised Workout Logging — start a labelled session, find or create exercises offline, log sets with thumb wheels, finish, survive app kills (adds `db.version(2)` only if needed, never edits v1; calls `requestBackup('session-finished')`)
- Phase 3: Volume to Beat & Rest Timer — last time's sets, per-exercise volume and e1RM, session volume against the last same-label session, rest timer with a locked-screen alert, screen kept awake
- Phase 4: Saved Workouts & History — single-day saved workouts, update at Finish, browse and correct past sessions (calls `requestBackup('history-edit')`)
- Phase 5: Stats & Attendance — weekly volume, e1RM per lift, hard sets and volume per muscle group, average RIR, attendance against a weekly target, per-exercise history
