---
phase: quick-261206-ogd
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/db/settingsRepo.ts
  - src/app/commands/bodyweight.ts
  - src/app/commands/bodyweight.test.ts
  - src/domain/stats/bodyweight.ts
  - src/db/comparisonRepo.ts
  - src/db/comparisonRepo.test.ts
  - src/db/statsRepo.ts
  - src/db/statsRepo.test.ts
  - src/db/exerciseHistoryRepo.ts
  - src/db/exerciseHistoryRepo.test.ts
  - src/db/historyRepo.test.ts
  - src/ui/copy/bodyweight.ts
  - src/ui/settings/BodyweightSection.tsx
  - src/ui/settings/BodyweightSection.test.tsx
  - src/ui/session/ExerciseComparison.tsx
  - src/ui/session/ExerciseComparison.test.tsx
  - src/ui/session/SessionVolumeCard.test.tsx
  - src/ui/stats/exerciseHistoryPage.test.tsx
  - src/ui/history/exerciseHistoryEntry.test.tsx
  - src/db/schema.ts
  - src/db/schema.test.ts
  - src/db/backupRepo.ts
  - src/domain/backup/serialize.ts
  - src/domain/backup/format.ts
  - src/domain/backup/migrations.ts
  - src/domain/backup/parse.test.ts
  - src/domain/backup/backup.test.ts
  - src/db/devSeed.ts
  - src/db/devSeed.test.ts
  - src/app/backup/scheduler.ts
  - e2e/phase3-data.ts
  - e2e/phase4-data.ts
  - e2e/phase5-data.ts
  - docs/screenshots/train.png
  - docs/screenshots/stats.png
  - docs/screenshots/workouts.png
files_deleted:
  - src/ui/session/BodyweightSheet.tsx
autonomous: true

must_haves:
  truths:
    - "Settings shows one Bodyweight field (kg, '.' or ',' decimal). Saving 30 to 300 kg stores one settings row `bodyweightCentikg` (centikg, rounded to 0.1 kg) and requests a backup. An out-of-range or non-numeric value shows the error text and writes nothing."
    - "Bodyweight is no longer tracked: there is no entry list, no per-entry delete, no bodyweight bottom sheet and no Update/Enter button on the exercise card. The card of a bodyweight exercise shows a read-only line, 'Bodyweight 82.4 kg', or 'Bodyweight not set. Enter it in Settings.'"
    - "Every bodyweight-load figure (session volume card, last-time comparison, History, Stats, exercise history e1RM and volume) uses the one setting value for every session. With no setting, bodyweight sets count added load only, as today."
    - "Opening an existing database (schema v2 with bodyweight entries) writes the newest entry's weight into the `bodyweightCentikg` setting and removes the bodyweights store. Every other table and row is unchanged."
    - "Export writes formatVersion 3: the bodyweight is under settings.bodyweightCentikg and there is no bodyweights array. Importing an older file (formatVersion 1 or 2) with bodyweight entries sets the setting to its newest entry's weight."
    - "No RPE wording and no motivational copy are added. The UI uses Chakra components and style props only."
  artifacts:
    - path: "src/db/settingsRepo.ts"
      provides: "BODYWEIGHT_SETTING_KEY ('bodyweightCentikg'), the 30-300 kg range constants, readBodyweightCentikg, loadBodyweightCentikg"
      contains: "BODYWEIGHT_SETTING_KEY"
    - path: "src/ui/settings/BodyweightSection.tsx"
      provides: "Inline single-value bodyweight editor in Settings"
      contains: "saveBodyweight"
    - path: "src/db/schema.ts"
      provides: "Dexie version(3): drops the bodyweights store after copying its newest entry into the setting"
      contains: "bodyweights: null"
    - path: "src/domain/backup/migrations.ts"
      provides: "MIGRATIONS[2]: formatVersion 2 -> 3, newest bodyweight entry -> settings.bodyweightCentikg"
      contains: "2:"
  key_links:
    - from: "src/ui/settings/BodyweightSection.tsx"
      to: "src/app/commands/bodyweight.ts"
      via: "parseBodyweightInput + saveBodyweight write the settings row"
      pattern: "saveBodyweight\\("
    - from: "src/db/comparisonRepo.ts"
      to: "src/db/settingsRepo.ts"
      via: "loadBodyweights reads the setting through loadBodyweightCentikg and returns bodyweightEntries(value)"
      pattern: "loadBodyweightCentikg"
    - from: "src/db/schema.ts"
      to: "src/db/settingsRepo.ts"
      via: "version(3) upgrade writes BODYWEIGHT_SETTING_KEY"
      pattern: "BODYWEIGHT_SETTING_KEY"
    - from: "src/domain/backup/format.ts"
      to: "src/domain/backup/migrations.ts"
      via: "CURRENT_FORMAT_VERSION 3 needs MIGRATIONS[2]"
      pattern: "CURRENT_FORMAT_VERSION = 3"
