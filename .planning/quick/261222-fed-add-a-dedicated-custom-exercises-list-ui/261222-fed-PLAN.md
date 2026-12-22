---
phase: quick-261222-fed
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/db/exerciseRepo.ts
  - src/db/exerciseRepo.test.ts
  - src/ui/copy/exercises.ts
  - src/ui/copy/settings.ts
  - src/ui/screens/CustomExercises.tsx
  - src/ui/screens/Settings.tsx
  - src/ui/App.tsx
  - src/ui/App.test.tsx
  - src/ui/settings/CustomExercises.test.tsx
  - src/ui/components/ExerciseFormSheet.tsx
  - src/platform/backButton.ts
  - src/platform/backButton.test.ts
  - src/app/backup/scheduler.ts
  - e2e/export-import.spec.ts
  - e2e/custom-exercises.spec.ts
  - docs/screenshots/train.png
  - docs/screenshots/workouts.png
  - docs/screenshots/stats.png
autonomous: true
requirements: [EXER-03, PLAT-03]

estimate:
  tokens: 60000
  raw_tokens: 60000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "Settings has an Exercises card, after Stats, with one 'Custom exercises' row. Its value is a link showing the number of non-archived custom exercises, and tapping it opens the Custom exercises screen."
    - "The Custom exercises screen lists every non-archived custom exercise in alphabetical order with its equipment and primary muscle. Bundled and archived exercises never appear, and the Settings count always equals the number of rows."
    - "Tapping a row opens the existing edit form prefilled. Save changes updates the same exercise row (same id) and the list shows the new values at once."
    - "With no custom exercises the screen shows a short neutral empty state that says how one is created. There is no create, delete or archive control on the screen."
    - "The header Back and Android Back both return to Settings, also when the screen was opened directly by its address. With the edit form open, Android Back closes the form only and saves nothing."
    - "A saved edit requests the rolling backup, like every other stored change."
  artifacts:
    - path: "src/ui/screens/CustomExercises.tsx"
      provides: "Full-screen list of custom exercises with the edit sheet, empty state and load-failure state"
      contains: "CustomExercises"
    - path: "src/db/exerciseRepo.ts"
      provides: "loadCustomExercises: the one query behind both the list and the Settings count"
      contains: "loadCustomExercises"
    - path: "src/ui/settings/CustomExercises.test.tsx"
      provides: "Screen tests through App: open from Settings, filter, order, edit, empty, failure, Back, backup"
      contains: "CustomExercises"
    - path: "e2e/custom-exercises.spec.ts"
      provides: "Real-browser path: Settings, list, edit, Back to Settings"
      contains: "custom"
  key_links:
    - from: "src/ui/screens/Settings.tsx"
      to: "src/ui/screens/CustomExercises.tsx"
      via: "wouter Link to /settings/exercises, routed in src/ui/App.tsx"
      pattern: "/settings/exercises"
    - from: "src/ui/screens/CustomExercises.tsx"
      to: "src/ui/components/ExerciseFormSheet.tsx"
      via: "edit mode with the tapped exercise"
      pattern: "ExerciseFormSheet"
    - from: "src/ui/screens/CustomExercises.tsx"
      to: "src/db/exerciseRepo.ts"
      via: "useLiveQuery over loadCustomExercises"
      pattern: "loadCustomExercises"
    - from: "src/platform/backButton.ts"
      to: "src/ui/screens/Settings.tsx"
      via: "backFallback('/settings/exercises') returns '/settings'"
      pattern: "settings"
---

<objective>
Add a dedicated Custom exercises screen, opened from Settings, that lists all non-archived custom
exercises and lets the user edit each one with the existing edit form.

Purpose: today a custom exercise can only be edited after finding it in an exercise search. The user
wants to see all of them in one place and correct them there.
Output: a `/settings/exercises` route and screen, an Exercises card in Settings, one repo query, Back
handling, and tests.

Design choices (settled here, do not revisit):

