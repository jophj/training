# Phase 5: Stats & Attendance - Research

**Researched:** 2026-12-05
**Domain:** Pure calendar-date arithmetic and aggregation over Dexie data, hand-rolled accessible SVG charts with Chakra primitives, touch scrubbing, settings-backed configuration. No new dependencies.
**Confidence:** HIGH for the week/range/attendance algebra, the Dexie loading strategy and the Chakra SVG mechanics (all verified by running code or reading installed source this session). MEDIUM for phone performance and Android WebView touch behaviour (cannot be measured here). The Phase 3 and Phase 4 module names are ASSUMED until those phases are merged (see "Dependency Register").

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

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

### Deferred Ideas (OUT OF SCOPE)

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
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| STAT-01 | Weekly volume over 4w / 12w / 6m / 1y, this week vs range average (partial week excluded) | `resolveRange` + dense weeks (verified vectors), integer-only `pctChange`, WeekBars geometry and slider (Patterns 1, 2, 6, 7) |
| STAT-02 | e1RM per lift (Epley on reps+RIR, cap 10 effective reps), best set, change, trend | `e1rmSeries` over Phase 3 functions, rounding-tie pitfall (Pitfall 9), Sparkline geometry (Pattern 5) |
| STAT-03 | Hard sets per week per muscle group | `hardSets` + `MUSCLE_GROUP` table (Code Examples), mean over complete weeks |
| STAT-04 | Configurable hard-set RIR threshold (default 3) | `readSettings` validation, separate settings live query so a change never re-reads IndexedDB (Pattern 3, Pitfall 7) |
| STAT-05 | Weekly volume per muscle group | Same fold as STAT-03, volume mode of the segment control |
| STAT-06 | Average RIR per session as a trend | `avgRir` (mean of per-session means), TrendLine geometry, clip-above-3 rule |
| STAT-07 | Attendance: sessions/week, weeks at target, longest gap incl. open gap, 12-week calendar, current week vs target | `attendance` algorithm + test vectors, `statsToday` clamp, calendar always 12 weeks (Pitfall 4, 5) |
| STAT-08 | Configurable weekly session target, every finished session counts | Settings key `weeklySessionTarget`, sessions not distinct days (CONTEXT), TargetSheet |
| HIST-03 | Per-exercise history: every past set, best sets, e1RM trend | `[exerciseId+loggedAt]` single-range `getAll` read, `exerciseHistory` fold, `#/exercises/:exerciseId` route (Pattern 8) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Extracted from `./.claude/CLAUDE.md` (project) and `~/.claude/CLAUDE.md` (global). Treated as locked, same authority as CONTEXT decisions.

- **UI is Chakra UI v3 only.** Components, style props, theme tokens, `chakra` factory. No hand-written CSS classes, no CSS modules, no other component library. Custom widgets (wheel, SVG charts) are built from Chakra primitives with theme tokens.
- **Charts are hand-rolled SVG, no chart library** (Recharts, Chart.js, Nivo, Victory, uPlot, visx all rejected).
- **No new npm dependency in this phase** (05-CONTEXT). `date-fns` is explicitly not used; STACK.md lists it only "if hand-rolling gets noisy" and CONTEXT decided against it.
- **Dexie + `useLiveQuery`**; the hook returns `undefined` on first render, so handle the loading state. Raw facts stored, every figure derived on read; nothing computed is stored.
- **Schema stays at `db.version(1)`, export `formatVersion` 1.** `version(1)` is shipped and never edited.
- **Units:** kg only; integers in storage (centi-kg, half-RIR). **RIR only, never "RPE"** in types, labels or keys.
- **Tone:** no motivational copy anywhere; copy lives in `src/ui/copy/*` and is checked by the copy guard.
- **Hash routing** (wouter `useHashLocation`); Android Back must close sheets first.
- **Vitest 5 + `fake-indexeddb`** for stats math (the highest-value test surface); Playwright against `vite preview`, mobile viewport with `hasTouch`.
- **Quality gate:** `npm run check` = `biome check . && tsc --noEmit && vitest run` (TypeScript 7 type-checks only; Biome lints).
- **GSD workflow enforcement:** repo edits go through GSD commands. This research run writes `.planning/` only and does not commit (run rule).
- **Local environment (global CLAUDE.md):** macOS (BSD `sed -i ''`), quote zsh variables, e2e on `127.0.0.1` with `E2E_PORT` (never port 4410), never invent secret values, no Claude attribution in commit messages, no 1Password in this project.

## Summary

Phase 5 is almost entirely pure code plus presentation, and the risky part is calendar correctness. This session built and ran a prototype of the week algebra (`dayNumber`, `weekStart`, `addWeeks`, `isoWeek`, `denseWeeks`, `gapDays`) as `Date.UTC` day-number arithmetic on `YYYY-MM-DD` strings. It matched an independent UTC-based ISO-week oracle for every day from 1970-01-01 to 2100-12-31 (47,847 days) in seven time zones (UTC, Europe/Rome, America/Sao_Paulo, Pacific/Kiritimati, Pacific/Pago_Pago, Australia/Lord_Howe, America/New_York), and reproduced the DST hazard the CONTEXT warns about: in Europe/Rome, stepping `+7*86400000` ms from local Monday 2026-10-19 lands on Sunday 2026-10-25 23:00, the wrong week.

The second finding that changes the plan is data loading. Dexie's `where('sessionId').anyOf(ids)` runs as a single cursor with per-key skips and is never eligible for the `getAll` fast path (`isPlainKeyRange` is false when an algorithm is attached, `dexie.mjs:1975-1978` and `Collection.toArray` at `dexie.mjs:2143-2160`). On `fake-indexeddb` a 520-session `anyOf` took 27,981 ms against 33 ms for a single `between(minId, maxId)` range read plus an in-memory filter, with identical results. Real Chromium will be far less extreme, but the mechanism is the same, and it would make the planned fake-indexeddb repo tests crawl. Recommend: load sets with one `between` range on the `sessionId` index (session ids are ULIDs, so a window of recent sessions is a tight range; the filter keeps it correct for any id order) and never use `anyOf` for this.

The remaining decisions (range clip, comparison window, hard sets, e1RM, attendance) are fully specified by CONTEXT; this document pins them to executable test vectors, adds the edge cases CONTEXT does not mention (the 12-week calendar needs a wider load window than the 4w range, west-travel `localDate` after "today", malformed imported `localDate`, 0-rep imported sets, rounding ties, `role="img"` hiding table descendants, SegmentGroup structure, copy-guard and test-suite interactions), and lists every dependency on Phase 3 and Phase 4 modules that do not exist yet as an explicit assumption.

**Primary recommendation:** Build `src/domain/stats/*` as pure functions on `YMD` strings with an injected `today`, prove them with table tests run under a TZ matrix, load data with one transactional live query that uses a `sessionId` range read (not `anyOf`), keep settings in a separate live query so a threshold change recomputes in memory only, and bind to Phase 3's volume/e1RM/bodyweight functions through a thin seam verified by conformance fixtures.

## Architectural Responsibility Map

This is a client-only PWA/Capacitor app (no server tier). Tiers are mapped onto the app's own layers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Week/range/gap arithmetic, hard sets, volume, avg RIR, e1RM series, attendance | Domain (pure TS, `src/domain/stats`) | — | No clock, no DB; `today` injected; unit-testable under any TZ |
| Reading sessions/sets/exercises/bodyweights for a window | Data access (`src/db`, one transactional read inside `useLiveQuery`) | — | Only layer that touches Dexie; read-only |
| Settings read (defaults, validation) | Domain (`readSettings`) over a Data-access live query | — | Imported settings are untrusted JSON (`z.json()`), so validation is domain logic |
| Settings write (target, threshold) | App commands (`src/app/commands`) | Backup scheduler | One Dexie transaction each, then `requestBackup('settings-change')` |
| "Today" and midnight rollover | UI hook (`useToday`) | Platform adapter for app-resume | Needs timers/visibility; feeds a plain string into pure code |
| Stats view state (range, segment, scroll) | UI module store | — | Survives route round trips, resets on restart; not URL, not settings |
| Charts, slider, calendar | UI components (Chakra + SVG) | Pure geometry functions in domain/ui helper | Geometry is testable without a DOM; components stay thin |
| Number/date formatting | Pure helpers (`src/domain` or `src/ui/format`) | Copy catalog for strings | Rounding must be shared so Stats, live card and exercise page agree |
| Exercise history page and route | UI screen (outside `TabLayout`) | Data-access hook | Full-screen route like `/settings` |
| Back handling for the new route and sheets | Platform (`backButton.ts`) + `useBackClose` | — | Existing registered-handler stack covers sheets; the route needs one small dispatcher addition (Pitfall 15) |