---

<objective>
Bodyweight becomes one value edited in Settings. Today there is a log of dated entries (bodyweight sheet, latest value plus the 5 newest entries with delete), and each session resolves its own-date entry. After this change it is one `bodyweightCentikg` settings row. That row is still the bodyweight in bodyweight-load volume and e1RM. Existing on-device data and older backups carry over: the newest entry becomes the setting.

Purpose: The user does not want bodyweight tracking. One number in Settings is enough for the bodyweight-load figures.

Decisions made at the planner's discretion (no CONTEXT.md for quick items):
- Storage: a plain `settings` row, key `bodyweightCentikg`, value integer centikg. It travels in exports and the rolling backup like every other setting. A reader accepts only a safe integer from 3000 to 30000 (30-300 kg, the range the app already enforces); anything else means "not set".
- Read side, kept small on purpose: the stats domain (`bodyweightOnOrBefore`, statsBase, figures, exerciseHistory) and its tests stay unchanged. `loadBodyweights(database)` in comparisonRepo now returns the setting as at most one entry with `measuredAt: 0`. That entry is on or before every session date, so every session resolves to the setting value. A new pure helper `bodyweightEntries(weightCentikg | null)` in src/domain/stats/bodyweight.ts builds that array (zero or one entry), so e2e fixtures can use it without Dexie. The `Bodyweight` interface stays in src/db/schema.ts as that in-memory entry shape. It is no longer a table row.
- Settings UI: an inline field with a Save button replaces the sheet (the item asks to remove the sheet flow). There is no clear/delete action. The exercise card keeps a read-only line with no date and no button.
- Dexie: one `version(3)` with `stores({ bodyweights: null })` plus `.upgrade()`. The planner checked node_modules/dexie/dist/dexie.mjs (lines ~3839-3871, the upgrade queue). The version's upgrade callback still sees the deleted table: `upgradeSchema_1[table] = oldSchema[table]`. `deleteRemovedTables` runs in the next queue step, after the callback has finished.
- Backup format: per D-07 (costly, settled: every format change bumps CURRENT_FORMAT_VERSION, adds MIGRATIONS[n] and a fixture-based test of an old file), go to formatVersion 3 with MIGRATIONS[2]. The existing fixtures/export-v1-sample.json (one bodyweight entry, 8250) is the old-version fixture: it now migrates 1 -> 2 -> 3.
- Per the user's request, no new test files and no new e2e specs. Affected tests are updated or removed in place. The schema v2-upgrade test and the v1-fixture parse test get the extra assertions for the migrations.
- Reversibility: dropping the on-device bodyweight history is one-way. The user asked for it explicitly ("remove ... history of bodyweight values", "migrate the latest value into the setting"), so there is no checkpoint. Earlier backup files still hold the old entries.

Output: setting reader/writer, inline Settings editor, read-only card line, Dexie v3 migration, backup formatVersion 3 with MIGRATIONS[2], updated tests and e2e fixtures, and README screenshots regenerated if they changed.
</objective>

<execution_context>
@/Users/jop/Documents/Projects/jophj/training/.claude/gsd-core/workflows/execute-plan.md
@/Users/jop/Documents/Projects/jophj/training/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@/Users/jop/Documents/Projects/jophj/training/.claude/CLAUDE.md

