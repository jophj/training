# Phase 5: Stats & Attendance - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-05
**Phase:** 05-stats-attendance
**Areas discussed:** Stat definitions and week rules, Storage settings routes and dependencies, Stats screen, Per-exercise history
**Mode:** Smart discuss, unattended overnight run. The user was asleep and asked for the build to proceed "using your own assumptions". No question was put to anyone. Hard-to-reverse questions took the ✅ recommended option, and product questions were chosen by Claude. Every selection below is marked "chosen autonomously — user asleep".

---

## Stat definitions and week rules

### Q1: What is a week? (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ ISO week, Monday to Sunday, fixed | Matches the prototype's Monday-first calendar and ISO week 53 in the success criteria; one week function for everything | ✓ (chosen autonomously — user asleep) |
| Monday default with a week-start setting | Research FEATURES.md suggestion; a second code path and a setting nobody asked for | |
| Locale week (Intl week info) | Varies by device locale; calendar and charts could disagree (Pitfall 16) | |

### Q2: Which sessions count, and on which day? (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Frozen session.localDate, finished sessions only | Midnight, DST and travel safe; matches 'every finished session counts' | ✓ (chosen autonomously — user asleep) |
| Include the active session in the current week | Current week moves during a session; inconsistent with STAT-08 wording | |
| Recompute the day from startedAt in the current time zone | Travel moves history between days (Pitfall 16) | |

### Q3: What does a range of N weeks cover, and how are empty weeks handled? (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ N weeks ending with the current week, clipped to the first-session week; zero weeks after that | Prototype's 12 bars; new users' averages are not diluted by pre-app weeks | ✓ (chosen autonomously — user asleep) |
| N weeks ending with the current week, never clipped | Literal dense range; a fresh 1y view reads 0.1 sessions/week | |
| N complete weeks plus the current week (N+1 bars) | '12w avg' is literally 12 weeks, but the chart has 13 bars | |

### Q4: How is this week's volume change computed? (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ This week so far vs the mean of the complete weeks in the range, whole percent, '—' when undefined | Exactly STAT-01 (partial week out of the average) | ✓ (chosen autonomously — user asleep) |
| Last complete week vs the mean | Avoids the partial-week drop but is not 'this week's change' | |
| Pro-rated partial week | Guesses the rest of the week; not a measured figure | |

### Q5: How are averages and their comparisons windowed? (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Weekly figures over complete weeks; per-session figures over all finished sessions in range; compare with the N weeks before | Same rule on every card; matches the prototype's 'was 1.8 the 4w before' | ✓ (chosen autonomously — user asleep) |
| Compare with the same period last year | Needs a year of data; empty for months | |
| No comparisons except weekly volume | Fewer numbers, but the prototype shows deltas on hard sets and RIR | |

### Q6: What is a hard set? (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Normal or drop set with RIR ≤ threshold, 1.0 to the primary muscle's group | STAT-03 as written; the dataset keeps no secondary muscles | ✓ (chosen autonomously — user asleep) |
| Fractional: primary 1.0, secondary 0.5 | Research toggle; needs secondary muscles and a schema field | |
| Count every working set regardless of RIR | Not a hard-set count | |

### Q7: Which muscle display groups? (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ 10 groups from .claude/CLAUDE.md (Chest, Back, Shoulders, Biceps, Triceps, Quads, Hamstrings, Glutes, Calves, Core), plus Other only when non-zero | The project's written stack decision; arms split for technical analysis | ✓ (chosen autonomously — user asleep) |
| Prototype grouping with a single 'Arms' (9 groups) | Closer to the sample rows; hides biceps vs triceps balance | |
| The 17 raw dataset muscles | Too granular for a weekly view (neck, abductors) | |

