# Phase 2: Improvised Workout Logging - Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

User can run a complete improvised workout on the Android phone: pick or type a session label, find or create exercises offline, log every set with kg / reps / RIR wheels and a set type, add, swap (only before sets exist) and remove exercises, and finish, without losing a set if the app is killed. The Android back button and the on-screen keyboard behave. Requirements: EXER-01, EXER-02, EXER-03, SESS-01, SESS-02, SESS-06, SESS-07, SESS-08, SESS-10, SESS-12, LOG-01, LOG-02, LOG-03, PLAT-03.

Not in this phase: last time's sets, volume and e1RM on the card (LOG-04), the session volume bar (SESS-05), rest timer and locked-screen alert (LOG-05/06), keep-awake (SESS-11), bodyweight entry and bodyweight volume (EXER-04) (all Phase 3); saved workouts, in-session reorder, history (Phase 4); tap-to-type on a wheel (LOG-07) and undo/edit of a logged set during the session (LOG-08) (v2).

</domain>

<decisions>
## Implementation Decisions

### Logging a set
- **D-01:** The kg / reps / RIR wheels live in a **bottom sheet** opened from the "Log set N" button on the expanded exercise card, as in the prototype's Log a set screen (`specs/design/log-a-set.html`). The sheet holds the exercise name and set number, the three wheels, the set-type control, and a large Log button with a summary of the values (e.g. "Log 82.5 × 7 · RIR 0.5") plus Cancel. Back closes the sheet without logging (PLAT-03).
- **D-02:** Set type is a **three-segment control (Normal / Warm-up / Drop) in the sheet, sticky per exercise**: the next set of the same exercise in this session starts with the type used on its previous set. The first set of an exercise in the session starts at Normal. (Prefill of kg/reps/RIR still follows LOG-02; only the type is sticky.)
- **D-03:** Defaults when an exercise has no previous set (never done, no earlier set in this session) are **chosen by equipment**: barbell 20 kg, dumbbell/kettlebell 10 kg, cable/machine 20 kg, bodyweight load type 0 kg added; reps 8, RIR 2. The mapping for the remaining dataset equipment values (e.g. e-z curl bar, bands, other, null) is Claude's discretion, kept in one pure lookup table with tests.
- **D-04:** The live screen uses an **accordion of exercise cards**: one expanded card (the exercise in progress) shows its logged sets this session (kg × reps · RIR, with a Warm-up/Drop tag) and the "Log set N" button; the others are collapsed to name + set count. Tapping a collapsed card expands it and collapses the previous one. A newly added exercise is expanded automatically. Phase 3 adds last-time columns, volume and e1RM to this same card, so the layout must leave room for them (see `specs/design/live-workout.html`).

### Claude's Discretion
The user discussed only "Logging a set". For the other areas, the following defaults apply; the planner may refine them within the requirements and must keep copy neutral (PLAT-04).

**Start flow & labels (SESS-01, SESS-02)**
- Train's "Improvise" action opens a start sheet: a label field with existing labels as tappable suggestions (most recently used first), then the exercise autocomplete. The session row is written when the user confirms the label and picks the first exercise, so no empty session is created by opening and cancelling the sheet. Labels stay derived from `sessions.label`/`labelKey` (no separate label table).
- While a session is active, Train shows the live workout (or a clear way back into it) instead of a second Improvise action. Renaming the active session's label from the live header is optional; include it only if cheap.

**Exercise search & custom exercises (EXER-01..03)**
- Dataset: strength categories of free-exercise-db at a pinned commit (drop stretching and cardio), stripped to id, name, equipment, primary muscle, category. Licence verified at that commit and THIRD_PARTY_NOTICES added before the file enters the repo (roadmap spike). Bundled as a static read-only module, seeded idempotently by `sourceId` with `datasetVersion`; user rows are never mutated by a dataset update.
- Names: a build-time normalisation step plus a small hand-curated alias/override file so common lifts read naturally (e.g. "Bench press" resolves to the barbell bench). Ids stay stable.
- Autocomplete follows the prototype's Swap screen: a "Done before" section (last top set and when) above an "Exercise database" section, prefix plus fuzzy matching (MiniSearch per the stack), a capped result list, and a "Create '<query>'" row when nothing matches well. Archived exercises are hidden.
- Custom exercise form: name (prefilled from the query), equipment and primary muscle as pick lists from the dataset's values, load type defaulting from equipment ("body only" → bodyweight, else external). Assisted stays in the schema but is not offered in the UI (EXER-05 is v2). Bodyweight volume itself is Phase 3 (EXER-04); Phase 2 only stores `loadType`.

**Session lifecycle & back button (SESS-10, SESS-12, PLAT-03)**
- Finish asks for one neutral confirmation. A session with zero logged sets at Finish is discarded instead of being saved as a finished session (it would be a zero-volume baseline for its label).
- A Discard action (behind a menu, with confirmation) deletes the active session and its sets in one transaction. This satisfies the Phase 1 import guard's "Finish or discard" copy (`src/ui/copy/data.ts`).
- Boot routes straight back into an active session. If the active session's last activity (last set, or start if no sets) is older than about 6 hours, offer Resume / Finish at last set / Discard instead of resuming silently (stale-session guard from research).
- Finishing a session calls `requestBackup('session-finished')` (reason already reserved in `src/app/backup/scheduler.ts`, Phase 1 D-03).
- Android back: closes an open sheet or dialog first; on the live screen's root it never ends or discards the session (it backgrounds the app or returns to the tab shell with the session still active, and reopening returns to it).