## Standard Stack

### Core

No new packages. Everything below is already in `package.json` (read this session).

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `dexie` | 4.4.7 | Reads for stats, `liveQuery` | Project data layer [VERIFIED: package.json] |
| `dexie-react-hooks` | 4.4.0 | `useLiveQuery` | Keeps previous result on deps change (verified in source, Pitfall 6) [VERIFIED: node_modules/dexie-react-hooks/src/useObservable.ts] |
| `@chakra-ui/react` | 3.38.0 | `SegmentGroup`, `Drawer`, `Grid`, `VisuallyHidden`, `chakra()` factory for SVG | Project UI system [VERIFIED: package.json] |
| `react` / `react-dom` | 19.3.1 | UI | [VERIFIED: package.json] |
| `wouter` | 3.13.0 | New route `/exercises/:exerciseId` (hash) | [VERIFIED: package.json] |
| `zod` | 4.6.7 | Not needed for stats; settings are validated by hand-written guards, the import already validates shape | [VERIFIED: package.json] |

### Supporting (test)

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `vitest` | 5.1.2 | Unit and repo tests; default pool is `forks`, so `process.env.TZ = ...` inside a test works (existing `time.test.ts` relies on it) | All domain tests under a TZ matrix [VERIFIED: vitest CLI help text "default: `forks`" in node_modules/vitest/dist/chunks, `npx vitest run src/domain/time.test.ts` passes 12 tests] |
| `fake-indexeddb` | 6.2.8 | Repo tests (global setup file) | `loadStatsInput` tests; keep fixtures small (Pitfall 2) [VERIFIED: vite.config.ts `setupFiles: ['fake-indexeddb/auto']`] |
| `happy-dom` | 21.0.4 | Component tests (no layout) | Cards, sheets, slider ARIA/keyboard; stub `getBoundingClientRect` for pointer math [VERIFIED: package.json] |
| `@playwright/test` | 1.65.2 | e2e with `page.clock` and context `timezoneId` | Midnight rollover, TZ, touch viewport [VERIFIED: node_modules/playwright-core/types/types.d.ts:20800 `interface Clock`, `timezoneId` at 11795; Chromium 1255 present in `node_modules/playwright-core/.local-browsers`] |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Hand-written calendar functions | `date-fns` / Temporal | Locked out by CONTEXT (supply chain, API spread). The logic needed is ~40 lines and was property-tested against an oracle |
| Range read + in-memory filter for sets | `anyOf(ids)` | `anyOf` is a cursor with skips, never `getAll` (Dexie source); 3 orders of magnitude slower on fake-indexeddb |
| Range-keyed loading (CONTEXT) | Load the 1y window once and compute every range in memory | Instant chip switching, but the default 12w view would always pay the 1y read. Keep CONTEXT's range-keyed load; this is the fallback if a device measurement shows chip switching is slow |

**Installation:** none.

**Version verification:** versions above were read from `package.json` and the installed packages this session; no registry lookup was needed because nothing is added.

## Package Legitimacy Audit

No external packages are installed by this phase (05-CONTEXT: "No new npm dependency"). The `gsd_run query package-legitimacy check` gate was therefore not run.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
                     device clock                       user taps
                          |                                  |
                 useToday() ----------+                      v
        (visibilitychange, app resume,|        viewState store (range, segment, scroll)
         next local midnight)         |                      |
                          v           v                      v
                      today: YMD   range ------------> StatsScreen
                          |           |                      ^
                          |           |                      | render models
   +----------------------+-----------+--------+             |
   |  useLiveQuery #1: loadStatsInput(from)    |   useMemo(computeStats(input, today, range, settings))
   |  db.transaction('r', sessions, sets,      |             ^                   ^
   |    exercises, bodyweights):               |             |                   |
   |   sessions by localDate >= from (finished)|-- input ----+     useLiveQuery #2: readSettings(db)
   |   first finished ever, last before `from` |                    (weeklySessionTarget,
   |   sets: ONE range on sessionId (min..max) |                     hardSetMaxRirHalves)
   |   exercises.bulkGet(distinct ids)         |                                 ^
   |   bodyweights (all, tiny)                 |                                 |
   +-------------------------------------------+      setWeeklySessionTarget / setHardSetThreshold
                                                       (one Dexie tx, clamp, requestBackup)
                                                                  ^
                        TargetSheet / ThresholdSheet --------------+   (from card captions and Settings)

 computeStats (pure, src/domain/stats):
   resolveRange(range, today, firstFinishedDate) -> {weeks[], completeWeeks[], previous?}
   sessions -> per-session facts (volume, working sets, hard sets by group, e1RM tops, avg RIR) via Phase 3 fns
   weeklyVolume | hardSets+volumeByGroup | e1rmSeries | avgRir | attendance
                                  |
                                  v
         WeekBars / Sparkline / TrendLine / TrainingCalendar (pure geometry -> chakra('svg') marks)
         + VisuallyHidden tables (SIBLINGS of the role="img" element)

 Exercise page: useLiveQuery(loadExerciseHistory(exerciseId)):
   sets via [exerciseId+loggedAt] one range getAll -> sessions.bulkGet -> keep finished -> exerciseHistory fold
```

### Recommended Project Structure

```
src/domain/stats/
  weeks.ts            # dayNumber, fromDayNumber, isValidYmd, addDays, weekStart, addWeeks, isoWeek, denseWeeks, gapDays
  range.ts            # RANGE_WEEKS, resolveRange, statsToday
  muscleGroups.ts     # MUSCLE_GROUP: Record<Muscle, MuscleGroup>, GROUP_ORDER, groupOf()
  rounding.ts         # roundHalfAway, ratioTenths, pctChange, tenths helpers (integer-only)
  settings.ts         # readSettings(rows) -> {weeklySessionTarget, hardSetMaxRirHalves}, defaults, bounds
  weeklyVolume.ts hardSets.ts avgRir.ts e1rmSeries.ts attendance.ts exerciseHistory.ts
  computeStats.ts     # glue: StatsInput -> StatsModel
  (each with *.test.ts; fixtures in fixtures.ts)