### Q8: What is average RIR per session? (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Mean RIR of normal and drop sets per session; headline = mean of session means | Warm-ups would pull the average up; each session weighs the same | ✓ (chosen autonomously — user asleep) |
| Include warm-ups | Inflates RIR with sets far from failure | |
| Set-weighted mean over the range | Long sessions dominate the headline | |

### Q9: What are e1RM per lift's headline, best and change? (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Phase 3 function; trend point = session top set; headline = latest; best = highest e1RM set in range; change = latest − first in range | Agrees with the live card; change describes the range the user picked | ✓ (chosen autonomously — user asleep) |
| Headline = best in range | Never drops, so it hides a decline | |
| Change = latest − previous session | Noisy session-to-session jitter | |

### Q10: How is attendance counted and how does the target apply? (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Count finished sessions; current target applies to every past week; 'x of y' weeks at target | PROJECT.md Key Decision (sessions, not days); no extra storage | ✓ (chosen autonomously — user asleep) |
| Keep a target history with effective-from dates | Past weeks keep the target in force then; adds a settings list and UI | |
| Count distinct training days | Contradicts the user's Key Decision | |

### Q11: What is a gap? (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Rest days between consecutive training dates; open gap = days strictly between the last training date and today | Daily training reads 0 d; today does not count until it is over | ✓ (chosen autonomously — user asleep) |
| Days between session dates (Monday to Thursday = 3 d) | Simpler arithmetic, but daily training reads 1 d | |
| Hours between sessions | Not calendar based; DST sensitive | |

---

## Storage, settings, routes and dependencies

### Q1: Schema, export format and settings keys (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ No version(2), no formatVersion change; settings keys weeklySessionTarget (1..14, default 3) and hardSetMaxRirHalves (0..10, default 6) | Settings is a free-form record; half-RIR integers match rirHalves | ✓ (chosen autonomously — user asleep) |
| hardSetMaxRir as a decimal (3, 2.5) | Readable in exports, but breaks the integer-unit rule | |
| A dedicated stats-settings table | Needs version(2) and formatVersion 2 | |

### Q2: Route for the per-exercise history (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ #/exercises/:exerciseId, full screen outside TabLayout; Stats range not in the URL | Neutral path reachable from Stats, History and any later entry point | ✓ (chosen autonomously — user asleep) |
| #/stats/exercises/:exerciseId | Ties the page to Stats although History also opens it | |
| A sheet over Stats with no route | Back handling and deep links from History get awkward | |

### Q3: New dependencies (costly)

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ None: hand-written calendar-date functions and hand-rolled SVG | Small, fully tested logic; stack decision already rules out chart libraries | ✓ (chosen autonomously — user asleep) |
| date-fns 4.4.0 for week math | Listed as optional in the stack; a new dependency for a few functions | |
| A chart library | Rejected in .claude/CLAUDE.md §5 | |

---

## Stats screen

### Q1: Screen order and structure

| Option | Description | Selected |
|--------|-------------|----------|
| Separate 'Volume per muscle group' card | Six cards; longer scroll | |
| Prototype order, one global range, muscle volume shares the hard-sets card through a segment | Compact; follows the prototype; the calendar stays 12 weeks | ✓ (chosen autonomously — user asleep) |
| Attendance first | Attendance at a glance; departs from the prototype | |

### Q2: Default range and memory

| Option | Description | Selected |
|--------|-------------|----------|
| 4w default | Recent focus; few bars | |
| 12w default, not remembered | Prototype's 'vs 12w avg'; no stored state | ✓ (chosen autonomously — user asleep) |
| Remember the last range in settings | One more exported key | |

### Q3: Weekly volume card

| Option | Description | Selected |
|--------|-------------|----------|
| Headline = last complete week | Avoids the partial-week look; not STAT-01's 'this week' | |
| Headline this week so far, % vs avg, N bars, current bar accent, tap a bar for its value | Prototype plus inspectable weeks | ✓ (chosen autonomously — user asleep) |
| Line chart for long ranges | Easier at 52 points, inconsistent with short ranges | |

