# Phase 6: Workout Recap - Context

**Gathered:** 2026-12-09
**Status:** Ready for planning

<domain>
## Phase Boundary

A read-only recap of one finished session, built by a single component from a single data loader. It opens right after Finish (instead of dropping back to Train) and is the default view when a session is opened from History. Editing a past session (Phase 4) stays available behind an explicit Edit mode on the same screen. No new data is stored: the recap is computed on read from existing sessions, sets, exercises and settings.

Out of this phase: sharing or exporting a recap, recap notifications, changing the live workout screen, new stats on the Stats tab.

</domain>

<decisions>
## Implementation Decisions

### Recap contents
- **D-01:** The session-level header shows the existing three figures (volume, working sets, duration, from `SessionStats` / `sessionFigures`), one comparison line against the session-level baseline (D-06) with the change in volume, working sets and duration, the session's average RIR (Phase 5 rule: mean of normal and drop sets; hidden for a warm-up-only session), and hard sets per muscle group for this session.
- **D-02:** Hard sets per muscle group use the same horizontal bars as the Stats muscle card (Phase 5), listing **only the groups trained in this session**, in Phase 5's fixed group order. They use Phase 5's display-group table and the `hardSetMaxRirHalves` setting as it stands now. Bars are scaled to the largest group in this session.
- **D-03:** Each exercise row shows its logged sets (kg × reps · RIR, warm-up and drop tagged as in Phase 2's SetRow), then the exercise's working volume and top-set e1RM, each with its change against the exercise baseline (D-07). It reuses Phase 3's `exerciseFigures`, so the recap's e1RM and volume always agree with the live card and the Stats trend.
- **D-04:** Records get a neutral, muted text tag on the set or row: "Best e1RM" (the highest e1RM-eligible set for that exercise) and "Heaviest set" (the highest effective load among working sets, ties broken by more reps, matching Phase 5's "heaviest working set" rule). There is no colour, no "PR", "New" or exclamation, and the copy guard applies. The tag goes on the single set that holds the record.
- **D-05:** Deltas follow the Phase 3/5 display rules: computed from already-rounded values, minus sign U+2212, deltas in `fg` for every sign (colour never grades a result), and '—' when a figure cannot be computed.

### Comparison baseline
- **D-06:** The session-level baseline is "as of that session": the newest finished session with the same `labelKey` and at least one working set **that started before this session** (by `startedAt`, ties by id, the same ordering as `newerThan`). An unlabeled session has no baseline (Phase 3 rule). — **Reversibility:** costly — it defines what every recap's comparison line means. Switching to "latest session" later would make old recaps change as new sessions are logged.
- **D-07:** The exercise baseline is the newest finished session **before this one** that contains the exercise, **under any label**: the same walk as Phase 3's `lastTimeFor`, bounded by this session. The session line is compared by label, but exercise rows are not.
- **D-08:** Record tags mean "best up to and including that session". A set is tagged if no earlier finished session's set for that exercise beat it. An old record keeps its tag after a later session beats it, and the recap of a session never changes because of later sessions (only because of edits to it or to earlier sessions). "Beat" is strict: a set is tagged only when it strictly improves on a non-null earlier best, so an exact tie gets no tag and an exercise with no earlier eligible set gets no tag (user-confirmed 2026-12-09, 06-UI-SPEC assumption #16, research A1/A2). — **Reversibility:** costly — same reason as D-06.
- **D-09:** With no baseline, the recap shows the figures without deltas and one muted line: "First {label} session" at the session level, "First time" on an exercise row. A first-ever exercise gets no record tags, because every set would otherwise be a "best".

### History detail and editing
- **D-10:** `#/history/:sessionId` opens the read-only recap by default. "Edit session" in the header menu switches to the existing Phase 4 editable view (tap a set to edit it, card menus with Add set, Change exercise, Delete exercise). A Done action in edit mode returns to the recap. The editing commands, sheets and invariants from Phase 4 are unchanged.
- **D-11:** The recap's header menu keeps Edit session, Rename label, Save as workout and Delete session. Each exercise row in the recap opens Exercise history (`#/exercises/:id`, Phase 5). Only set-level and card-level edits need edit mode.

### After Finish
- **D-12:** A successful Finish (`outcome.kind === 'finished'`) navigates with `replace` to `#/history/:sessionId` in a "just finished" variant, so the recap after Finish is the History screen itself. — **Reversibility:** costly — it touches the Android Back matrix in `src/platform/backButton.ts` and the Finish flow tests. A successful "Finish at last set" from the stale-session dialog also opens the just-finished recap of that session in the same way, with the same Done, Back and Delete to Train (user decision 2026-12-09).
- **D-13:** In the just-finished variant, a "Done" button sits at the bottom (thumb zone). Done, the header back arrow and Android Back all go to Train (`/`, replace). They never lead into the History list or back to `/session`.
- **D-14:** When the same session is opened from History (or Train's last-session card), there is no Done button: the back arrow and Android Back return to where it was opened from, as they do today.
- **D-15:** Discard, and a zero-set Finish that discards, keep today's behaviour: straight to Train with no recap and no notice. The "Update {workout}" toggles in the Finish sheet stay before Finish and are unchanged.

### Claude's Discretion
- How "just finished" is marked (a query parameter such as `?from=finish`, or wouter navigation state). It must survive a reload of the recap only if that is cheap. Otherwise a reloaded recap may behave like the History variant.
- Edit mode is component state (not a route). Android Back in edit mode returns to the recap first. If a sheet is open, Back closes the sheet first (existing `useBackClose`).
- Exercise order in the recap follows the session's card order (`sessionExercises.order`). An exercise card with zero sets is left out of the recap but still appears in edit mode.
- Warm-up sets are listed in the exercise row (tagged), never counted in figures, and never tagged as records.
- The comparison line's exact wording and layout (e.g. '+430 kg · +2 sets · −4 min vs Pull · Tue 1 Dec'). Tapping the baseline date may open that session's recap.
- Whether the average RIR line also shows the baseline session's average RIR ('1.4 · was 1.8'). This is fine if it fits on one line.
- Whether a "best session volume for this label" tag appears in the header (D-04 covers per-exercise records). Include it only if it stays one muted tag.
- Data loading: one `loadSessionRecap(db, sessionId)` read inside `useLiveQuery`, with pure fold functions in `src/domain/recap` (or `src/domain/history`) and table tests. Nothing is cached in the database (research Anti-Pattern 3), so Phase 4 edits show at once.
- New strings go in `src/ui/copy/recap.ts` (or additions to `history.ts`), checked by the copy guard.
- Tests: Vitest table tests for the as-of baselines and record tagging (an earlier record beaten later, a tie, a first-ever exercise, an unlabeled session, a warm-up-only baseline skipped); component tests for the recap, the edit-mode toggle and the Finish navigation; a Playwright e2e that finishes a session, sees the recap, taps Done to reach Train, then opens the session from History and edits a set. Run `npm run screenshots` after the UI change (project convention).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project and roadmap
- `.planning/ROADMAP.md` §"Phase 6: Workout Recap" — goal and the three success criteria
- `.planning/PROJECT.md` — volume, e1RM and RIR definitions, the "no motivational copy" constraint and Key Decisions
- `specs/notes/training-app.md` — the user's raw notes (no motivational content; stats are technical)

### Prior phase decisions this builds on
- `.planning/phases/04-saved-workouts-history/04-CONTEXT.md` — History routes, session detail editing commands and invariants, working-set counting, the Finish sheet with "Update {workout}"
- `.planning/phases/04-saved-workouts-history/04-UI-SPEC.md` — the History detail layout this phase reworks
- `.planning/phases/05-stats-attendance/05-CONTEXT.md` — muscle display groups, hard-set threshold setting, average RIR rule, e1RM eligibility and "heaviest working set" rule, rounding and delta formatting
- `.planning/phases/03-volume-to-beat-rest-timer/` — volume and e1RM functions, baseline rule, "colour never grades a result" (03-UI-SPEC)

### Design
- `specs/design/stats.html` — the muscle-bar look reused in D-02
- `specs/design/start-a-workout.html` — the Train screen that Done returns to

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/ui/history/SessionStats.tsx`: the three-figure header (volume / sets / duration) shared by Train and History. It is the top of the recap.
- `src/domain/history/figures.ts` (`sessionFigures`, `workingSetCount`, `durationMinutes`, `sessionBodyweightCentikg`): session figures.
- `src/domain/stats/exerciseComparison.ts` (`exerciseFigures`): per-exercise volume, top-set e1RM and working count.
- `src/domain/stats/hardSets.ts`, `muscleGroups.ts`, `avgRir.ts`, `e1rm.ts`, `exerciseHistory.ts` (best sets): Phase 5 rules to reuse for D-01, D-02 and D-04.
- `src/ui/stats/` muscle card bars: reuse for D-02.
- `src/ui/history/HistoryExerciseCard.tsx`, `HistorySetRow.tsx`, `EditSetSheet.tsx`, `RenameLabelSheet.tsx`, `SaveAsWorkoutSheet.tsx`: the existing edit view, kept as edit mode.
- `src/db/historyRepo.ts` `loadSessionDetail`: the current detail loader, which the recap loader extends or wraps.

### Established Patterns
- `src/db/comparisonRepo.ts` `findBaseline` and `lastTimeFor` return the **newest** matching session and exclude only one session id. D-06 and D-07 need variants bounded by "started before this session" (`startedAt` and id via `newerThan`, or the `[exerciseId+loggedAt]` index with an upper bound below this session's first set). Do not change the live-screen behaviour of the existing functions.
- Integers in centikg and tenths until display. Pure domain functions plus thin repo reads inside `useLiveQuery`, with nothing persisted.
- The copy guard (`src/ui/copy/copy.test.ts`, `rules.ts`) fails the build on exclamation marks, emoji and banned praise or streak terms. The "Best e1RM" and "Heaviest set" strings must pass it.

### Integration Points
- `src/ui/session/SessionHeader.tsx` `confirmFinish`: currently `navigate('/', { replace: true })` for every outcome. For `finished` it changes to the recap route (D-12). `discarded` and `failed` are unchanged.
- `src/ui/screens/SessionDetail.tsx`: becomes recap-by-default with an edit-mode toggle (D-10, D-11).
- `src/platform/backButton.ts`: the Back matrix for the just-finished variant (to Train) and edit mode (to the recap).
- `src/ui/history/LastSessionCard.tsx` (Train) already opens `#/history/:id`, so it gets the recap with no change.

</code_context>

<specifics>
## Specific Ideas

- The recap must read the same at Finish and months later. That is why every comparison and record is "as of" the session.
- The record tags are factual labels, not celebrations: muted text, no colour, no "PR".
- After Finish, one thumb tap on Done gets back to Train.

</specifics>

<deferred>
## Deferred Ideas

None. The discussion stayed within the phase scope.

</deferred>

---

*Phase: 06-workout-recap*
*Context gathered: 2026-12-09*