src/db/statsRepo.ts            # loadStatsInput, loadExerciseHistory (read-only)
src/app/commands/              # setWeeklySessionTarget.ts, setHardSetThreshold.ts
src/ui/hooks/useToday.ts       # builds on the existing useNow pattern
src/ui/stats/                  # cards, RangeChips, viewState.ts, charts/ (WeekBars, Sparkline, TrendLine, TrainingCalendar, geometry.ts)
src/ui/screens/ExerciseHistory.tsx
src/ui/copy/stats.ts, exerciseHistory.ts
```

### Pattern 1: Week algebra on day numbers (verified)

**What:** Parse `YYYY-MM-DD` to an integer day number with `Date.UTC(y, m-1, d) / 86_400_000`, do all stepping as integer additions, convert back with `toISOString().slice(0, 10)`. 1970-01-01 (day 0) is a Thursday, so Monday-index = `(((n + 3) % 7) + 7) % 7`. A week is keyed by the `YMD` of its Monday. ISO week/year are only needed for tests and sanity (the UI shows Monday dates), so W53 is handled by construction: 2027-01-01 keys to Monday `2026-12-28`.
**When to use:** every figure, chart and the calendar; there is no other week function.
**Example:** see Code Examples. The prototype is the verified reference [VERIFIED: ran in 7 time zones against an oracle for 1970-2100].

### Pattern 2: `resolveRange` with first-session clip and comparison window

Pure function returning dense week lists, from CONTEXT rules. Verified vectors (today `2026-12-05`, Saturday; current week Monday `2026-11-30`; first session ever `2024-12-02`) [VERIFIED: ran prototype `vectors.mjs`]:

| range | N | range start (Monday) | weeks | complete | previous window |
|-------|---|----------------------|-------|----------|-----------------|
| 4w | 4 | 2026-11-09 | 4 | 3 | 2026-10-12 to 2026-11-02 (4 weeks) |
| 12w | 12 | 2026-09-14 | 12 | 11 | 2026-06-22 to 2026-09-07 (12) |
| 6m | 26 | 2026-06-08 | 26 | 25 | 2025-12-08 to 2026-06-01 (26) |
| 1y | 52 | 2025-12-08 | 52 | 51 | 2024-12-09 to 2025-12-01 (52) |

`2026-09-14` for 12w equals the prototype's axis label "14 Sep".

Clip vectors (today `2026-12-05`, 12w): first session `2026-11-17` gives start `2026-11-16`, 3 weeks, 2 complete, previous `null` (hidden); first session `2026-12-01` (this week) gives 1 week, 0 complete (so change reads "—", "No complete week in this range."); first session `2026-08-03` gives the full 12 weeks and a previous window `2026-08-03` to `2026-09-07` of 6 weeks (a partial previous window is used, averaged over its 6 weeks).

Year-boundary vectors: today `2026-12-30` and `2027-01-01` both give current week `2026-12-28`, 12w start `2026-10-12`; today `2027-03-28` (the DST Sunday) gives current week `2027-03-22`, 12w start `2027-01-04`.

Previous window rule: nominal `[cur-(2N-1), cur-N]`, clipped to start no earlier than the first finished week; `null` when the clipped start is after `cur-N`. All previous-window weeks are complete weeks.

### Pattern 3: One transactional load, separate settings query, compute in `useMemo`

`useLiveQuery(() => loadStatsInput(db, from), [from])` returns raw facts. Settings come from a second `useLiveQuery(() => readSettingsRows(db))`. `computeStats` runs in `useMemo` keyed on `[input, today, range, settings]`. Consequences (all verified on Dexie 4.4.7 with fake-indexeddb, `dexie-exp3.mjs`):
- A set logged in the active session triggers 0 re-runs of the stats query (its `sessionId` is outside the observed range because the active session's ULID sorts after every finished one).
- Editing a set of a finished in-range session triggers 1 re-run; finishing the active session triggers 1; a settings write triggers 0 re-runs of the stats query. So a threshold change recomputes in memory with no IndexedDB read, and Phase 4 edits update every figure.
- `useLiveQuery` keeps the previous result while new deps are loading (no flash, no spinner), exactly what UI-SPEC "previous figures stay on screen" needs [VERIFIED: `useObservable.ts`: `monitor.current.result` is only replaced when a new value arrives].
- Wrap the reads in `db.transaction('r', [...tables], ...)` inside the querier for one consistent snapshot; this works inside `liveQuery` [VERIFIED: `dexie-exp4.mjs`].

### Pattern 4: Load window and the extra single-row queries

`from = addWeeks(currentWeek, -(max(2N, 12) - 1))`. The `12` matters: the 4w range's comparison window is 8 weeks but the attendance calendar always needs 12 (Pitfall 4). Additional indexed single-row reads, all in the same transaction:
- earliest finished session overall (`orderBy('localDate').filter(finished).first()`), for the range clip and "first session date" (at most one active row can precede it, so the cursor stops in 1-2 steps);
- latest finished session with `localDate < from` (`where('localDate').below(from).reverse().filter(finished).first()`), the left edge for a gap that straddles the window start; the compute step uses the latest loaded date before the *range* start when there is one, else this row.

### Pattern 5: Chart geometry is pure; marks are `chakra()` SVG elements

All geometry (bar rects, polyline points, sparkline path, calendar cells, hit-test index) comes from pure functions that return numbers. Components map numbers to `chakra('rect' | 'polyline' | 'circle' | 'line')`. Verified in this repo's Chakra 3.38.0 [VERIFIED: ran `renderToString` on the installed package, `chakra-svg.mjs`]:
- `fill` and `stroke` style props resolve semantic tokens to CSS variables (`fill="accent.solid"` renders `fill:var(--chakra-colors-accent-solid)`); source: `preset-base.js:447-454` (`fill: { values: colorValues ... }`, `stroke: ...`).
- `width` and `height` on `chakra('rect')` stay SVG attributes (`<rect width="5.5" height="60">`), they are NOT converted to size tokens, so numeric geometry is safe.
- `strokeWidth` and `vectorEffect="non-scaling-stroke"` render as CSS (`stroke-width:2; vector-effect:non-scaling-stroke`).
- Emotion creates one class per distinct style set, deduplicated by style hash. Keep per-mark style props to the few token values in the UI-SPEC (do not set a computed `opacity` per bar) so 52 bars share 2-3 classes.

### Pattern 6: Week selector slider (touch scrub)

One transparent layer over the chart: `role="slider"`, `tabIndex={0}`, `aria-valuemin=1`, `aria-valuemax=N`, `aria-valuenow`, `aria-valuetext` = the readout, accessible name from the copy catalog. Keyboard per the WAI-ARIA APG slider pattern [CITED: https://www.w3.org/WAI/ARIA/apg/patterns/slider/]: Left/Down decrement, Right/Up increment, Home first, End last, optional PageUp/PageDown; `aria-valuetext` is the sanctioned way to expose non-numeric meaning (APG's day-of-week example); APG warns some touch screen readers may not generate the key events, so keep the hidden data table as the guaranteed fallback.
Pointer handling: `touch-action: pan-y` on the layer (browser keeps vertical scroll, horizontal drags arrive as `pointermove` without `pointercancel`; `pointercancel` fires only when the browser takes a vertical pan) [CITED: https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action]. On `pointerdown` call `setPointerCapture`; map `clientX` to an index with `clamp(floor((clientX - rect.left) / rect.width * N), 0, N-1)`; on `pointercancel`/`lostpointercapture` reset drag state. Tap-to-clear: decide at `pointerup` (not `pointerdown`) so a drag that starts on the selected bar does not clear it: if total movement < ~4 px and the index equals the current selection, clear. Chakra's preflight sets `touch-action: manipulation` on `html` (visible in the rendered global CSS); `touch-action` intersects up to the first scrolling ancestor and `manipulation` does not restrict `pan-y`, so the layer's `pan-y` is effective inside the `TabLayout` scroller (`main` has `overflowY="auto"`).

### Pattern 7: Accessible SVG charts

Per MDN, `role="img"` makes every descendant presentational and most screen readers treat it as a black box, so a data table must NOT be inside the `role="img"` element [CITED: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/img_role]. UI-SPEC says the calendar container is `role="img"` "with VisuallyHidden table": render the table as a sibling after the `role="img"` element. Hide it visually with Chakra `VisuallyHidden` (never `display:none`/`hidden`/`aria-hidden`, which remove it from the accessibility tree). Do not `aria-describedby` a 52-row table from the image (it would be read in full). The accessible name comes from a copy-catalog function (the copy guard forbids literal `aria-label` in TSX, Pitfall 12).

### Pattern 8: Per-exercise history load

`db.sets.where('[exerciseId+loggedAt]').between([id, Dexie.minKey], [id, Dexie.maxKey]).toArray()` is a plain range, so it takes the single `getAll` path; reverse in JS (a `.reverse()` collection forces direction `prev`, which falls back to a cursor when `getAll` with direction is unavailable, `dexie.mjs:3532-3555`). Then `db.sessions.bulkGet(distinctSessionIds)`, keep `status === 'finished'`, order sessions by `startedAt` descending (ties by `id`), sets within a session by `index`. Compute the e1RM series and best sets from the whole history; render sessions 20 at a time.

### Anti-Patterns to Avoid

- **`anyOf(sessionIds)` for the set load.** Cursor-with-skips, no `getAll`; see Pitfall 2.
- **`new Date(ymd)` or `new Date(y, m, d)` arithmetic for weeks.** `new Date('2026-11-30').getDate()` returns 29 under `TZ=America/New_York` [VERIFIED: ran]. Use day numbers only.
- **Formatting a `localDate` through the existing `formatDate(ms)`.** It formats in device-local time; build the `Date.UTC` instant and format with `timeZone: 'UTC'` (Pitfall 13).
- **Re-reading IndexedDB on a threshold or target change.** Settings are a separate query; compute in memory.
- **Caching or storing any computed figure.** Anti-Pattern 3 (research ARCHITECTURE.md); History edits rely on it.
- **A `role="img"` wrapper around a table or slider.** Descendants become presentational.
- **Throwing from the querier.** The observable terminates and `useLiveQuery` rethrows during render (Pitfall 6).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Week keys, ISO week, gap days | ms arithmetic, `getDay()`, `Intl` week info | The day-number functions in Code Examples, property-tested | DST makes a "week" 167/169 h; the oracle test is the proof |
| Volume, effective load, e1RM, top set, bodyweight resolution | A second implementation in `src/domain/stats` | Import Phase 3's functions (Dependency Register) | The live card's "Top set e1RM" must equal the per-exercise trend; a second rounding path disagrees on ties (Pitfall 9) |
| Muscle regrouping | Inline `switch` per card | One `MUSCLE_GROUP: Record<Muscle, MuscleGroup>` | Compile-time exhaustive over `MUSCLE_VALUES`; regrouping later silently changes history, so one place |
| Random access in IndexedDB | Per-session `where().equals()` loops (N queries) | One `between` range read + in-memory filter | One request; verified equivalent results |
| Chart library | Recharts/Chart.js | Hand-rolled SVG (CLAUDE.md §5) | Locked |
| Segmented control, drawer | Custom radio buttons / modal | Chakra `SegmentGroup`, `Drawer` | Already in the stack and used by Phases 2-4 |
| Settings sheet back handling | Own history entries | `useBackClose(open, onClose)` | Existing stack in `src/platform/backButton.ts` |
| Number grouping | Regex thousands separator | `Intl.NumberFormat('en-GB')` (renders `24,890`) [VERIFIED: ran] | |
| Time-zone-aware "bodyweight on session date" | Per-call `new Intl.DateTimeFormat` | A cached formatter per time zone (Pitfall 10) | 35 µs vs 0.6 µs per call |

**Key insight:** every wrong stat in this domain comes from either wall-clock Date math or a second, slightly different copy of a Phase 3 formula. Keep both out of the Phase 5 code and the rest is bookkeeping.

## Common Pitfalls

### Pitfall 1: Stepping weeks with milliseconds or local-time Dates
**What goes wrong:** week keys repeat or skip across DST.
**Evidence:** `TZ=Europe/Rome`, local Monday 2026-10-19 plus `7*86400000` ms twice gives `2026-10-25 23h (Sunday)` then `2026-11-01 23h`; Australia/Lord_Howe from 2026-03-23 gives `2026-04-05 23h`. Day lengths measured: 2026-03-29 is 23 h, 2026-10-25 is 25 h, 2027-03-28 is 23 h in Europe/Rome [VERIFIED: ran].
**How to avoid:** Pattern 1 only. No `getDay()`, `getDate()`, `setDate()` or `getTime()` in `src/domain/stats`.
**Warning signs:** a stats test that passes only under one `TZ`; a 12-week view with 11 or 13 weeks.

### Pitfall 2: `anyOf` for loading sets, and slow repo tests
**What goes wrong:** slow load and, in tests, minute-long fixtures.
**Evidence:** `toArray()` takes `getAll` only when `isPlainKeyRange` (no filter, no algorithm); `anyOf` installs an algorithm (`dexie.mjs:2769-2808`, `1975-1978`, `2143-2160`). On fake-indexeddb: `anyOf` 1,537 ms (120 sessions, 2,640 sets) and 27,981 ms (520 sessions, 11,440 sets) versus range+filter 9 ms and 33 ms, same counts [VERIFIED: ran `dexie-exp2.mjs`]. Real-browser ratio will be smaller [ASSUMED].
**How to avoid:** `between(minId, maxId, true, true)` on `sessionId`, then filter by a `Set` of selected ids. Correct for any id order (only loads extra rows if ULID order and `localDate` order diverge, e.g. a future past-session feature). Also `.toArray()` first and filter in JS instead of `.filter()` on large collections. Keep Vitest fixtures to tens of sessions.

### Pitfall 3: Loading the wrong window for the calendar and the gap
**What goes wrong:** the 4w range loads 8 weeks (2N) but the calendar always shows 12 and the gap needs the last date before the range.
**How to avoid:** `from = addWeeks(cur, -(max(2N,12)-1))`, plus the "last finished before `from`" row (Pattern 4). Make `from` part of the live-query deps so a midnight rollover or range change re-subscribes.

### Pitfall 4: `today` is not always the latest session date
**What goes wrong:** `localDate` is frozen in the session's own zone; after flying west, the device `today` can be earlier than the newest session's `localDate`. The open gap goes negative, or that session falls outside "this week".
**How to avoid:** `statsToday(deviceToday, latestFinishedDate)` = `min(max(deviceToday, latest), deviceToday + 2 days)` (two days is the maximum calendar-date difference between any two zones, UTC+14 vs UTC-11), then `open gap = max(0, ...)`. The cap prevents a corrupt far-future imported date from moving "today". Sessions dated beyond the cap are ignored by every stat. Test under `Pacific/Kiritimati` and `Pacific/Pago_Pago`. This is a research addition not in CONTEXT [ASSUMED rule, see Assumptions].

### Pitfall 5: Malformed imported data crashing the whole screen
**What goes wrong:** the import schema validates only `localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)` (`format.ts:17`), so `2026-13-45` passes; `reps` is `z.number().int().nonnegative()` (0 allowed, `format.ts` SetRow), `primaryMuscle: z.string()`, and settings values are `z.json()` (any JSON). A throwing `dayNumber` would put Stats permanently in its error state.
**How to avoid:** `isValidYmd` (round-trip check: `toYmd(dayNumber(s)) === s`) and skip invalid sessions in the loader's filter; one shared `isWorkingSet(set) = set.kind !== 'warmup' && set.reps >= 1` for hard sets, average RIR and e1RM; unknown muscle goes to `Other` (CONTEXT); `readSettings` accepts only integers in range, else the default (CONTEXT).

### Pitfall 6: `useLiveQuery` error and loading semantics
**What goes wrong:** (a) a throwing querier terminates the observable and `useObservable` rethrows during render, so the whole tab unmounts; (b) first render returns `undefined`.
**Evidence:** `useObservable.ts` ends with `if (monitor.current.error) throw monitor.current.error;`; the error callback is terminal [VERIFIED: source read; `dexie-exp4.mjs` shows the error delivered once].
**How to avoid:** the querier catches and returns `{ status: 'error' }` (the UI-SPEC error line), and the default result `undefined` means pending, rendering nothing (UI-SPEC: never flash "No stats yet." before the first result). Add an error boundary only as a last resort.

### Pitfall 7: Threshold change re-querying the database
**What goes wrong:** putting settings inside the stats querier makes every threshold change re-read up to 11k sets.
**How to avoid:** Pattern 3 (separate settings live query, compute in `useMemo`). Verified: a settings write does not re-run the stats query.

### Pitfall 8: Rounding and sign
**What goes wrong:** deltas that disagree with the displayed numbers, `-0%`, and tie differences.
**How to avoid:** do all ratio math in integers: `ratioTenths(num, den) = floor((20*num + den) / (2*den))`; `pctChange(cur, prev) = sign * floor((200*|cur-prev| + prev) / (2*prev))` (half away from zero), with `|| 0` to avoid `-0`; compute deltas from the already-rounded values (CONTEXT). Format the minus as U+2212 manually (`toFixed` does not produce it).

### Pitfall 9: e1RM rounding ties disagree with the live card
**What goes wrong:** Epley in floats rounds some `x.x5` ties differently from exact arithmetic. Over the eligible space (load 2.5..500 kg in 2.5 steps, reps 1..10, RIR 0..5 in half steps, effective reps <= 10), 167 of 16,000 combinations differ between `Math.round(float*10)` and exact integer rounding, e.g. 25 kg x 1 rep RIR 3.5: float 28.7, exact 28.8 [VERIFIED: ran]. The prototype's own numbers are safe: 82.5 x 8 RIR 1 is exactly 107.25 in both paths and displays `107.3`; 80 x 8 RIR 2 is `106.7` [VERIFIED: ran].
**How to avoid:** Phase 5 must call Phase 3's e1RM function AND its rounding/formatting helper and never re-round independently; add a conformance test that feeds the 167-combination tie set through both the live-card path and the stats path and asserts equality. If Phase 3 exposes only a float, wrap the rounding in one shared helper both consume.

### Pitfall 10: Bodyweight resolution cost
**What goes wrong:** Phase 3 resolves "latest bodyweight entry whose local date (in the session's frozen timezone) is on or before `session.localDate`". Naively that is `new Intl.DateTimeFormat` per (session x entry).
**Evidence:** constructing a formatter per call costs about 35 µs (885 ms per 25,000 calls on desktop) against 0.6 µs reused (14.6 ms per 25,000) [VERIFIED: ran].
**How to avoid:** resolve bodyweight once per session (not per set), cache one formatter per time-zone name, and precompute each entry's local date per distinct timezone. If Phase 3's function builds a formatter per call, wrap it with a cache at the Phase 5 seam (do not change Phase 3 semantics).

### Pitfall 11: `role="img"` swallowing the data table and the slider
See Pattern 7. Component tests: assert the table is a sibling (`within(img).queryByRole('table')` is null) and reachable (`getByRole('table', { name })`).

### Pitfall 12: Copy guard behaviour
**What goes wrong:** `copy.test.ts` globs `./*.ts` in `src/ui/copy`, calls every function leaf with `0, 1, 2, 'x'` (all arguments the same sample, `fn.length` arguments) and silently skips samples that throw; it also fails the build for any literal `aria-label`/`title`/`alt`/`placeholder`/`label` string in a non-test TSX file [VERIFIED: `copy.test.ts` read this session].
**How to avoid:** new copy functions take positional primitive arguments (not one object) so the guard actually exercises them; every chart/slider/button accessible name comes from `stats.ts`/`exerciseHistory.ts`. Remember `—` (U+2014), `−` (U+2212), `≤`, `×`, `·` are allowed characters; no `!`, emoji or banned terms.

### Pitfall 13: Date strings and en-GB comma
**What goes wrong:** `Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })` renders `Mon, 30 Nov 2026` (comma) in Node 24 while UI-SPEC wants `Mon 30 Nov 2025`; without the year it is `Mon 30 Nov` [VERIFIED: ran]. The existing `formatEyebrowDate` already strips a comma.
**How to avoid:** `formatLocalDate(ymd, opts)` builds `new Date(Date.UTC(y, m-1, d))`, formats with `timeZone: 'UTC'` using `formatToParts`, and joins the parts without punctuation; year appended only when the date's year differs from `today`'s year (compare strings, not `new Date().getFullYear()`).

### Pitfall 14: Existing shell tests expect a synchronous empty line
`src/ui/shell.test.tsx` lines 87 and 96 call `screen.getByText(shellCopy.stats.empty)` immediately after the title appears, and also assert exactly one `section` in `main`. The new Stats renders nothing until the first live-query result, so these must become `await screen.findByText(...)` and the "one section" count must be taken after the result. Also `shellCopy.stats.empty` is currently `'No data yet.'` (`shell.ts:19`) and must change to `'No stats yet.'` (UI-SPEC / 01-UI-SPEC A2).

### Pitfall 15: Back handling for the new route
`dispatchBack` returns `'history-back'` only when `canGoBack`, otherwise `'minimize'` (`backButton.ts`). UI-SPEC wants the exercise page, when opened without history, to go to `#/stats` with `replace`. That needs a small dispatcher/route addition (the matrix lives in `backButton.ts`; Phase 4 may also edit it, so re-read at planning time). The two settings sheets need no matrix change (they use `useBackClose`).

### Pitfall 16: Scroll restoration target
`TabLayout`'s scroller is its own `main` (`Stack as="main" ... overflowY="auto"`), and `TabLayout` unmounts entirely when the full-screen exercise route is shown. Save `scrollTop` into the module store from a passive `scroll` listener on the closest `main` (not in an unmount cleanup, where the node may already be detached) and restore it in a layout effect after the first data render.

### Pitfall 17: Calendar and bars at the edges
Bars: pitch = chart width / N, gap = 20% of pitch (1.1 px at N=52 on 288 px); zero weeks draw a 2 px stub; scale = max(largest week, average) so no bar clips. Calendar: always 12 rows (current week last), days before the first session look like rest days, future days of the current week are dashed, today gets an outline; two sessions on one day fill one cell. TrendLine x: `(dayNumber(d) - dayNumber(first)) / max(1, dayNumber(today) - dayNumber(first))`; when first equals today (span 0) place the single dot at the right edge.

### Pitfall 18: Imported sessions with zero sets or an unfinished state
Phase 4 guarantees a finished session has at least one set, but imports may contain finished sessions with no sets. Attendance still counts them as sessions (CONTEXT: every finished session counts); volume, RIR and e1RM simply have no contribution; average RIR skips a session with no working sets (CONTEXT).

## Code Examples

### Week algebra (verified prototype, TypeScript form)

```typescript
// src/domain/stats/weeks.ts  [VERIFIED: JS prototype passed oracle comparison 1970-2100 in 7 time zones]
const MS_DAY = 86_400_000;
export type YMD = string;

export function dayNumber(ymd: YMD): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) throw new Error('bad date');
  const n = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_DAY;
  if (fromDayNumber(n) !== ymd) throw new Error('invalid calendar date');
  return n;
}
export function fromDayNumber(n: number): YMD {
  return new Date(n * MS_DAY).toISOString().slice(0, 10);
}
export function isValidYmd(ymd: string): boolean {
  try { dayNumber(ymd); return true; } catch { return false; }
}
// 1970-01-01 is a Thursday, so Monday-based index (Mon = 0) is (n + 3) mod 7, normalised for negatives.
const mondayIndex = (n: number) => (((n + 3) % 7) + 7) % 7;
export const addDays = (ymd: YMD, k: number): YMD => fromDayNumber(dayNumber(ymd) + k);
export const weekStart = (ymd: YMD): YMD => fromDayNumber(dayNumber(ymd) - mondayIndex(dayNumber(ymd)));
export const addWeeks = (monday: YMD, k: number): YMD => addDays(monday, 7 * k);
export function denseWeeks(fromMonday: YMD, toMonday: YMD): YMD[] {
  const out: YMD[] = [];
  for (let n = dayNumber(fromMonday); n <= dayNumber(toMonday); n += 7) out.push(fromDayNumber(n));
  return out;
}
/** Days strictly between two training dates: Monday then Thursday is 2, consecutive days is 0. */
export const gapDays = (a: YMD, b: YMD): number => dayNumber(b) - dayNumber(a) - 1;
export function isoWeek(ymd: YMD): { year: number; week: number } { // tests / sanity only; UI shows Monday dates
  const n = dayNumber(ymd);
  const thursday = n - mondayIndex(n) + 3;
  const year = Number(fromDayNumber(thursday).slice(0, 4));
  return { year, week: Math.floor((thursday - Date.UTC(year, 0, 1) / MS_DAY) / 7) + 1 };
}
```

Fixture assertions that passed: `isoWeek('2026-12-28')` = `{2026, 53}`, `isoWeek('2027-01-01')` = `{2026, 53}`, `isoWeek('2027-01-03')` = `{2026, 53}`, `isoWeek('2027-01-04')` = `{2027, 1}`, `weekStart('2027-01-01')` = `'2026-12-28'`, `weekStart('2026-12-06')` = `'2026-11-30'` (Sunday), `weekStart('2026-12-07')` = `'2026-12-07'`, `gapDays('2026-11-30','2026-12-03')` = 2, `gapDays('2026-12-01','2026-12-02')` = 0. Years with 53 ISO weeks near now: 2020, 2026, 2032, 2037, 2043.

### Muscle display groups

```typescript
// src/domain/stats/muscleGroups.ts. Muscle comes from src/domain/exercises/types.ts.
// [VERIFIED: types.ts:20-38] MUSCLE_VALUES = 'quadriceps','shoulders','abdominals','chest','triceps',
// 'hamstrings','biceps','lats','middle back','forearms','lower back','glutes','calves','traps',
// 'adductors','neck','abductors' (17 values)
import { MUSCLE_VALUES, type Muscle } from '../exercises/types';
export const GROUP_ORDER = ['chest','back','shoulders','biceps','triceps','quads','hamstrings','glutes','calves','core'] as const;
export type MuscleGroup = (typeof GROUP_ORDER)[number] | 'other';
export const MUSCLE_GROUP: Record<Muscle, Exclude<MuscleGroup, 'other'>> = { // missing key = compile error
  chest: 'chest',
  lats: 'back', 'middle back': 'back', 'lower back': 'back', traps: 'back',
  shoulders: 'shoulders', neck: 'shoulders',
  biceps: 'biceps', forearms: 'biceps',
  triceps: 'triceps',
  quadriceps: 'quads', adductors: 'quads',
  hamstrings: 'hamstrings',
  glutes: 'glutes', abductors: 'glutes',
  calves: 'calves',
  abdominals: 'core',
};
export function groupOf(primaryMuscle: string | undefined): MuscleGroup {
  return (MUSCLE_VALUES as readonly string[]).includes(primaryMuscle ?? '')
    ? MUSCLE_GROUP[primaryMuscle as Muscle] : 'other'; // custom rows hold any string (format.ts primaryMuscle: z.string())
}
```

Bundled-dataset counts per group (739 exercises, counted from `bundled.generated.ts` this session): chest 79, back 92 (31+30+16+15), shoulders 124 (119+5), biceps 73 (50+23), triceps 69, quads 125 (119+6), hamstrings 59, glutes 18 (16+2), calves 15, core 85; sum 739. A test can assert every bundled exercise maps to a non-`other` group.

### Integer-only rounding helpers

```typescript
// src/domain/stats/rounding.ts
/** round-half-up of num/den for non-negative integers, as tenths when num is pre-multiplied by 10 */
export const divRound = (num: number, den: number): number => Math.floor((2 * num + den) / (2 * den));
/** Percent change from already-rounded integers, half away from zero, never -0. */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  const abs = Math.floor((200 * Math.abs(current - previous) + previous) / (2 * previous));
  return (current >= previous ? abs : -abs) || 0;
}
export const formatSigned = (n: number, suffix = ''): string =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}${suffix}`;       // +6%, −4%, 0%
export const formatTenths = (t: number): string => `${t < 0 ? '−' : ''}${(Math.abs(t) / 10).toFixed(1)}`;
```

