---
phase: quick-261206-ogd
plan: 01
subsystem: bodyweight, db schema, backup format
tags: [dexie, migration, backup, settings, bodyweight]
status: complete
requires: []
provides:
  - "bodyweightCentikg settings row (30-300 kg, centikg) as the one bodyweight"
  - "Dexie schema version 3 (bodyweights store dropped, newest entry copied to the setting)"
  - "Backup formatVersion 3 with MIGRATIONS[2]"
affects: [stats, history, session volume card, export/import, dev seed]
key-files:
  created: []
  modified:
    - src/db/settingsRepo.ts
    - src/app/commands/bodyweight.ts
    - src/domain/stats/bodyweight.ts
    - src/db/comparisonRepo.ts
    - src/db/statsRepo.ts
    - src/db/exerciseHistoryRepo.ts
    - src/db/schema.ts
    - src/db/backupRepo.ts
    - src/db/devSeed.ts
    - src/domain/backup/format.ts
    - src/domain/backup/migrations.ts
    - src/domain/backup/serialize.ts
    - src/ui/copy/bodyweight.ts
    - src/ui/settings/BodyweightSection.tsx
    - src/ui/session/ExerciseComparison.tsx
    - e2e/phase3-data.ts
    - e2e/phase4-data.ts
    - e2e/phase5-data.ts
    - docs/screenshots/train.png
    - docs/screenshots/stats.png
    - docs/screenshots/workouts.png
  deleted:
    - src/ui/session/BodyweightSheet.tsx
decisions:
  - "Single version(3) with stores({ bodyweights: null }) plus upgrade works: the callback still sees the bodyweights table, Dexie drops it afterwards. No split into version(3)/(4) was needed."
  - "The stats domain stays unchanged: loadBodyweights returns the setting as one entry with measuredAt 0 (bodyweightEntries), so every session resolves to it."
  - "MIGRATIONS[2] imports BODYWEIGHT_SETTING_KEY from src/db/settingsRepo (type-only schema import there, so no runtime Dexie in the domain module)."
metrics:
  tasks: 2
  commits: 2
  files_changed: 39
  completed: 2026-12-06
actuals:
  tasks: 2
  commits: 2
plan_head_before: 0b1e2a8
plan_head_after: 902655c
---

# Phase quick-261206-ogd Plan 01: Bodyweight as a single setting Summary

Bodyweight is one `bodyweightCentikg` settings row edited inline in Settings; the dated entry log, the bodyweight sheet and the per-entry delete are gone, and existing databases and older backups carry their newest entry over.

## What changed

- **Setting and command** (`settingsRepo.ts`, `commands/bodyweight.ts`): `BODYWEIGHT_SETTING_KEY`, the 3000-30000 centikg range, `readBodyweightCentikg` (safe integer in range, else null) and `loadBodyweightCentikg`. `saveBodyweight(db, centikg)` validates and puts one settings row; `deleteBodyweight`, the day window and the `now` parameter are removed.
- **Read path**: `bodyweightEntries(value | null)` in `src/domain/stats/bodyweight.ts` gives zero or one entry with `measuredAt: 0`; `loadBodyweights` returns it. `statsRepo` and `exerciseHistoryRepo` transaction scopes list the settings table instead of bodyweights. The stats domain and its tests are unchanged.
- **UI**: `BodyweightSection` is an inline field plus Save button (Chakra only, `.`/`,` decimals, single-flight, requests a backup on save). The exercise card shows a read-only `Bodyweight 82.4 kg` or `Bodyweight not set. Enter it in Settings.` `BodyweightSheet.tsx` is deleted. No RPE wording, no motivational copy.
- **Dexie v3** (`schema.ts`): `version(3).stores({ bodyweights: null }).upgrade(...)` copies the newest entry (by `measuredAt`) into the setting unless a setting row already exists, chaining Dexie promises only. The schema test opens a legacy v1 database with two entries and checks the setting is 8240, the store is gone from the Dexie tables and from the raw IndexedDB object store names, and the other rows are unchanged.
- **Backup format 3**: `CURRENT_FORMAT_VERSION = 3`, `bodyweights[]` removed from the Zod schema, `AllData`, `readAllData`, `replaceAllData`, `buildBackup`, `flattenBackup`. `MIGRATIONS[2]` (`moveBodyweightToSetting`) takes the newest well-formed entry (later one on a tie), never overwrites an existing `settings.bodyweightCentikg`, never mutates its input, and leaves a non-array `bodyweights` for the strict schema to reject. The v1 sample fixture migrates 1 -> 2 -> 3 to `settings.bodyweightCentikg === 8250`.
- **Dev seed**: writes `bodyweightCentikg` (83.4 kg, stored on the 0.25 kg step as 8350) in the same transaction; the skip check counts that settings row.

## Verification

- `npm run check` (biome, tsc, vitest): 120 files, 1678 passed, 1 skipped (the skip is not from this change).
- `E2E_PORT=4194 npm run test:e2e -- e2e/export-import.spec.ts e2e/stats.spec.ts e2e/exercise-history.spec.ts e2e/volume.spec.ts`: 12 passed. The webServer ran `build:pages`, which also checks the seed stays out of the standard build.
- `BodyweightSheet.tsx` is gone; the three grep guards (`bodyweights: null`, `CURRENT_FORMAT_VERSION = 3`, `moveBodyweightToSetting` x2) pass.
- No push, tag, release or deploy.

## Single version(3) vs split

The single `version(3)` with both `stores({ bodyweights: null })` and `.upgrade()` worked: no split into version(3) + version(4) was needed.

## README screenshots

`npm run screenshots` changed all three images (`train.png`, `stats.png`, `workouts.png`). They are committed with Task 2. They are dated relative to "today" in the dev seed, so they change on every run as well.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] templatesRoundTrip test asserted schema 2 / format 2**
- **Found during:** Task 2 (`npm run check`)
- **Issue:** `src/app/commands/templatesRoundTrip.test.ts` (not in `files_modified`) asserted `formatVersion` 2, `CURRENT_FORMAT_VERSION` 2 and `verno` 2.
- **Fix:** the three expectations are now 3.
- **Files modified:** src/app/commands/templatesRoundTrip.test.ts
- **Commit:** 902655c

**2. [Rule 3 - Blocking] Playwright browser build 1255 was missing in the fresh worktree**
- **Found during:** Task 2 (e2e run)
- **Issue:** `npm ci` in the worktree needed chromium 1255, only 1228 was installed.
- **Fix:** ran the plan's own `npm run e2e:install` (downloads the browser for the already-pinned `@playwright/test`; no package added). It lands inside the worktree `node_modules`.

## Known Stubs

None.

## Deferred / out of scope

- `README.md` lines 33 and 36 still say the dev seed has "a bodyweight series" and mention "bodyweights". README is not in this plan's `files_modified`, so it is untouched; it is one small wording fix for the orchestrator or a follow-up.
- The `e2e/volume.spec.ts` comment "No bodyweight entry exists" and similar wording in comments are stale but harmless; left as is (file not in `files_modified`).

## Threat Flags

None. The new import path (`settings.bodyweightCentikg`, `MIGRATIONS[2]`) is the one the plan's threat model covers (T-ogd-01..03): reads validate range, the migration skips malformed entries and never overwrites an existing key, errors log the name only.

## Self-Check: PASSED

- Commits: 9fe1ed2 (Task 1), 902655c (Task 2), both ancestors of HEAD on the worktree branch.
- `src/ui/session/BodyweightSheet.tsx` removed; `src/db/settingsRepo.ts` exports `BODYWEIGHT_SETTING_KEY`.