# Current bodyweight code (read once)
@/Users/jop/Documents/Projects/jophj/training/src/app/commands/bodyweight.ts
@/Users/jop/Documents/Projects/jophj/training/src/ui/settings/BodyweightSection.tsx
@/Users/jop/Documents/Projects/jophj/training/src/ui/session/BodyweightSheet.tsx
@/Users/jop/Documents/Projects/jophj/training/src/ui/copy/bodyweight.ts
@/Users/jop/Documents/Projects/jophj/training/src/domain/stats/bodyweight.ts
@/Users/jop/Documents/Projects/jophj/training/src/db/settingsRepo.ts
@/Users/jop/Documents/Projects/jophj/training/src/db/schema.ts
@/Users/jop/Documents/Projects/jophj/training/src/domain/backup/migrations.ts
@/Users/jop/Documents/Projects/jophj/training/src/db/backupRepo.ts

Interface facts the executor can rely on (verified by the planner at base 0b1e2a8):
- `loadBodyweights(database): Promise<Bodyweight[]>` is in src/db/comparisonRepo.ts (around line 54). Its only callers are historyRepo.ts, statsRepo.ts, exerciseHistoryRepo.ts, templateRepo.ts, ui/hooks/useExerciseComparison.ts and ui/hooks/useSessionComparison.ts. Only statsRepo.ts (`loadStatsInput`, tables array line 21) and exerciseHistoryRepo.ts (`loadExerciseHistory`, line 26) wrap it in an explicit `database.transaction('r', [...])` scope that lists the bodyweights table. Those two scopes must list the settings table instead, or Dexie throws "table not part of transaction".
- The hooks expose `bodyweight: { weightCentikg, known, measuredAt }`. Only ExerciseComparison.tsx (lines ~102-135) renders it: the dated card line, the Update/Enter button and the sheet.
- The bodyweights table is accessed directly in: BodyweightSection.tsx, comparisonRepo.ts, statsRepo.ts, exerciseHistoryRepo.ts, backupRepo.ts, devSeed.ts, and in the tests comparisonRepo/statsRepo/exerciseHistoryRepo/historyRepo/devSeed/schema/backup tests, SessionVolumeCard/ExerciseComparison/BodyweightSection/exerciseHistoryPage/exerciseHistoryEntry tests (seeding with put/bulkPut, `clear()` in beforeEach, transaction table lists).
- Backup: format.ts `CURRENT_FORMAT_VERSION = 2`, strict `BackupObject` with `bodyweights: z.array(BodyweightRow)`, a duplicate-id check for bodyweights, and `MustBeTrue<Mutual<BodyweightRowType, Bodyweight>>` in RowTypeDriftChecks. `settings` is `z.record(z.string(), z.json())`. serialize.ts `AllData` has `bodyweights` (built in buildBackup, flattened in flattenBackup). The fixture fixtures/export-v1-sample.json has settings `{ "restSeconds": 120 }` and one bodyweight entry `weightCentikg: 8250`. parse.test.ts and backup.test.ts assert `formatVersion` 2 in places.
- e2e/phase3-data.ts and e2e/phase4-data.ts put `bodyweights: [] as Bodyweight[]` into an AllData. e2e/phase5-data.ts puts one 8000 entry (2026-10-01) into AllData (line ~332) and passes `data.bodyweights` into `statsInput` (line ~429). Its specs derive expectations through the same domain functions.
- Scripts: `npm run typecheck` (tsc), `npm run lint` (biome check .), `npm test -- <paths>` (vitest run), `npm run check` (all three), `npm run test:e2e -- <specs>` (Playwright, webServer `build:pages && preview` on E2E_PORT, base /training/), `npm run screenshots` (dev server on 127.0.0.1:5180, writes docs/screenshots/{train,workouts,stats}.png from the dev seed).
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Bodyweight edited once in Settings drives every bodyweight figure (setting, inline editor, read path, card line)</name>
  <files>src/db/settingsRepo.ts, src/app/commands/bodyweight.ts, src/app/commands/bodyweight.test.ts, src/domain/stats/bodyweight.ts, src/db/comparisonRepo.ts, src/db/comparisonRepo.test.ts, src/db/statsRepo.ts, src/db/statsRepo.test.ts, src/db/exerciseHistoryRepo.ts, src/db/exerciseHistoryRepo.test.ts, src/db/historyRepo.test.ts, src/ui/copy/bodyweight.ts, src/ui/settings/BodyweightSection.tsx, src/ui/settings/BodyweightSection.test.tsx, src/ui/session/BodyweightSheet.tsx (delete), src/ui/session/ExerciseComparison.tsx, src/ui/session/ExerciseComparison.test.tsx, src/ui/session/SessionVolumeCard.test.tsx, src/ui/stats/exerciseHistoryPage.test.tsx, src/ui/history/exerciseHistoryEntry.test.tsx</files>
  <behavior>
    - BodyweightSection.test (rewrite in place): the Bodyweight section still sits right after the Session section. With no setting the field is empty. Typing '82,4' and pressing Save bodyweight stores the settings row `bodyweightCentikg` = 8240, and the field then shows '82.4'. Typing 'abc' or '25' shows the invalid text and leaves the settings row absent. With a stored 8000 the field is prefilled '80'. There is no list of entries and no delete button.
    - bodyweight.test (update): parseBodyweightInput cases stay. saveBodyweight(database, 8240) resolves `{ kind: 'saved' }` and writes exactly one settings row. A second save overwrites it. 2999 and 30001 resolve `{ kind: 'invalid' }` and write nothing. The same-day/48-hour-window and deleteBodyweight cases are removed.
    - comparisonRepo.test (update the loadBodyweights case): no setting gives []. Setting 8300 gives exactly one entry with weightCentikg 8300 and measuredAt 0. A junk value (the string 'x', or 100) gives [].
    - ExerciseComparison.test (update): with setting 8000 a bodyweight card shows 'Bodyweight 80 kg' and its figures count 80 kg plus the added load, for this session and for last time. Without the setting it shows 'Bodyweight not set. Enter it in Settings.' No Update/Enter bodyweight button and no sheet exist. Cases that only tested the sheet or per-date resolution are removed. Per-date cases become single-setting cases with the expected numbers recomputed.
    - statsRepo/exerciseHistoryRepo/historyRepo/SessionVolumeCard/exerciseHistoryPage/exerciseHistoryEntry tests: seed the setting instead of entries, and clear the settings table instead of the bodyweights table in beforeEach scopes. A historyRepo case that relied on two dated entries uses one setting value, with its expected figures recomputed.
  </behavior>
  <action>