### statsToday

```typescript
export function statsToday(deviceToday: YMD, latestFinishedDate: YMD | null): YMD {
  if (!latestFinishedDate || !isValidYmd(latestFinishedDate)) return deviceToday;
  const cap = addDays(deviceToday, 2);
  const latest = dayNumber(latestFinishedDate) > dayNumber(cap) ? cap : latestFinishedDate;
  return dayNumber(latest) > dayNumber(deviceToday) ? latest : deviceToday;
}
```

### Attendance (algorithm to implement and test)

```typescript
// inputs: finishedDates (one entry per finished session, any order), range (resolveRange result),
// target (1..14), today (statsToday), priorDate (latest training date before range start, or null)
// sessionsPerWeek = (# sessions whose weekStart is in completeWeeks) / completeWeeks.length      | null if no complete week
// weeksAtTarget   = { k: # complete weeks with sessions >= target, n: completeWeeks.length }      | null if no complete week
// thisWeek        = { n: # finished sessions with weekStart === currentWeek, target }
// distinct = sorted unique training dates; with priorDate prepended when it exists
// longestGap      = max( gapDays(prev, next) for consecutive distinct pairs whose `next` >= range start Monday,
//                        max(0, gapDays(lastDate, today)) )                                       | null if no finished session ever
// calendar        = 12 rows, weeks [cur-11 .. cur]; cell = trained(set of dates) | rest | future(date > today); today flagged
```

