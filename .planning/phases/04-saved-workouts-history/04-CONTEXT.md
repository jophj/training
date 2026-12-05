# Phase 4: Saved Workouts & History - Context

**Gathered:** 2026-12-05
**Status:** Ready for planning
**Mode:** Smart discuss in an unattended overnight run. The user was asleep and had asked for the build to go ahead "using your own assumptions", so Claude made every call. Hard-to-reverse choices took the recommended answer and carry a Reversibility note. Product choices are under Claude's Discretion for the user to review in the morning.

<domain>
## Phase Boundary

The user can train from simple single-day saved workouts, keep them in line with what they actually did, and browse and correct past sessions.

- **Saved workouts (TMPL-01, TMPL-02).** A saved workout is a name, a session label and an ordered list of exercises, for one day only. The user creates, renames, adds, removes and reorders exercises in it, and deletes it.
- **Save a finished session as a saved workout (TMPL-03).**
- **Start screen (SESS-03, SESS-04).** Train lists saved workouts with exercise count, last date and last volume, plus a summary of the last session (volume, sets, duration). Starting from a saved workout loads its exercises in the saved order.
- **In-session reorder (SESS-09).** The user reorders exercises during a live session, whether it was improvised or started from a saved workout.
- **Update at Finish (SESS-13).** When a session started from a saved workout was changed, Finish shows one toggle per change. Every toggle starts off, so by default the saved workout stays as it is, and only toggled changes are applied.
- **History (HIST-01, HIST-02).** The user browses past sessions (date, label, volume, sets, duration), opens one, edits or deletes its sets and exercises, or deletes the whole session. "Last time", prefill and the volume baseline reflect each change at once.

Storage stays on Dexie schema version(1) and export formatVersion 1. Schema v1 already has the `templates` table, the session template fields (`sourceTemplateId`, `baseSlots`, `baseTemplateUpdatedAt`) and `sessionExercises.slotId`.

Not in this phase:
- Weekly stats, e1RM per lift and trends, hard sets, attendance, and the per-exercise history (STAT-01..08, HIST-03, Phase 5).
- Adding a past session with a chosen date (SESS-14, v2) and repeating the last session of a label (SESS-15, v2).
- Undo, or editing a logged set during the live session (LOG-08, v2). Corrections happen in History.
- Multi-day programs, target sets or reps in a saved workout, and progression suggestions (out of scope).
- CSV export (DATA-05, v2).

</domain>