Build the single path Settings field -> command -> settings row -> loadBodyweights -> card/stat figures. The bodyweights Dexie table and the backup format stay untouched in this task (Task 2 removes them), so typecheck stays green at the commit.

1. src/db/settingsRepo.ts: add a bodyweight block after the Stats settings, in the style of `readWeeklySessionTarget`. Export `BODYWEIGHT_SETTING_KEY = 'bodyweightCentikg'`, `BODYWEIGHT_MIN_CENTIKG = 3000` and `BODYWEIGHT_MAX_CENTIKG = 30000`. Export `readBodyweightCentikg(value: unknown): number | null`, which returns a safe integer within the range and null otherwise (nothing rounded). Export `loadBodyweightCentikg(database): Promise<number | null>`, which reads `database.settings.get(BODYWEIGHT_SETTING_KEY)` through the reader. Comment: one value in Settings, the bodyweight for every session; imports can put any JSON under the key, so it is validated on read.

2. src/app/commands/bodyweight.ts: import the two range constants from settingsRepo and re-export them under the same names, so existing imports keep working. Keep parseBodyweightInput unchanged. Rewrite saveBodyweight(database, weightCentikg) to keep the same validation and outcome type, then `database.settings.put({ key: BODYWEIGHT_SETTING_KEY, value: weightCentikg })`. Return `{ kind: 'saved' }` (drop the `id` field from the 'saved' variant), and on error log the error name only, never the weight. Remove the `now` parameter, the day window, the `localDay`/`newId` imports and deleteBodyweight. Update the doc comments: one value, overwritten on each save.