- Entry point: a new "Exercises" card in Settings directly after the Stats card. The existing
  "Custom exercises" count row moves there from the Data card, and its value becomes the link. It is
  moved, not duplicated, because the Data card sits near the bottom of a long screen.
- Route: `/settings/exercises`. `/exercises/:exerciseId` is already the history page of one exercise
  and falls back to Stats, so the list does not go under that prefix.
- A whole row is the tap target and opens the edit form (one action per row).
- The shared form's Back button reads "Back to search" today, which would be wrong here, so the label
  becomes a prop.
- Out of scope, because it was not asked for: creating, deleting or archiving exercises, search or
  filtering on the list, and bundled exercises.
</objective>

<execution_context>
@.claude/gsd-core/workflows/execute-plan.md
@.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@.claude/CLAUDE.md
@src/ui/components/ExerciseFormSheet.tsx
@src/ui/screens/ExerciseHistory.tsx
@src/ui/screens/Settings.tsx
@src/ui/settings/StatsSettingsSection.tsx
@src/platform/backButton.ts
@src/db/exerciseRepo.ts
@src/ui/copy/exercises.ts
@src/ui/copy/settings.ts

Facts about the current tree that the tasks rely on:

- `updateExercise` (src/app/commands/createExercise.ts) already rejects bundled and archived rows,
  duplicates and invalid values. Do not change it.
- `ExerciseFormSheet` takes `open`, `onClose` and `mode`. Its edit mode is
  `{ kind: 'edit', exercise, onUpdated(name) }`, where `exercise` accepts a stored `Exercise` row. It
  already registers Android Back through `useBackClose`.
- `useLeave()` (src/ui/hooks/useTrackedHashLocation.ts) goes one step back when an in-app entry is
  behind the screen, else replaces the route with `backFallback(path)`.
- Tests outside this feature find the Settings row by its label and read the text of its value cell:
  src/ui/App.test.tsx, src/ui/settings/ImportFlow.test.tsx and e2e/export-import.spec.ts. The label
  text `Custom exercises` must appear exactly once on Settings, and the value cell's text must be
  only the number.
- All visible text and aria labels come from src/ui/copy (tests and Biome enforce it). Copy is
  neutral: no exclamation marks and no motivational wording.
- UI is Chakra components and style props only.

Git: stay on `feat/edit-custom-exercises`. The working tree has many unrelated modified files under
`.claude/`; stage only the files a task names, by path. Commit messages carry no Co-Authored-By or
Claude attribution. Do not push.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Open the list from Settings and edit one exercise, end to end</name>
  <files>src/db/exerciseRepo.ts, src/db/exerciseRepo.test.ts, src/ui/copy/exercises.ts, src/ui/copy/settings.ts, src/ui/screens/CustomExercises.tsx, src/ui/App.tsx, src/ui/screens/Settings.tsx, src/ui/App.test.tsx, src/ui/settings/CustomExercises.test.tsx, e2e/export-import.spec.ts</files>
  <read_first>
    - src/ui/screens/ExerciseHistory.tsx: the full-screen frame (header, IconButton with BackIcon, scrolling body) and the LOADING / FAILED live-query pattern
    - src/ui/workouts/SavedWorkoutList.tsx: aria-label plus aria-describedby on a row, and the empty state markup
    - src/ui/settings/StatsSettingsSection.tsx: the look of a tappable value in a SettingsRow
    - src/ui/stats/exerciseHistoryPage.test.tsx and src/ui/settings/StatsSettingsSection.test.tsx: test scaffolding (App render, hoisted loader override, scheduler mock)
  </read_first>
  <behavior>
    - loadCustomExercises returns only rows with source custom and archivedAt null, ordered by name ignoring case ("bent row", "Cable Row", "Zercher Squat").
    - From `#/settings` with two active custom rows, one archived custom row and one bundled row, the link named settingsCopy.exercises.customName(2) opens `#/settings/exercises`. The screen has the level 1 heading exercisesCopy.list.title, exactly two row buttons in alphabetical order, each described by "Equipment · Muscle", and no bottom navigation.
    - Tapping a row opens the dialog exercisesCopy.edit.title with the stored name. Changing the name and tapping exercisesCopy.edit.submit closes the dialog, the row shows the new name, the stored row keeps its id and the exercise count is unchanged.
    - With no custom rows (bundled rows present), the empty heading and body show and there is no row button.
    - When the loader rejects, an element with role alert shows exercisesCopy.list.error and the header Back is still there. While the first answer is pending, neither the empty state nor the alert shows.
  </behavior>
  <action>
