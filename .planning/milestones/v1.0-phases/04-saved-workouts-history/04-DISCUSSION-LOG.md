# Phase 4: Saved Workouts & History - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-05
**Phase:** 04-saved-workouts-history
**Areas discussed:** Saved workout data and storage, Navigation and routes, Start screen and starting, Update at Finish, Saved-workout editor, History browse and edit

**How this was run:** smart discuss in an unattended overnight run. The user was asleep and had asked for the build to go ahead "using your own assumptions", so no question was put to anyone.
- **Hard-to-reverse questions** (persisted schema and export format, data rules that history depends on, URL routes, new dependencies): Claude took the ✅ Recommended answer.
- **Product questions:** Claude chose, favouring in this order the user's notes, the design prototypes, prior-phase decisions and research, then convention.
- **Reversible technical questions:** decided autonomously, listed at the end.

Every chosen option below is marked "chosen autonomously — user asleep".

---

## Saved workout data and storage

### Q1 (hard to reverse, persisted schema and export format): Does Phase 4 need a schema or format change?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: stay on Dexie version(1) and formatVersion 1 | Schema v1 already has templates (name, label, labelKey, slots with slotId), sessions' sourceTemplateId, baseSlots, baseTemplateUpdatedAt and sessionExercises.slotId; the exporter and importer already carry them | ✓ chosen autonomously — user asleep |
| Add version(2) with an archive flag and a list order on templates | Enables soft delete and manual list order, but needs formatVersion 2 and an importer migration | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.
**Notes:** Reversibility costly. Any later field needs version(2) plus formatVersion 2, because every exported row is a strictObject.

### Q2 (hard to reverse, comparison key): How does a saved workout relate to the session label?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: its own label (template.label/labelKey), defaulting to the name at creation; renaming the workout keeps the label | Comparisons survive renames; uses the existing schema fields | ✓ chosen autonomously — user asleep |
| Label always equals the name | One field, but a rename silently starts a new comparison group | |
| Ask for the label at every start | Flexible, but an extra step mid-gym | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.
**Notes:** Reversibility costly: labelKey groups the volume baseline, Train's last volume and history.

### Q3 (hard to reverse, data rule): Where do a saved workout's last date and last volume come from?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: newest finished session with the same labelKey and at least one non-warm-up set, any origin (Phase 3 baseline rule) | One rule for the live bar and Train | ✓ chosen autonomously — user asleep |
| Newest session started from this workout (sourceTemplateId) | Ignores improvised sessions of the same label; research Anti-Pattern 4 rejects it | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

### Q4 (hard to reverse, data semantics): What does deleting a saved workout do?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: hard delete after a confirmation; sessions keep a dangling sourceTemplateId | No schema change; the import validator does not check sourceTemplateId; Finish skips the prompt | ✓ chosen autonomously — user asleep |
| Archive (soft delete) with undo | Needs an archived field, so version(2) and formatVersion 2 | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

### Q5 (hard to reverse, data semantics): Can the same exercise appear twice in a saved workout?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: no; the editor refuses duplicates | Matches Phase 2's one card per exercise per session, which the start command and the Finish diff rely on | ✓ chosen autonomously — user asleep |
| Yes | Would break the one-card rule when the workout is started | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

---

## Navigation and routes

### Q6 (hard to reverse, URL contract): Which routes does Phase 4 add?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: #/workouts, #/workouts/new, #/workouts/:templateId, #/history, #/history/:sessionId | Editor and detail full screen outside TabLayout like /settings; History shown under the Workouts tab | ✓ chosen autonomously — user asleep |
| #/workouts/history and #/workouts/history/:id | Nests history under workouts; longer paths and a collision risk with :templateId | |
| History as query state on #/workouts | No deep link to a session detail | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

### Q7 (hard to reverse, new dependency): How are exercises reordered?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: Move up and Move down buttons, no new dependency | Works one-handed, no supply-chain review, no touch-drag trouble in scrolling sheets | ✓ chosen autonomously — user asleep |
| A drag-and-drop library (for example dnd-kit) | Familiar gesture, but a new dependency and touch-drag issues in the WebView | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

---

## Start screen and starting

