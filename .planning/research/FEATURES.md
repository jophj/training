# Feature Research

**Domain:** Personal strength-training logger (single user, local-first, PWA + Android wrapper)
**Researched:** 2026-12-04
**Confidence:** MEDIUM (competitor behavior is from vendor and comparison pages plus domain knowledge, and several details are unverified. Stats methodology is HIGH on the formulas and MEDIUM on thresholds, because conventions vary and no single standard exists.)

Benchmarked against Strong, Hevy, FitNotes, JEFIT, Boostcamp, RepCount and Liftosaur. Competitor-specific claims are tagged where I could not verify them. See "Confidence notes" at the end.

## How to read this

The competitor set is built for a mass market: social feeds, programs, paywalls, gamification. This user wants a precise instrument. Table stakes are therefore the core logging loop and data integrity. The differentiators are almost all things the mass-market apps do poorly: live "volume to beat", thumb wheels, RIR-native stats, neutral attendance. The anti-features list is longer than usual, and most of it is the competitors' business model.

Categories below are written to be reused as requirement categories: **Session, Logging, Exercises, Workouts (templates), History, Stats, Data/Platform**.

---

## Feature Landscape

### Table Stakes (Users Expect These)

Missing any of these makes a logger feel broken or untrustworthy. Items marked **[gap]** are not yet in PROJECT.md.

#### Session (starting, running, finishing)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Start empty workout and add exercises on the fly | Every competitor has "Start empty workout" | LOW | Already in PROJECT.md (improvised start). |
| Session survives app kill, reload and tab eviction **[gap]** | Hevy and Strong show a "workout in progress" banner. Losing a half-logged session is the unforgivable bug | MEDIUM | Persist every set write immediately to IndexedDB, with no "save on finish". On launch, resume the active session. Critical for a PWA, where the browser can evict or reload the tab mid-set. |
| Keep screen awake during session **[gap]** | Gym apps are used with the phone propped up, and screen sleep mid-rest is annoying | LOW | Screen Wake Lock API on web. The Android wrapper can set the window flag. Release on finish. |
| Live session clock / duration | Shown in all apps, and PROJECT.md wants duration in the last-session summary | LOW | Store start and end timestamps. Duration = end − start. Allow editing in History (people forget to tap Finish). |
| Finish flow with confirmation and unlogged-set handling **[gap]** | Apps handle empty or incomplete sets when finishing (discard empty, warn on unfilled rows) | LOW | Finish should drop sets never confirmed, and drop exercises with zero sets. Ask before discarding a whole empty session. |
| Cancel/discard an in-progress session | Standard | LOW | Needs a confirm step. This is the one place a dialog is justified. |
| Rest timer, auto-start after a set is logged | Table stakes everywhere. Hevy and Strong both auto-start, and the dominant complaint is when it doesn't | LOW-MEDIUM | See "Rest timer behavior" below. The hard part is background reliability on a PWA. |
| Session label (Push/Pull/Legs) | Not a competitor feature. Needed for this user's comparison model | LOW | Already in PROJECT.md. Free text with recent-label chips. |

#### Logging (the in-workout loop)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Per-exercise "previous" reference, aligned by set index | The single most copied pattern. Hevy and Strong show a "Previous" column (e.g. `60 × 8`) on each set row. Tapping it copies the values (verify per app) | MEDIUM | PROJECT.md's "last time's sets (kg × reps · RIR)" matches. Align set n to last time's set n. Show extra rows if last time had more sets. |
| Prefill new set from last time's same set index, falling back to the previous set in this session, then to defaults | All major apps prefill. The common convention is to copy the set above | MEDIUM | See "Prefill rules" below. Cold-start default for an exercise never done is the open design point. |
| Add set, delete set, duplicate/repeat last set | Basic | LOW | Prefer swipe-to-delete with an **undo toast** over a confirm dialog. Better one-handed. |
| Set type: warm-up **[gap]** | Hevy and Strong both have W. Without it, warm-ups pollute volume, hard sets and "last time" | LOW-MEDIUM | Tap the set index to cycle Normal → Warm-up → Drop. Warm-ups are **excluded** from session volume, hard sets, e1RM and the "last time" working comparison (still stored and shown dimmed). This is a data-model decision, so decide it in the first phase. |
| Set type: drop set **[gap]** | Hevy and Strong have D | LOW | Each drop set is its own row with its own kg × reps × RIR. It counts toward volume and counts as a hard set if RIR ≤ threshold. Drop is a label, not a different math path. |
| Failure marker | Hevy and Strong have F | ~0 | **Do not build as a set type.** RIR = 0 already means failure. Derive the failure display from RIR 0. |
| Per-set RIR entry | Hevy and Strong offer RPE and nothing for RIR. This is a differentiator for the exact semantic (see below) | MEDIUM | Already in PROJECT.md. |
| Exercise notes (persistent) and session notes **[gap]** | Strong and Hevy both have per-exercise notes. In Hevy they persist across sessions and show on the next one. People store "seat 4", "grip", "pin 7" | LOW | Per-exercise note that persists and shows when the exercise appears. A separate free-text note per session. |
| Remove/add/swap/reorder exercises mid-session | Standard in Hevy and Strong | MEDIUM | Reorder mid-session is not in PROJECT.md. Add it, since improvisers reorder constantly. |
| Edit a just-logged set (tap to change) | Everyone allows editing | LOW | Reuse the wheel sheet. |

