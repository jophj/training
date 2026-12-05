# Phase 4: Saved Workouts & History - Research

**Researched:** 2026-12-05
**Domain:** Local-first Dexie/React command + live-query layer: saved single-day workouts, structural diff at Finish, in-session reorder, past-session editing, hash routes and Android Back
**Confidence:** HIGH for the data/command layer (read against merged code and probed on Dexie 4.4.7); MEDIUM for integration with Phase 2 waves 4-6 and all of Phase 3 (planned, not merged)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
### Saved workout data and storage
- Saved workouts use the shipped schema v1 `templates` table (id, name, label, labelKey, slots [{slotId, exerciseId}], createdAt, updatedAt) and the existing session fields (sourceTemplateId, baseSlots, baseTemplateUpdatedAt, sessionExercises.slotId). No Dexie version(2) and no formatVersion change in this phase; Phase 1's exporter and importer already carry templates and these session fields — **Reversibility:** costly — any field added later (an archive flag, a manual list order, a per-slot note) needs a Dexie version(2) block plus export formatVersion 2 with an importer migration, because every row schema in src/domain/backup/format.ts is a strictObject.
- A saved workout carries its own session label (template.label and labelKey), separate from its display name. At creation the label defaults to the name, or to the session's label when saving a finished session. Renaming the workout never changes its label. A session started from it uses that label, adopting the casing of earlier sessions with the same labelKey (Phase 2 rule) — **Reversibility:** costly — labelKey decides which sessions are compared (volume bar, start-screen last volume, history grouping); deriving the label from the name instead would silently move future sessions to a new comparison group after any rename.
- A saved workout's "last date" and "last volume" come from the newest finished session with the same labelKey that has at least one non-warm-up set, whatever its origin (improvised or from any saved workout), using Phase 3's baseline rule and volume function. sourceTemplateId is not used for comparisons — **Reversibility:** costly — this is the same rule the live volume bar uses (Phase 3), and research Anti-Pattern 4 rejects comparing by template id; changing it makes Train and the live bar disagree.
- Deleting a saved workout hard-deletes its row after a confirmation. Sessions started from it keep their sourceTemplateId, now dangling; this is allowed (the import validator checks only exercise references) and makes Finish skip the update prompt for such a session — **Reversibility:** costly — soft delete or undo would need an archived field, so a Dexie version(2) block and formatVersion 2.
- An exercise appears at most once in a saved workout, matching the Phase 2 rule of one card per exercise per session. The editor refuses a duplicate; picking an exercise already in the list highlights its row instead — **Reversibility:** costly — the Finish diff and the start command rely on one slot per exercise; allowing duplicates later means changing the session rule too.

### Navigation and routes
- Hash routes: `#/workouts` (Saved list, Workouts tab root), `#/workouts/new` and `#/workouts/:templateId` (full-screen editor outside TabLayout, like /settings), `#/history` (History list, shown under the Workouts tab), `#/history/:sessionId` (full-screen session detail and edit). Starting a workout still lands on `#/session` — **Reversibility:** costly — routes are the app's internal URL contract (Back handling in src/platform/backButton.ts, links from Train and from notifications); renaming them later means touching every link and the Back matrix.
- No new npm dependency in this phase. Reordering, in the editor and in the live session, uses Move up and Move down buttons (48px) instead of a drag-and-drop library — **Reversibility:** costly — a dependency adds supply-chain review and bundle weight, and touch drag-and-drop inside scrolling sheets is a known Android WebView trouble spot; up and down buttons can be swapped for drag later without touching data.

### Update at Finish (SESS-13)
- The diff is structural only, comparing the session's baseSlots snapshot with its sessionExercises through slotId. A change is one of: a removed slot, a swapped slot (same slot, different exercise), an added exercise (slotId null), or a changed order of the surviving slots (one change for the whole order). Set values (kg, reps, RIR, number of sets) are never written into a saved workout — **Reversibility:** costly — the slotId linkage is written at session start and the change list is what the user approves; a different change model later cannot recover what earlier sessions did.
- An exercise still in the session with zero sets is unchanged, not removed: only an explicit Remove counts, so a short session never trims the workout (research ARCHITECTURE.md).
- All toggles start off. Toggled changes are applied in the same Dexie transaction that finishes the session, and the template's updatedAt is bumped. If nothing is toggled, the saved workout is not written at all.

