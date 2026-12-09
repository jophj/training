# Phase 04 — UI Review

**Audited:** 2026-12-09
**Baseline:** 04-UI-SPEC.md (approved 2026-12-05), with 04-CONTEXT.md decisions and the Phase 2/3 contracts it extends
**Screenshots:** not captured (no dev server on localhost:3000, 5173 or 8080). Code-only audit. Visual pillars are scored from Tailwind-free Chakra style props, copy strings and state handling in source, not from rendered output.
**Interaction captures:** off (workflow.ui_interaction_capture is false). Interaction findings below are code-derived.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | Every contract string is present and the copy guard rules hold, but the error states tell the user to restart the app with no retry control, and the saved-workout row CTA is the bare word "Start". |
| 2. Visuals | 3/4 | Clear hierarchy and labelled icon buttons, but Train shows a solid accent Improvise button with no active session, which breaks the screen's focal-point rule. |
| 3. Color | 3/4 | Accent is used on the reserved list elsewhere, but Train.tsx:49 adds an unreserved filled accent control, so the "one accent per screen" rule is broken on the start screen. |
| 4. Typography | 3/4 | Weights are 400/600 only and sizes are 13/16/20 almost everywhere, but FinishSheet.tsx:250 uses 14px for an inline error, which is outside the declared 4-size scale. |
| 5. Spacing | 3/4 | Declared 4px-based scale is mostly followed, but several off-scale values appear on Phase 4 sheets (pt 12px and 20px, gap 12px). |
| 6. Experience Design | 3/4 | Loading, empty, error, in-flight and destructive-confirmation states are all covered, but there is no in-app retry path for load failures and no confirmation path is verifiable in a browser this run. |

**Overall: 18/24**

---

## Top 3 Priority Fixes

1. **Train start screen carries an unreserved filled accent control** — the screen is meant to show accent only on `Resume session`, and only while a session is active; with no session the solid lime Improvise button is the only accent on the screen, so the contract's "none otherwise" rule is broken and the Improvise block competes with the saved-workout list for attention. User impact: the accent no longer signals the one live action. Concrete fix: in `src/ui/screens/Train.tsx:45-53` change the Improvise button to `variant="outline"` with `borderColor="border.emphasized"` and `color="fg"` (keeps 56px height and the focal position), or, if the lime Improvise button is an intended decision, add it to the contract's reserved list and remove the "none otherwise" sentence so the contract and the screen agree.

2. **Load and error states give no way to recover in the app** — `src/ui/copy/workouts.ts:34`, `src/ui/copy/history.ts:78`, `src/ui/copy/workouts.ts:92` and `src/ui/copy/exercises.ts:67` all say "Restart the app to retry.", and `SavedWorkoutList.tsx:169-172` and the history list render that text with no button. A user in a gym who hits a transient IndexedDB error has no in-screen action, and restarting a Capacitor app mid-workout is the most disruptive recovery available. User impact: a failed read strands the user on a dead list. Concrete fix: add a `Button variant="outline" size="xl"` labelled `Try again` under each of these error texts that bumps a `retryKey` used as a dependency of the `useLiveQuery` / querier call; keep the restart sentence as secondary copy. This needs a copy addition in the same modules, which the copy guard already covers.

3. **Off-scale type and spacing on the Finish and sheet surfaces** — `src/ui/session/FinishSheet.tsx:250` sets an inline error to `fontSize="14px"` where the contract says Label 13px; `pt="3"` (12px) appears at `FinishSheet.tsx:244`, `ReorderSheet.tsx:240`, `HistoryExerciseCard.tsx:151`; `pt="5"` (20px) appears at `EditSetSheet.tsx:386`, `RenameLabelSheet.tsx:143`, `SaveAsWorkoutSheet.tsx:115`; `gap="3"` appears at `SavedWorkoutList.tsx:146` and `WorkoutFileSection.tsx:152`. Concrete fix: change the 14px to `fontSize="13px"`, change `pt="3"` to `pt="2"` or `pt="4"` and `pt="5"` to `pt="4"`, and change `gap="3"` to `gap="2"` or `gap="4"`, so every value is on the declared xs/sm/md/lg token set.

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)