#### Exercises

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Searchable exercise library | Universal. Hevy ships ~400+ and Strong a few hundred. JEFIT claims over a thousand | LOW | Bundled dataset. |
| Create custom exercises | Universal | LOW | Name, equipment, primary muscle (and optional secondary muscles), exercise type (see below). |
| Exercise "type" that determines the input fields and volume math | Strong and Hevy: weight+reps, bodyweight reps, weighted bodyweight, assisted bodyweight, duration, distance | MEDIUM | v1 needs three types: **weight × reps**, **bodyweight (+added)**, **assisted bodyweight**. Defer duration and distance. |
| Assisted bodyweight handled correctly **[gap]** | Strong and Hevy both have an Assisted type, where the entered number is machine counterweight subtracted from bodyweight. Pull-up assist machines are common | MEDIUM | effective load = bodyweight − assist. Volume and e1RM use effective load. PROJECT.md only mentions added load. |
| Per-exercise history view **[gap]** | Strong's per-exercise tabs (History / Charts / Records) are a core feature. "Last time" is only the most recent. Users also want to scan the last 5 sessions | MEDIUM | Exercise detail screen: last N performances, best e1RM, e1RM trend, best-set records. The data already exists for stats. |
| Archive/hide exercises instead of hard delete | Hevy and Strong allow hiding or archiving. Deleting an exercise that has history is a data-integrity hazard | LOW | Soft-delete only. Merge or rename must update history by exercise ID, not by name. |

#### Workouts (templates)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Create/edit/delete/reorder saved workouts | Hevy "routines" and Strong "templates" | LOW | Already in PROJECT.md. Here a workout is a named, ordered list of exercises. |
| Start session from a template, prefilled from last time | Standard | LOW | Template supplies the exercise list. Set prefill comes from history, not from template targets. |
| Update template from the finished session | Hevy offers an "update routine" prompt at finish when values changed (verify wording). Strong has a similar flow (unverified) | MEDIUM | Already in PROJECT.md. Diff only structural changes (exercises added, removed, swapped, reordered). Do not auto-write set values into the template. |
| Save a finished session as a template **[gap]** | Strong "Save as template", Hevy "Save as routine" | LOW | This is the natural way to create templates for an improviser. It should be the primary creation path. |

#### History

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Chronological session list with date, label, volume, sets, duration | Universal | LOW | Reverse-chronological, grouped by month. |
| Session detail view | Universal | LOW | All exercises, sets and notes. |
| Edit and delete past sessions | Hevy and Strong allow it | MEDIUM | PROJECT.md has it. Needs to reuse the live editor's component, and all stats must be derived from raw sets so edits propagate. |
| Log a past (forgotten) session **[gap]** | Hevy has a documented "Log previous workouts" flow. A user who forgot to log a day wants to add it later | LOW-MEDIUM | "Add session" in History with a date picker, reusing the editor. Reuses the same editing code, so it costs little once editing exists. |
| Calendar view of workout days | Strong, Hevy and FitNotes all have it | LOW | Already covered by the 12-week training-day calendar in Stats. |

#### Stats

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Volume over time (weekly) | All apps. Strong and Hevy chart total volume per exercise and per period | LOW-MEDIUM | PROJECT.md defines this. |
| e1RM per exercise over time | Strong ("Estimated 1RM"), Hevy, FitNotes | MEDIUM | Epley with RIR-adjusted effective reps. See "e1RM" section. |
| Records / bests per exercise | Strong, Hevy and FitNotes have a records list: heaviest, best e1RM, best set volume, best at each rep count | LOW-MEDIUM | Show as data rows. No celebration. Optional neutral "best" marker next to a set. |
| Muscle-group distribution | Hevy (Pro) shows sets per muscle | MEDIUM | PROJECT.md specifies hard sets per week per muscle group, which is stricter and better. |

#### Data / Platform

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Export all data | Hevy and Strong export CSV | LOW-MEDIUM | See "Export/import" below. |
| Import / restore from own export | Hevy imports Strong CSVs. Users expect to be able to restore | MEDIUM | PROJECT.md excludes importing from other apps but wants restore. Restore from own JSON only. |
| Works offline | Gym basements have no signal | MEDIUM | Service worker, plus the exercise dataset bundled. |
| Request persistent storage and warn about data loss risk **[gap]** | A PWA's IndexedDB can be evicted, especially on iOS, which matters for a single-copy local-first app | LOW | `navigator.storage.persist()`. Show a neutral "Last backup: 23 days ago" line in settings. It is plain data, not a nag. |
| Bodyweight log | Strong and Hevy have a body measurements section | LOW | PROJECT.md: "entered occasionally". Time-series of (date, kg). Needed for bodyweight and assisted exercise math. |