### Q8 (product): How does starting from a saved workout work?

| Option | Description | Selected |
|--------|-------------|----------|
| Start sheet with the label prefilled | Lets the user change the label, one more step | |
| One tap on Start; label from the workout; lands on /session | Fastest, matches the prototype's Start pill | ✓ chosen autonomously — user asleep |
| Confirmation sheet listing the exercises | Preview, but slower | |

**User's choice:** none (user asleep). Claude chose one-tap Start.

### Q9 (product): What does Train show and in what order?

| Option | Description | Selected |
|--------|-------------|----------|
| Prototype layout; rows in creation order; row body opens the editor; Start hidden while a session is active | Matches start-a-workout.html (Push, Pull, Legs read as creation order) | ✓ chosen autonomously — user asleep |
| Most recently done first | Moves rows around after every session | |
| Least recently done first | Hints at a rotation, which edges toward a program | |

**User's choice:** none (user asleep). Claude chose the prototype layout in creation order.

### Q10 (product): What does the last-session summary show?

| Option | Description | Selected |
|--------|-------------|----------|
| Date and label, volume, working sets, duration; tap opens the history detail | Prototype content plus a path to History | ✓ chosen autonomously — user asleep |
| Also the change against the previous session of that label | More data on the start screen | |

**User's choice:** none (user asleep).

### Q11 (product): What does "sets" count in Phase 4 summaries?

| Option | Description | Selected |
|--------|-------------|----------|
| Every logged set | Matches the Phase 2 live header | |
| Working sets only (no warm-ups) | Matches Phase 3's 'Last: … · 4 sets' and the volume rule | ✓ chosen autonomously — user asleep |
| Both ('17 sets · 3 warm-up') | Complete, but longer rows | |

**User's choice:** none (user asleep).

### Q12 (product): How does the user reorder exercises mid-session (SESS-09)?

| Option | Description | Selected |
|--------|-------------|----------|
| Up and down buttons on the expanded card | Always visible, adds buttons to a busy card | |
| 'Reorder exercises' in the session menu: a sheet with Move up and Move down, saved per move | Out of the way during logging | ✓ chosen autonomously — user asleep |
| Long-press drag | Needs a dependency | |

**User's choice:** none (user asleep).

---

## Update at Finish

### Q13 (hard to reverse, change model): What counts as a change to the saved workout?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: structural only, through slotId: removed, swapped, added, and one order change; never set values; a zero-set exercise left in place is unchanged | Exact diff from the baseSlots snapshot; a short session never trims the workout | ✓ chosen autonomously — user asleep |
| Also write last kg and reps into the workout | Targets are out of scope (no programmed targets) | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.
**Notes:** SESS-13 and the roadmap require every toggle to start off; research ARCHITECTURE.md had suggested on. The requirement wins.

### Q14 (product): How are the toggles presented?

| Option | Description | Selected |
|--------|-------------|----------|
| Separate 'Update workout?' sheet after the session is finished | Two steps; the prompt is lost if the app is killed between them | |
| The Finish dialog becomes a sheet with one switch per change (all off), then Keep logging and Finish session; one transaction | One step; nothing changes unless switched on | ✓ chosen autonomously — user asleep |
| Switches plus an 'Update all' shortcut | Faster bulk accept, more UI | |

**User's choice:** none (user asleep).

### Q15 (product): Is an added exercise with no logged sets offered as a change?

| Option | Description | Selected |
|--------|-------------|----------|
| Offer every added exercise | Complete, but includes ones added and never done | |
| Only when it has at least one logged set | Mirrors the zero-set-is-unchanged rule for removals | ✓ chosen autonomously — user asleep |

**User's choice:** none (user asleep).

---

## Saved-workout editor

### Q16 (product): How does the editor save?

| Option | Description | Selected |
|--------|-------------|----------|
| Every change saved immediately | No Save button, but half-made workouts exist | |
| Explicit Save; name and at least one exercise required; Back with changes asks 'Discard changes?' | Clear commit point | ✓ chosen autonomously — user asleep |
| Name sheet first, then the list | Two screens | |

**User's choice:** none (user asleep).

### Q17 (product): Where is 'Save as workout' (TMPL-03) offered?