Strengths, verified in source:
- All contract strings are present verbatim, checked one by one against `src/ui/copy/workouts.ts`, `src/ui/copy/history.ts` and `src/ui/copy/session.ts`: `No saved workouts.`, `Create one with New workout…`, `No finished sessions.`, `Show more sessions`, `Reorder exercises`, `Keep logging`, `Finish session?`, `Discard changes?`, `Delete workout`, `Workout menu`, `Session menu`, `Rename label`, `Save as workout`, `Tap a set to edit it.`, `Unknown exercise`, `This workout no longer exists.`, `This session no longer exists.`, `kg volume`, `not done yet`, `No sets logged.`, `Session not finished. Try again.`.
- No `!`, emoji or praise word appears in `workouts.ts` or `history.ts` (grep for `!`, `RPE`, `Great`, `Nice`, `Awesome`, `Well done`, `Congrat`, `Keep it up`, `Crushed`, `Nailed` returned nothing). Reps-in-reserve is used, not RPE.
- Icon-only buttons carry accessible names drawn from copy modules: `workoutsCopy.editor.back`, `workoutsCopy.editor.menu`, `historyCopy.detail.cardMenu`, `historyCopy.editSet.deleteLabel(n)`, `sessionCopy.reorder.moveUp(name)`, `sessionCopy.reorder.moveDown(name)`, `workoutsCopy.editor.remove(name)`, `sessionCopy.header.menu`, `exerciseHistoryCopy.back`.

Findings:
- **WARNING** — `src/ui/copy/workouts.ts:34`, `src/ui/copy/history.ts:78`, `src/ui/copy/workouts.ts:92`, `src/ui/copy/exercises.ts:67`: error strings end in "Restart the app to retry." This is a recovery instruction with no matching control (see Priority Fix 2). Copy alone cannot pass a recovery-path check.
- **WARNING** — `src/ui/workouts/SavedWorkoutList.tsx` (Start pill, visible label `Start`): five identical "Start" pills in a list of creation-ordered rows. The visible label does not say what is started; only the accessible name `Start {name}` does. The UI-SPEC checker already flagged this as Dimension 1. Recommend a visible label of `Start {name}` truncated, or a visible second line in the pill, but this is a judgment call the contract accepted.
- **INFO** — `src/ui/copy/workouts.ts` Reorder sheet close button is `Done`. Adequate, and locked by CONTEXT, but it reads as a completion claim on a sheet where each move already saved.

### Pillar 2: Visuals (3/4)

Strengths:
- Focal points follow the contract on the Workouts and History list screens (no accent control, first row carries the weight), the editor (accent `Save workout` in the header, Name field autofocused on `/workouts/new` via `WorkoutEditor.tsx:513`), and the finish sheet (accent `Finish session`).
- Hierarchy uses the declared 20/600 heading over 13/400 meta lines in `SavedWorkoutList`, `HistoryList` (`minH="72px"` matches the contract), `LastSessionCard` and `SessionStats`.
- The Last-session card is a 1px `borderWidth` outline with transparent background, as the contract specifies (`LastSessionCard.tsx:51-54`).

Findings:
- **WARNING** — `src/ui/screens/Train.tsx:45-53`: the Improvise block is the first and largest element on the start screen and is solid lime, but the contract says the Improvise block is the focal point "by position and size", not by colour. Making it the only lime element on a screen with saved rows and a last-session card dilutes the single accent cue the contract reserves for `Resume session`. See Priority Fix 1.
- **INFO** — `src/ui/history/RecapSetRow.tsx:34` (`minH="40px"`), `RecapDoneFooter.tsx` and `RecordTag.tsx` live in `src/ui/history/` but belong to the later Recap phase. They are out of Phase 04 scope and were not scored.

### Pillar 3: Color (3/4)