Write the failing tests first (the repo test in src/db/exerciseRepo.test.ts, the screen tests in src/ui/settings/CustomExercises.test.tsx rendering App with the shared render helper), then implement.

Repo: in src/db/exerciseRepo.ts export `loadCustomExercises(database: TrainingDb): Promise<Exercise[]>`. Read through the existing `source` index, drop archived rows in memory (archivedAt is not indexed) and sort with localeCompare on name. No schema change.

Copy: in src/ui/copy/exercises.ts add `exercisesCopy.list` with title "Custom exercises", back "Back", emptyHeading "No custom exercises.", emptyBody "To create one, type a new name when adding an exercise to a session or workout." and error "Custom exercises could not be loaded.". In src/ui/copy/settings.ts add `settingsCopy.exercises` with heading "Exercises", customRow "Custom exercises" and customName(n) giving "Open custom exercises, now {n}", and remove the `exercises` key from `settingsCopy.data`. Update its two users outside Settings: src/ui/App.test.tsx and e2e/export-import.spec.ts read `settingsCopy.exercises.customRow` instead.

Screen: create src/ui/screens/CustomExercises.tsx exporting `CustomExercises`. Use the ExerciseHistory frame layout: fixed header with a 48px Back IconButton that calls useLeave(), a 20px level 1 heading, and a scrolling main with the safe-area insets. The title always shows. Read the rows with useLiveQuery over loadCustomExercises, catching inside the querier and using the same loading and failed sentinels, so nothing renders under the header before the first answer. Each row is one full-width chakra.button on bg.panel with 2xl radius, at least 64px high, with a visible focus outline: name (16px semibold, wraps to at most two lines, breaks long words), the meta line from exercisesCopy.search.meta with equipmentLabel and muscleLabel, and the visible word exercisesCopy.edit.action on the right in fg.muted. Its aria-label is exercisesCopy.edit.label(name) and aria-describedby points at the meta line. The empty state follows SavedWorkoutList (semibold heading line, muted body line).

Editing: keep the tapped row and the open flag as two separate state values, as ExerciseSearch does, so the form does not lose its exercise during the closing animation. Render ExerciseFormSheet in edit mode only once a row has been tapped, and close it in onUpdated. The live query refreshes the list, so do not patch rows by hand.

Route: in src/ui/App.tsx add `/settings/exercises` next to the `/settings` route, outside TabLayout.

Settings: in src/ui/screens/Settings.tsx derive the count from loadCustomExercises so it can never disagree with the list, keep the current `?? 0` while loading, remove the row from the Data card, and add a SectionCard headed settingsCopy.exercises.heading right after StatsSettingsSection. It holds one SettingsRow whose value is a Button with asChild wrapping wouter's Link to `/settings/exercises`, styled like the Stats value buttons (gray subtle, 48px high), containing the count and a decorative ChevronRightIcon, with aria-label settingsCopy.exercises.customName(count). Use wouter's Link and not a plain hash anchor: only router navigations record the in-app depth that Back reads.