Test vectors: Monday then Thursday = 2 d; consecutive days = 0 d; two sessions the same day = one distinct date (gap 0 to the neighbour) but two sessions toward the target; last session Monday, today Thursday: open gap 2 (today does not count); last session today: open gap 0; no sessions ever: `null`; a gap spanning the range start counts fully via `priorDate`.

### Slider index math and keyboard (sketch)

```typescript
export const indexAtX = (x: number, width: number, n: number) =>
  Math.min(n - 1, Math.max(0, Math.floor((x / Math.max(1, width)) * n)));
// onKeyDown: ArrowLeft/ArrowDown -> max(0, i-1); ArrowRight/ArrowUp -> min(n-1, i+1);
//            Home -> 0; End -> n-1 (the current week); Escape -> clear selection (see Assumptions A8)
```

### Module view-state store (survives route round trips, resets on restart)

```typescript
// src/ui/stats/viewState.ts : useSyncExternalStore over a module-level object
let state = { range: '12w' as RangeId, segment: 'hard' as 'hard' | 'volume', scrollTop: 0 };
const listeners = new Set<() => void>();
export const getViewState = () => state;
export const subscribeViewState = (l: () => void) => (listeners.add(l), () => listeners.delete(l));
export function setViewState(patch: Partial<typeof state>) { state = { ...state, ...patch }; listeners.forEach((l) => l()); }
```