Usage counts, Phase 4 surfaces only (`Train`, `Workouts`, `WorkoutEditor`, `SessionDetail`, `src/ui/history`, `src/ui/workouts`, `FinishSheet`, `ReorderSheet`):
- `colorPalette="accent"`: 9 occurrences. Matches reserved items: `WorkoutEditor.tsx:405` (Save workout, item 13), `EditSetSheet.tsx:523` (Save set / Add set, item 14), `RenameLabelSheet.tsx:223` (Save label, item 15), `SaveAsWorkoutSheet.tsx:160` (Save workout, item 13), `FinishSheet.tsx:206` (switch tracks, item 12), `FinishSheet.tsx:266` (Finish session, item 11). `Train.tsx:85` (Resume session, item 4) is correct.
- `Train.tsx:49` (Improvise) is the 9th accent use and is not on the reserved list. See Priority Fix 1 and Pillar 2.
- `colorPalette="gray"`: 10 occurrences, consistent with the contract (Start pills, Show more, Done).
- `colorPalette` `danger` and `red`: 0 occurrences on Phase 4 surfaces. Destructive actions use `danger` through `ConfirmDialog` as the contract requires; the inline-error colour is `danger.fg` throughout.
- Hardcoded colours: none on Phase 4 surfaces. Grep for `#hex`, `rgb(` and arbitrary bracket values in `src/ui/screens`, `src/ui/history`, `src/ui/workouts`, `src/ui/session`, `src/ui/components` returned only a comment (`SectionCard.tsx:9`) and a Phase 2 Wheel fade gradient (`Wheel.tsx:324`, `#000`). The Wheel gradient is pre-existing and is not a Phase 4 surface, so it is informational only.
- 60/30/10 distribution: `bg` dominates the screens, `bg.panel` carries rows and sheets, accent stays under 10% of visible area on every Phase 4 screen except Train with no active session, where the Improvise block is the largest filled element. That is the source of the Pillar 3 deduction.

### Pillar 4: Typography (3/4)

Usage counts on Phase 4 surfaces:
- `fontSize="13px"`: 61 occurrences (labels, meta, captions, errors). Correct role.
- `fontSize="16px"`: 50 occurrences (body, button text, row names). Correct role.
- `fontSize="20px"`: 13 occurrences (headings, stat values, sheet titles). Correct role.
- `fontSize="14px"`: 1 occurrence on a Phase 4 surface, `src/ui/session/FinishSheet.tsx:250` (inline finish failure). This is outside the declared size set (13, 16, 20, 34). **WARNING.**
- Weights: `semibold` (46), `600` (2), `normal` (2), `400` (1). All map to the declared 400 and 600 pair. Compliant.
- Font families: headings and stat values use `fontFamily="heading"` (Space Grotesk) per contract; no new family introduced.

Scoring note: one out-of-scale size on the Finish sheet does not break the scale, so this is a 3, not a 2.

### Pillar 5: Spacing (3/4)

Compliant: `px="4"` (36 occurrences) on full-screen routes and sheets; `gap="2"` (39) and `gap="1"` (13) on lists and row meta; `gap="4"` (11) on section stacks; `minH="12"` (18) and `h="14"` (16) for 48px and 56px tap targets; `h="100dvh"` / `minH="100dvh"` on full-screen frames as specified; `pl="4" pr="1"` on editor and reorder rows as specified in the contract exception.

Off-scale values, all multiples of 4 but not on the declared scale (4/8/16/24/32/48/64):
- `pt="3"` (12px): `src/ui/session/FinishSheet.tsx:244`, `src/ui/session/ReorderSheet.tsx:240`, `src/ui/history/HistoryExerciseCard.tsx:151`.
- `pt="5"` (20px): `src/ui/history/EditSetSheet.tsx:386`, `src/ui/history/RenameLabelSheet.tsx:143`, `src/ui/history/SaveAsWorkoutSheet.tsx:115`, plus the sheet header `pt="5"` at `FinishSheet.tsx:179` and `ReorderSheet.tsx:159`.
- `gap="3"` (12px): `src/ui/workouts/SavedWorkoutList.tsx:146`, `src/ui/workouts/WorkoutFileSection.tsx:152`.
- `px="3"` (12px): `src/ui/workouts/SavedWorkoutList.tsx:157`.
- `px="5"` (20px): `src/ui/screens/WorkoutEditor.tsx:407`. The contract's `px="5"` exception covers Train and the Workouts tab only, not the full-screen editor.

Two of these are contract exceptions that the contract did not name (sheet top padding and the editor header button). They are small, but they are the kind of drift that accumulates across phases.

### Pillar 6: Experience Design (3/4)