3. src/domain/stats/bodyweight.ts: add the pure export `bodyweightEntries(weightCentikg: number | null): Bodyweight[]`. It returns [] for null, else one entry `{ id: 'setting', measuredAt: 0, weightCentikg }`. Doc comment: the bodyweight is one value in Settings; measuredAt 0 puts that entry on or before every session date, so `bodyweightOnOrBefore` resolves every session to it. Update the file header comment to match. Do not change `bodyweightOnOrBefore` or `localDateIn`.

4. src/db/comparisonRepo.ts: `loadBodyweights` becomes async. It returns `bodyweightEntries(await loadBodyweightCentikg(database))`, with the doc comment "The bodyweight setting as zero or one entry". In src/db/statsRepo.ts and src/db/exerciseHistoryRepo.ts, replace the bodyweights table in the transaction table list with the settings table, and fix any comment that says "entries".

5. src/ui/copy/bodyweight.ts: rewrite the copy as neutral and descriptive, with no praise, no exclamation marks, no targets, no RPE. Keys: `section: 'Bodyweight'`, `field: 'Bodyweight, kg'`, `notSet: 'Not set'` (input placeholder), `helper: 'Used for the volume and e1RM of bodyweight exercises.'`, `save: 'Save'`, `saveLabel: 'Save bodyweight'`, `invalid: 'Enter a weight between 30 and 300 kg.'`, `failed: 'Bodyweight not saved. Try again.'`, `card.line: (kg) => 'Bodyweight ${kg} kg'` (template literal), `card.notSet: 'Bodyweight not set. Enter it in Settings.'`. Remove formatEntryDate and every entry/sheet/delete key.

6. src/ui/settings/BodyweightSection.tsx: rewrite it as a single-value editor inside the same `SectionCard` (heading `bodyweightCopy.section`). Read the value with `useLiveQuery(() => loadBodyweightCentikg(db), [])`. Keep `text` state as `string | null`, where null means untouched: the input shows `formatKg(stored)`, or '' when unset. Chakra `Field.Root invalid={error === 'invalid'}` contains: `Field.Label` (fontSize 13px, fg.muted) with `bodyweightCopy.field`; a `Flex gap="2"` with an `Input` (inputMode decimal, autoComplete off, h 12, flex 1, minW 0, fontSize 16px, borderRadius 2xl, bg bg, placeholder notSet, Enter key submits) and a `Button` (colorPalette accent, minH 12, px 5, aria-label saveLabel, text save, disabled while busy); `Field.ErrorText` with invalid. Below the field: helper Text (13px, fg.muted), and when the save failed a `Text role="alert"` with failed (danger.fg). Submit: parseBodyweightInput, then null gives 'invalid'. Otherwise call saveBodyweight(db, value) with a single-flight ref like the old sheet. On 'saved' call `requestBackup('settings-change')` and reset text to null, so the field shows the stored value. Chakra style props only; no className or CSS. Remove the entry list, ConfirmDialog, TrashIcon, DataList/SettingsRow usage and the sheet.

7. Delete src/ui/session/BodyweightSheet.tsx.

8. src/ui/session/ExerciseComparison.tsx: replace the bodyweight HStack + Button + sheet block with one `Text fontSize="13px" color="fg.muted"`. When `data.bodyweight.known` it shows `bodyweightCopy.card.line(formatKg(data.bodyweight.weightCentikg))`, else `bodyweightCopy.card.notSet`. Remove the sheetOpen state, the sheet import, the formatEntryDate import and any import that is now unused. The hooks stay unchanged.