**Logging details**
- After Log, the sheet closes and the card shows the new set with "Log set N+1" ready (Phase 3 starts the rest timer at this point).
- The Log button reads values from the wheels' live scroll positions at tap time, or is disabled while any wheel is moving (LOG-01, research Pitfall 8). The wheel spike on a physical Android phone comes before the live screen (roadmap).
- Wheel ranges (e.g. kg 0–300 or up to 500 as in the prototype, reps 1–50), haptic tick on value change (`@capacitor/haptics` on Android, `navigator.vibrate` on web), and accessibility (`role="spinbutton"`, arrow keys).
- Dumbbell weight convention: the wheel value is recorded as entered (the common convention is one dumbbell's weight) and volume uses it as recorded. The planner should state this explicitly in the plan so the user can confirm it.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope and requirements
- `.planning/ROADMAP.md` §Phase 2 — goal, success criteria, spikes (wheel on a physical phone first; free-exercise-db licence at the pinned commit + THIRD_PARTY_NOTICES)
- `.planning/REQUIREMENTS.md` — EXER-01..03, SESS-01/02/06/07/08/10/12, LOG-01..03, PLAT-03; v2 boundaries LOG-07, LOG-08, EXER-05
- `.planning/PROJECT.md` — Key Decisions (swap only before sets, RIR recorded as entered, set types, no motivational copy, kg only)
- `.planning/phases/01-installable-shell-data-safety/01-CONTEXT.md` — D-03 (backup on session finish), D-09 (import blocked during an active session), D-10/D-11 (shell, Settings)

### Research
- `.planning/research/SUMMARY.md` — Phase 2/3 deliverables (startSession, logSet, swap/add/remove, finishSession, boot resume, stale-session guard)
- `.planning/research/PITFALLS.md` — Pitfall on live session persistence (per-set writes, boot resume, duration to last set), Pitfall 8 (wheel reads a settling value), Pitfall on label drift and swap semantics, back button / safe area / keyboard
- `.planning/research/ARCHITECTURE.md` — domain / storage / commands / queries layering, platform ports (Haptics etc.)
- `.planning/research/STACK.md` and `.claude/CLAUDE.md` §4 (wheel: scroll-snap, `scrollend` + debounce fallback, uncontrolled while scrolling), §6 (MiniSearch), §7 (free-exercise-db fields, name normalisation, loadType defaults)

### Design
- `specs/design/README.md` — design tokens and how the screens were extracted
- `specs/design/log-a-set.html` — Log a set sheet (wheels, summary on the Log button, RIR hint line)
- `specs/design/live-workout.html` — live screen with header, accordion cards, "Log set N", "Add exercise"
- `specs/design/swap-exercise.html` — autocomplete layout ("Done before" above "Exercise database"), also the model for add-exercise
- `specs/design/start-a-workout.html` — Train screen with "Improvise — start with any exercise"

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/db/schema.ts`: Dexie v1 already has everything Phase 2 needs: `sessions` (status, label/labelKey, localDate, timezone, startedAt/endedAt), `sessionExercises` (order, `swappedFromExerciseId`), `sets` (index, `weightCentikg`, `reps`, `rirHalves`, `kind`, `loggedAt`, denormalized `exerciseId` with `[exerciseId+loggedAt]` index), `exercises` (nameKey, equipment, primaryMuscle, loadType, source, sourceId, datasetVersion, archivedAt). The `version(1)` block is shipped and must not be edited; any change adds `version(2)`.
- `src/domain/ids.ts` (`newId`, ULID), `src/domain/time.ts` (local day / date formatting).
- `src/ui/components`: `ScreenHeader`, `SectionCard`, `TabLayout`, `BottomNav`, `SettingsRow`; Chakra system in `src/ui/theme/system.ts`; test render helper `src/ui/test/render.tsx`.
- `src/app/backup/scheduler.ts`: `requestBackup('session-finished')` reserved for this phase.
- `src/ui/copy/*` + `rules.ts`: copy strings live in copy modules and the copy guard fails the build on banned terms.

### Established Patterns
- Commands are one Dexie transaction each (`src/app/commands/*`); UI reads via live queries.
- Hash routing with wouter (`src/ui/App.tsx`); Settings is a full-screen route outside `TabLayout`.
- Chakra components and style props only, no hand-written CSS classes (stack decision).

### Integration Points
- `src/app/commands/importBackup.ts` already counts `status = 'active'` sessions for the import guard; Phase 2 makes active sessions real.
- `src/ui/screens/Train.tsx` gets the Improvise entry and the active-session route.
- Boot (`src/db/boot.ts`, `src/ui/BootGate.tsx`) is where resume-into-active-session hooks in.

</code_context>

<specifics>
## Specific Ideas

- Follow the prototype's Log a set sheet closely: the Log button shows the values about to be recorded, and the hint line "RIR 0 = failure · 0.5 = partial" stays.
- The accordion card is the same card Phase 3 extends with last-time columns (SET / LAST / KG / REPS / RIR in the prototype), so Phase 2 should not pick a layout that has to be thrown away.

</specifics>

<deferred>
## Deferred Ideas

None. The discussion stayed within phase scope.

</deferred>

---

*Phase: 02-improvised-workout-logging*
*Context gathered: 2026-12-04*