### Q4: e1RM card contents

| Option | Description | Selected |
|--------|-------------|----------|
| User-pinned lifts | Precise control; needs a picker and a settings list | |
| Exercises with eligible sets in range, by sessions count, first 5 then 'Show all (n)', row opens the exercise page | Zero setup; the main lifts surface by frequency | ✓ (chosen autonomously — user asleep) |
| Only the 4 most frequent | Prototype count; others unreachable from Stats | |

### Q5: Muscle group card

| Option | Description | Selected |
|--------|-------------|----------|
| Sorted by value, zero groups hidden | Compact; rows move between ranges | |
| All 10 groups in a fixed order, zeros shown, weekly average and change vs previous window | Stable rows; a zero shows an imbalance | ✓ (chosen autonomously — user asleep) |
| This week's count only | Partial week again; no average | |

### Q6: Average RIR trend

| Option | Description | Selected |
|--------|-------------|----------|
| Fixed 'last 16 sessions' as in the prototype | Ignores the range chips | |
| One point per session in range, fixed 0 to 3+ axis, headline mean and 'was X the 12w before' | Same range rule as every card | ✓ (chosen autonomously — user asleep) |
| Weekly-average line | Smoother; loses per-session detail STAT-06 asks for | |

### Q7: Attendance card

| Option | Description | Selected |
|--------|-------------|----------|
| GitHub-style columns as weeks | Familiar; differs from the prototype | |
| Prototype figures with 'x of y weeks at target', 12 × 7 Monday-first calendar, 'Target: 3 / week', 'This week 2 of 3' | Prototype layout; denominator avoids a streak reading | ✓ (chosen autonomously — user asleep) |
| Cells shaded by volume | More information; busier | |

### Q8: Where the target and threshold are changed

| Option | Description | Selected |
|--------|-------------|----------|
| Settings only | One place; the effect is out of sight | |
| Settings 'Stats' section plus the card captions opening the same − / + sheets | The change shows on the card being looked at | ✓ (chosen autonomously — user asleep) |
| Inline steppers on the cards | Always visible controls on a read-only screen | |

### Q9: Empty and thin-data states

| Option | Description | Selected |
|--------|-------------|----------|
| Hide empty cards | Layout jumps between ranges | |
| Phase 1 'No stats yet.' with no data; otherwise one neutral line per empty card and '—' for undefined figures | Stable layout, neutral copy | ✓ (chosen autonomously — user asleep) |
| Zero-filled charts only | Reads as measured zeros | |

---

## Per-exercise history

### Q1: Entry points

| Option | Description | Selected |
|--------|-------------|----------|
| Stats only | Exercises without eligible e1RM sets unreachable | |
| Stats e1RM rows plus 'Exercise history' in History detail card menus | Every exercise with sets is reachable; the live screen stays unchanged | ✓ (chosen autonomously — user asleep) |
| Also from the live card menu | Handy mid-workout; navigates away from /session | |

### Q2: Page contents

| Option | Description | Selected |
|--------|-------------|----------|
| Last 5 sessions table only | Simple; misses HIST-03's 'every past set' | |
| All-time e1RM trend, best e1RM / heaviest set / best session volume, every session newest first, 20 at a time | Covers HIST-03 fully; sessions link to History detail | ✓ (chosen autonomously — user asleep) |
| Best set per rep count | Strong-style records; more rows than needed now | |

### Q3: Explaining the estimate

| Option | Description | Selected |
|--------|-------------|----------|
| No explanation | Cleaner; hides the 10-rep exclusion | |
| Caption 'Epley, RIR-adjusted · kg' plus one muted info line on the exercise page | Technical users see the method; research recommends it | ✓ (chosen autonomously — user asleep) |
| Info button with a sheet | Extra tap target and Back entry | |

---

## Decided autonomously