9. Update the tests listed in <behavior>. Seed the setting with `settings.put({ key: BODYWEIGHT_SETTING_KEY, value })` and reset with the settings table's `clear()`. Remove the cases that only covered the removed behaviour (the sheet, entry deletion, same-day replace, per-date resolution through the DB). Keep them as single-value cases where the figure itself is still worth checking. Do not add new test files.
  </action>
  <verify>
    <automated>npm run typecheck && npm run lint && npm test -- src/app/commands/bodyweight.test.ts src/db/comparisonRepo.test.ts src/db/statsRepo.test.ts src/db/exerciseHistoryRepo.test.ts src/db/historyRepo.test.ts src/ui/settings src/ui/session src/ui/stats/exerciseHistoryPage.test.tsx src/ui/history/exerciseHistoryEntry.test.tsx src/ui/copy src/domain/stats</automated>
    <automated>test ! -e src/ui/session/BodyweightSheet.tsx # the file exists at 0b1e2a8; this task deletes it</automated>
    <automated>test "$(grep -v '^\s*//' src/db/settingsRepo.ts | grep -c 'BODYWEIGHT_SETTING_KEY')" -ge 1 # [HEAD=0 EXPECT>=1]</automated>
    <automated>test "$(grep -v '^\s*//' src/db/comparisonRepo.ts | grep -c 'loadBodyweightCentikg')" -ge 1 # [HEAD=0 EXPECT>=1]</automated>
  </verify>
  <done>In Settings, typing a bodyweight and pressing Save stores one `bodyweightCentikg` row, and the field shows it. Invalid input shows the error and writes nothing. The bodyweight sheet file is gone. The exercise card shows 'Bodyweight X kg' or the not-set line, with no button. Every bodyweight-load figure reads the setting. Typecheck, Biome and the listed unit tests pass. The work is committed.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Existing data and backups carry over: Dexie v3 migration, backup formatVersion 3 with MIGRATIONS[2], dev seed, e2e fixtures, screenshots</name>
  <files>src/db/schema.ts, src/db/schema.test.ts, src/db/backupRepo.ts, src/domain/backup/serialize.ts, src/domain/backup/format.ts, src/domain/backup/migrations.ts, src/domain/backup/parse.test.ts, src/domain/backup/backup.test.ts, src/db/devSeed.ts, src/db/devSeed.test.ts, src/app/backup/scheduler.ts, e2e/phase3-data.ts, e2e/phase4-data.ts, e2e/phase5-data.ts, docs/screenshots/train.png, docs/screenshots/stats.png, docs/screenshots/workouts.png</files>
  <precondition>The Playwright Chromium binary is installed (`npm run e2e:install` if test:e2e reports it missing). Ports 4194 and 5180 are free (`lsof -i :4194` and `lsof -i :5180` print nothing). If 4194 is taken, use another free E2E_PORT, never 4410.</precondition>
  <reversibility rating="one-way">Dropping the bodyweights store deletes the on-device bodyweight history except the newest value. This is what the user asked for. Older backup files keep the entries.</reversibility>
  <behavior>
    - schema.test (extend the existing 'schema v2 upgrade' case, no new case): the legacy v1 database also gets two bodyweight rows (measuredAt 100 -> 8000, measuredAt 200 -> 8240). After opening through createDb the settings row `bodyweightCentikg` is 8240, the table names no longer include bodyweights, and the IndexedDB object store names exclude it. Session/durationSeconds assertions are unchanged. DATA_TABLE_NAMES expectations become the six data tables, and any `verno` expectation becomes 3.
    - parse.test (update the existing v1-fixture and v2 cases): the v1 sample parses as formatVersion 3 with `settings.bodyweightCentikg === 8250`, `settings.restSeconds === 120` kept, and no bodyweights key. Round-trip cases expect formatVersion 3.
    - backup.test (update): AllData fixtures carry no bodyweights. A former bodyweight entry fixture becomes a settings row. formatVersion expectations become 3. Export, then import, round-trips the bodyweight setting.
    - devSeed.test (update): the seed writes the `bodyweightCentikg` setting instead of 8 entries.
  </behavior>
  <action>
1. src/db/schema.ts: remove the bodyweights EntityTable from `TrainingDb` and remove 'bodyweights' from `DATA_TABLE_NAMES`. Fix that comment and any other "seven" to "six". Keep `interface Bodyweight` with a new doc comment: the in-memory bodyweight entry the stats read, built from the `bodyweightCentikg` setting by `bodyweightEntries`; not stored since schema v3. Add `database.version(3).stores({ bodyweights: null }).upgrade((tx) => ...)` after version(2), and leave versions 1 and 2 untouched. The callback reads `tx.table('bodyweights').orderBy('measuredAt').last()`. When a row exists, it then reads `tx.table('settings').get(BODYWEIGHT_SETTING_KEY)` (imported from ./settingsRepo; that module only type-imports schema, so there is no runtime cycle). Only when no row exists, it puts `{ key: BODYWEIGHT_SETTING_KEY, value: latest.weightCentikg }`. Return the chained Dexie promise and await nothing non-Dexie, as the version(2) comment explains. Dexie runs this callback before it deletes the store (planner-verified in dexie.mjs). Update the version comments: v3 moves the newest bodyweight entry into the setting and drops the store. If the schema test shows the table already gone inside the callback, split the work: version(3) gets the upgrade only, and version(4) gets `stores({ bodyweights: null })`. Record that in the SUMMARY.