| Option | Description | Selected |
|--------|-------------|----------|
| History detail menu of any finished session | Off the Finish path; works for every past session | ✓ chosen autonomously — user asleep |
| Also a switch in the Finish dialog of improvised sessions | Handy, but adds to Finish | |
| Only on the last-session card | Limited to one session | |

**User's choice:** none (user asleep).
**Notes:** The new workout takes the session's label and all its exercises in order, zero-set ones included, then opens in the editor.

### Q18 (product): What does the Workouts tab hold?

| Option | Description | Selected |
|--------|-------------|----------|
| Saved and History segments | Keeps both reachable from the tab bar | ✓ chosen autonomously — user asleep |
| Both lists stacked on one page | Long page once history grows | |
| History only behind the Train last-session card | Hard to find | |

**User's choice:** none (user asleep).

---

## History browse and edit

### Q19 (hard to reverse, timestamps): What loggedAt does a set added to a past session get?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: the previous set's loggedAt on that card (session startedAt if none); edits never touch timestamps | Keeps lastTimeSets and prefill, which walk [exerciseId+loggedAt], pointing at the right session | ✓ chosen autonomously — user asleep |
| The current time | Would make an old session look like last time | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

### Q20 (hard to reverse, stored duration): What happens to endedAt after history edits?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: recomputed as the latest remaining loggedAt after a set is added or deleted | SESS-12 stays true after edits | ✓ chosen autonomously — user asleep |
| Never changed | The original end is kept, even when it was a mistaken set | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

### Q21 (hard to reverse, set numbering): What happens to set indexes after a delete?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: renumber the card to 0..n-1 | Prefill and the LAST column align by set number | ✓ chosen autonomously — user asleep |
| Leave gaps | Shifts "same set last time" | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

### Q22 (hard to reverse, moves history between exercises): Can a past card's exercise be changed?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: yes, rewriting the card and all its sets' exerciseId in one transaction; refused if the target is already in the session | Fixes sets logged under the wrong exercise | ✓ chosen autonomously — user asleep |
| No; delete and re-add instead | Re-adding exercises to past sessions is not in scope, so the sets would be lost | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

### Q23 (hard to reverse, data invariant): Can a finished session end up with zero sets?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: no; deleting the last set or last exercise with sets deletes the session, and the confirmation says so | Matches Phase 2 and the Phase 3 baseline rule | ✓ chosen autonomously — user asleep |
| Keep empty sessions | Every query would need a rule for them | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

### Q24 (product): What does the history list show?

| Option | Description | Selected |
|--------|-------------|----------|
| Newest first, date, label, volume, working sets, duration; 30 rows then Show more; no filters | Simple, covers HIST-01 | ✓ chosen autonomously — user asleep |
| Grouped by week or month | Easier scanning, more UI | |
| With a label filter | Useful later; deferred | |

**User's choice:** none (user asleep).

### Q25 (product): What can be edited in a past session?

| Option | Description | Selected |
|--------|-------------|----------|
| Values and deletes only | Minimal | |
| Set values and type, delete set, add set to an existing exercise, change exercise, delete exercise, rename label, delete session | Covers the usual logging mistakes | ✓ chosen autonomously — user asleep |
| Also add new exercises and change the date | Close to SESS-14 (v2) | |

**User's choice:** none (user asleep).

### Q26 (product): How does editing look in the session detail?

| Option | Description | Selected |
|--------|-------------|----------|
| Tap a set row to edit it in a wheel sheet; card menu (Add set, Change exercise, Delete exercise); header menu (Rename label, Save as workout, Delete session); confirmations for deletes | Direct, reuses the Phase 2 sheet | ✓ chosen autonomously — user asleep |
| An explicit Edit mode toggle | Safer against stray taps, one more step | |
| Swipe-to-delete rows | Fast, easy to trigger by mistake | |

**User's choice:** none (user asleep).

---

## Decided autonomously

[auto] [Update at Finish] — Q: "Where does the diff and apply logic live?" → Selected: "Pure diffTemplate and applyTemplateChanges in src/domain/templates with table tests" (reversible technical — decided autonomously: pure functions are cheap to change)

