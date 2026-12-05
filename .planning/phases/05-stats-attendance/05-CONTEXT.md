# Phase 5: Stats & Attendance - Context

**Gathered:** 2026-12-05
**Status:** Ready for planning
**Mode:** Smart discuss in an unattended overnight run. The user was asleep and had asked for the build to go ahead "using your own assumptions", so Claude made every call. Hard-to-reverse choices took the recommended answer and carry a Reversibility note. Product choices are under Claude's Discretion for the user to review in the morning.

<domain>
## Phase Boundary

The Stats tab turns logged sets into neutral, technical figures, and every exercise gets its own history page.

- **Weekly volume (STAT-01).** Weekly volume over 4w / 12w / 6m / 1y, with this week's change against the range average. The partial current week is left out of the average.
- **Volume per muscle group (STAT-05).** Weekly volume per muscle display group.
- **e1RM per lift (STAT-02).** Epley on effective reps (reps + RIR), using Phase 3's function unchanged, with best set, change and trend.
- **Hard sets (STAT-03, STAT-04).** Hard sets per week per muscle group, with a configurable RIR threshold (default 3). Changing the threshold updates the counts at once.
- **Average RIR (STAT-06).** Average RIR per session, as a trend.
- **Attendance (STAT-07, STAT-08).** Average sessions per week, weeks at target, longest gap (including the current open gap), a 12-week training-day calendar, and the current week against a configurable weekly session target. Every finished session counts.
- **Per-exercise history (HIST-03).** Every past set of one exercise, its best sets and its e1RM trend.
- **Correctness.** Weeks follow the local date frozen at session start (across midnight, DST and ISO week 53). Weeks without sessions show as zero. Editing or deleting a past session (Phase 4) updates every figure through live queries.

Storage stays on Dexie schema version(1) and export formatVersion 1. Two new keys go into the free-form `settings` record. Nothing computed is stored.

Not in this phase:
- Bodyweight trend chart (STAT-09, v2), CSV export (DATA-05, v2), assisted-exercise load (EXER-05, v2).
- Editing an exercise's primary muscle or name after creation (no exercise editor exists. Stats read the muscle live, so a later editor fixes history automatically).
- Any progression suggestion, target load, record celebration or streak (out of scope, PLAT-04).

</domain>

<decisions>
## Implementation Decisions