### Loader (read-only, one snapshot)

```typescript
// src/db/statsRepo.ts (sketch)
export async function loadStatsInput(db: TrainingDb, from: YMD) {
  return db.transaction('r', [db.sessions, db.sets, db.exercises, db.bodyweights], async () => {
    const finished = (s: Session) => s.status === 'finished' && isValidYmd(s.localDate);
    const sessions = (await db.sessions.where('localDate').aboveOrEqual(from).toArray()).filter(finished);
    const firstFinished = await db.sessions.orderBy('localDate').filter(finished).first();
    const lastBefore = await db.sessions.where('localDate').below(from).reverse().filter(finished).first();
    const ids = sessions.map((s) => s.id).sort();
    const keep = new Set(ids);
    const sets = ids.length
      ? (await db.sets.where('sessionId').between(ids[0], ids[ids.length - 1], true, true).toArray())
          .filter((r) => keep.has(r.sessionId))
      : [];
    const exercises = await db.exercises.bulkGet([...new Set(sets.map((r) => r.exerciseId))]);
    const bodyweights = await db.bodyweights.orderBy('measuredAt').toArray();
    return { sessions, sets, exercises, bodyweights, firstFinishedDate: firstFinished?.localDate ?? null,
             lastBeforeDate: lastBefore?.localDate ?? null };
  });
}
// wrap the whole thing in try/catch in the hook's querier and return { status: 'error' } (Pitfall 6)
```

Performance reference [VERIFIED: ran, desktop Node, pure fold only]: folding 11,440 sets across 520 sessions (two years at 5 sessions per week, 22 sets each) with volume, hard sets per week-group, per-session RIR and e1RM tops took 3.9 ms warm. The IndexedDB read and structured clone dominate on a phone; not measurable here (Assumption A2).

### Settings read