[auto] [Update at Finish] — Q: "What if an exercise was removed and the same exercise added again?" → Selected: "Matched back to its slot; at most an order change" (reversible technical — decided autonomously: a pre-pass inside one pure function)

[auto] [Update at Finish] — Q: "How are toggled changes combined?" → Selected: "Removals and swaps by slotId; with the order change, session order; without it, saved order with each addition after its nearest preceding surviving slot; fresh ULID slotIds" (reversible technical — decided autonomously: pure apply logic)

[auto] [Update at Finish] — Q: "What if the workout changed or was deleted since the start?" → Selected: "Apply by slotId, hide changes to missing slots, skip additions already present; no prompt if deleted" (reversible technical — decided autonomously: guard logic in one function)

[auto] [Start] — Q: "How is a session started from a saved workout written?" → Selected: "startFromTemplate in one transaction: baseSlots copy, baseTemplateUpdatedAt, one card per slot with slotId and order; missing exercise rows shown as Unknown exercise; duplicates skipped" (reversible technical — decided autonomously: one command mirroring startSession)

[auto] [Reorder] — Q: "How is an in-session reorder stored?" → Selected: "reorderSessionExercises rewrites order 0..n-1, active sessions only, baseSlots untouched" (reversible technical — decided autonomously: one command)

[auto] [Saved workouts] — Q: "How are saved workouts written?" → Selected: "create, update, delete and saveSessionAsTemplate commands, one transaction each; surviving slots keep their slotId" (reversible technical — decided autonomously: local commands)

[auto] [Saved workouts] — Q: "How are name and label cleaned?" → Selected: "cleanLabel and normalizeKey for the label; name trimmed, required, 40 characters max, not unique" (reversible technical — decided autonomously: validation helpers)

[auto] [Start screen] — Q: "How are Train's figures computed?" → Selected: "useLiveQuery with Phase 3's pure functions; nothing cached" (reversible technical — decided autonomously: nothing persisted)

[auto] [History] — Q: "How is the history list loaded?" → Selected: "Live query by startedAt descending with a limit growing by 30" (reversible technical — decided autonomously: local to one hook)

[auto] [History] — Q: "How is a past set edited?" → Selected: "EditSetSheet reusing the Wheel and logSet's value checks; one command per edit kind, one transaction each, active sessions refused" (reversible technical — decided autonomously: commands and a sheet variant)

[auto] [Backup] — Q: "Which backup triggers do the new writes use?" → Selected: "'history-edit' for history edits; a new 'workout-change' reason for saved-workout writes; Finish keeps 'session-finished'" (reversible technical — decided autonomously: a union addition and one call per command)

[auto] [Copy] — Q: "Where do the new strings live?" → Selected: "src/ui/copy/workouts.ts, history.ts and session.ts additions, under the copy guard" (reversible technical — decided autonomously: moving strings is cheap)

[auto] [Testing] — Q: "How is the phase tested?" → Selected: "Table tests for the diff and the edit invariants, command tests on fake-indexeddb, component tests, and one Playwright e2e from saving a workout to a history edit changing the prefill" (reversible technical — decided autonomously: choice of tests only)

## Claude's Discretion

The user was asleep (overnight autonomous run), so every product question above (Q8 to Q12, Q14 to Q18 and Q24 to Q26) was chosen by Claude. The choices are recorded in CONTEXT.md under Claude's Discretion for the user to review in the morning:
- one-tap Start from a saved workout
- Train layout and row order
- last-session summary content
- working sets in every summary
- in-session reorder sheet
- the Finish sheet with switches
- added exercises offered only with logged sets
- editor with explicit Save
- 'Save as workout' in the history detail
- Workouts tab segments
- history list content
- what is editable in a past session
- detail screen editing affordances

## Deferred Ideas

- Manual ordering of the saved-workouts list
- Archiving or undoing a deleted saved workout
- History filters and grouping
- Editing a past session's date or time, and adding a new exercise to a past session
- Repeating the last session of a label (SESS-15, v2)
- A 'Save as workout' switch in the Finish dialog
- Drag-and-drop reordering
- Per-exercise history and all weekly stats (Phase 5)