[auto] [Stat definitions] — Q: "Where does the stats math live?" → Selected: "Pure functions in src/domain/stats with an injected today, reusing Phase 3's volume, e1RM, top-set and bodyweight functions" (reversible technical — decided autonomously: pure, tested functions are cheap to change)
[auto] [Stat definitions] — Q: "How are week keys computed and iterated?" → Selected: "Date.UTC day numbers on YYYY-MM-DD, whole-day steps, weeks keyed by Monday's date, dense list before any average" (reversible technical — decided autonomously: internal key, never stored or exported)
[auto] [Stat definitions] — Q: "How is today's local date obtained and rolled over?" → Selected: "localDay(new Date()) in a hook refreshed on visibilitychange, App resume and local midnight" (reversible technical — decided autonomously: one hook)
[auto] [Data loading] — Q: "How is the Stats input loaded?" → Selected: "One loadStatsInput live query over finished sessions from the localDate index (2N weeks back), their sets, exercises and bodyweights; folded in memory, nothing cached" (reversible technical — decided autonomously: local to one query module)
[auto] [Data loading] — Q: "What if a 1y range is slow on the phone?" → Selected: "Measure first; then memoise per range or move to a worker; never a derived table" (reversible technical — decided autonomously: optimisation behind the same function)
[auto] [Data loading] — Q: "How is the per-exercise history loaded?" → Selected: "[exerciseId+loggedAt] descending, finished sessions only, full history for trend and bests, 20 sessions per page" (reversible technical — decided autonomously: one hook)
[auto] [Stat definitions] — Q: "Missing or archived exercises?" → Selected: "Archived still count; a missing row shows Unknown exercise and counts toward Other" (reversible technical — decided autonomously: read-time handling)
[auto] [Display] — Q: "Rounding and signs?" → Selected: "Whole kg with commas, whole percent, one decimal for averages, RIR and e1RM, deltas from rounded values, U+2212, fg for every sign" (reversible technical — decided autonomously: formatting helpers)
[auto] [Charts] — Q: "How are charts built and made accessible?" → Selected: "SVG components in src/ui/stats/charts with theme tokens, role=img and an aria-label, every value also in text" (reversible technical — decided autonomously: presentational components)
[auto] [Settings] — Q: "How are the two settings written?" → Selected: "setWeeklySessionTarget and setHardSetThreshold commands, clamped, then requestBackup('settings-change'); readSettings applies defaults" (reversible technical — decided autonomously: local commands)
[auto] [Copy] — Q: "Where do the new strings live?" → Selected: "src/ui/copy/stats.ts and exerciseHistory.ts under the copy guard" (reversible technical — decided autonomously: moving strings is cheap)
[auto] [Testing] — Q: "How is the phase tested?" → Selected: "Domain table tests in two time zones with DST weeks, a midnight-crossing session, ISO 2026-W53, empty weeks, the first-session clip, threshold change and delete; repo, component and one Playwright e2e" (reversible technical — decided autonomously: choice of tests only)
[auto] [Backup] — Q: "Do stats or the exercise page trigger backups?" → Selected: "No; only the two settings commands request 'settings-change'" (reversible technical — decided autonomously: no new trigger)

## Claude's Discretion

Every product question above (Stats screen Q1 to Q9, Per-exercise history Q1 to Q3) was chosen by Claude because the user was asleep. They are listed in 05-CONTEXT.md under Claude's Discretion for morning review.

## Deferred Ideas

- Weekly target history with effective-from dates.
- Configurable week start day.
- Fractional hard sets for secondary muscles.
- Pinned lifts and a searchable all-exercises list under Stats.
- Exercise history from the live session card.
- Sessions per label, days since the last session per label, average session duration.
- Marking weeks as off.
- Best set per rep count and range chips on the exercise trend.
- An exercise editor (rename, muscle, equipment).
- Bodyweight trend (STAT-09), CSV export (DATA-05), assisted exercises (EXER-05), all v2.