2. src/db/backupRepo.ts and src/domain/backup/serialize.ts: remove bodyweights from `AllData`, `readAllData`, `replaceAllData`, `buildBackup` and `flattenBackup`, plus the Bodyweight import. Doc comments say six data tables, and buildBackup's ordering comment no longer mentions bodyweights.

3. src/domain/backup/format.ts: set `CURRENT_FORMAT_VERSION = 3`. Update the header comment: formatVersion 3 dropped bodyweights[] (the bodyweight is settings.bodyweightCentikg), and MIGRATIONS[2] moves the newest entry of a version 2 file there. Remove `BodyweightRow`, its key in `BackupObject`, the bodyweights duplicate-id check, the `BodyweightRowType` alias, its RowTypeDriftChecks entry and the Bodyweight import.

4. src/domain/backup/migrations.ts: add the Migration `moveBodyweightToSetting` and register it as key 2 (`{ 1: addSessionDuration, 2: moveBodyweightToSetting }`). It runs on raw, unvalidated data and never mutates its input. When `raw.bodyweights` is not an array, return `{ ...raw }`: a v2 file is always an array, and the strict v3 schema rejects anything else. When it is an array, pick the newest entry among the plain objects with a finite-number `measuredAt` and a non-negative safe-integer `weightCentikg` (largest measuredAt; on a tie, the later one). Build the result without the bodyweights key. When an entry was found, `raw.settings` is a plain object, and settings has no own `bodyweightCentikg`, set the result's settings to a copy plus `bodyweightCentikg: weightCentikg`. Range validation stays with readBodyweightCentikg on read. Update the MIGRATIONS doc comment to name key 2. Use the BODYWEIGHT_SETTING_KEY constant if importing it from src/db/settingsRepo keeps the domain module free of runtime Dexie imports (settingsRepo has only a type import). Otherwise use the literal key with a comment pointing at the constant.

5. src/db/devSeed.ts: the skip check counts an existing `bodyweightCentikg` settings row instead of bodyweight entries. Rename weightCount accordingly. Replace the bodyweight series with one settings row `{ key: BODYWEIGHT_SETTING_KEY, value: toCentikg(83.4) }`, written in the same transaction (settings table in the scope instead of bodyweights). Do not draw extra random numbers before the sessions are built. Update the doc comments ("a bodyweight setting"). The seed stays referenced only from the dev/demo paths (CLAUDE.md convention).

6. src/app/backup/scheduler.ts: change only the comment on line 8 to "from a stored setting (bodyweight included)".

7. e2e/phase3-data.ts and e2e/phase4-data.ts: remove the bodyweights line and the Bodyweight type import. e2e/phase5-data.ts: drop the bodyweights array and set `settings: [{ key: BODYWEIGHT_SETTING_KEY, value: 8000 }]`. In `statsInput`, pass `bodyweights: bodyweightEntries(readBodyweightCentikg(data.settings.find((row) => row.key === BODYWEIGHT_SETTING_KEY)?.value))`, importing from '../src/db/settingsRepo' and '../src/domain/stats/bodyweight'. Remove the Bodyweight import.

8. Update the tests in <behavior>. No new test files and no new e2e specs.