Commit as feat(quick-261222-fed) with only this task's files.
  </action>
  <verify>
    <automated>npm run test -- src/db/exerciseRepo.test.ts src/ui/settings src/ui/App.test.tsx src/ui/shell.test.tsx src/ui/copy && npm run typecheck && npm run lint</automated>
  </verify>
  <done>From Settings the row opens the list, the list shows exactly the active custom exercises, and an edit made there is stored on the same row and visible at once. ImportFlow.test.tsx passes unmodified.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Back behaviour, the form's Back label, and the backup request</name>
  <files>src/platform/backButton.ts, src/platform/backButton.test.ts, src/ui/components/ExerciseFormSheet.tsx, src/ui/copy/exercises.ts, src/ui/screens/CustomExercises.tsx, src/app/backup/scheduler.ts, src/ui/settings/CustomExercises.test.tsx</files>
  <read_first>
    - src/platform/backButton.ts and src/platform/backButton.test.ts: the fallback table and its negative cases
    - src/ui/stats/exerciseHistoryPage.test.tsx, the "Back" describe block: how in-app depth and history.back are tested in happy-dom
  </read_first>
  <behavior>
    - backFallback('/settings/exercises') is '/settings'. '/settings', '/settings/' and '/settings/a/b' have no fallback.
    - dispatchBack for '/settings/exercises' is 'replace-fallback' without history and 'history-back' with it.
    - Opened directly at `#/settings/exercises`, the header Back lands on `#/settings` without calling history.back. With an in-app entry behind it, it calls history.back once.
    - With the edit form open and a changed name, dispatchBack returns 'closed', the form closes, the route is unchanged and the stored row is unchanged.
    - On this screen the form's Back button reads exercisesCopy.edit.back. In ExerciseSearch it still reads "Back to search".
    - A successful save calls requestBackup once with 'exercise-change'. A duplicate-name rejection and leaving the form without saving never call it.
  </behavior>
  <action>
Write the failing tests first, mocking src/app/backup/scheduler in CustomExercises.test.tsx the way StatsSettingsSection.test.tsx does.

Back: add one line to the prefix table in `backFallback` that maps a single segment under `/settings/` to `/settings`, in the same anchored regex style, and extend its doc comment. Extend backButton.test.ts; its existing assertions stay as they are.

Form label: add an optional `backLabel` prop to ExerciseFormSheet that defaults to exercisesCopy.create.back, pass it to the inner form and use it for the close button. Add `exercisesCopy.edit.back` with the text "Back to list" and pass it from CustomExercises. ExerciseSearch and its tests do not change.

Backup: add 'exercise-change' to `BackupReason` in src/app/backup/scheduler.ts and to its doc comment (editing a custom exercise). In ExerciseFormSheet call `void requestBackup('exercise-change')` when updateExercise returns updated, before onUpdated. It belongs in the form because that is the only caller of updateExercise, so an edit made from an exercise search is covered as well. Leave the create path as it is.

Commit as feat(quick-261222-fed) with only this task's files.
  </action>
  <verify>
    <automated>npm run test -- src/platform/backButton.test.ts src/app/backup src/ui/settings/CustomExercises.test.tsx src/ui/components/ExerciseSearch.test.tsx && npm run typecheck && npm run lint</automated>
  </verify>
  <done>Header Back and Android Back both return to Settings from any way in, Android Back with the form open only closes the form, the Back label fits the screen, and a saved edit requests a backup exactly once.</done>
</task>

<task type="auto">
  <name>Task 3: Real-browser check, full project check and README screenshots</name>
  <files>e2e/custom-exercises.spec.ts, docs/screenshots/train.png, docs/screenshots/workouts.png, docs/screenshots/stats.png</files>
  <precondition>Port 4173 is free and Playwright's Chromium 1255 is in the default browser cache (it was at planning time); if Chromium is missing, run `npm run e2e:install` once and use `npm run test:e2e --` in place of `npx playwright test`.</precondition>
  <action>