<decisions>
## Implementation Decisions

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

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/db/schema.ts` version(1) is shipped and never edited. It already has `templates` ('id, updatedAt'), `Template` {id, name, label, labelKey, slots, createdAt, updatedAt}, `TemplateSlot` {slotId, exerciseId}, `Session.sourceTemplateId/baseSlots/baseTemplateUpdatedAt`, the `sourceTemplateId` index, and `SessionExercise.slotId`.
- `src/domain/backup/format.ts` already validates TemplateRow and the session template fields, and checks exercise references in template slots and baseSlots; `sourceTemplateId` is not checked, so a deleted workout leaves valid exports.
- `src/app/backup/scheduler.ts`: `requestBackup` with reasons 'history-edit' (reserved for this phase) and 'session-finished'.
- Main currently has only Phase 2 wave 1 merged (Wheel, units, haptics, dataset, time helpers, back-button port, insets, icons); Train and Workouts still show Phase 1 empty states. The rest comes from Phase 2 plans (02-04..02-12) and Phase 3 (not planned yet). Check these names against the merged code:
  - 02-04: `src/domain/keys.ts` (cleanLabel, normalizeKey, LABEL_MAX), `src/app/commands/startSession.ts` (label casing adoption), `src/db/sessionRepo.ts` (SessionView, SessionCard, loadSessionView, recentLabels), `src/ui/session/StartSheet.tsx`, `src/ui/screens/Session.tsx`, `src/ui/session/ExerciseCard.tsx`, `src/ui/copy/session.ts`.
  - 02-06: `src/db/prefillRepo.ts` lastTimeSets (walks [exerciseId+loggedAt] descending, finished sessions only), `src/domain/session/prefill.ts`, `src/ui/session/LogSetSheet.tsx`, `src/ui/session/SetRow.tsx` (SET_ROW_COLUMNS, SetRow, SetGridHeader).
  - 02-07: `src/app/commands/finishSession.ts` (endedAt = last set's loggedAt; zero sets discards), `src/ui/session/SessionHeader.tsx` (Finish dialog and overflow menu), `src/ui/components/ConfirmDialog.tsx`, the danger palette.
  - 02-08 and 02-10: `src/ui/components/ExerciseSearch.tsx` (sessionExerciseIds marks 'in session'), `src/ui/session/ExerciseSearchSheet.tsx` (add and swap modes), `src/app/commands/sessionExercises.ts` (add sets slotId null; swap keeps slotId; remove renumbers order 0..n-1).
  - Phase 3: pure volume, baseline-pick and bodyweight functions in src/domain, reused for every Phase 4 figure.
- `src/ui/components`: ScreenHeader, SectionCard, TabLayout, BottomNav; `src/ui/hooks/useBackClose.ts`; `src/ui/test/render.tsx`.

### Established Patterns
- Each command is one Dexie transaction returning an outcome union ({ kind: ... }); errors return 'failed' and log only error.name.
- The UI reads through useLiveQuery; computed figures are never stored (research Anti-Pattern 3).
- Units are integers (centi-kg, half-RIR), converted only at the UI boundary.
- Copy lives in src/ui/copy/*; the copy guard fails the build on '!', emoji and banned terms.
- Chakra components and style props only, tokens from src/ui/theme/system.ts and insets from src/ui/theme/insets.ts; the Phase 2 UI-SPEC typography, 48px tap targets and accent reservation list apply.
- Full-screen routes sit outside TabLayout in App.tsx next to /settings and /session; sheets and dialogs register with useBackClose so Android Back closes them first.

### Integration Points
- `src/ui/App.tsx`: the new routes; TabLayout's active tab treats #/history as Workouts.
- `src/ui/screens/Train.tsx`: Saved workouts section and Last session card (prototype order).
- `src/ui/screens/Workouts.tsx`: Saved and History segments.
- `src/ui/session/SessionHeader.tsx`: Reorder exercises in the overflow menu; Finish opens the update sheet when the diff has changes.
- `src/app/commands/finishSession.ts`: takes the accepted changes and applies them in its transaction.
- `src/platform/backButton.ts` Back matrix: the editor (unsaved-changes confirmation), the session detail and the new sheets.
- `src/app/backup/scheduler.ts`: the 'workout-change' reason.

</code_context>

<specifics>
## Specific Ideas

- The user's notes (specs/notes/training-app.md):
  - "I'd rather let the user define single workouts for a single day. When working out, I either select one of the predefined workouts or just improvise."
  - "If I select a predefined workout, I should still be able to change an exercise using the exercise-name autocomplete, remove an exercise, and so on. It should be very, very simple."
  - "the user isn't forced to create an exercise plan beforehand. I hate that." Saving a finished session as a workout (TMPL-03) is the low-effort way to create one.
- Train in the prototype (specs/design/start-a-workout.html): header 'Thursday 3 Dec' / 'Train'; 'Improvise — start with any exercise'; 'Saved workouts' with 'New'; rows 'Push · 5 exercises · last Mon 30 Nov · 7,850 kg · Start', 'Pull · 5 exercises · last Tue 1 Dec · 8,120 kg', 'Legs · 4 exercises · last Thu 26 Nov · 11,400 kg'; 'Last session · Tue 1 Dec · Pull' with '8,120 kg volume', '17 sets', '58 min'. Sample data never enters the app.
- The prototype has no Workouts tab, editor, History or Finish sheet, so the Phase 4 UI-SPEC designs them within the Phase 2 tokens and copy rules.
- PROJECT.md Key Decision: "Mid-session template edits are session-only; offer to update the template at Finish" ("Flexibility without silently mutating templates"). Research ARCHITECTURE.md suggested toggles that start on; the roadmap and SESS-13 require them to start off, and SESS-13 wins.
- History edits must show at once in "last time", prefill and the volume baseline (success criterion 4): everything reads through live queries, and the tests should edit a past set and check the next prefill and the baseline.
- Nothing is celebratory (PLAT-04): no 'Workout saved' toasts with praise, no exclamation marks; confirmations are factual ('Delete Push?', 'This session and its 17 sets will be deleted.').

</specifics>

<deferred>
## Deferred Ideas

- Manual ordering of the saved-workouts list (needs a stored order field, so version(2) and formatVersion 2).
- Archiving or undoing a deleted saved workout.
- Filtering history by label or exercise, and grouping it by week or month.
- Editing the date or time of a past session, and adding a new exercise to a past session (SESS-14, add a past session, stays v2).
- Repeating the last session of a label (SESS-15, v2).
- A 'Save as workout' switch in the Finish dialog of improvised sessions.
- Drag-and-drop reordering.
- Per-exercise history, e1RM per lift and all weekly stats (HIST-03, STAT-01..08, Phase 5).

</deferred>

---

*Phase: 04-saved-workouts-history*
*Context gathered: 2026-12-05 (smart discuss, overnight autonomous run)*