9. Run `npm run screenshots` (dev seed, 390px). If any docs/screenshots/*.png changed, commit the changed images with this task (CLAUDE.md convention). If none changed, record that in the SUMMARY.

10. No push, tag, release or deploy.
  </action>
  <verify>
    <automated>npm run check</automated>
    <automated>test "$(grep -v '^\s*//' src/db/schema.ts | grep -c 'bodyweights: null')" -ge 1 # [HEAD=0 EXPECT>=1]</automated>
    <automated>test "$(grep -v '^\s*//' src/domain/backup/format.ts | grep -cE 'CURRENT_FORMAT_VERSION[[:space:]]*=[[:space:]]*3')" -ge 1 # [HEAD=0 EXPECT>=1]</automated>
    <automated>test "$(grep -v '^\s*//' src/domain/backup/migrations.ts | grep -c 'moveBodyweightToSetting')" -ge 2 # [HEAD=0 EXPECT>=2]</automated>
    <automated>E2E_PORT=4194 npm run test:e2e -- e2e/export-import.spec.ts e2e/stats.spec.ts e2e/exercise-history.spec.ts e2e/volume.spec.ts</automated>
  </verify>
  <done>Opening a v2 database with bodyweight entries leaves exactly one `bodyweightCentikg` setting (the newest weight), and the bodyweights store is gone. Exports are formatVersion 3 without bodyweights. Old v1/v2 files import with their newest entry as the setting. The dev seed writes the setting. `npm run check` and the four e2e specs pass (their webServer runs build:pages, which also checks that the seed stays out of the standard build). Screenshots are regenerated, and committed if they changed. The work is committed.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| imported backup file -> app | An untrusted JSON file (any formatVersion up to 3) goes through migrateToCurrent and the strict Zod schema into the database. The new path is settings.bodyweightCentikg and MIGRATIONS[2]. |
| stored database (v2) -> schema v3 upgrade | Existing on-device rows are rewritten once by the Dexie upgrade transaction. |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-ogd-01 | Tampering | settings.bodyweightCentikg from an imported file; MIGRATIONS[2] | medium | mitigate | readBodyweightCentikg accepts only a safe integer 3000..30000, else null ("not set", added load only), so a junk value can never become a silent wrong figure. MIGRATIONS[2] skips malformed entries, never mutates its input, and never overwrites an existing settings key. Leftover keys still hit the strict v3 schema. |
| T-ogd-02 | Denial of service (data loss) | Dexie version(3) upgrade | high | mitigate | The upgrade chains Dexie promises only, inside the versionchange transaction. Dexie deletes the store only after the callback resolves (verified in dexie.mjs). Any failure aborts the whole upgrade and leaves the v2 data intact. The schema v2-upgrade test opens a legacy database with two entries and asserts the newest value lands in the setting. |
| T-ogd-03 | Information disclosure | saveBodyweight error logging | low | mitigate | It logs the error name only, never the weight, as before. |
| T-ogd-SC | Tampering | npm/pip/cargo installs | low | accept | No package is installed. `npm run e2e:install` (only if the browser is missing) fetches the browser for the already-pinned @playwright/test. |
</threat_model>

<verification>
- `npm run check` (Biome, tsc, all unit tests) passes.
- `E2E_PORT=4194 npm run test:e2e -- e2e/export-import.spec.ts e2e/stats.spec.ts e2e/exercise-history.spec.ts e2e/volume.spec.ts` passes.
- src/ui/session/BodyweightSheet.tsx no longer exists. tsc proves nothing imports it, and nothing reaches the bodyweights table through the TrainingDb type.
- `git diff --stat 0b1e2a8` lists only paths in files_modified/files_deleted (plus this item's SUMMARY). This item and sibling 261206-ogc share no file.
- No push, tag, release or deploy.
</verification>

<success_criteria>
- Bodyweight is one value edited inline in Settings, with no entry history, no sheet and no delete.
- Bodyweight-load volume and e1RM everywhere use that value.
- An existing database and older backups keep the newest bodyweight as the setting. New exports are formatVersion 3.
- No RPE, no motivational copy; Chakra style props only.
</success_criteria>

<output>
Create `/Users/jop/Documents/Projects/jophj/training/.planning/quick/261206-ogd-bodyweight-as-a-single-setting-remove-bo/261206-ogd-SUMMARY.md` when done. Record whether the single version(3) drop+upgrade worked or had to be split, and whether the README screenshots changed.
</output>