### History editing (HIST-02)
- A set added to a past session gets loggedAt equal to the loggedAt of the previous set on that exercise card (the session's startedAt if the card has no sets), never the current time. Editing a set's kg, reps, RIR or type never changes any timestamp — **Reversibility:** costly — Phase 2's lastTimeSets and the LOG-02 prefill find "the newest finished session containing the exercise" by walking the [exerciseId+loggedAt] index; a set stamped "now" would make an old session look like last time, and a wrong loggedAt cannot be told apart afterwards.
- After a set is added to or deleted from a past session, its endedAt is recomputed as the latest loggedAt of its remaining sets, so SESS-12 ("duration measured to the last logged set") stays true after edits — **Reversibility:** costly — endedAt is stored; once overwritten, the original value cannot be recovered, and Phase 5 attendance and the history duration read it.
- Deleting a set renumbers the remaining sets of that card to index 0..n-1 in their current order — **Reversibility:** costly — LOG-02 prefill and the Phase 3 LAST column align by set number; gaps would shift "same set last time" for every later session.
- Change exercise on a past card (to fix a set logged under the wrong exercise) rewrites sessionExercises.exerciseId and the denormalized sets.exerciseId of all its sets in one transaction. It is refused when the target exercise is already in that session (the user deletes or moves sets instead). swappedFromExerciseId is left as it was — **Reversibility:** costly — it moves sets between exercises' histories, which changes "last time", prefill and every later per-exercise stat; there is no record of the old exercise after the change.
- A finished session is never left with zero sets. Deleting its last set or its last exercise with sets deletes the whole session, and the confirmation says so. This matches Phase 2 (a zero-set Finish discards) and the Phase 3 baseline rule — **Reversibility:** costly — Phase 3 and Phase 5 queries assume a finished session has at least one set; keeping empty sessions later would need a rule for them in every query.

### Decided autonomously
- [Update at Finish] Q: "Where does the diff and apply logic live?" → Selected: "Pure functions in src/domain/templates (diffTemplate(baseSlots, sessionExercises) and applyTemplateChanges(template, changes, accepted)), with table-driven tests for every change kind and their combinations" — pure functions are cheap to change.
- [Update at Finish] Q: "What if the user removed an exercise and later added the same exercise again?" → Selected: "diffTemplate first matches an added exercise to a removed slot with the same exerciseId and treats the slot as surviving, so the result is at most an order change" — a pre-pass inside one pure function.
- [Update at Finish] Q: "How are toggled changes combined?" → Selected: "Accepted removals and swaps apply by slotId. With the order change accepted, the final order follows the session order for every slot that stays. Without it, the saved order is kept and each accepted addition goes right after its nearest preceding surviving slot in the session, or first if there is none. New slots get fresh ULID slotIds" — pure apply logic, covered by tests.
- [Update at Finish] Q: "What if the saved workout changed or vanished since the session started?" → Selected: "If template.updatedAt differs from baseTemplateUpdatedAt, changes still apply by slotId; changes whose slot no longer exists are not shown, and an accepted addition of an exercise already in the workout is skipped. If the template was deleted, no prompt appears" — guard logic in the apply function.
- [Start] Q: "How is a session started from a saved workout written?" → Selected: "A startFromTemplate(templateId) command in one rw transaction: refuses when a session is active (already_active) or the workout has no slots; writes the session with sourceTemplateId, baseSlots as a copy of slots and baseTemplateUpdatedAt = updatedAt; writes one sessionExercise per slot with order = position and slotId = slot.slotId; a slot whose exercise row is missing is still added and shows 'Unknown exercise' (Phase 2); a later duplicate exerciseId is skipped" — one command, mirrors Phase 2 startSession.
- [Reorder] Q: "How is an in-session reorder stored?" → Selected: "reorderSessionExercises(sessionId, orderedIds) rewrites order 0..n-1 in one transaction, active sessions only, and does not touch baseSlots or slotId" — one command; order is already a plain integer.
- [Saved workouts] Q: "How are saved workouts written?" → Selected: "createTemplate, updateTemplate, deleteTemplate and saveSessionAsTemplate commands, one transaction each; edits keep the slotId of every slot that stays and mint ULIDs for new slots, so a session in progress can still apply its changes by slotId" — commands are local to src/app/commands.
- [Saved workouts] Q: "How are name and label cleaned?" → Selected: "Phase 2's cleanLabel and normalizeKey for the label (40 characters max); the name is trimmed, whitespace collapsed, required, 40 characters max; names need not be unique" — validation helpers only.
- [Start screen] Q: "How are Train's figures computed?" → Selected: "On read through useLiveQuery with Phase 3's pure volume and baseline functions; one label query per saved workout; nothing cached in the database (research Anti-Pattern 3)" — nothing persisted.
- [History] Q: "How is the history list loaded?" → Selected: "A live query over finished sessions by startedAt descending with a limit that grows by 30 ('Show more'); figures computed per row from that session's sets" — local to one hook.
- [History] Q: "How is a set edited in a past session?" → Selected: "An EditSetSheet that reuses Phase 2's Wheel and kind control and the same value checks as logSet (kg 0..500 in 2.5 steps, reps 1..50, RIR 0..5 in 0.5 steps); one updateSet, addSetToPastSession, deleteSet, changeSessionExerciseExercise, deleteSessionExercise, renameSessionLabel and deleteSession command each, one transaction each, refusing active sessions" — commands and a sheet variant.
- [Backup] Q: "Which rolling-backup triggers do the new writes use?" → Selected: "History edits call requestBackup('history-edit'); saved-workout writes call a new reason 'workout-change' added to the BackupReason union; Finish keeps 'session-finished', which also covers applied workout changes" — a type-union addition and one call per command.
- [Copy] Q: "Where do the new strings live?" → Selected: "src/ui/copy/workouts.ts and src/ui/copy/history.ts plus additions to session.ts, all checked by the copy guard (no '!', emoji or praise)" — moving strings is cheap.
- [Testing] Q: "How is the phase tested?" → Selected: "Vitest table tests for diffTemplate and applyTemplateChanges and for the history edit invariants (loggedAt, endedAt, renumbering, zero-set delete); command tests on fake-indexeddb; component tests for Train, the editor, the Finish sheet and the session detail; a Playwright e2e on E2E_PORT that saves a workout, starts it, reorders, finishes with one toggle on, then edits a past set and sees the new prefill" — choice of tests only.


### Claude's Discretion
All items below were chosen by Claude while the user was asleep during this overnight run. Each is open for the user to review in the morning.
- [Start] Q: How does starting from a saved workout work? → Chose: one tap on the row's Start button starts the session with the workout's label and lands on /session with the first card expanded; no label prompt (user asleep, overnight autonomous run; alternatives: open the Phase 2 Start sheet with the label prefilled and editable; a confirmation sheet listing the exercises).
- [Train] Q: What does Train show and in what order? → Chose: the prototype layout (specs/design/start-a-workout.html): the Improvise block (or the Phase 2 active-session card), then 'Saved workouts' with a New button and one row per workout ('Push', '5 exercises · last Mon 30 Nov · 7,850 kg', Start pill), then the 'Last session' card. Rows are in creation order; tapping a row's body opens its editor; while a session is active the Start pills are hidden. A workout never done shows '{n} exercises · not done yet'. With no saved workouts the section shows 'No saved workouts.' and New (user asleep, overnight autonomous run; alternatives: most recently done first; least recently done first, as a rotation hint; Start pills disabled rather than hidden while a session is active).
- [Train] Q: What does the last-session summary show? → Chose: 'Last session · Tue 1 Dec · Pull' with volume ('8,120 kg volume'), working sets ('17 sets') and duration ('58 min', '1 h 12 min' past an hour); the newest finished session by startedAt; tapping it opens its history detail; hidden when there are no finished sessions (user asleep, overnight autonomous run; alternatives: also showing the change against the previous session of that label; not tappable).
- [Figures] Q: What does 'sets' count in Phase 4 summaries? → Chose: working sets only (normal and drop, no warm-ups) in the saved-workout row, the last-session card, the history list and the detail header, matching Phase 3's 'Last: Mon 30 Nov · 4 sets' and the volume rule (user asleep, overnight autonomous run; alternatives: every logged set, as the Phase 2 live header counts; both, as '17 sets · 3 warm-up').
- [Live session] Q: How does the user reorder exercises mid-session? → Chose: 'Reorder exercises' in the session overflow menu opens a sheet listing the cards (name and set count) with Move up and Move down buttons; each move is saved at once; Done or Back closes it; the expanded card stays expanded (user asleep, overnight autonomous run; alternatives: up and down buttons on the expanded card itself; a long-press drag, which needs a dependency).
- [Update at Finish] Q: How are the per-change toggles presented? → Chose: for a session from a saved workout with changes, Finish opens a sheet instead of the Phase 2 dialog: the finish summary line, 'Update {workout}' with one row per change, each with a switch that starts off ('Remove Lateral raise', 'Replace Bench press with Incline bench press', 'Add Face pull', 'Use this session's exercise order'), then Keep logging and Finish session. One tap finishes and applies only what is switched on; there is no second step. Without changes, or for an improvised session, the Phase 2 dialog is unchanged (user asleep, overnight autonomous run; alternatives: a separate 'Update workout?' sheet after the session is finished; an 'Update all' shortcut).
- [Update at Finish] Q: Is an added exercise with no logged sets offered as a change? → Chose: no; an addition is offered only when the added exercise has at least one logged set, mirroring the rule that a zero-set exercise left in place is not a removal (user asleep, overnight autonomous run; alternatives: offer every added exercise; offer it only with a working set).
- [Editor] Q: How does the saved-workout editor behave? → Chose: a full-screen editor with Name, Session label (existing labels as chips, defaulting to the name until the user edits it on a new workout) and the exercise list (name, equipment and muscle, Move up, Move down, Remove), an 'Add exercise' row that opens Phase 2's search sheet, and an explicit Save in the header. Save needs a name and at least one exercise. Back with unsaved changes asks 'Discard changes?'. Existing workouts have Delete workout in a menu, with a confirmation (user asleep, overnight autonomous run; alternatives: save every change immediately; a name sheet first, then the list).
- [Saved workouts] Q: Where is 'Save as workout' offered? → Chose: in the history detail menu of any finished session, improvised or not. It opens a small sheet with Name (prefilled with the session label) and creates a workout with the session's label and every exercise of the session in order, including ones with zero sets; it then opens the new workout's editor. It is not offered in the Finish dialog (user asleep, overnight autonomous run; alternatives: also a 'Save as workout' switch in the Finish dialog of improvised sessions; only on the last-session card).
- [Workouts tab] Q: What does the Workouts tab hold? → Chose: a two-segment control, Saved and History (routes #/workouts and #/history). Saved lists the workouts with New workout; History lists past sessions (user asleep, overnight autonomous run; alternatives: both lists stacked on one page; History behind the Train last-session card only; History under Stats).
- [History] Q: What does the history list show? → Chose: finished sessions newest first, each row 'Tue 1 Dec' with the label, then '8,120 kg · 17 sets · 58 min'; the active session is not listed; 30 rows at first with 'Show more'; no filters; empty state 'No finished sessions.' (user asleep, overnight autonomous run; alternatives: grouping by week or month; a label filter, deferred).
- [History] Q: What can be edited in a past session? → Chose: set kg, reps, RIR and type; delete a set; add a set to an exercise already in the session; change an exercise; delete an exercise with its sets; rename the session label (existing labels suggested); delete the session. Not editable: date and time, adding a new exercise, reordering exercises (user asleep, overnight autonomous run; alternatives: values and deletes only; also adding new exercises and changing the date).
- [History] Q: How does editing look in the session detail? → Chose: the detail shows a header (date, label, volume, sets, duration, and 'From {workout}' when that workout still exists) and one card per exercise with its set rows (Phase 2 SetRow). Tapping a set row opens the edit sheet (wheels, type, Save, Delete set); each card has a menu with Add set, Change exercise and Delete exercise; the header menu has Rename label, Save as workout and Delete session. Deleting a set, an exercise with sets or the session asks for confirmation in the danger palette (user asleep, overnight autonomous run; alternatives: an explicit Edit mode toggle; swipe-to-delete rows).

### Deferred Ideas (OUT OF SCOPE)
- Manual ordering of the saved-workouts list (needs a stored order field, so version(2) and formatVersion 2).
- Archiving or undoing a deleted saved workout.
- Filtering history by label or exercise, and grouping it by week or month.
- Editing the date or time of a past session, and adding a new exercise to a past session (SESS-14, add a past session, stays v2).
- Repeating the last session of a label (SESS-15, v2).
- A 'Save as workout' switch in the Finish dialog of improvised sessions.
- Drag-and-drop reordering.
- Per-exercise history, e1RM per lift and all weekly stats (HIST-03, STAT-01..08, Phase 5).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SESS-03 | Start a session from a saved workout, exercises in saved order | `startFromTemplate` (Pattern 4): one rw transaction, `order = position`, `slotId = slot.slotId`, `baseSlots` snapshot; `defaultExpandedId` must change to open the first card (Pitfall 12) |
| SESS-04 | Start screen: saved workouts (count, last date, last volume) + last-session summary | `templateRepo`/`historyRepo` read models over `[labelKey+startedAt]` using Phase 3's baseline + volume functions (Pattern 7); one live query per block with a sentinel |
| SESS-09 | Reorder exercises in the current session | `reorderSessionExercises(sessionId, orderedIds)` permutation-checked rewrite of `order` 0..n-1 (Pattern 6); Move up/down sheet, no dependency |
| SESS-13 | Per-change toggles at Finish, default off, only toggled changes applied | Pure `diffTemplate`/`offeredChanges`/`applyTemplateChanges` keyed by stable change keys; applied inside the `finishSession` transaction (Patterns 2, 3); prototype-validated algorithm |
| TMPL-01 | Create a saved workout (name + ordered exercises, one day) | `createTemplate` + editor draft model (Patterns 5, 9) |
| TMPL-02 | Edit (rename, add, remove, reorder) and delete | `updateTemplate` keeps slotIds of surviving slots, mints ULIDs for new ones; `deleteTemplate` hard delete (Pattern 5) |
| TMPL-03 | Save a finished session as a workout | `saveSessionAsTemplate` (Pattern 5), offered in the history detail menu |
| HIST-01 | Browse past sessions (date, label, volume, sets, duration) | `HistoryList` live query, limit grows by 30, figures computed per row (Pattern 7) |
| HIST-02 | Open a past session; edit/delete sets and exercises or the whole session; "last time"/prefill/baseline reflect edits | Seven history commands with the loggedAt/endedAt/renumber/zero-set invariants (Pattern 8); everything reads through live queries, so invalidation is automatic (verified by probe) |
</phase_requirements>

## Summary

Phase 4 adds no schema, no export-format change and no npm package. Everything is a new pure-domain layer (template diff/apply, history invariants), about a dozen one-transaction commands in `src/app/commands`, two read-model modules, and screens on four new hash routes. The shipped Dexie v1 already carries `templates`, `sessions.sourceTemplateId/baseSlots/baseTemplateUpdatedAt` and `sessionExercises.slotId`, and the Phase 1 exporter/importer already round-trips them, so TMPL persistence and backup need only a type-union addition (`'workout-change'`) and tests. [VERIFIED: src/db/schema.ts:23-52,134-143; src/domain/backup/format.ts:41-49]

The risky parts are all in the details of invariants, not in technology: (1) the Finish diff must be addressed by stable change keys (not array indexes, which ARCHITECTURE.md proposed), recomputed inside the finish transaction, and guarded so a partially accepted set of changes can never leave two slots with the same exercise or lose a slot; (2) history edits must preserve `loggedAt` semantics because Phase 2's `lastTimeSets` picks "last time" by the newest `[exerciseId+loggedAt]` set of a finished session; (3) Phase 2/3 files that Phase 4 must modify (`finishSession`, `SessionHeader`, `Session.tsx`, `BottomNav`, `ExerciseSearchSheet`, `shell.test.tsx`, `backButton.ts`) have specific hazards documented below (BottomNav currently marks Train active for `/history`; `defaultExpandedId` opens the LAST card; `dispatchBack` minimises instead of falling back to a list route; `useLiveQuery` rethrows query errors to a nonexistent ErrorBoundary).

Phase 3 is only contexted, not planned or built, so every figure function (volume, baseline pick, bodyweight resolution) is an assumption to re-verify at planning time; Phase 4 should consume them through one thin adapter module so the rest of the phase does not depend on their final names.

**Primary recommendation:** Build bottom-up in this order: pure domain (`diffTemplate`/`offeredChanges`/`applyTemplateChanges`, list-move, history invariants) with table tests, then commands with fake-indexeddb tests, then read models, then screens, with the Finish sheet and the history-edit-to-prefill test as the two tracer bullets; keep every command a single transaction that checks before it writes and calls `requestBackup` only after the transaction resolves.

## Project Constraints (from CLAUDE.md)

Source: /Users/jop/Documents/Projects/jophj/training/.claude/CLAUDE.md and ~/.claude/CLAUDE.md (read this session).
- Stack is fixed: React 19, Vite 8, Chakra UI v3 (style props, recipes, theme tokens only; no CSS classes/modules, no MUI/Mantine/shadcn), Dexie 4.4.7 + dexie-react-hooks (live queries), wouter 3.13 with `useHashLocation`, Zod 4 for import validation, Biome (not ESLint), Vitest + fake-indexeddb, Playwright. No new dependency this phase (also 04-CONTEXT).
- kg only; RIR only (never "RPE"); no motivational copy anywhere (no `!`, emoji, praise, streak/badge/milestone wording); copy lives in `src/ui/copy/*` and is guarded by `copy.test.ts` plus Biome `noJsxLiterals`.
- Local-only storage with export/import; Dexie schema `version(1)` is shipped and never edited; every export row schema is a `z.strictObject`, so any new field needs formatVersion 2.
- Must work fully offline; one-handed, 48px targets; Android Back closes sheets first and never silently exits an active session.
- Do not use `setInterval` for time; fonts self-hosted; hash routing.
- GSD workflow: file edits go through a GSD command; global rules: no `Co-Authored-By`/Claude attribution in commits, macOS BSD commands, never construct URLs, never use 1Password in this repo, port 4410 is often taken (use `127.0.0.1` and `E2E_PORT=4174`).
- Run rules for this research: user asleep, no questions, no commits, no installs/servers/kills.

## Architectural Responsibility Map

This is a single-device client app (no API tier). "Tiers" below are the app's own layers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Template diff/apply, change keys, list-move, history invariants (renumber, endedAt, stamp) | Domain (pure TS, `src/domain`) | — | Pure, table-testable, no `Date.now`/DB; cheap to change (04-CONTEXT) |
| Saved-workout CRUD, start-from-template, reorder, finish-with-changes, history edits | Command layer (`src/app/commands`, one Dexie tx each) | Database | Transactions guarantee atomic visible state; outcome unions, never throws |
| Saved-workout rows (count, last date, last volume), history rows, last-session card | Read model (`src/db/*Repo.ts` inside `useLiveQuery`) | Domain figure functions (Phase 3) | Derived on read; nothing cached (Anti-Pattern 3) |
| Persistence of templates, base snapshot, sets | Database (IndexedDB via Dexie v1) | — | Existing tables/indexes; no schema change |
| Routes, Back matrix, sheets/dialogs, editor draft state | Browser/Client (React + wouter hash + `backButton` stack) | — | UI state (draft, expanded card, open sheet) is never persisted |
| Rolling backup after writes | Platform port (`requestBackup`) | Command callers | Called by the UI after a command resolves (Phase 2 pattern), never inside a transaction |

## Standard Stack

### Core (all already installed; no change)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| dexie | 4.4.7 | Transactions, indexes, `liveQuery` | Already the single store [VERIFIED: package.json, node_modules/dexie/package.json] |
| dexie-react-hooks | 4.4.0 | `useLiveQuery` | Every UI read goes through it [VERIFIED: package.json] |
| wouter | 3.13.0 | Hash routes, `navigate(to, {replace, state})` | `use-hash-location.js` supports `replace` and listens to `hashchange` [VERIFIED: node_modules/wouter/src/use-hash-location.js] |
| @chakra-ui/react | 3.38.0 | All UI (SegmentGroup, Switch, Drawer, Menu, Field verified present in 04-UI-SPEC) | Locked by project decision |
| ulid | 3.0.2 (`newId()` in src/domain/ids.ts) | slotIds, template ids, set ids | Monotonic factory, sorts in creation order [VERIFIED: src/domain/ids.ts] |
| zod | 4.6.7 | Import validation (unchanged) | No new schema needed |
| vitest 5.1.2 / fake-indexeddb 6.2.8 / happy-dom 21.0.4 / @playwright/test 1.65.2 | as listed | Unit, command, component, e2e | Existing infrastructure [VERIFIED: package.json] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Move up/down buttons | dnd-kit / pragmatic-drag-and-drop | Locked out by 04-CONTEXT (no dependency, WebView drag-in-scroller risk) |
| Hand-written diff | diff libraries | The diff is 4 change kinds over slotIds; a library adds nothing (Don't Hand-Roll) |
| Schema v2 `archivedAt`/order field | — | Deferred (04-CONTEXT); would need formatVersion 2 |

**Installation:** none. **Version verification:** versions read from package.json and node_modules this session; no registry lookups needed because nothing is installed.

## Package Legitimacy Audit

No external packages are installed in this phase (04-CONTEXT: "No new npm dependency"; verified that every recommendation above exists in package.json). Audit not applicable.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none. **Flagged [SUS]:** none.

## Dependencies on Modules Not Yet Merged (re-verify at planning time)

Merged and read this session: `finishSession`, `discardSession`, `logSet`, `startSession`, `prefillRepo.lastTimeSets`, `sessionRepo`, `SessionHeader`, `ConfirmDialog`, `Session.tsx`, `SetRow`, `sets.ts`, `lifecycle.ts`, `ExerciseSearch` (thin version), `useBackClose`, `backButton`. Planned only (from plan files, not code): everything marked A below.

| # | Dependency | Status | Used for | Risk if it differs |
|---|-----------|--------|----------|--------------------|
| A1 | `src/app/commands/sessionExercises.ts` (`addSessionExercise`, `swapSessionExercise` keeping `slotId`, `removeSessionExercise` renumbering `order`) from 02-10 | Planned [CITED: 02-10-PLAN.md interfaces]; swap keeps slotId, remove renumbers 0..n-1 | The diff assumes swap keeps `slotId` and remove deletes the card | If swap cleared slotId the diff would show remove+add instead of swap |
| A2 | `ExerciseSearchSheet` (02-10) props `mode: 'add' \| 'swap'`, `replacingName`, `sessionExerciseIds`, `error`, `onSelect`, `onClose` | Planned [CITED: 02-10-PLAN.md] | Editor Add exercise, History Change exercise | Needs two new modes (`workout`, `change`) with their own titles/tags (`In workout`, `Changing … for n sets`); extend, do not fork |
| A3 | `createExercise` + `CreateExerciseSheet` + ranked `ExerciseSearch` (02-08) | Planned | Editor reuses Create row | None for data |
| A4 | `ResumeGate` (02-09) redirects to `/session` once per load | Planned | Back/route interplay | Start-from-template navigates to `/session` itself |
| A5 | Phase 3 pure functions: session volume (centikg), baseline pick (newest finished session by `labelKey` with ≥1 non-warm-up set), bodyweight resolution; formatted volume/date helpers (`Tue 1 Dec`, `7,850`) | Phase 3 contexted only [CITED: 03-CONTEXT.md "Volume and e1RM semantics"]; no plans/code | Saved-row last date/volume, history row figures, last-session card | Names/signatures unknown; consume via one adapter (`src/domain/history/figures.ts` or `src/db/figuresRepo.ts`) so only that file changes |
| A6 | Phase 3 changes to `finishSession` (rest-timer meta clear, maybe `meta` in tx scope) and to `Session.tsx`/`SessionHeader` (volume card, rest bar, keep-awake toggle in menu) | Planned in 03-CONTEXT | Phase 4 edits the same files after Phase 3 | Merge conflicts; plan Phase 4 edits against the post-Phase-3 file |
| A7 | `src/ui/session/ExerciseCard.tsx`/`SetRow.tsx` as extended by Phase 3 (`SET_ROW_COLUMNS` with LAST column) | Phase 3 | `SetRow variant="history"` uses its own `HISTORY_SET_ROW_COLUMNS` (04-UI-SPEC), so no dependency on the LAST column | Low |
| A8 | e2e helper to log sets through the wheels (02-11 `e2e/session.spec.ts`) | Planned | Full-loop e2e | If no helper is exported, extract one; seed other flows by importing a fixture JSON instead |

## Architecture Patterns

### System Architecture Diagram

```
 Train / Workouts / History screens ──useLiveQuery──► read models (templateRepo, historyRepo)
        │                                              │ Dexie reads: templates, sessions[labelKey+startedAt],
        │ taps                                         │ sets[sessionId], exercises, bodyweights
        ▼                                              ▼
 ┌───────────────┐  outcome union   ┌─────────────────────────── Dexie (IndexedDB v1) ───────────────────────────┐
 │ UI handlers   │◄────────────────►│ commands (1 rw tx each, check-then-write, never throw)                     │
 │ (sheets,      │                  │  startFromTemplate · createTemplate/updateTemplate/deleteTemplate          │
 │  editor draft)│                  │  saveSessionAsTemplate · reorderSessionExercises                           │
 └───────┬───────┘                  │  finishSession(+acceptedChangeKeys → diff→apply in same tx)                │
         │ after success            │  updateSet · addSetToPastSession · deleteSet · changeSessionExerciseExercise│
         ▼                          │  deleteSessionExercise · renameSessionLabel · deleteSession                │
 requestBackup(reason)  ───────────►└────────────────────────────────────────────────────────────────────────────┘
 ('workout-change' | 'history-edit' | 'session-finished')                │ pure helpers
                                                                          ▼
                                         src/domain/templates (diffTemplate, offeredChanges, applyTemplateChanges)
                                         src/domain/history (renumber, endedAt, stamp), src/domain/lists (moveItem)
 Hash routes: / · #/workouts · #/history (TabLayout) │ #/workouts/new · #/workouts/:id · #/history/:id · #/session (full screen)
 Back: backButton stack (sheets/dialogs/menus/dirty-editor guard) → else route rule (+ new list-route fallback)
```

### Recommended Project Structure (additions)
```
src/domain/templates/   diff.ts (diffTemplate, offeredChanges, changeKeys) · apply.ts (applyTemplateChanges) · *.test.ts
src/domain/history/     invariants.ts (renumberSets, renumberOrders, newSetStamp) · figures.ts (adapter over Phase 3) · duration.ts
src/domain/lists.ts     moveItem(list, index, 'up'|'down')   (editor draft AND ReorderSheet)
src/app/commands/       startFromTemplate.ts · templates.ts · reorderSessionExercises.ts · historyEdit.ts · (finishSession.ts edited)
src/db/                 templateRepo.ts (saved rows) · historyRepo.ts (list page, detail view, last session) · labelRepo.ts (casing adoption, extracted from startSession)
src/ui/screens/         Workouts.tsx (segments) · WorkoutEditor.tsx · SessionDetail.tsx (+ Train.tsx edited)
src/ui/workouts/        SavedWorkoutList, SavedWorkoutRow, EditorExerciseRow, WorkoutsSegments
src/ui/history/         HistoryList, HistoryRow, HistoryExerciseCard, EditSetSheet, RenameLabelSheet, SaveAsWorkoutSheet, SessionStats, LastSessionCard
src/ui/session/         ReorderSheet, FinishSheet (SessionHeader edited)
src/ui/copy/            workouts.ts · history.ts · (session.ts, shell.ts edited)
e2e/                    workouts.spec.ts
```
Copy modules in `src/ui/copy/*.ts` are auto-discovered by the guard through `import.meta.glob('./*.ts')` [VERIFIED: src/ui/copy/copy.test.ts:125-127], so new modules are scanned without registration; copy leaves may be strings or functions.

### Pattern 1: Command shape (existing convention, keep)
One `database.transaction('rw', [explicit tables], async () => …)`, all checks first, return a `{ kind }` union for refusals (returning commits nothing because nothing was written), `try/catch` returns `{ kind: 'failed' }` and logs only `error.name`. [VERIFIED: src/app/commands/finishSession.ts:19-44; probe: a thrown error rolled back an earlier write inside the same transaction, `rollback: {status:"active", cards:0}`]
Hard rules, each verified by probe on Dexie 4.4.7 + fake-indexeddb:
- A table not listed in the transaction throws `NotFoundError` (probe `outOfScope`). Any command that now touches `templates` must add `database.templates` to its list (finishSession currently lists only sessions, sessionExercises, sets).
- Awaiting a non-Dexie promise (e.g. `setTimeout`) inside the callback ends the transaction: `TransactionInactiveError` (probe `foreignAwait`). No `fetch`, timers or `requestBackup` inside.
- `Table.update(missingKey, …)` returns 0 and creates nothing (probe `updateMissing: 0`): use it for field patches and check the count where it matters.
- `bulkUpdate`, `modify`, `bulkDelete`, `bulkPut` all exist (probe `api`).

### Pattern 2: Structural diff and apply as pure functions (prototype-validated)
Change identity is a **stable key**, not an index (ARCHITECTURE.md's `accepted: Set<number>` breaks when the offered list is filtered or re-derived in the transaction). Keys: `removed:{slotId}`, `swapped:{slotId}`, `added:{exerciseId}`, `reordered`.

Algorithm (all of it exercised by `/private/tmp/claude-501/s/729292776028/scratchpad/diff-proto.mjs`, which passed 14 assertions this session):
1. Sort cards by `order`. Present slots = cards whose `slotId` is in `baseSlots`.
2. Re-add pre-pass: a card with `slotId === null` whose `exerciseId` equals a removed slot's exercise is that slot again (so "remove X then add X" is at most a reorder). 04-CONTEXT decision.
3. `removed` = base slots not surviving; `swapped` = surviving card whose `exerciseId` differs from the base slot (swap back to the original yields nothing); `added` = card with `slotId === null`, not re-matched, **with at least one set** (zero-set additions are not offered; a zero-set card that was in the base is unchanged), carrying `after` = nearest preceding surviving slotId (or null); `reordered` = sequence of surviving slotIds in session order differs from base order (one change; removals alone never create it).
4. `offeredChanges(template, baseSlots, cards)` = diff, then drop changes whose slot is gone from the **current** template, additions whose exercise is already in it, and a reorder that already matches the current template's relative order. Used by both the Finish sheet (render) and `finishSession` (authority).
5. `applyTemplateChanges(template, changes, acceptedKeys, mintId, now)`: accepted ∩ offered only. Order of application: removals, swaps (skip a swap whose target exercise already sits in another slot), reorder, additions (skip an exercise already present; insert after anchor, consecutive additions with the same anchor keep session order; anchor missing → append). New slots get `mintId()`. Return the **same object reference** when nothing changed (no write, no `updatedAt` bump); otherwise `updatedAt = Math.max(now, template.updatedAt + 1)`.
6. Reorder with unaccepted removals: slots the session no longer has but the template keeps are re-inserted after their nearest preceding saved slot that is in the session (or first). Prototype assertion: `['s4','s1','s2','s3']`.

```ts
// src/domain/templates/diff.ts (shape; prototype passed these cases)
export type Change =
  | { kind: 'removed'; key: string; slotId: string; exerciseId: string }
  | { kind: 'swapped'; key: string; slotId: string; from: string; to: string }
  | { kind: 'added'; key: string; exerciseId: string; after: string | null }
  | { kind: 'reordered'; key: string; order: string[] };
export type DiffCard = { slotId: string | null; exerciseId: string; order: number; hasSets: boolean };
export function diffTemplate(baseSlots: TemplateSlot[], cards: DiffCard[]): Change[];
```
Table tests required (each a one-line case): no change; zero-set card kept; removal only; remove+re-add at same position (empty) and at the end (reorder only); swap; swap back (empty); added with/without sets; two additions same anchor; accepted subset combinations; swap into an exercise that stays elsewhere (skipped); accepted reorder + unaccepted removal; template edited since start (slot gone, exercise already present); nothing accepted (same reference); same-millisecond `updatedAt`.

### Pattern 3: Finish with toggles in the same transaction
Extend, do not replace, `finishSession(database, sessionId, options?)` with `options = { acceptedChangeKeys?: readonly string[]; now?: () => number }`. Inside the existing transaction (tables + `database.templates`): after `sessions.update(... 'finished' ...)`, if keys are non-empty and `session.sourceTemplateId !== null`: `templates.get` (missing → skip), read the session's cards and per-card set counts, `offeredChanges`, `applyTemplateChanges`, and `templates.put(next)` only when `next !== template`. Zero-set sessions still take the discard branch and must ignore the keys. Existing `FinishOutcome` is `{ kind: 'finished'; endedAt: number } | …`; add the new info as an optional field (`appliedChanges?: number`) and update existing `toEqual` assertions in `finishSession.test.ts`/`lifecycleFlow.test.tsx` if they assert the exact object. The UI (`SessionHeader`) keeps calling `requestBackup('session-finished')` after the resolved outcome; that reason also covers the template write. [VERIFIED: finishSession.ts:19-34, SessionHeader.tsx confirmFinish]

The Finish sheet replaces the Phase 2 `ConfirmDialog` only when `offeredChanges(...)` is non-empty and the session has sets; switch state is a `Set<string>` of keys held in `SessionHeader` state (survives close/reopen within the visit, as the UI-SPEC requires).

### Pattern 4: `startFromTemplate(database, templateId, now?)`
One rw transaction over sessions, sessionExercises, templates (exercises not needed: a slot whose exercise row is missing is still added). Order: active session → `{ kind: 'already_active', sessionId }`; template missing → `not_found`; zero slots → `empty`; label = `template.label` with casing adoption via the same lookup `startSession` uses (extract `newestWithKey` to `src/db/labelRepo.ts` so start, start-from-template and rename share it; it runs inside the caller's transaction because `sessions` is in scope); skip a later duplicate `exerciseId`; `baseSlots` = the slots actually turned into cards (recommended: copy of `slots` minus skipped duplicates, otherwise a crafted import with a duplicated exercise shows a phantom "removed" at Finish); `baseTemplateUpdatedAt = template.updatedAt`; `localDate`/`timezone` exactly as `startSession` writes them (`localDay(new Date(startedAt))`, `Intl.DateTimeFormat().resolvedOptions().timeZone`). [VERIFIED: startSession.ts:54-92]

### Pattern 5: Template commands
`createTemplate({ name, label?, exerciseIds })`, `updateTemplate(id, { name, label, slots: {slotId: string|null; exerciseId}[] })`, `deleteTemplate(id)`, `saveSessionAsTemplate(sessionId, name)`. Reuse `cleanLabel` for the name too: it already does NFKC, trim, collapse and a 40-code-point cut (`LABEL_MAX = 40`) [VERIFIED: src/domain/keys.ts]; `labelKey = normalizeKey(label)`. `updateTemplate` validates: name non-empty, label non-empty, ≥1 slot, unique `exerciseId`, unique `slotId`; a draft slotId not present in the stored row is replaced by a fresh ULID; unchanged name/label/slot sequence returns `{ kind: 'unchanged' }` without a write; otherwise `updatedAt` bump as above. Never put the editor's cached row; build the new row from the transaction's fresh read. `saveSessionAsTemplate` copies every card in order (including zero-set ones) with fresh slotIds, `label = session.label`. All four call `requestBackup('workout-change')` from the UI after success (add `'workout-change'` to `BackupReason`; current union is `'folder-chosen' | 'import' | 'session-finished' | 'history-edit' | 'settings-change'` [VERIFIED: src/app/backup/scheduler.ts:9-14]).

### Pattern 6: In-session reorder
`reorderSessionExercises(database, sessionId, orderedIds)`: one tx over sessions + sessionExercises; session must be active; `orderedIds` must be exactly the set of the session's card ids (else `{ kind: 'mismatch' }`, so a UI built on a stale list never writes a partial order); write `order = i` via `bulkUpdate`/`update`; never touch `slotId` or `baseSlots`. Use the same comparator everywhere (`order`, then `id`) because imported data may carry ties (the importer only requires non-negative integers [VERIFIED: format.ts:51-58]). `moveItem` lives in `src/domain/lists.ts` and is shared with the editor draft. In the sheet, disable the buttons while a write is in flight and derive each move from the latest live `view`, so a double tap cannot apply a stale permutation.

### Pattern 7: Read models (derived on read, never stored)
- `listSavedWorkouts(db)`: `templates.toArray()` sorted by `createdAt` then `id` (the `templates` table is indexed only by `id, updatedAt` [VERIFIED: schema.ts:136], so sort in memory); for each, the baseline via Phase 3's pick on `[labelKey+startedAt]` (descending walk until a finished session with ≥1 non-warm-up set), then its volume. Do the per-template lookups inside one `useLiveQuery` with `Promise.all`.
- `loadHistoryPage(db, limit)`: `sessions.orderBy('startedAt').reverse().filter(finished).limit(limit + 1)` (the extra row tells whether "Show more" exists); one `sets.where('sessionId').anyOf(ids)` query, one `exercises.bulkGet`, one `bodyweights.toArray()`; figures per row from Phase 3 functions. Working sets = non-warm-up (normal + drop).
- Last-session card: newest finished session by `startedAt`.
- Duration: `Math.round((endedAt ?? finishEndedAt(sets) ?? startedAt) - startedAt) / 60_000)`, and a single `formatDuration` (`58 min`, `1 h 12 min`). Fallback covers an imported finished session with `endedAt: null` (the importer allows it).
- Each live query returns a sentinel until it first answers. **`useLiveQuery` rethrows a query error from render** ("Throw if observable has emitted error so that an ErrorBoundary can catch it") and the app has no ErrorBoundary [VERIFIED: node_modules/dexie-react-hooks/dist/dexie-react-hooks.mjs:93-96; no ErrorBoundary in src]. For the UI-SPEC error strings, catch inside the querier and return an `'error'` sentinel; do not rely on the hook.
- Live invalidation was probed: a `modify()` changing an indexed field (`exerciseId`) and a later `sessions.update` each re-emitted a querier that read `[exerciseId+loggedAt]` and then `sessions.get` (`liveEmissions: n 0 → n 2 → status change`) [VERIFIED: scratch probe, Dexie 4.4.7]. Therefore "last time", prefill and baseline update on edit as long as they are computed from live queries or re-read at open time.

### Pattern 8: History edit commands and invariants
All seven refuse an `active` session (`{ kind: 'session_active' }`), run in one tx over sessions + sessionExercises + sets, and the UI calls `requestBackup('history-edit')` after success.

| Command | Writes | Invariants |
|---|---|---|
| `updateSet(setId, patch)` | `sets.update(id, patch)` of only the changed fields among kg/reps/rir/kind | Never touches `loggedAt`, `index`, ids, `exerciseId`; value checks identical to `logSet` (weightCentikg int 0..50000, reps int 1..50, rirHalves int 0..10, kind in normal/warmup/drop [VERIFIED: logSet.ts:28-35]) — move that `isValid` to `src/domain/session/sets.ts` and import it in both |
| `addSetToPastSession(sessionExerciseId, values, id)` | `sets.add` with client-minted id (duplicate id → `duplicate`) | `index = nextSetIndex(cardSets)`; `loggedAt` = `loggedAt` of the highest-index set on the card, else `session.startedAt`; `exerciseId` copied from the card; recompute `endedAt` |
| `deleteSet(setId)` | delete, renumber the card's remaining sets 0..n-1 in current index order | If no set remains in the session → delete the whole session (cards included) and return `session_deleted`; else recompute `endedAt = finishEndedAt(remainingSets)` |
| `changeSessionExerciseExercise(cardId, exerciseId)` | `sessionExercises.update` + `sets.where('sessionExerciseId').equals(cardId).modify({ exerciseId })` | Refuse `already_in_session`; target must exist; same exercise → `unchanged`; `slotId`/`swappedFromExerciseId` untouched (04-CONTEXT) |
| `deleteSessionExercise(cardId)` | delete its sets and the card, renumber remaining cards' `order` 0..n-1 | If the delete removed sets and none remain in the session → delete the session; a zero-set card never deletes the session; else recompute `endedAt` when sets were removed |
| `renameSessionLabel(sessionId, label)` | `cleanLabel`, empty → `invalid_label`, `labelKey`, casing adoption | Adopt the newest **other** session's casing for the same key (exclude the session itself; see Open Question 5) |
| `deleteSession(sessionId)` | delete sets, cards, session | Nothing else references a session; `sourceTemplateId` never points back |

`finishEndedAt` (max `loggedAt`, not last index) already exists and is the recompute function [VERIFIED: src/domain/session/lifecycle.ts]. Put renumber/stamp logic in `src/domain/history/invariants.ts` as pure functions and test them with tables, then test commands on fake-indexeddb.

The reason the stamp rule matters: `lastTimeSets` walks `[exerciseId+loggedAt]` newest first and takes the first set whose session is `finished` [VERIFIED: src/db/prefillRepo.ts]. A set stamped "now" would make an old session look like the newest session for that exercise.

### Pattern 9: Editor draft model
Draft = `{ name, label, labelTouched, slots: { key: string; slotId: string | null; exerciseId: string }[] }`; `key` is the slotId or a client temp id so React keys survive moves. Dirty = name, label or the ordered exerciseIds differ from the loaded row (any input on a new workout). Save sends `slots` with `slotId` for loaded rows and `null` for new ones. The duplicate pick never reaches the command (editor refuses first), but the command re-checks. Name/label cleaning happens on blur and again on Save.

### Pattern 10: Routes and Back
Routes in `App.tsx`: put `/workouts/new` before `/workouts/:templateId` and both, plus `/history/:sessionId`, in the top-level `Switch` next to `/settings` and `/session`; `/workouts` and `/history` go inside the `TabLayout` `Switch` (wouter's regexparam matcher is exact unless nested: probed this session, `/workouts` does not match `/workouts/new`, but `/workouts/:id` does match `/workouts/new`, so the `new` route must come first [VERIFIED: node probe of regexparam used by wouter/src/index.js]). Current top-level routes are `/settings`, `/session`, then the TabLayout fallback [VERIFIED: src/ui/App.tsx:48-60].

Three existing behaviours must change:
1. `BottomNav.isActive` returns `!OTHER_TAB_PATHS.includes(location)` for Train and `location === tab.path` otherwise [VERIFIED: BottomNav.tsx:25-33], so today `#/history` lights **Train**. Give each tab a list of matching paths (Workouts: `/workouts`, `/history`) and derive Train's exclusion list from them.
2. `dispatchBack` pops a registered handler, minimises on `/session`, otherwise `history-back` if `canGoBack` else `minimize` [VERIFIED: backButton.ts:31-39]. 04-UI-SPEC requires editor/detail with nothing open to `history.back()` "else `#/workouts`/`#/history` with replace". With no history (fresh Android launch onto a deep route is unusual but reload is not), the current rule would minimise the app. Add a pure `backFallback(path): string | null` (prefix table) and a new `BackAction` member (`'replace-fallback'`) handled by the bridge in `App.tsx` with `navigate(to, { replace: true })`; update `backButton.test.ts`. The header Back button uses the same helper (`history.length > 1 ? history.back() : navigate(fallback, { replace: true })`).
3. `useBackClose(open, onClose)` registers while `open` is true and `dispatchBack` **pops the handler before calling it** [VERIFIED: backButton.ts:32-34, useBackClose.ts]. A dirty-editor guard written as `useBackClose(dirty, openDiscardDialog)` fires once and is gone, so after "Keep editing" the next Back leaves without asking. Register with `useBackClose(dirty && !discardOpen, () => setDiscardOpen(true))`: opening the dialog flips the condition false and closing it flips it true again, re-registering.

Segment switches and the "active session id under `/history/`" redirect use `navigate(..., { replace: true })` / `<Redirect replace />`. wouter's hash `navigate` accepts `{ replace, state }` and drives `hashchange` itself [VERIFIED: use-hash-location.js]; `history.back()` produces the native `hashchange` that wouter listens to.

### Pattern 11: Export/import round trip (no format change)
Phase 1 already exports and imports `templates`, `sourceTemplateId`, `baseSlots`, `baseTemplateUpdatedAt`, `slotId` [VERIFIED: serialize.ts `templateRow`, backupRepo.ts `replaceAllData`, format.ts rows]; `fixtures/export-v1-sample.json` already contains a template and a session with `sourceTemplateId`/`baseSlots`. The importer checks template slots' exercise references (custom id in file or `bundled:` prefix) but does **not** check unique exerciseIds or unique slotIds inside a template, non-empty slots, name length, or that `sourceTemplateId` exists [VERIFIED: format.ts:131-227]. So the app must tolerate crafted data defensively (duplicate exercise in a template: skip at start; empty slots: `startFromTemplate` → `empty`; very long names: ellipsis/`overflowWrap`), not by changing the format.
Required test: create a template and a session from it through the real commands, `exportData` → `parseBackup`/`replaceAllData` into a fresh database, assert templates (including slot order and slotIds), the session's `sourceTemplateId`, `baseSlots` and `slotId`s, and that a template deleted before export leaves a valid file (dangling `sourceTemplateId`).

### Pattern 12: Copy
New modules `workouts.ts`, `history.ts` plus additions to `session.ts`/`shell.ts` per 04-UI-SPEC. Remove `shellCopy.train.empty` ("No sessions yet.") and `shellCopy.workouts.empty`; they are asserted in `src/ui/shell.test.tsx:74,94-95`, which also asserts `main.querySelectorAll('section')` length 1 and exactly one empty line per tab, so that test must be rewritten for the new Train/Workouts states [VERIFIED: shell.test.tsx:91-108; grep of src/e2e]. Biome `noJsxLiterals` and the attribute-literal scan [VERIFIED: copy.test.ts:254-272] reject string literals in JSX attributes: every `aria-label` comes from copy.

### Anti-Patterns to Avoid
- **Index-based accepted set / toggles that start on** (ARCHITECTURE.md): use change keys; all switches start off (SESS-13 wins).
- **Computing figures once and storing them** (last volume on templates, endedAt-like caches): derive on read (Anti-Pattern 3).
- **Comparing by `sourceTemplateId`**: compare by `labelKey` everywhere (Anti-Pattern 4).
- **`put` of a whole row from UI state** in edit commands: patch fields with `update` inside the transaction.
- **Calling `requestBackup` (it writes `meta`) inside a command transaction**: it is outside every command's table scope and would throw; call after the outcome.
- **A new dependency for drag-and-drop or dates** (locked out).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Atomic multi-row writes | Manual rollback | `database.transaction('rw', tables, …)` | Verified rollback on throw |
| Reactive UI after edits | Manual refetch/event bus | `useLiveQuery` over the same Dexie queries | Verified re-emission across index changes |
| Ids | Counters/Date strings | `newId()` (monotonic ULID) | Sorts by creation, collision-safe |
| Label/name cleaning and key | New normalizer | `cleanLabel`, `normalizeKey` (src/domain/keys.ts) | Same rules as sessions; keeps comparison groups stable |
| Value ranges for a set | Second validator | One `isValidSetValues` extracted from `logSet` | "Same value checks as logSet" (04-CONTEXT) |
| Wheel/kind control, search sheet, confirm dialog, sheets' Back wiring | New variants | `Wheel`, set-type `SegmentGroup`, `ExerciseSearch(Sheet)`, `ConfirmDialog`, `useBackClose` | Already tuned (settle rule, 48px, Back stack) |
| Max-loggedAt end time | New formula | `finishEndedAt` | Already correct (max, not last index) |
| Casing adoption | Copy-paste in each command | Extract `newestWithKey` to `src/db/labelRepo.ts` | Three callers now |
| Persisting the finish diff | A "pending changes" row | Recompute from `baseSlots` + cards inside the finish tx | Nothing to migrate; always matches reality |

**Key insight:** every hard part here is an invariant between rows (slotId linkage, loggedAt ordering, order/index contiguity), so correctness comes from putting each invariant in one pure function with a table test and one transaction, not from UI code.

## Runtime State Inventory

Phase 4 is not a rename/refactor/migration phase; there is no stored string to rename. Explicit answers for the data it touches:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | Existing rows in `templates` (none yet in practice, the table is unused before this phase), `sessions.sourceTemplateId/baseSlots` written as null by Phase 2 | None: no migration; improvised sessions stay `null` |
| Live service config | None — verified by project scope (no backend) | None |
| OS-registered state | None | None |
| Secrets/env vars | None | None |
| Build artifacts | `dist/`, `android/` assets rebuild normally; `src/ui/copy` guard runs in `npm run build` | None |

## Common Pitfalls

### Pitfall 1: Partial accept breaks the "one exercise per workout" rule
**What goes wrong:** user toggles a swap (s1: A→B) but not the removal of B's old slot (s2), so the template ends up with B twice and the next start skips one or the diff shows a phantom change.
**Why:** a swap and a removal are separate toggles. **Avoid:** `applyTemplateChanges` skips a swap/addition whose target exercise exists elsewhere (prototype-asserted). **Warning signs:** a template with repeated exerciseIds; a test with only the swap accepted.

### Pitfall 2: Index-addressed toggles drift
**What goes wrong:** the sheet shows N rows, the transaction recomputes a different list (template edited, set count changed) and applies the wrong change. **Avoid:** change keys; the transaction intersects accepted keys with its own `offeredChanges`.

### Pitfall 3: `updatedAt` equal after two quick writes
**What goes wrong:** `baseTemplateUpdatedAt === template.updatedAt` after an edit in the same millisecond, so the staleness check says "unchanged". **Avoid:** `Math.max(now, old + 1)`. Only matters in tests, but it makes tests deterministic.

### Pitfall 4: Transaction scope and foreign awaits
`templates` missing from the scope → `NotFoundError`; a non-Dexie await → `TransactionInactiveError` (both probed). Check every command's table list in review; `requestBackup` goes after.

### Pitfall 5: History edit stamps the wrong time
Stamping new sets with `Date.now()` or writing `endedAt` only at Finish makes old sessions look newest for `lastTimeSets`, and shrinks/grows duration wrongly. Follow Pattern 8; test "add a set to an old session, next prefill still comes from the newer session".

### Pitfall 6: Renumber/order gaps
Deleting a set must renumber to 0..n-1 (Phase 3 LAST column and LOG-02 prefill align by set number); deleting a card must renumber `order`. A zero-set card delete in a (rare, imported) zero-set finished session must not delete the session.

### Pitfall 7: Exercise change across load types
Changing a card's exercise from external to bodyweight reinterprets the stored kg as "added load" and changes every volume figure (Phase 3 rule: load type applies at read time). This is intended and reversible by changing back; do not "fix" stored values. Note it in the copy-free test only.

### Pitfall 8: Off-grid imported values silently rounded
`EditSetSheet` opens wheels through `kgIndex`/`repsIndex`/`rirIndex`, which snap and clamp [VERIFIED: src/domain/units.ts]. A stored 81.0 kg (importable: only integer 0..50000 is validated) would be rewritten as 80 or 82.5 on Save. Send only the fields whose wheel index changed from the initial index, and treat "no changed field" as unchanged (no write).

### Pitfall 9: BottomNav marks Train active on `/history`
Fix with a path list per tab (Pattern 10). Add a shell test for `#/history` → Workouts `aria-current`.

### Pitfall 10: Dirty-editor Back guard fires once
See Pattern 10 item 3. Add a test: dirty → Back → dialog → Keep editing → Back again → dialog again.

### Pitfall 11: `useLiveQuery` errors crash the screen
Return an error sentinel from the querier (Pattern 7).

### Pitfall 12: Template start opens the wrong card
`defaultExpandedId` falls back to the card with the **highest** `order` when no set is logged [VERIFIED: Session.tsx:27-32], so a fresh template session would open its LAST exercise. UI-SPEC/CONTEXT require the first. Change the fallback to the lowest `order` when no set exists (Phase 2 flows are unaffected: add/swap set `chosenId` explicitly and a single-card improvised start has one card); update the Phase 2 test that pins this, if any.

### Pitfall 13: Figures disagree between Finish and History
Phase 2's Finish line counts all sets and floors minutes (`elapsedMinutes`) [VERIFIED: lifecycle.ts, session.ts copy], while the approved Phase 4 summaries count working sets and round to the nearest minute (04-UI-SPEC). A 58.6 min session reads "58 min" in the Finish dialog and "59 min" in History. Keep both as specified (UI-SPEC is approved and the Finish string is Phase 2's), but use one shared `formatDuration` for Phase 4 surfaces and flag it for the morning review (Open Question 1).

### Pitfall 14: Editor Save then `history.back()` lands outside the app
`history.length > 1` can be true when the previous entry is another site (PWA opened from a link). Acceptable for a single-user PWA; Android Capacitor uses `canGoBack` from the native event. Keep the `replace` fallback.

### Pitfall 15: Duplicate/ambiguous template names
Names need not be unique (04-CONTEXT); never key anything on name. The Train row accessible names `Start {name}` can repeat; ids make the e2e selectors unambiguous.

## Code Examples

### Finish transaction with accepted keys (shape)
```ts
// Source: extends src/app/commands/finishSession.ts (verified shape); keys/offered/apply from Pattern 2
const tables = [database.sessions, database.sessionExercises, database.sets, database.templates];
return await database.transaction('rw', tables, async (): Promise<FinishOutcome> => {
  const session = await database.sessions.get(sessionId);
  if (session?.status !== 'active') return { kind: 'not_active' };
  const sets = await database.sets.where('sessionId').equals(sessionId).toArray();
  const endedAt = finishEndedAt(sets);
  if (endedAt === null) { /* unchanged discard branch, ignores accepted keys */ }
  await database.sessions.update(sessionId, { status: 'finished', endedAt });
  let appliedChanges = 0;
  const keys = new Set(options.acceptedChangeKeys ?? []);
  if (keys.size > 0 && session.sourceTemplateId !== null && session.baseSlots !== null) {
    const template = await database.templates.get(session.sourceTemplateId);
    if (template) {
      const cards = await database.sessionExercises.where('sessionId').equals(sessionId).toArray();
      const withSets = new Set(sets.map((s) => s.sessionExerciseId));
      const offered = offeredChanges(template, session.baseSlots,
        cards.map((c) => ({ slotId: c.slotId, exerciseId: c.exerciseId, order: c.order, hasSets: withSets.has(c.id) })));
      const next = applyTemplateChanges(template, offered, keys, newId, (options.now ?? Date.now)());
      if (next !== template) { await database.templates.put(next); appliedChanges = offered.filter((c) => keys.has(c.key)).length; }
    }
  }
  return { kind: 'finished', endedAt, appliedChanges };
});
```

### startFromTemplate skeleton
```ts
// Source: mirrors src/app/commands/startSession.ts:54-92 (verified)
await database.transaction('rw', [database.sessions, database.sessionExercises, database.templates], async () => {
  const active = await database.sessions.where('status').equals('active').first();
  if (active) return { kind: 'already_active', sessionId: active.id } as const;
  const template = await database.templates.get(templateId);
  if (!template) return { kind: 'not_found' } as const;
  const seen = new Set<string>();
  const slots = template.slots.filter((s) => !seen.has(s.exerciseId) && seen.add(s.exerciseId));
  if (slots.length === 0) return { kind: 'empty' } as const;
  const labelKey = normalizeKey(template.label);
  const earlier = await newestWithKey(database, labelKey);          // extracted to labelRepo
  const startedAt = now(); const sessionId = newId();
  await database.sessions.add({ id: sessionId, label: earlier?.label ?? template.label, labelKey, status: 'active',
    startedAt, endedAt: null, localDate: localDay(new Date(startedAt)),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    sourceTemplateId: template.id, baseSlots: slots.map((s) => ({ ...s })), baseTemplateUpdatedAt: template.updatedAt });
  await database.sessionExercises.bulkAdd(slots.map((s, i) => ({ id: newId(), sessionId, exerciseId: s.exerciseId,
    order: i, slotId: s.slotId, swappedFromExerciseId: null })));
  return { kind: 'started', sessionId } as const;
});
```

### deleteSet (invariants)
```ts
// remaining = card sets without the deleted one, renumbered by current index
const sessionSets = await database.sets.where('sessionId').equals(session.id).toArray();
const remaining = sessionSets.filter((s) => s.id !== setId);
if (remaining.length === 0) { /* delete sets, cards, session */ return { kind: 'session_deleted' }; }
const cardSets = remaining.filter((s) => s.sessionExerciseId === set.sessionExerciseId).sort((a, b) => a.index - b.index);
await database.sets.delete(setId);
await database.sets.bulkUpdate(cardSets.map((s, i) => ({ key: s.id, changes: { index: i } })));
await database.sessions.update(session.id, { endedAt: finishEndedAt(remaining) });
```

### Dirty-editor Back guard
```ts
useBackClose(dirty && !discardOpen, () => setDiscardOpen(true));   // re-registers when the dialog closes
```

### Edit then next prefill (tracer test, fake-indexeddb)
```ts
// session A (older, finished) and B (newer, finished) both contain exercise E; edit a set in A: prefill source stays B.
await addSetToPastSession(db, cardOfEInA, { weightCentikg: 10000, reps: 5, rirHalves: 2, kind: 'normal' }, newId());
expect((await lastTimeSets(db, E, activeSessionId)).map(s => s.sessionId)).toEqual(onlyB);
// edit B's set, then re-read: lastTimeSets/baseline reflect the new kg at once.
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Toggles start on (research ARCHITECTURE.md) | All toggles start off | Roadmap/SESS-13 | Default never mutates a saved workout |
| Index set of accepted changes | Stable change keys | This research | Survives re-derivation in the transaction |
| Whole-row writes from UI cache | Field `update` / fresh read in tx | Phase 1 command convention | No lost updates |

**Deprecated/outdated:** the `accepted: Set<number>` signature in ARCHITECTURE.md; "Update workout / Keep as is" two-button sheet (replaced by per-change switches and one Finish button).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | 02-10's `swapSessionExercise` keeps `slotId` and `removeSessionExercise` deletes the card (as its plan states) | Dependencies | Diff shows wrong change kinds; verify in merged `sessionExercises.ts` before planning |
| A2 | `ExerciseSearchSheet` can be extended with `workout` and `change` modes without a rewrite | Dependencies | Small fork needed |
| A3 | Phase 3 will expose a volume function, a baseline pick and bodyweight resolution as pure functions reusable by Phase 4 | Dependencies, Pattern 7 | Phase 4 must re-plan the adapter; plan after 03 plans exist |
| A4 | Phase 3 date/volume formatting helpers (`Tue 1 Dec`, `7,850`) exist; otherwise Phase 4 adds `formatSessionDate`/`formatVolume` to `src/domain/time.ts`/`units.ts` | Pattern 7 | Duplicate helpers if both build one |
| A5 | `history.length > 1` is an acceptable "can go back" test for the in-app Back button | Pitfall 14 | Rare exit to a foreign page in the PWA |
| A6 | Changing `defaultExpandedId`'s no-set fallback to the lowest order does not break a pinned Phase 2 test | Pitfall 12 | One test update |
| A7 | Chakra `Switch`, `SegmentGroup`, `Drawer`, `Menu`, `Field` behave as 04-UI-SPEC states (it enumerated them from the installed package) | UI | Component test failures only |
| A8 | A newest-other-session casing adoption on rename is what the user wants (Phase 2's rule says "earlier") | Pattern 8 | Cosmetic casing |

## Open Questions

1. **Duration rounding differs between the Finish dialog (floor, Phase 2) and History (nearest minute, 04-UI-SPEC).**
   - What we know: `elapsedMinutes` floors; UI-SPEC rounds for history/Train.
   - Recommendation: keep both as specified, share one `formatDuration` for Phase 4 surfaces, list in the morning review. **RESOLVED: keep both; flag.**
2. **Finish summary counts all sets while Phase 4 summaries count working sets.**
   - Recommendation: leave Phase 2's Finish string unchanged. **RESOLVED: leave, flag.**
3. **First card expanded on template start requires editing `Session.tsx`.**
   - **RESOLVED:** lowest-order fallback when no set is logged (Pitfall 12).
4. **Duplicate exerciseId in an imported template.**
   - **RESOLVED:** `startFromTemplate` skips later duplicates and writes `baseSlots` from the surviving slots.
5. **Casing adoption on `renameSessionLabel`.**
   - **RESOLVED:** newest other session with the same `labelKey` (any date); none → typed casing.
6. **Accepted addition whose anchor slot vanished from the edited template.**
   - **RESOLVED:** append at the end.
7. **Accepted reorder with unaccepted removals.**
   - **RESOLVED:** kept-but-absent slots are re-inserted after their nearest preceding saved slot present in the session (prototype-asserted).
8. **Back from editor/detail with no history (deep link/reload).**
   - **RESOLVED:** `backFallback` + `'replace-fallback'` action (Pattern 10).
9. **Query errors in `useLiveQuery`.**
   - **RESOLVED:** error sentinel inside the querier (Pattern 7).
10. **Off-grid imported values in the Edit-set sheet.**
   - **RESOLVED:** patch only changed wheels (Pitfall 8).
11. **Template label is not updated at Finish when the session label was renamed.**
   - **RESOLVED:** out of scope; SESS-13 covers structural changes only (04-CONTEXT).
12. **Planning order versus Phase 3.**
   - What's unclear: 03 has no plans, so figure-function names are unknown.
   - **RESOLVED:** run `/gsd-plan-phase 4` after Phase 3 is planned, or include a first-wave "interface reconciliation" task that pins the adapter to the real Phase 3 exports.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build/tests | yes | v24.21.0 [VERIFIED: `node --version`] | — |
| Playwright Chromium | e2e | yes | chromium-1255 under node_modules/playwright-core/.local-browsers [VERIFIED: ls] | — |
| e2e port 4174 | e2e | yes (no listener found by `lsof -i :4174`) | — | pick another free port, never 4410; never kill 4173 |
| Android device | Back/gesture manual checks | not probed | — | add to a manual-test checklist (Back matrix, one-handed reach) |
| Network | none (offline app) | n/a | — | — |

Missing dependencies with no fallback: none. Phase 2 plans 02-08..02-12 and all of Phase 3 are not merged (see Dependencies section).

## Validation Architecture

Skipped: `workflow.nyquist_validation` is `false` in `.planning/config.json` [VERIFIED: config.json read this session]. Test approach is fixed by 04-CONTEXT (table tests for pure functions, command tests on fake-indexeddb, component tests, one Playwright e2e); the specific requirements for it from this research:
- Table tests: diff/apply cases listed in Pattern 2; history invariants (stamp, endedAt, renumber, zero-set delete, zero-set-card delete does not delete session); `moveItem`.
- Command tests: every refusal outcome (`session_active`, `not_found`, `already_in_session`, `mismatch`, `duplicate`, `invalid`), transaction rollback on injected failure, `requestBackup` not called by commands.
- Round trip: Pattern 11 test, plus dangling `sourceTemplateId` export.
- Live-update tests: a mounted hook over `lastTimeSets`/baseline re-emits after `updateSet`, `deleteSet`, `deleteSession`, `changeSessionExerciseExercise`.
- Component tests: Train rows (never-done, done, no workouts, active session hides Start), editor (duplicate highlight, dirty Back twice, unsaved-new), Finish sheet (all off by default; one tap applies only toggled; 360px long names), session detail edit flows, shell tests rewritten (Pitfall 9, copy removal).
- e2e (`e2e/workouts.spec.ts`, `E2E_PORT=4174`): the loop save workout → start (saved order) → Move down → finish with one toggle → template changed only for that change → open History → edit a past set → next prefill shows the new value → delete session → Train figures fall back. Seed everything else by importing a fixture rather than logging via wheels.

## Security Domain

`security_enforcement` is enabled (absent/true) with `security_asvs_level: 1`.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | single local user, no accounts |
| V3 Session Management | no | "session" here means a workout, not an auth session |
| V4 Access Control | no | no multi-user data |
| V5 Input Validation | yes | `cleanLabel`/`normalizeKey`, shared set-value validator, permutation check on reorder, unique exercise/slot ids in `updateTemplate`, route params only used as Dexie keys then "no longer exists" |
| V6 Cryptography | no | none used |
| V8/V12 Data protection & integrity | yes | one transaction per command, confirmations for deletes, no payloads in logs (error name only), rolling backup after edits |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Accidental destructive edit (delete set/exercise/session/workout) | Tampering | Danger confirmations with counts; one transaction; Back = Keep (04-UI-SPEC) |
| Stale UI overwrites newer data | Tampering | Field `update` and fresh reads inside the tx; permutation/id checks |
| Crafted import (duplicate exercise in a template, empty slots, huge names, dangling ids) | Tampering/DoS | Defensive start/render (skip duplicates, `empty` outcome, ellipsis); importer unchanged |
| Unsafe rendering of user text | XSS | React text nodes only; no `dangerouslySetInnerHTML`; names never in `href`/`style` |
| Route-param abuse (`#/history/<junk>`) | Tampering | Lookup by key; missing → neutral "no longer exists" screen |
| Sensitive data in logs | Info disclosure | `console.warn` with `error.name` only (existing convention) |

## Sources

### Primary (HIGH confidence)
- Repo files read this session with line citations above: `src/db/schema.ts`, `src/domain/backup/format.ts`, `src/domain/backup/serialize.ts`, `src/db/backupRepo.ts`, `src/app/backup/scheduler.ts`, `src/app/commands/{startSession,finishSession,discardSession,logSet}.ts`, `src/db/{sessionRepo,prefillRepo}.ts`, `src/domain/{keys,ids,time,units}.ts`, `src/domain/session/{lifecycle,sets}.ts`, `src/platform/backButton.ts`, `src/ui/hooks/useBackClose.ts`, `src/ui/App.tsx`, `src/ui/screens/{Session,Train,Workouts}.tsx`, `src/ui/session/{SessionHeader,SetRow}.tsx`, `src/ui/components/{BottomNav,ConfirmDialog,TabLayout,ScreenHeader}.tsx`, `src/ui/copy/{session,shell,copy.test}.ts`, `src/ui/shell.test.tsx`, `package.json`, `playwright.config.ts`, `.planning/config.json`.
- `node_modules/wouter/src/use-hash-location.js`, `node_modules/dexie-react-hooks/dist/dexie-react-hooks.mjs` (error rethrow).
- Scratch probes run this session: `/private/tmp/claude-501/s/729292776028/scratchpad/dexie-probe.mjs` (Dexie 4.4.7 + fake-indexeddb: rollback, scope, foreign await, bulkUpdate/modify, live re-emission, update-missing) and `diff-proto.mjs` (diff/apply algorithm, 14 assertions pass).
- `.planning` documents: 04-CONTEXT, 04-UI-SPEC, REQUIREMENTS, ROADMAP, STATE, 03-CONTEXT, 05-CONTEXT, 02-06/07/10 plans, 02-*-SUMMARY, research/ARCHITECTURE.md and PITFALLS.md.

### Secondary (MEDIUM confidence)
- Plan files for unmerged Phase 2 waves (interfaces as planned, not code).

### Tertiary (LOW confidence)
- None.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — nothing new; versions read from package.json/node_modules.
- Architecture: HIGH for commands/invariants (read against merged code and probed); MEDIUM for UI integration points in files Phase 2 waves 4-6 and Phase 3 will still change.
- Pitfalls: HIGH — each tied to a verified code line or probe.

**Research date:** 2026-12-05
**Valid until:** re-verify the Dependencies table whenever Phase 2 wave 4+ or Phase 3 merges (about 7 days); the data/command analysis is stable for 30 days.