### Stat definitions and week rules
- A week is the ISO week, Monday to Sunday, keyed by the local date of its Monday (YYYY-MM-DD). There is no week-start setting. Every figure, chart and the calendar use the same week function. The current week is the one containing today's local date on the device — **Reversibility:** costly — every weekly figure, average and 'weeks at target' count depends on the boundary. A configurable start day can be added later, but it would shift every week the user has already compared.
- A session belongs to the day in its frozen `session.localDate` (schema v1), so a session that runs past midnight stays on its start day and travel or DST never moves it. Only finished sessions count in any stat. The active session is left out until it is finished, including from the current week's attendance count — **Reversibility:** costly — this decides which sessions every figure includes. Counting the active session later would change the current-week figures and the 'every finished session counts' rule in STAT-08.
- A range of N weeks is the N weeks that end with the current week: 4w = 4, 12w = 12, 6m = 26, 1y = 52. The range starts no earlier than the week of the first finished session ever, so weeks before the user had any data are not zero weeks. From that week on, weeks without sessions count as zero in every chart and average — **Reversibility:** costly — this is the denominator of every weekly average. Without the clip, a new user's 1y averages would be diluted by up to 51 empty weeks. Dropping the clip later changes every average shown so far.
- Weekly volume uses Phase 3's volume function unchanged: load × reps over normal and drop sets, with bodyweight lifts at bodyweight on or before the session date plus added load. The headline is this week's volume so far. The change is (this week so far − mean of the complete weeks in the range) ÷ that mean, as a whole percent. The current week is never part of the mean. With no complete week, or a mean of 0, the change reads '—' — **Reversibility:** costly — this is the STAT-01 figure the user compares week to week. Any other baseline (the N weeks before the current one, or a pro-rated partial week) would change every reading.
- Weekly figures (sessions per week, hard sets per week, volume per muscle group per week, weeks at target) are averaged over the complete weeks of the range, so the current week is left out. Per-session figures (average RIR, e1RM points) use every finished session in the range, the current week included, because a finished session is complete. A comparison figure is the same quantity over the N weeks just before the range, clipped the same way. If that window has no weeks after the first session, the comparison is hidden — **Reversibility:** costly — every delta on the Stats screen ('was 1.8 the 12w before', '+2') is defined this way. Changing the comparison window rewrites what each delta means.
- A hard set is a normal or drop set (never a warm-up) whose RIR is at or below the threshold, compared in half-RIR integers (rirHalves ≤ hardSetMaxRirHalves). It counts 1.0 toward the display group of its exercise's primary muscle. There is no fractional credit for secondary muscles: the bundled dataset keeps no secondary muscles. RIR is always recorded (rirHalves is never null), so there is no 'unknown RIR' bucket — **Reversibility:** costly — hard-set counts are compared across weeks. Fractional counting would need secondary muscles, so a dataset regeneration and a Dexie version(2) field on exercises.
- The 17 dataset muscles map to 10 display groups in one lookup table: Chest (chest), Back (lats, middle back, lower back, traps), Shoulders (shoulders, neck), Biceps (biceps, forearms), Triceps (triceps), Quads (quadriceps, adductors), Hamstrings (hamstrings), Glutes (glutes, abductors), Calves (calves), Core (abdominals). Any value outside the 17 (a malformed custom row) goes to Other, which is shown only when it is not zero. The muscle is read live from `exercises.primaryMuscle` — **Reversibility:** costly — hard sets and volume per group are compared over time. Regrouping (for example the prototype's single 'Arms') silently changes every past count. This follows .claude/CLAUDE.md (about 10 groups: chest, back, shoulders, biceps, triceps, quads, hamstrings, glutes, calves, core) rather than the prototype's 6 sample rows.
- Average RIR per session is the mean RIR of that session's normal and drop sets. Warm-ups are left out, and a session with only warm-up sets has no point. The headline over a range is the mean of the per-session means, so each session weighs the same whatever its set count — **Reversibility:** costly — this is the STAT-06 trend line. Including warm-ups or weighting by set would shift every point.
- e1RM per lift reuses Phase 3's e1RM and top-set functions unchanged: Epley on reps + RIR, reps + RIR = 1 gives the load, more than 10 effective reps and warm-ups are excluded, and bodyweight lifts use bodyweight plus added load. Each trend point is one session's top-set e1RM. The headline is the latest session's top-set e1RM in the range. 'Best' is the single eligible set with the highest e1RM in the range (ties go to the earlier set). The change is the latest point minus the first point in the range. Values are rounded to one decimal before the difference is taken (03-UI-SPEC) — **Reversibility:** costly — these are the numbers the user tracks per lift. The live card's 'Top set e1RM' (Phase 3) must keep agreeing with the per-exercise trend.
- Attendance counts finished sessions, not distinct days (PROJECT.md Key Decision). Two sessions on one day count as two toward the target, while the calendar fills that day once. Sessions per week is averaged over the complete weeks of the range. Weeks at target counts the complete weeks of the range with sessions ≥ target, shown as 'x of y'. The current target applies to every past week: no target history is kept. The current week shows 'n of T' and counts finished sessions only — **Reversibility:** costly — a per-week target history (an effectiveFrom list) can be added later, but only from that point on. Earlier target changes cannot be reconstructed.
- A gap is the number of calendar days without a finished session between two consecutive training dates. Monday then Thursday is a 2 d gap, and training on consecutive days is 0 d. The open gap is the number of days strictly between the last training date and today, so today does not count until it is over. Longest gap is the largest gap in the range, with the last training date before the range start counting as the gap's left edge, together with the open gap. With no finished session ever, it reads '—'. All day arithmetic is calendar-date arithmetic on localDate strings, never milliseconds — **Reversibility:** costly — 'longest gap' is compared over time. Switching to 'days between sessions' (Monday to Thursday = 3) later would raise every figure by one.

### Storage, settings, routes and dependencies
- There is no Dexie version(2) and no export formatVersion change. Two keys are added to the free-form settings record (`z.record(z.string(), z.json())`): `weeklySessionTarget` (integer 1..14, default 3, as in the prototype's 'Target: 3 / week') and `hardSetMaxRirHalves` (integer 0..10 in half-RIR, default 6, which is RIR 3). A missing or out-of-range value reads as the default — **Reversibility:** costly — the keys travel in every export and rolling backup (Phase 1 D-07). Renaming them later needs a read fallback forever. Half-RIR integers follow the established unit rule (rirHalves).
- One new hash route, `#/exercises/:exerciseId`, for the per-exercise history. It is a full-screen route outside TabLayout, like /settings and #/history/:sessionId. Android Back returns to the screen that opened it. The Stats range is component state and stays out of the URL, so Stats keeps the single route `#/stats` — **Reversibility:** costly — routes are the app's internal URL contract (Back matrix in src/platform/backButton.ts, links from Stats and History). A neutral /exercises path keeps the page reachable from any future entry point without a rename.
- No new npm dependency. Week keys, ISO weeks and gaps are hand-written calendar-date functions on YYYY-MM-DD strings (Date.UTC arithmetic, the same technique as src/domain/time.ts localDaysBetween), not date-fns. Charts are hand-rolled SVG drawn with Chakra primitives and theme tokens, not a chart library (.claude/CLAUDE.md §5) — **Reversibility:** costly — a dependency adds supply-chain review and bundle weight, and once stats code is written against date-fns its API spreads through every function. The calendar logic needed here is small and fully covered by table tests.

### Decided autonomously
- [Stat definitions] Q: "Where does the stats math live?" → Selected: "Pure functions in src/domain/stats (weeks.ts: weekStart, weekKeys, denseWeeks, isoWeek; muscleGroups.ts; weeklyVolume.ts; hardSets.ts; avgRir.ts; e1rmSeries.ts; attendance.ts), each taking today as a localDate argument (clock injected, no Date.now), reusing Phase 3's volume, e1RM, top-set and bodyweight-resolution functions by import" — pure, tested functions are cheap to change.
- [Stat definitions] Q: "How are week keys computed and iterated?" → Selected: "Parse YYYY-MM-DD into a Date.UTC day number, step by whole days (never 7 × 86,400,000 ms of local time), key each week by its Monday YYYY-MM-DD, and build a dense list from the clipped range start to the current week before any average" — internal key format, never stored or exported.
- [Stat definitions] Q: "How is today's local date obtained, and does Stats roll over at midnight?" → Selected: "localDay(new Date()) from src/domain/time.ts, read through a small hook that refreshes on visibilitychange, App resume and the next local midnight, so the current week and the open gap roll over without a reload" — one hook.
- [Data loading] Q: "How is the Stats input loaded?" → Selected: "One loadStatsInput(db, fromLocalDate) read inside useLiveQuery: finished sessions from the sessions.localDate index at or after the start of the comparison window (2N weeks back), their sets through sets.sessionId anyOf, all exercises and all bodyweights; the fold runs in memory and nothing is cached in the database (research Anti-Pattern 3), so Phase 4 edits and deletes show at once" — local to one query module.
- [Data loading] Q: "What if a 1y range is slow on the phone?" → Selected: "Measure first on the device (research estimates about 6k sets per year, tens of ms); if needed, memoise per range in the query layer or move the fold to a worker; never a derived table" — an optimisation behind the same function.
- [Data loading] Q: "How is the per-exercise history loaded?" → Selected: "Sets through the [exerciseId+loggedAt] index, descending, joined to their sessions and kept only when the session is finished; the e1RM trend and best sets come from the full history, and the session list renders 20 sessions at a time with Show more" — one hook.
- [Stat definitions] Q: "What do stats show for exercises whose row is missing or archived?" → Selected: "Archived exercises still count and show (history is history); a missing exercise row shows Unknown exercise (Phase 2 rule) and its sets count toward Other in the muscle groups" — read-time handling only.
- [Display] Q: "How are numbers rounded and signed?" → Selected: "Volume in whole kg with a comma thousands separator; percentages whole; averages of sets and sessions one decimal; RIR one decimal; e1RM one decimal (03-UI-SPEC); every delta computed from the already-rounded values, minus sign U+2212, deltas in fg for every sign (03-UI-SPEC: colour never grades a result)" — formatting helpers only.
- [Charts] Q: "How are charts built and made accessible?" → Selected: "Small SVG components in src/ui/stats/charts (WeekBars, Sparkline, TrendLine, TrainingCalendar) sized by viewBox and drawn with theme tokens through the chakra factory; each has role=img with an aria-label stating the range and the latest value, and every figure a chart shows is also present as text" — presentational components.
- [Settings] Q: "How are the two settings written?" → Selected: "Commands setWeeklySessionTarget and setHardSetThreshold, one Dexie transaction each, clamping to the allowed range, followed by requestBackup('settings-change'); a readSettings helper applies the defaults" — commands are local to src/app/commands.
- [Copy] Q: "Where do the new strings live?" → Selected: "src/ui/copy/stats.ts and src/ui/copy/exerciseHistory.ts, checked by the copy guard (no exclamation marks, emoji or banned terms such as streak and milestone)" — moving strings is cheap.
- [Testing] Q: "How is the phase tested?" → Selected: "Vitest table tests for every domain function with an injected today, run under TZ=Europe/Rome and one far-offset zone; fixtures cover the DST weeks of 29 Mar 2026, 25 Oct 2026 and 28 Mar 2027, a session that crosses midnight, ISO week 53 (28 Dec 2026 to 3 Jan 2027), empty weeks, the first-session clip, a threshold change and a deleted session; repo tests on fake-indexeddb; component tests for each card and the exercise page; one Playwright e2e on E2E_PORT that logs two sessions, opens Stats, changes the threshold and target, edits a past set in History and sees the figures change" — choice of tests only.
- [Backup] Q: "Do stats or the exercise page trigger backups?" → Selected: "No; only the two settings commands call requestBackup('settings-change'), and reading never writes" — no new trigger.

### Claude's Discretion
All items below were chosen by Claude while the user was asleep during this overnight run. Each is open for the user to review in the morning.
- [Stats screen] Q: What order and structure does the Stats screen use? → Chose: the prototype (specs/design/stats.html) top to bottom: range chips 4w / 12w / 6m / 1y under the header, then cards for Weekly volume, Estimated 1RM, Per muscle group, Average RIR per session and Attendance. One range applies to every card except the attendance calendar, which always shows 12 weeks. Volume per muscle group (STAT-05, missing from the prototype) shares the hard-sets card through a segment control instead of adding a sixth card (user asleep, overnight autonomous run; alternatives: a separate 'Volume per muscle group' card; Attendance at the top; a range per card).
- [Stats screen] Q: Default range and whether it is remembered? → Chose: 12w by default (the prototype's 'vs 12w avg'), held in component state and reset to 12w when the app restarts (user asleep, overnight autonomous run; alternatives: 4w default; remembering the last range in settings).
- [Weekly volume] Q: What does the weekly volume card show? → Chose: headline this week so far ('24,890 kg'), the change line '+6% vs 12w avg' (or '—'), then N bars (4 to 52), one per week, with zero weeks as empty bars. The current week's bar is accent, the others gray, as in the prototype. The axis labels show the first week's Monday ('14 Sep') and 'this week'. Tapping or focusing a bar shows 'Week of 14 Sep · 22,600 kg' above the chart (user asleep, overnight autonomous run; alternatives: show the last complete week as the headline; no bar selection; a line chart for 6m and 1y).
- [e1RM] Q: Which lifts does the e1RM card list, and what does each row show? → Chose: every exercise with at least one e1RM-eligible set in the range, ordered by the number of sessions in the range in which it has an eligible set (ties: most recently done first). The first 5 are shown, then 'Show all (n)' expands the list in place. Each row has the name, 'best: 82.5 × 8 · RIR 1' (BW+10 for bodyweight lifts), the latest e1RM, the change over the range ('—' with one point), and a sparkline of per-session top sets. The whole row opens #/exercises/:id (user asleep, overnight autonomous run; alternatives: user-pinned lifts, which need a settings list and a picker; only the 4 most frequent; ordering by e1RM).
- [Per muscle group] Q: How is the muscle card laid out? → Chose: title 'Per muscle group, per week' with a two-segment control Hard sets | Volume. The caption reads 'RIR ≤ 3 · avg 12w' (or 'kg · avg 12w'). All 10 groups are always listed, zeros included, in a fixed order (Chest, Back, Shoulders, Biceps, Triceps, Quads, Hamstrings, Glutes, Calves, Core, then Other only when not zero), so rows never jump. Each row has a horizontal bar scaled to the largest group, the weekly average (hard sets one decimal, volume whole kg), and the change against the previous window ('+2.0', '−12%') (user asleep, overnight autonomous run; alternatives: sort by value as the prototype appears to; hide zero groups; show this week's count instead of the average).
- [Average RIR] Q: How is the RIR trend shown? → Chose: headline mean of the per-session means in the range ('1.2'), with 'avg 12w · was 1.8 the 12w before' (comparison hidden when there is no earlier data). Below is a line with one point per session in the range, on a fixed 0 to 3+ axis as in the prototype (points above 3 clipped to the top edge and listed in the aria-label), with the first session date and 'today' as axis labels (user asleep, overnight autonomous run; alternatives: the prototype's fixed 'last 16 sessions' regardless of range; a weekly-average line).
- [Attendance] Q: What does the attendance card show? → Chose: the prototype's three figures, '3.4 sessions / week', '7 of 11 weeks at target' (the denominator added so the figure is not read as a run of weeks) and '4 d longest gap', then the 12-week calendar: 12 rows (oldest at the top) by 7 columns, Monday first, with a filled accent cell for a trained day, a muted cell for a rest day, a dashed outline for future days of the current week and an outline marking today. A legend reads 'Trained · Rest' and 'Target: 3 / week', and the last line is 'This week 2 of 3' (user asleep, overnight autonomous run; alternatives: columns as weeks, GitHub style; shading cells by volume; showing the days left in the week).
- [Settings] Q: Where are the weekly target and the hard-set threshold changed? → Chose: a new 'Stats' section in Settings with two rows ('Weekly session target' 1 to 14, 'Hard-set RIR threshold' 0 to 5 in 0.5 steps), each opening a small sheet with − and + buttons (48px) and Save. The attendance caption 'Target: 3 / week' and the muscle card caption 'RIR ≤ 3' are also buttons that open the same sheets, so a change shows at once on the card the user is looking at (user asleep, overnight autonomous run; alternatives: Settings only; a wheel picker; inline steppers on the cards).
- [Stats screen] Q: What do empty and thin-data states look like? → Chose: with no finished session, Stats keeps Phase 1's single line 'No stats yet.' and no range chips. With data, a card with nothing to show in the range says one neutral line ('No sessions in this range.', 'No sets within 10 effective reps in this range.'), and any figure that cannot be computed reads '—'. Nothing invites the user to train more (user asleep, overnight autonomous run; alternatives: hide empty cards; show zero-filled charts only).
- [Exercise history] Q: Where can the per-exercise history be opened? → Chose: from every e1RM row on Stats (including the expanded 'Show all' list), and from 'Exercise history' in each exercise card's menu on the History session detail (#/history/:sessionId, Phase 4), which also reaches exercises without any e1RM-eligible set. Not from the live session in this phase (user asleep, overnight autonomous run; alternatives: also from the live card's exercise menu; a searchable exercise list under Stats).
- [Exercise history] Q: What does the exercise page show? → Chose: a header with the name and 'equipment · muscle group' (plus 'Bodyweight' for bodyweight lifts), an all-time e1RM trend (one point per session, first and latest date labels, latest value and change since the first point), then 'Best sets': best e1RM (set and date), heaviest working set (highest load, ties broken by more reps) and best session volume (kg and date). Then every finished session newest first: date and label as a row header, and all its sets for this exercise in order (kg × reps · RIR, warm-up and drop tagged as in Phase 2). Tapping a session header opens #/history/:sessionId. 20 sessions at a time with 'Show more'. An exercise with no eligible set shows 'No sets within 10 effective reps.' instead of the chart and the best e1RM row (user asleep, overnight autonomous run; alternatives: range chips on the trend; best set per rep count as in Strong; a table of the last 5 sessions only).
- [Exercise history] Q: Is the e1RM shown as an estimate? → Chose: yes, the e1RM card caption keeps the prototype's 'Epley, RIR-adjusted · kg', and the exercise page has one muted info line 'Estimated from reps + RIR (Epley). Warm-ups and sets above 10 effective reps are left out.' (user asleep, overnight autonomous run; alternatives: no explanation; an info button with a sheet).

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/db/schema.ts` version(1) is shipped and never edited. Everything Phase 5 reads already exists:
  - `sessions` with `status`, frozen `localDate` (YYYY-MM-DD) and `timezone`, `startedAt`, `endedAt` and `labelKey`, indexed on `status`, `startedAt` and `localDate`. The field is `localDate`, not the `dayKey` named in .claude/CLAUDE.md.
  - `sets` with `kind` ('normal', 'warmup', 'drop'), `weightCentikg`, `reps`, `rirHalves` (0..10, never null) and `loggedAt`, indexed on `sessionId` and `[exerciseId+loggedAt]`.
  - `exercises.primaryMuscle` (one of the 17 MUSCLE_VALUES in src/domain/exercises/types.ts) and `exercises.loadType`.
  - `bodyweights` and the `settings` key/value table.
- `src/domain/backup/format.ts`: settings is `z.record(z.string(), z.json())`, so the two new keys need no formatVersion change.
- `src/domain/time.ts`: `localDay(d)` and `localDaysBetween` (the Date.UTC day-number technique to reuse for calendar arithmetic), plus `formatDate`.
- `src/domain/units.ts`: `formatKg` and `formatRir`.
- `src/app/backup/scheduler.ts`: the `requestBackup('settings-change')` reason already exists.
- `src/ui/screens/Stats.tsx`: the Phase 1 placeholder (ScreenHeader and one SectionCard with `shellCopy.stats.empty`, 'No stats yet.' per 01-UI-SPEC), which this phase replaces.
- `src/ui/components`: ScreenHeader, SectionCard, SettingsRow, TabLayout. `src/ui/hooks/useBackClose.ts`. `src/ui/test/render.tsx`.
- Built in Phases 3 and 4 (being built in parallel; check the names against the merged code):
  - Phase 3's pure functions in src/domain for volume (centikg), e1RM, top set and bodyweight resolution. Phase 5 imports them and never redefines them.
  - Phase 4's History detail (#/history/:sessionId) and its per-card menu, which gets the 'Exercise history' entry.
  - Phase 2's `SetRow` formatting and the Warm-up and Drop tags.
  - Phase 2 `src/ui/copy/relative.ts` and date formats ('Mon 30 Nov', year added when not the current year).

### Established Patterns
- Raw facts are stored and every figure is derived on read through useLiveQuery. No totals are cached (research Anti-Pattern 3). This is what makes Phase 4 edits update every stat.
- Units are integers (centi-kg, half-RIR), converted only at the UI boundary. Display rounding follows 03-UI-SPEC: e1RM to one decimal, deltas from rounded values, U+2212 minus, and no colour by sign.
- Each command is one Dexie transaction returning an outcome union. Copy lives in src/ui/copy/* and is checked by the copy guard.
- UI uses Chakra components and style props, theme tokens and the Phase 2 UI-SPEC typography, with 48px tap targets and the accent reservation list (extended by 03-UI-SPEC). The Phase 5 UI-SPEC must say which chart elements may use accent: the prototype uses lime for the current-week bar, the calendar's trained cells, the hard-set bars and the trend lines.
- Full-screen routes sit outside TabLayout in src/ui/App.tsx, next to /settings, /session and Phase 4's editor and history detail.

### Integration Points
- `src/ui/App.tsx`: add the `#/exercises/:exerciseId` route outside TabLayout.
- `src/platform/backButton.ts` Back matrix: add the exercise page (Back returns to its opener) and the two settings sheets.
- `src/ui/screens/Stats.tsx`: replaced by the cards.
- `src/ui/screens/Settings.tsx`: new 'Stats' section.
- Phase 4 History detail exercise-card menu: an 'Exercise history' item.
- `.planning/research/ARCHITECTURE.md` §Stats: the `loadStatsInput(range)` → pure `computeStats` layering, followed here.

</code_context>

<specifics>
## Specific Ideas

- The user's notes (specs/notes/training-app.md, 2026-12-03):
  - "I want a stats section. The stats should be useful for technical analysis, and also include trackers relevant for tracking attendance."
  - "Technical: volume, estimated 1 rep max, and the history of the volume and so on."
  - "I don't want motivational bullshit."
- Prototype (specs/design/stats.html):
  - Range chips '4w 12w 6m 1y'.
  - 'Weekly volume · kg', '24,890', '+6% vs 12w avg', 12 bars with the current week in lime, axis '14 Sep' … 'this week'.
  - 'Estimated 1RM · Epley, RIR-adjusted · kg' with rows for Bench press, Squat, Deadlift and Overhead press (best set, e1RM, delta, sparkline).
  - 'Hard sets per week · RIR ≤ 3 · avg 4w' with group rows and deltas.
  - 'Average RIR per session · last 16', '1.2', '4w avg · was 1.8 the 4w before', axis 3 / 1.5 / 0, '2 Nov' … 'today'.
  - 'Attendance': '3.4 sessions / week', '7 weeks at target', '4 d longest gap', a Monday-first 12 × 7 calendar with future days dashed, 'Trained' / 'Rest' legend, 'Target: 3 / week', 'This week 3 of 3'.
  - The prototype's sample data never enters the app.
- Format convention: the prototype's 'best: 82.5 × 8 @ RIR 1' is written in the app's own set format 'best: 82.5 × 8 · RIR 1' (Phase 2 and 3 use kg × reps · RIR everywhere).
- The current year is an ISO week-53 year: 28 Dec 2026 to 3 Jan 2027 is 2026-W53. It falls within weeks of this build, so the fixtures must include it. 1 Jan 2027 belongs to 2026-W53, not to week 1.
- Research PITFALLS Pitfall 16 is the checklist for the week code:
  - no `getDay()` on timestamps
  - no ms week stepping
  - dense weeks before averages
  - partial week out of the average
  - a 12-week view always has exactly 12 weeks
  - tests in more than one time zone.
- Research FEATURES.md §Attendance:
  - Report 'weeks at target: 9 of 12' and 'longest gap: 11 d', never a streak, and no flame or trophy icons.
  - The copy guard already bans 'streak', 'milestone' and 'achievement'.
- Pitfall 10 (e1RM spikes from high-rep sets) is already handled by the 10-effective-rep cap. Bodyweight e1RM is not comparable to barbell lifts, so each lift keeps its own sparkline scale and no shared axis is drawn.
- Nothing is celebratory (PLAT-04):
  - A new best e1RM is just the latest number. No highlight, 'PR' or 'record' badge.
  - Meeting the weekly target changes only '2 of 3' to '3 of 3'.
- References for research, the UI-SPEC and planning:
  - ROADMAP §Phase 5 and REQUIREMENTS STAT-01..08 and HIST-03
  - 03-CONTEXT.md (volume, e1RM, bodyweight rules) and 03-UI-SPEC.md (number formats, accent list)
  - 04-CONTEXT.md (routes, history edit invariants such as endedAt and loggedAt, and the zero-set rule)
  - .planning/research/ARCHITECTURE.md §Stats, FEATURES.md §Stats/§Volume definitions/§Hard sets/§e1RM/§Attendance, PITFALLS.md Pitfalls 10 and 16.

</specifics>

<deferred>
## Deferred Ideas

- Weekly target history with an effective-from date, so a target change does not rewrite past weeks at target.
- A configurable week start day (Sunday or Saturday start).
- Fractional hard sets for secondary muscles (needs secondary muscles in the dataset and a schema field).
- User-pinned lifts on the e1RM card, and a searchable all-exercises list under Stats.
- Opening the exercise history from the live session card's menu.
- Sessions per label, days since the last session per label, average session duration (research FEATURES.md 'cheap' attendance extras).
- Marking weeks as off (holiday, illness) so they do not count against weeks at target.
- Best set per rep count (Strong-style records) and range chips on the exercise page's trend.
- An exercise editor (rename, change primary muscle or equipment), whose changes stats would pick up automatically.
- Bodyweight trend chart (STAT-09, v2), CSV export (DATA-05, v2), assisted exercises (EXER-05, v2).

</deferred>

---

*Phase: 05-stats-attendance*
*Context gathered: 2026-12-05 (smart discuss, overnight autonomous run)*