Create e2e/custom-exercises.spec.ts with one test at a 360px wide viewport. happy-dom does not replay hash history, so this is the only automated proof of the real Back path. Steps: open the app, import fixtures/export-v1-sample.json with importBackupFile from e2e/phase3-data.ts (it holds one custom exercise, "Cable Row", and ends on Settings), tap the link settingsCopy.exercises.customName(1), expect the URL to end in `#/settings/exercises` and the heading, tap the row exercisesCopy.edit.label('Cable Row'), rename it to a 60-character name without spaces, save, expect the renamed row and no "Cable Row" row, check that the page does not scroll sideways with documentScrollWidth from e2e/phase5-data.ts, tap the header Back, and expect `#/settings` with the count link still at 1. Take all names from the copy modules.

Run the full unit check, then the two affected specs.

README screenshots: the project rule asks to regenerate them after any visible UI change. The three pictured screens (Train, Workouts, Stats) are not touched here, so expect differences only from the seed's relative dates. The screenshots run starts its own dev server on port 5180 and cannot share it. Check the port first with `lsof -nP -iTCP:5180 -sTCP:LISTEN`. If it is free, run `npx playwright test -c playwright.screenshots.config.ts`, look at the three images, and commit the ones that changed. If something is listening (the user's own `npm run dev` was at planning time), do not stop it and do not edit the config: skip this step and state in the SUMMARY that the screenshots were not regenerated, why, and that `npm run screenshots` does it once the port is free.

Commit the spec as test(quick-261222-fed) and any changed images as docs(quick-261222-fed).
  </action>
  <verify>
    <automated>npm run check && npx playwright test e2e/custom-exercises.spec.ts e2e/export-import.spec.ts</automated>
    <human-check>On the phone build: Settings, Exercises, Custom exercises. The list is readable with one hand, a row opens the edit form, and hardware Back goes form, list, Settings in that order.</human-check>
  </verify>
  <done>Biome, tsc and all unit tests pass, both specs pass in mobile Chromium, and the screenshots are either regenerated and committed or reported as skipped with the reason.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Edit form to IndexedDB | Typed text and select values are written to a catalog row |
| Imported backup to list | Exercise names and labels in the list may come from an imported file |
| URL hash to router | A hand-typed address can open the screen directly |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261222-fed-01 | Tampering | src/ui/screens/CustomExercises.tsx, updateExercise | medium | mitigate | The screen writes only through the existing updateExercise, which re-reads the row in one transaction, rejects bundled and archived rows, and checks name, vocabulary and duplicates. No second write path is added. |
| T-261222-fed-02 | Tampering | exercise names rendered in the list | low | mitigate | Names render as React text and attribute values only, never as HTML. Long unbroken names wrap (checked in the e2e spec). |
| T-261222-fed-03 | Denial of Service | live query failure on the screen | low | mitigate | The querier catches and the screen shows a neutral error with Back available, since the app has no error boundary. |
| T-261222-fed-04 | Spoofing | deep link and Back target | low | mitigate | The route takes no parameter, and backFallback returns a fixed '/settings', never text from the URL. |
| T-261222-fed-05 | Information Disclosure | logging and backup request | low | accept | No exercise name is logged. requestBackup writes only to the folder the user already chose and does nothing without one. |
| T-261222-fed-SC | Tampering | npm installs | low | accept | This plan installs no packages; package.json and package-lock.json do not change. |
</threat_model>

<verification>
- `npm run check` passes.
- `npx playwright test e2e/custom-exercises.spec.ts e2e/export-import.spec.ts` passes. Its web server runs `npm run build:pages`, which also checks that the standard build contains no sample seed.
- `git diff --stat` against the starting commit lists only files from `files_modified`.
</verification>

<success_criteria>
- All custom exercises are visible on one screen reachable from Settings, and each can be edited there.
- Archived and bundled exercises never show, and an empty catalog shows the empty state.
- Back works from the header and on Android, including with the edit form open.
- Editing from an exercise search still works and still reads "Back to search".
</success_criteria>

<output>
Create `.planning/quick/261222-fed-add-a-dedicated-custom-exercises-list-ui/261222-fed-SUMMARY.md` when done. Do not commit it; the orchestrator does.
</output>