Covered states, verified in source:
- Loading: `Train.tsx:98-99` uses a `LOADING` sentinel so no empty copy shows before the first live-query answer; `Train.tsx:134-135` renders nothing for the Improvise block and the active card until then.
- Empty: `SavedWorkoutList.tsx:173` (`No saved workouts.`), `HistoryList.tsx:94` (`No finished sessions.`), `HistoryExerciseCard.tsx:240` (`No sets logged.`), `WorkoutEditor.tsx:603` (`No exercises yet. Add the first one below.`), `Recap` not scored.
- Error: `SavedWorkoutList.tsx:169-172`, `HistoryList` and `SessionDetail` each render a text-only error; the query wrappers catch and return a sentinel (`SavedWorkoutList.tsx:131-137`, `HistoryList.tsx:70-76`, `SessionDetail.tsx:447-453`, `LastSessionCard.tsx:24-30`). See Priority Fix 2 for the missing recovery control.
- In-flight guards: `SavedWorkoutList.tsx:109-126` (`inFlight` ref single-flight, Start pill `disabled={starting}`), `WorkoutEditor.tsx:409` (`disabled={running}`), `FinishSheet.tsx:270` (`disabled={busy}`), `EditSetSheet.tsx:528` (`disabled={busy}`), `ReorderSheet.tsx:208,222` (edge rows disabled).
- Start with an active session: `SavedWorkoutList.tsx:188` hides the Start pill (`onStart={active === null ? ... : null}`), and `WorkoutEditor` routes unsaved edits through `Discard changes?`.
- Destructive confirmations: `ConfirmDialog` is used for `Delete workout`, `Delete set`, `Delete exercise`, `Delete session`, and the Discard guard. The Remove button in the editor has no confirmation by design (the draft is not written until Save) and is documented in the contract.
- Already-active start: `SavedWorkoutList.tsx:119` resumes rather than reporting failure (review fix WR-03, confirmed in 04-VERIFICATION.md).

Findings:
- **WARNING** — no in-app retry on the four load-error surfaces (Priority Fix 2). A failed read has no action and the only recovery is an app restart.
- **WARNING** — `src/ui/history/HistoryList.tsx` and `src/ui/workouts/SavedWorkoutList.tsx` show "Show more" and full lists with no cap on Train (the contract marks "many saved workouts on Train" as unresolved). Not a defect now, but unbounded on the start screen.
- **INFO** — Interaction behaviour (focus after Move up/Move down, the duplicate-pick scroll, the Finish sheet change toggles on a real device) was not exercised in a browser. 04-VERIFICATION.md records these as human-verification items on the OnePlus 7 Pro, and 04-UAT.md marks them as user-asserted passes on 2026-12-07 rather than observed. Treat them as unverified by this audit.
- **INFO** — Registry safety: not applicable. `components.json` is absent and the contract declares no third-party registry. No Registry Safety section is added.

---

## Files Audited

- `.planning/phases/04-saved-workouts-history/04-UI-SPEC.md`
- `.planning/phases/04-saved-workouts-history/04-CONTEXT.md`
- `.planning/phases/04-saved-workouts-history/04-REVIEW.md`, `04-REVIEW-FIX.md`, `04-VERIFICATION.md`, `04-UAT.md` (cross-reference only)
- `src/ui/screens/Train.tsx`
- `src/ui/screens/Workouts.tsx`
- `src/ui/screens/WorkoutEditor.tsx`
- `src/ui/screens/SessionDetail.tsx`
- `src/ui/screens/ExerciseHistory.tsx` (back button only)
- `src/ui/workouts/SavedWorkoutList.tsx`, `EditorExerciseRow.tsx`, `WorkoutsSegments.tsx`, `WorkoutFileSection.tsx`
- `src/ui/history/HistoryList.tsx`, `HistoryExerciseCard.tsx`, `HistorySetRow.tsx`, `LastSessionCard.tsx`, `SessionStats.tsx`, `EditSetSheet.tsx`, `RenameLabelSheet.tsx`, `SaveAsWorkoutSheet.tsx`
- `src/ui/session/FinishSheet.tsx`, `ReorderSheet.tsx`, `SessionHeader.tsx`
- `src/ui/copy/workouts.ts`, `src/ui/copy/history.ts`, `src/ui/copy/session.ts` (grep only)
- `src/ui/components/*` (grep only, for hardcoded colours and the Wheel gradient)
- Not audited (out of Phase 04 scope): `src/ui/history/Recap*.tsx`, `RecordTag.tsx`, `src/ui/screens/Stats.tsx`, `src/ui/screens/Settings.tsx`