---

### Differentiators (Competitive Advantage)

These align with the Core Value ("fast one-handed logging; always show last time and volume to beat").

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Live session volume bar vs last same-label session** ("1,430 to go") | Strong and Hevy show running volume, but I found no evidence either compares it live against the previous comparable session. This is the core value | MEDIUM | Requires the label model and warm-up exclusion. Define "last session" = most recent *completed* session with the same label. Consider the first-session-of-a-label case (no baseline, so show no bar). |
| **Thumb wheels (kg / reps / RIR) with prefill** | Competitors use keyboards or +/- steppers. Wheels allow one-handed, glance-free adjustment of a prefilled value | HIGH | The riskiest UI component on the web (scroll-snap, inertia, haptics, accessibility). Needs a tap-to-type escape hatch (see risks below). |
| **RIR as a first-class, 0.5-step effort measure** | Hevy and Strong offer RPE (Hevy's RPE is optional). RIR is more intuitive for lifters. 0.5 steps are unusual | LOW-MEDIUM | Drives hard sets, RIR trend and e1RM. Store as a number, nullable. |
| **Stats built on RIR: hard sets per muscle per week, RIR trend** | Hevy's muscle chart counts sets with no effort filter (verify). Counting only hard sets is the more informative view | MEDIUM | See "Hard sets" below. |
| **Per-exercise step size (wheel increment)** | A fixed 2.5 kg step does not fit dumbbells (1 or 2 kg jumps) or fine-tuned plates (1.25) | LOW | Default derived from equipment (barbell 2.5, dumbbell 1 or 2, machine 5 or 2.5). User override per exercise. Not in PROJECT.md, but the wheel is useless without it. |
| **Autocomplete ranking: done-before first, with last numbers** | Competitors search the library alphabetically. Showing "Bench Press · 80 × 8 · 3 d ago" in the result is faster | LOW-MEDIUM | Already in PROJECT.md. |
| **Neutral attendance stats** (see below) | Competitors do streaks, badges and weekly-goal rings | LOW-MEDIUM | Sessions per week, weeks at target, longest gap, 12-week calendar, current week vs target. |
| **Repeat last session of label** ("Start same as last Push") | Gives templates for free from history. Fits an improviser | LOW | Implicit template from history. Overlaps with saved workouts, so decide at requirements time whether both are needed. |
| **Save-as-workout from an improvised session** | Make templates a by-product of training instead of a planning chore | LOW | Listed above as table stakes in competitors. It is also the best answer to the "no forced planning" principle. |
| **Neutral "last backup" indicator and one-tap export** | Local-first means the user is the sync | LOW | Settings. |

---

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Motivational content: quotes, congratulation screens, confetti, streak flames, badges, level-ups | All mass-market apps do it | User explicitly rejects it. It also adds copy to maintain | Neutral data only: a plain "best e1RM" marker is fine. No exclamation marks, no praise. |
| Streak counters framed as achievement | Common engagement feature | Streaks are gamification and punish rest, illness and deloads | Report "weeks at target: 9 of last 12", "longest gap: 11 d". Avoid the word "streak" and any flame or trophy iconography. |
| Reminders, "time to train" push notifications | Retention tool | Motivational in spirit and an extra permission. The user tracks, they are not nudged | Rest-timer notification only, since it is functional. |
| Multi-day programs (Day A/B/C), mesocycles, week schedules | Boostcamp, JEFIT, Fitbod, Liftosaur | Explicitly rejected. Forces planning | Single-day saved workouts and "repeat last of label". |
| Forced planning / "today's workout" assignment | Programs imply it | Violates "improvise is first-class" | Start-screen shows templates and last-session summary as options, not obligations. |
| Social: feed, follows, likes, sharing, leaderboards | Hevy's core growth driver | No accounts, single user, no backend | None. |
| Accounts, login, cloud sync | Hevy, Strong and JEFIT all have them | Explicitly out of scope | Export/import JSON for backup. |
| AI coach / auto-generated workouts / auto-progression | Fitbod, newer apps | Out of scope for v1. The user drives decisions | Show last time and volume to beat only. Revisit in v2 as a *suggestion line*, still no auto-fill. |
| RPE | Strong and Hevy offer it | Replaced by RIR. Two scales confuse the stats | RIR only. |
| lb units | Popular in US | Out of scope | kg only. Do not even build a unit toggle. |
| Import from Strong, Hevy etc. | Users switch apps | Out of scope. Starting fresh | Restore from own export only. |
| Exercise demo videos / GIFs / form instructions | JEFIT, Hevy | Bloats the bundle and is licensing risk. Not the user's use case | Dataset includes instruction text and images, so **leave them out of the bundle**. |
| Nutrition, calories, macros, water | JEFIT and others | Scope creep | None. |
| Cardio tracking, GPS, distance | JEFIT, Hevy | Weight-training app | Defer duration/distance sets entirely. |
| Health Connect / Apple Health / wearable integration | Strong, Hevy | Needs permissions and platform code. No analytical gain | None. |
| Plate-percentage programs (5/3/1 wizards, % of 1RM sets) | Liftosaur, Boostcamp | Programming engine = out of scope | None. |
| Paywalls and ads | Strong and Hevy gate the plate calculator, advanced stats and so on | Single-user personal tool | None. |
| Progress photos, body measurements beyond bodyweight | Strong, Hevy | Out of vision | Bodyweight only. |
| RPE/RIR-free "just track weight" mode | Simplicity | RIR is core to the stats | RIR defaults to a prefilled value, but see the "untouched RIR" pitfall below. |

---

## Feature Dependencies

```
Exercise library (bundled dataset + custom exercises)
    └──requires──> Exercise model: type (weight/BW/assisted), equipment, primary+secondary muscle, step size
                       └──enables──> Hard sets per muscle (needs muscle mapping)
                       └──enables──> Volume math for bodyweight / assisted (needs Bodyweight log)

Set model: kg, reps, RIR (nullable), set type (normal/warm-up/drop), completed flag, timestamp
    ├──requires──> Wheels (input) ──requires──> Per-exercise step size + tap-to-type fallback
    ├──enables──> Session volume (excludes warm-up)
    │                 └──enables──> Live volume bar vs last same-label session
    │                                  └──requires──> Session label + "last completed session with label"
    ├──enables──> e1RM (top set, RIR-adjusted) ──enables──> e1RM trend, Records
    ├──enables──> Hard sets (RIR ≤ threshold, excludes warm-up) ──enables──> Hard sets per muscle per week
    └──enables──> Average RIR per session ──enables──> RIR trend

"Last time" per exercise ──requires──> per-exercise history query (exclude warm-ups for comparison, aligned by set index)
    ├──enables──> Prefill (same-index, then previous-in-session, then default)
    └──enables──> Per-exercise history view / Autocomplete ranking with last numbers

Active-session persistence ──requires──> IndexedDB write-per-set
    └──enables──> Resume after kill, Wake lock, Rest timer survival (timer = end timestamp)

Rest timer ──enhances──> Logging (starts on set confirm)
    └──requires──> Background notification / vibration (Android wrapper; PWA is best-effort)

Saved workouts ──requires──> Exercise library
    ├──enables──> Start from workout ──enables──> Mid-session edits (session-only) ──enables──> Update-template-at-finish diff
    └──enhanced by──> Save session as workout / Repeat last of label

History edit/delete ──requires──> Stats derived from raw sets (never cached incrementally)
    └──enables──> Log past session (same editor)

Bodyweight log ──requires──> Date-resolved lookup (bodyweight on or before session date)
    └──enables──> Bodyweight / assisted volume and e1RM

Attendance stats ──requires──> Session list with dates + settings (weekly target, week start day)

Export/import ──requires──> Stable IDs (UUIDs) + versioned schema; all of the above entities must be exportable

[Auto-progression] ──conflicts──> "show last time only, user drives" principle (v2 at most as a hint)
[Multi-day programs] ──conflicts──> "single-day workouts only"
[Streak gamification] ──conflicts──> "no motivational content"
[RPE] ──conflicts──> RIR-only semantics
```

### Dependency Notes

- **Set type must exist in the first data model.** Retrofitting warm-up/drop onto a set schema that had no type means re-deriving every stat. Decide it before any stats work.
- **Volume bar requires label + warm-up exclusion.** If either is ambiguous, the headline feature produces wrong numbers.
- **Stats must be computed from raw sets.** History edit and delete are table stakes, so any cached aggregate (running e1RM, weekly volume rows) will go stale. Recompute on read or invalidate on write.
- **Rest timer needs timestamp-based state**, not `setInterval` counting. A suspended tab or PWA loses interval ticks. Store `endsAt`, and compute the remaining time on every render.
- **Bodyweight lookup must be date-resolved.** If today's bodyweight is applied to old sessions, historical volume and e1RM silently change whenever bodyweight is updated.
- **Template update-at-finish requires tracking structural changes** (a diff between the template's exercise list and the session's), so the session must remember its source template ID and the starting list.

---

## Conventions Worth Copying (and where to deviate)

### Prefill rules (recommended)

1. New set n of exercise E: prefill from **set n of the last performance of E** (any label, working sets only).
2. If last time had fewer sets, prefill from the **previous set in this session**.
3. If E has no history, prefill from a default (bar weight or last used weight on that equipment, reps 8, RIR 2). Cold-start defaults are the open design point.
4. After logging set n, set n+1's wheels move to the same values as set n only when last-time data is absent. Otherwise they use last time's n+1. This is the conventional order (Strong and Hevy show "previous" and copy the row above, unverified in detail).
5. A prefilled value is a suggestion, not a measurement. See the RIR pitfall below.

"Last time" for an exercise means the last time it was done in **any** session. "Volume to beat" for the session means the last session with the **same label**. These are two different baselines, and the UI should say so ("last time" vs "last Push"). Both are consistent with PROJECT.md.

### Rest timer behavior

- Auto-start on set confirm, but **not after the final set** of an exercise. FitNotes added a "skip rest timer on the last set" option (secondary source).
- Global default duration (e.g. 90 s) with ±15 s adjust and skip. Optional per-exercise default later (Strong has rest per set, Hevy uses a single default with on-the-fly adjust, per comparison pages that conflict with each other).
- Vibration/sound at zero. On a PWA, background timers are unreliable, so the Android wrapper should schedule a local notification. This is a wrapper dependency to flag for STACK.
- Timer state = `endsAt` timestamp. Never rely on tick counting.
- Warm-up sets: shorter or no timer. Decide whether warm-ups trigger the timer at all. I recommend a shorter fixed value.

### Supersets

Strong and Hevy support supersets with grouping. For an improviser this is lower value. Recommendation: **do not model superset groups in v1.** Make sure sets can be logged for any exercise in any order (no forced exercise-by-exercise sequence). Interleaved logging then works naturally, and volume math is unaffected. Add an optional group tag later only if the user asks. (MEDIUM: this is a judgment call, not a market requirement.)

### Plate calculator

Hevy and Strong both include one. Strong's is paywalled. For a one-handed logger it is a convenience. For this user it is a **P3**: LOW complexity (bar weight, plate inventory, greedy per-side breakdown) but touches a settings model (bar weight, plates). Defer until after core logging works. If built, it should be a read-only popover from the kg wheel.

### Volume definitions

| Metric | Definition | Notes |
|--------|------------|-------|
| **Tonnage (volume load)** | Σ (load × reps) over working sets | What all competitor apps call "volume". PROJECT.md uses this. Exclude warm-up sets. Bodyweight exercises: PROJECT.md uses bodyweight + added, whereas I believe Strong and Hevy count added weight only (unverified), so numbers will not match those apps. That is fine, since there is no import. |
| **Hard sets** | Count of working sets with RIR ≤ threshold (3 in PROJECT.md) | Better than tonnage for per-muscle weekly dose. See below. |
| **Fractional sets** | Primary muscle 1.0, secondary 0.5 | The dataset gives secondary muscles. See below. |
| **Reps/sets total** | Simple counts | Cheap to show next to volume. |

Tonnage is blind to effort and rep range (10 × 60 and 3 × 200 differ in meaning), which is exactly why hard sets and e1RM sit beside it. Tonnage is the right metric for the *live comparison* (it is simple and additive), and hard sets are the right metric for the *weekly muscle dose*.

### Hard sets: what counts

- Working sets only. Exclude warm-ups.
- RIR ≤ 3 per PROJECT.md. There is **no single standard cutoff**: sources use 0-3 RIR (BuffBook summary), ≤5 (a Substack guide), or "close to failure". 3 is sensible because lifters' RIR estimates are about ±1 rep off and are worse at higher RIR. **Make the threshold a setting with a default of 3**, and show it next to the stat.
- Drop sets count individually if their own RIR qualifies.
- A set without a recorded RIR is **unknown**, not hard. Show "N sets without RIR" rather than guess.
- Primary-muscle-only ("direct sets") is the default per PROJECT.md. Provide a toggle for "including indirect at 0.5". A 2025 meta-analysis reportedly found fractional counting fit the data best, but I only saw this via secondary summaries (LOW-MEDIUM). So make it a toggle, not the default.
- Weekly boundaries: calendar week with a configurable start day (default Monday), using the **local date of session start**. A session that runs past midnight belongs to its start date.

### e1RM

- Epley: `e1RM = w × (1 + r/30)`. RIR-adjusted: `r_eff = reps + RIR`. PROJECT.md specifies this.
- Epley is from a poundage chart, not a validated study. Accuracy degrades above ~10 reps, and is worse on deadlifts and lower body than on bench (2026 preprint, plus PubMed results).
- I found **no peer-reviewed validation of an RIR-adjusted Epley** specifically. Claims of 1-3% accuracy come from non-reviewed sources (LOW). Treat it as a consistent *index for trend*, not an absolute 1RM. Say so in the exercise info text.
- Recommendations:
  - Special-case `r_eff = 1` as `w` (plain Epley gives 1.033w).
  - Top-set e1RM = **max e1RM over working sets in the session**, not just the heaviest set.
  - Flag or de-emphasize sets where `r_eff > 12`. Do not hide them, since the user may want the data.
  - Exclude warm-ups. Exclude sets with null RIR from the RIR-adjusted number or fall back to RIR 0 with a visible marker. Pick one rule and apply it everywhere.
  - Brzycki (`w × 36/(37 − r)`) is the usual alternative and is within a few percent of Epley below 10 reps. Epley is slightly higher. Do not offer a formula selector in v1.
  - Bodyweight and assisted: use effective load (bodyweight ± added or assist).

### Attendance stats (informative, not gamified)

Build:

| Stat | Definition | Notes |
|------|------------|-------|
| Sessions per week | Count by week (bars, selectable range) | Plain bar chart. |
| Current week vs target | `n of T` with the days left in the week | Configurable target. No ring or fill animation. |
| Weeks at target | Weeks with sessions ≥ T, in the last 12 (or selected range) | Show "9 of 12", not a streak. |
| Longest gap | Max days between consecutive sessions in range | Include the *current* open gap (days since last session). |
| Training-day calendar | Last 12 weeks, one cell per day, filled if trained | Optionally shade by session volume. Neutral color only. |
| Days since last session per label | "Pull: 6 d ago" | Useful for improvisers deciding what to train. LOW cost. |
| Sessions per label | Count of Push/Pull/Legs and so on, last 4 or 12 weeks | Shows imbalance. |
| Average session duration | Mean over range | Cheap. |

Defer: marking weeks as "off" (holiday, illness) so weeks-at-target is not distorted. It is a differentiator-level nicety (LOW-MEDIUM) and can follow after v1.

### Exercise library conventions

- **Dataset:** `yuhonas/free-exercise-db` is licensed Unlicense (public domain), has 800+ exercises as JSON, and runs offline once bundled. Fields: id, name, force, level, mechanic, equipment, primaryMuscles, secondaryMuscles, instructions, category, images. `force`, `mechanic` and `equipment` can be null in some entries. (HIGH on license and fields, verified on the repo page.) The 17-muscle taxonomy (abdominals, abductors, adductors, biceps, calves, chest, forearms, glutes, hamstrings, lats, lower back, middle back, neck, quadriceps, shoulders, traps, triceps) is from my memory of the dataset (MEDIUM, verify during implementation).
- **Display groups:** the dataset has no front/rear-delt split, so "shoulders" is coarse. Decide whether the stats view shows the dataset muscles or a coarser grouping (chest, back, shoulders, arms, quads, hamstrings, glutes, calves, core).
- **Equipment taxonomy:** barbell, dumbbell, machine, cable, body only, kettlebell, bands, other. This drives the wheel step default.
- **Do not key history by name.** Use stable IDs. Seed dataset IDs must survive dataset updates.
- **Unilateral exercises [gap].** Hevy and Strong have no first-class unilateral flag (unverified), and people create "Left/Right" variants or treat a set as one side. Recommendation: one set row = one set, with an optional **"per side" flag on the exercise**. Volume = load × reps counted once (not doubled), and the flag affects labeling only. Document this convention, because it changes volume comparisons for dumbbell work. LOW complexity if kept as a label, MEDIUM if it logs left and right reps separately (not recommended).
- **Bodyweight** is stored on a time series (see dependency notes). Bodyweight exercises with 0 added load still have volume = bodyweight × reps.
- **Duration/distance exercises** (plank, carries) are a gap. Competitors support them. Defer, and note it in the requirements as a known limit.

### Export/import

- **JSON** is the canonical format: full-fidelity, versioned (`schemaVersion`), includes sessions, sets (with set type and RIR), exercises (custom plus seed ID references), workouts, bodyweight entries, settings. Restore supports **replace**, and ideally **merge by UUID** (idempotent).
- **CSV** export, one row per set, for spreadsheets. Hevy's and Strong's CSVs are one row per set, with workout title, start time, exercise, set order, weight, reps, notes, RPE. Strong's is reported as semicolon-delimited with unit-suffixed headers like `Weight (kg)` (partial source support). I could not fetch exact column lists (the Hevy help page returned 403), so treat them as MEDIUM-LOW. Mirroring that general shape with an RIR column is a cheap way to keep the CSV tool-friendly, but exact compatibility is not a goal.
- CSV import is **not** needed. Restore uses JSON.
- Export should also be deliverable on Android (share sheet or file save), and not only through a browser download. That is a Platform dependency.

---

## MVP Definition

### Launch With (v1)

The shortest path to replacing the user's current app.

- [ ] Active-session persistence and resume. Never lose a set.
- [ ] Improvised start with exercise autocomplete (done-before first) and a session label.
- [ ] Set logging with kg / reps / RIR wheels, prefill rules, and a tap-to-type fallback.
- [ ] Set types: normal, warm-up, drop. Warm-ups excluded from stats.
- [ ] "Last time" per exercise (aligned sets, kg × reps · RIR) plus volume and top-set e1RM vs last time.
- [ ] Live session volume bar vs last same-label session.
- [ ] Rest timer with auto-start (timestamp-based) and wake lock.
- [ ] Exercise library: bundled dataset, custom exercises, exercise types (weight, bodyweight, assisted), equipment-derived wheel step, persistent per-exercise notes.
- [ ] Mid-session swap, remove, add, reorder exercises. Session-only.
- [ ] Saved workouts: create, edit, reorder, delete, start from. Save-as-workout from a finished session. Update-at-finish diff.
- [ ] History: list, detail, edit, delete. Add past session.
- [ ] Bodyweight log (date-resolved).
- [ ] Stats: weekly volume, e1RM per lift, hard sets per muscle per week, average RIR trend, attendance (full set above).
- [ ] Export/import JSON (restore), CSV export. Persistent-storage request and last-backup line.

### Add After Validation (v1.x)

- [ ] Per-exercise history/records screen with e1RM chart. Fold into v1 if stats phase has capacity, since the data already exists.
- [ ] Plate calculator. Trigger: the user asks for it at the barbell.
- [ ] Repeat last session of label. Trigger: if saved workouts go unused.
- [ ] Fractional (indirect 0.5) hard-set toggle.
- [ ] "Off week" marking for attendance.
- [ ] Per-exercise rest default.
- [ ] Per-side flag on exercises.

### Future Consideration (v2+)

- [ ] Progression hint line (a suggestion, never auto-fill). Needs the user's explicit change of the "no auto-progression" decision.
- [ ] Duration and distance set types.
- [ ] Superset grouping tag.
- [ ] Brzycki or alternative e1RM selector.
- [ ] Per-set rest overrides.

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Session persistence / resume | HIGH | MEDIUM | P1 |
| Set logging + wheels + tap-to-type | HIGH | HIGH | P1 |
| Prefill + last-time display | HIGH | MEDIUM | P1 |
| Live volume bar vs last same-label | HIGH | MEDIUM | P1 |
| Set types (warm-up, drop) | HIGH | LOW-MEDIUM | P1 |
| RIR per set | HIGH | LOW-MEDIUM | P1 |
| Autocomplete with done-before ranking | HIGH | LOW-MEDIUM | P1 |
| Exercise library + custom + types | HIGH | MEDIUM | P1 |
| Rest timer + wake lock | HIGH | LOW-MEDIUM | P1 |
| Mid-session swap/remove/add/reorder | HIGH | MEDIUM | P1 |
| Saved workouts + update-at-finish + save-as-workout | MEDIUM-HIGH | MEDIUM | P1 |
| History edit/delete | HIGH | MEDIUM | P1 |
| Stats: volume, e1RM, hard sets, RIR trend | HIGH | MEDIUM | P1 |
| Attendance stats | HIGH | LOW-MEDIUM | P1 |
| Export/import JSON, CSV export | HIGH | LOW-MEDIUM | P1 |
| Bodyweight log | MEDIUM | LOW | P1 |
| Persistent exercise notes + session notes | MEDIUM | LOW | P1 |
| Add past session | MEDIUM | LOW-MEDIUM | P2 |
| Per-exercise history/records screen | MEDIUM-HIGH | MEDIUM | P2 |
| Per-exercise wheel step override | MEDIUM | LOW | P1 (default by equipment) / P2 (override) |
| Plate calculator | LOW-MEDIUM | LOW | P3 |
| Repeat last session of label | MEDIUM | LOW | P2 |
| Indirect-set fractional toggle | LOW-MEDIUM | LOW | P3 |
| Superset grouping | LOW | MEDIUM | P3 |
| Duration/distance exercises | LOW | MEDIUM | P3 |

---

## Competitor Feature Analysis

| Feature | Strong | Hevy | FitNotes / others | Our Approach |
|---------|--------|------|-------------------|--------------|
| Set input | Keyboard fields per row | Keyboard fields per row | FitNotes: stepper-style entry | **Rotating wheels with prefill**, tap-to-type fallback |
| Set types | Warm-up, drop, failure and custom types (comparison pages) | Warm-up, drop, failure (toggle on set number) | Limited | Normal, warm-up, drop. Failure = RIR 0 |
| Previous-session display | Previous column per set | Previous column per set | FitNotes: history | Previous per set + per-exercise vol and e1RM vs last |
| Live volume vs last session | Not seen | Not seen | Not seen | **Core value**, vs last same-label session |
| Effort scale | RPE | RPE | RPE | **RIR in 0.5 steps** |
| Rest timer | Auto, rest per set | Auto, adjustable default | FitNotes has a timer | Auto after non-final set, timestamp-based |
| Plate calculator | Yes (paid) | Yes (free) | Varies | Deferred, read-only popover |
| Supersets | Yes, flexible | Yes | Varies | No grouping in v1. Free-order logging |
| Templates | Templates, update prompt (unverified) | Routines with folders, update prompt at finish | FitNotes has routines | Single-day saved workouts only, save-as-workout, session-only edits |
| Programs | Limited | Programs and routine folders | Boostcamp, JEFIT, Liftosaur: full program engines | **None, by design** |
| Muscle volume stat | Limited | Muscle distribution (Pro) | Varies | **Hard sets per muscle per week** |
| Attendance | Calendar | Calendar, weekly report | Calendar | Calendar + weeks at target + longest gap + per-label recency |
| Social | Minimal | Core | Minimal | None |
| Export | CSV | CSV | CSV/backup | JSON (restore) + CSV |
| Cost model | Freemium | Freemium | Free / freemium | Personal, none |

Liftosaur is the closest architectural cousin (open-source, web-first, offline-capable, scripted programs). Its program scripting is explicitly outside this project's scope. Searches returned no usable Liftosaur data, so any claim about it is from general knowledge only (LOW).

---

## Risks and Decisions to Settle at Requirements Time

1. **Untouched RIR default.** Wheels prefill from last time, so a set logged with no thumb movement records last session's RIR as if it were measured. That silently pollutes hard sets and the RIR trend. Options: (a) require an explicit RIR touch (slower), (b) store a flag for "RIR confirmed", treating unconfirmed as unknown, or (c) accept and document. **Recommend (b).** This is a data-model choice that must be made before logging is built.
2. **Wheel range and precision.** A kg wheel from 0 to 300 in 2.5 steps is 120 items. Needs fast flick/inertia, jump-to-value, and tap-to-type for 1.25, odd dumbbell weights, and machine pin values. Treat the wheel component as its own spike.
3. **Bodyweight volume convention.** PROJECT.md counts bodyweight + added. Unilateral and assisted conventions are not defined there. Write the rule explicitly in requirements: assisted = bodyweight − assist, unilateral = counted once.
4. **Templates vs "repeat last of label".** Both are cheap, and together they overlap. Pick which is primary on the start screen.
5. **First session of a label.** No baseline, so no bar. Decide what the bar shows (nothing, or session total only).
6. **Swapping an exercise after sets were logged.** Define the behavior: block it, or move the sets with the exercise.
7. **Hard-set threshold and fractional counting** are conventions, not standards. Expose the threshold as a setting.
8. **Rest timer in the background** depends on the wrapper. Flag for stack research.

---

## Confidence notes

| Claim area | Confidence | Basis |
|------------|------------|-------|
| Existence of warm-up / drop / failure set types in Hevy and Strong | MEDIUM | Comparison pages (partly vendor-authored) and general knowledge |
| Hevy / Strong rest timer details | LOW-MEDIUM | Sources contradicted each other |
| Plate calculator in Hevy (free) and Strong (paid) | MEDIUM | Comparison pages |
| No competitor shows live volume vs previous session | LOW-MEDIUM | Absence of evidence. Not exhaustively verified |
| Epley formula and its limits | HIGH | Preprint and PubMed results, widely documented |
| RIR-adjusted Epley accuracy | LOW | No peer-reviewed validation found |
| Hard-set definition has no single cutoff | MEDIUM | Several sources disagree |
| Fractional-set counting superiority | LOW-MEDIUM | Secondary summaries of a 2025 meta-analysis. Paper not read |
| free-exercise-db license and fields | HIGH | Verified on the repo page |
| Hevy/Strong CSV column layouts | LOW-MEDIUM | Help page blocked (403) and partial third-party snippets |
| Hevy "update routine" prompt on finish | MEDIUM | General knowledge, not re-verified in this pass |

Not run: the `research-plan` seam and `research-store` caching. Findings came from direct web searches, with no cached digests.

## Sources

- [Hevy vs Strong App (2026), setgraph](https://setgraph.app/articles/hevy-vs-strong-app-comparison-2026)
- [Hevy vs Strong: Which Workout App Fits Your Training Style?](https://setgraph.app/ai-blog/hevy-vs-strong)
- [Strong App vs Hevy: The Best Strength Training Logger in 2026](https://repreturn.com/strong-app-vs-hevy/)
- [Fitbod vs Strong vs Jefit vs Hevy](https://www.jefit.com/blog/fitbod-vs-strong-vs-jefit-vs-hevy)
- [Boostcamp: workout logging comparison](https://www.boostcamp.app/compare/workout-tracking)
- [Hevy: How to Import Strong App CSV Files and Export Your Data](https://help.hevyapp.com/hc/en-us/articles/38001424401943-How-to-Import-Strong-App-CSV-Files-and-Export-Your-Data-in-Hevy) (returned 403 on fetch, search snippet only)
- [Hevy: Tutorial, Log Previous Workouts and Import CSV](https://help.hevyapp.com/hc/en-us/articles/35687878672663-Tutorial-Log-Previous-Workouts-and-Import-CSV)
- [Hevy: how many sets](https://www.hevyapp.com/how-many-sets/)
- [Stronger by Science: Reps in Reserve](https://www.strongerbyscience.com/reps-in-reserve)
- [Repetitions in Reserve Is a Reliable Tool for Prescribing Resistance Training Load (PubMed)](https://pubmed.ncbi.nlm.nih.gov/36135029/)
- [1RM prediction preprint (arXiv)](https://arxiv.org/pdf/2603.17495v1.pdf)
- [Muscle and Motion: How Many Sets Do You Need to Build Muscle?](https://www.muscleandmotion.com/?p=16129)
- [BuffBook summary on training volume](https://classy-giraffe.github.io/BuffBook/chapter5/summary-references.html)
- [Fitchef: training volume meta-analysis summary](https://fitchef.com/studies/training-volume-sets-per-week-study/)
- [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db) (fetched, verified)

---
*Feature research for: personal strength-training logger*
*Researched: 2026-12-04*