```typescript
export const DEFAULT_TARGET = 3;          // 1..14 integer
export const DEFAULT_HARD_SET_HALVES = 6; // 0..10 integer (RIR 3)
const int = (v: unknown, lo: number, hi: number, d: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : d;   // z.json() may be anything
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| ms arithmetic on local Dates for weeks | Calendar-date (day-number) arithmetic on `YYYY-MM-DD` | Always the correct approach; Temporal is not available in Node 24 here | Needed for the DST fixtures |
| `getAll` is a Dexie internal; `anyOf` cursors | Range read + filter | Dexie 4 source as installed | See Pitfall 2 |

**Deprecated/outdated:** nothing in this phase's stack is deprecated. `isoWeek` is kept only as a test oracle and sanity helper because the UI never shows ISO week numbers.

## Dependency Register (modules not yet built)

Phase 2 is mid-execution; Phases 3 and 4 have CONTEXT/UI-SPEC only. Verified present this session: `src/domain/time.ts` (`localDay`, `localDaysBetween`), `src/domain/units.ts` (`formatKg`, `formatRir`, `trimmed`), `src/ui/hooks/useNow.ts` (30 s interval plus `visibilitychange`), `src/app/backup/scheduler.ts` (`BackupReason` = `'folder-chosen' | 'import' | 'session-finished' | 'history-edit' | 'settings-change'`, lines 9-14), `src/ui/hooks/useBackClose.ts`, `src/platform/backButton.ts`, `src/ui/components/SectionCard.tsx`, `src/ui/theme/system.ts`. Everything else below is ASSUMED to exist after Phases 3-4 and MUST be re-verified at planning time (and again at execution):

| Needed by Phase 5 | Assumed source | How to re-verify | If it differs |
|-------------------|----------------|------------------|---------------|
| Volume of a set/exercise/session in centikg (normal+drop, bodyweight-aware) | Phase 3 `src/domain` (name unknown) | `grep -rn "export function" src/domain | grep -i "volume\|e1rm\|topSet\|bodyweight"` | Bind through one `src/domain/stats/phase3Seam.ts`; do not copy formulas |
| Effective load (BW + added) and its display (`BW+10`) | Phase 3 | same grep | Needed for Heaviest set and set formatting |
| Epley e1RM, eligibility (reps+RIR <= 10, warm-up excluded, `reps + RIR = 1` returns the load), top-set, and the rounding/format helper | Phase 3 | same grep | Run the Pitfall 9 conformance test; fixtures from 03-CONTEXT: 82.5 x 8 RIR 1 = 107.3, 80 x 8 RIR 2 = 106.7 |
| Bodyweight on or before a session date in the session's timezone | Phase 3 | same grep | Cache per timezone (Pitfall 10) |
| Set formatting `kg x reps · RIR`, `W`/`D` markers, `HISTORY_SET_ROW_COLUMNS` | Phase 2 `SetRow`, Phase 4 | `grep -rn "HISTORY_SET_ROW_COLUMNS\|SET_ROW_COLUMNS" src` | UI-SPEC reuses the Phase 4 constant |
| Equipment label map (for the exercise meta line) | Phase 2 | `grep -rn "equipment" src/ui/copy` | Needed for `Barbell · Chest` |
| History detail route `#/history/:sessionId` and `HistoryExerciseCard` `Exercise menu` | Phase 4 | `grep -rn "Exercise menu\|history/:sessionId" src` | Phase 5 adds one menu item (first, above Add set) |
| `ExerciseSearchSheet`/Show-more button strings (`Show more sessions`) | Phase 4 copy | `grep -rn "Show more" src/ui/copy` | |
| Full-screen frame (`h="100dvh"`, header block, `main` scroller) | Phase 4 | read Phase 4's editor/detail screens | Reuse, do not re-invent |
| `Glyph`/`PlusIcon`/`BackIcon`/`ChevronRightIcon` | `src/ui/components/icons.tsx` (exists), others Phase 4 | `grep -n "export" src/ui/components/icons.tsx` | Phase 5 adds `MinusIcon` |
| `requestBackup` accessor used by commands | Phase 2/3 pattern (`scheduler.request`) | read an existing command | Settings commands call it with `'settings-change'` |

`SectionCard` currently accepts only `heading` and `children` and renders `Card.Body p="4" gap="3"`; the UI-SPEC needs `as="section"` plus `aria-labelledby` on stats cards, so either extend `SectionCard` with an optional `labelledBy` prop (and `gap`) or render `Card.Root` directly in the stats cards. Do not change the existing visual defaults.

## Suggested Plan Decomposition (for the planner to adjust)

1. **Wave 0 (verification + test harness):** read Phase 3/4 merged code; write `phase3Seam.ts` and the conformance test; shared fixtures builder (sessions/sets/exercises/bodyweights as plain arrays) and a `withTimeZones(['UTC','Europe/Rome','Pacific/Kiritimati', ...], fn)` helper that sets `process.env.TZ` and asserts a sentinel (`new Date(2026,2,29,12).getTimezoneOffset()` equals `-120` for Rome) so a silently ignored TZ cannot pass.
2. **Wave 1 (pure, parallel):** `weeks.ts`, `range.ts`, `muscleGroups.ts`, `rounding.ts`, `settings.ts`, date/number formatters.
3. **Wave 2 (pure, depends on 1):** `weeklyVolume`, `hardSets`, `avgRir`, `e1rmSeries`, `attendance`, `exerciseHistory`, `computeStats`.
4. **Wave 3 (data + hooks + commands):** `statsRepo.ts` (loaders), `useToday`, `viewState`, `setWeeklySessionTarget`/`setHardSetThreshold`, `shellCopy` change and `stats.ts`/`exerciseHistory.ts` copy.
5. **Wave 4 (charts):** geometry functions + `WeekBars`, `Sparkline`, `TrendLine`, `TrainingCalendar`, slider.
6. **Wave 5 (screens):** cards, sheets, `StatsScreen`, Settings `Stats` section, `ExerciseHistory` screen, App route, back matrix, Phase 4 menu item, shell test updates.
7. **Wave 6:** Playwright e2e (seed through the existing export/import path or direct IndexedDB writes, then `page.clock`), device checklist for touch scrub and TalkBack.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Phase 3 exposes pure volume/e1RM/top-set/bodyweight functions with the semantics in 03-CONTEXT, and its e1RM rounding is shared with the live card | Dependency Register, Pitfall 9 | Rewrite of the seam; tie-rounding disagreement between live card and Stats |
| A2 | Android WebView reads of 2.6k-11k set rows (one `getAll`) take tens to low hundreds of ms, and the fold is 5-10x slower than the 3.9 ms desktop figure | Pattern 3, Loader | 1y chip switching feels slow; fallback already specified (memoise, worker, never a derived table) |
| A3 | Real IndexedDB shows the same direction as fake-indexeddb (cursor `anyOf` slower than `getAll`), only less extreme | Pitfall 2 | None for correctness; the range read is correct either way |
| A4 | Capacitor 9 WebView fires `visibilitychange` on app resume (the repo already relies on this in `useNow`/`main.tsx`); an `@capacitor/app` `appStateChange` listener is also needed for CONTEXT's "App resume" trigger | `useToday` | Stats keeps yesterday's week until reload after a long background |
| A5 | `touch-action: pan-y` plus pointer events scrubs correctly in Android WebView 157 (MDN says Baseline widely available, WebView not separately listed) | Pattern 6 | Scrub steals vertical scroll or fails; device checklist item |
| A6 | Percent and tenths rounding is half away from zero / half up on integers (CONTEXT says "whole percent" without a tie rule) | Pitfall 8 | A displayed tie value off by one unit; no data effect |
| A7 | `statsToday` clamp rule: `min(max(deviceToday, latestFinished), deviceToday + 2 d)`, sessions beyond ignored | Pitfall 4 | Rare travel edge shows a different week for one session; cheap to remove |
| A8 | Escape clears the week selection (UI-SPEC defines tap-to-clear only; keyboard users otherwise cannot return to the average readout) | Slider | Minor a11y gap if omitted |
| A9 | `Other` row is shown when any hard-set count or volume from unknown/odd muscles exists in the loaded range (mode-independent) so a segment switch never moves rows | Muscle card | A row appearing/disappearing between segments |
| A10 | `isWorkingSet = kind !== 'warmup' && reps >= 1` for hard sets, RIR mean and e1RM, so imported 0-rep rows are inert | Pitfall 5 | A 0-rep imported row would count as a hard set |
| A11 | e1RM "ties go to the earlier set" means lower `(session.startedAt, set.index)` | e1RM | Different "best" set only on exact ties |
| A12 | TalkBack operates the custom slider acceptably (APG warns some touch AT may not generate key events); the hidden table is the guaranteed fallback | Pattern 6 | Week readout not operable by touch AT; table still gives all data |
| A13 | A west-travel session is rare enough that A7 is low priority | Pitfall 4 | None |

## Open Questions (all RESOLVED with a recommendation; the user is asleep)

1. **Which window feeds the 12-week calendar under the 4w range?** — RESOLVED: `from = addWeeks(cur, -(max(2N,12)-1))` (Pitfall 3).
2. **What if the newest session's `localDate` is after the device's today (travel)?** — RESOLVED: `statsToday` with a +2 day cap (Pitfall 4, A7).
3. **What if an imported `localDate` is calendar-invalid?** — RESOLVED: skip it in the loader via `isValidYmd` (Pitfall 5).
4. **How are 0-rep imported sets treated?** — RESOLVED: inert through `isWorkingSet` (A10).
5. **How is the previous window defined when it is only partly covered by data?** — RESOLVED: use the clipped part (CONTEXT: "clipped the same way"), hide only when no week remains (Pattern 2 vectors).
6. **One query or two?** — RESOLVED: two (`loadStatsInput` keyed by `from`, `readSettings` separate), compute in `useMemo` (Pattern 3).
7. **Where does `useToday` get "app resume"?** — RESOLVED: reuse the `useNow` approach (`visibilitychange`) and add a lazily imported `@capacitor/app` `appStateChange` listener behind a platform adapter, as `backButton.ts` does for Back; schedule a `setTimeout` to the next local midnight computed with `new Date(y, m, d + 1)` and always re-read `localDay(new Date())` when it fires (a throttled timer may fire late, and a DST gap midnight resolves to 01:00 on the same new date).
8. **Do two sessions on one day move the RIR trend line?** (UI-SPEC unresolved) — RESOLVED: both points share the date x, the line connects them vertically, no jitter.
9. **Six-digit volume headline width?** (UI-SPEC unresolved) — RESOLVED: `123,456` at Display 34 is about 140 px and fits; the change line wraps; keep the 360 px browser-mode backstop test.
10. **Does the e1RM "Show all" expansion persist?** — RESOLVED: no (UI-SPEC), resets to 5.
11. **TZ in tests** — RESOLVED: pure functions take strings so results are TZ-invariant; run the same tables under the TZ matrix to prove it, and assert the sentinel offset (Wave 0). `useToday` and the loader's `localDay(new Date())` use fake timers (`vi.setSystemTime`).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | All | yes | 24.21.0 | — |
| Vitest | Unit/repo/component tests | yes | 5.1.2 (ran `time.test.ts`, 12 pass) | — |
| fake-indexeddb | Repo tests | yes | 6.2.8 | — |
| happy-dom | Component tests | yes | 21.0.4 | — |
| Playwright + Chromium | e2e | yes | 1.65.2, `chromium-1255` in `node_modules/playwright-core/.local-browsers` | — |
| Physical Android device (OnePlus 7 Pro per Phase 3 notes) | Touch scrub, TalkBack, 1y load timing | not probed (user asleep) | — | Mark as device-checklist items; Playwright mouse drag covers pointer logic only |

**Missing dependencies with no fallback:** none for automated work.
**Missing dependencies with fallback:** a real device for A2, A5, A12 (manual checklist).

## Validation Architecture

Skipped: `workflow.nyquist_validation` is `false` in `.planning/config.json` (read this session). Test approach is nevertheless fixed by 05-CONTEXT "Testing" (table tests under a TZ matrix, fake-indexeddb repo tests, component tests, one Playwright e2e) and reflected in the Suggested Plan Decomposition.

## Security Domain

`security_enforcement` is enabled (`security_asvs_level: 1`, `security_block_on: high`). The phase is local-only and read-mostly; the one untrusted input is the imported backup.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | Single user, no accounts |
| V3 Session Management | no | None (the word "session" here is a workout) |
| V4 Access Control | no | Local data, no roles |
| V5 Input Validation | yes | Import already Zod-validates shape (`format.ts`); Phase 5 adds semantic guards: `isValidYmd`, integer-range `readSettings`, `isWorkingSet`, unknown muscle to `Other` |
| V6 Cryptography | no | Nothing encrypted or hashed here |
| V8/V12 Data and file handling | minimal | Phase 5 reads only; the two settings writes are clamped integers and trigger the existing backup |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Crafted import with calendar-invalid `localDate`, 0-rep sets, odd settings values, far-future dates | Denial of service (Stats stuck in error) | Validate/skip at the loader; every week list is bounded by the fixed N (4/26/12/52) so no unbounded loop; clamp `today` (Pitfall 4/5) |
| Exercise or session label text injected into chart `aria-label` or tables | Tampering | React escapes text; names go through text nodes and copy functions, never `dangerouslySetInnerHTML` |
| Settings key tampering (`weeklySessionTarget: "999"`, arrays) | Tampering | Accept only integers in range, else default |
| Logging/echoing user data on error | Information disclosure | Log only `error.name` (existing project pattern) |

## Sources

### Primary (HIGH confidence)
- Repo files read this session: `.planning/phases/05-stats-attendance/05-CONTEXT.md`, `05-UI-SPEC.md`, `03-CONTEXT.md`, `04-CONTEXT.md`, `.planning/REQUIREMENTS.md`, `STATE.md`, `.planning/config.json`, `.planning/research/PITFALLS.md` (Pitfalls 10, 16), `FEATURES.md`, `ARCHITECTURE.md` (Stats), `src/db/schema.ts`, `src/domain/time.ts`, `src/domain/units.ts`, `src/domain/ids.ts`, `src/domain/exercises/types.ts`, `src/domain/backup/format.ts`, `src/app/backup/scheduler.ts`, `src/platform/backButton.ts`, `src/ui/App.tsx`, `src/ui/components/TabLayout.tsx`, `SectionCard.tsx`, `src/ui/theme/system.ts`, `src/ui/copy/copy.test.ts`, `src/ui/copy/shell.ts`, `src/ui/shell.test.tsx`, `src/ui/hooks/useNow.ts`, `vite.config.ts`, `playwright.config.ts`, `package.json`.
- Installed packages read this session: `node_modules/dexie/dist/dexie.mjs` (anyOf, `isPlainKeyRange`, `toArray`, `query`/`getAll` path), `node_modules/dexie-react-hooks/src/useObservable.ts` and `useLiveQuery.ts`, `node_modules/@chakra-ui/react/dist/esm/preset-base.js` (fill/stroke), `components/segment-group/segment-group.js` (`Items` accepts strings or `{value,label,disabled}` and renders a hidden input per item), `node_modules/playwright-core/types/types.d.ts` (`Clock`, `timezoneId`), vitest dist (default pool forks).
- Executed experiments (scratchpad): week algebra property test vs oracle (7 TZs), DST naive-stepping reproduction, Dexie `anyOf` vs range benchmark, liveQuery invalidation behaviour, transaction-in-liveQuery, error delivery, fold benchmark, Chakra SVG `renderToString`, `Intl` date/number formats, e1RM tie scan, formatter cost.
- W3C WAI-ARIA APG slider pattern: https://www.w3.org/WAI/ARIA/apg/patterns/slider/
- MDN `touch-action`: https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action
- MDN `role="img"`: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/img_role

### Secondary (MEDIUM confidence)
- MDN `touch-action` page: WebView not separately listed (compatibility table beyond the first 100,000 characters not read).

### Tertiary (LOW confidence)
- Phone performance multipliers and Android WebView touch behaviour (A2, A5, A12): unmeasured here.

No external docs provider (context7/exa/brave) is configured in `.planning/config.json` (all `false`); the `research-plan` seam was not used and nothing was written to the research cache.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, no changes, all versions read from `package.json`.
- Architecture: HIGH for calendar algebra, loading strategy, Chakra SVG mechanics (executed or source-read); MEDIUM for UI interaction on a real phone.
- Pitfalls: HIGH for 1, 2, 5, 6, 8, 9, 10, 12, 13, 14 (reproduced or read); MEDIUM for 4, 15, 16 (reasoned from read code).

**Research date:** 2026-12-05
**Valid until:** 2026-12-19 for the Phase 3/4 dependency register (those phases are about to land, re-verify after merge); 30 days for the rest.
