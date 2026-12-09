# Training

## What This Is

A personal weight-training log for use mid-workout in the gym. Workouts can be improvised or started from simple saved single-day templates. It shows exactly what you did last time and the volume to beat, logs sets with thumb-friendly rotating wheels (kg / reps / reps in reserve), and gives a technical stats section (volume, estimated 1RM, hard sets, RIR trend, attendance). Single user, local-first, one web codebase shipped as an installable PWA and wrapped as an Android app.

## Core Value

Logging a set mid-workout is fast and one-handed, and the app always shows what you did last time and how much volume is left to match or beat it.

## Current State

v1.0 MVP shipped 2026-12-09: signed Android APK and PWA, improvised and saved workouts, volume to beat, rest timer, history, stats and attendance, workout recap. Archive: `.planning/milestones/`. Next milestone goals are not yet defined.

## Requirements

### Validated

- ✓ Start a labelled improvised workout, find or create exercises offline, log sets with thumb wheels, and survive app kills without losing a set — Phase 2
- ✓ Local-first: all data on the device, fully usable offline in the gym (cold start offline) — Phase 1
- ✓ Export and import all data as versioned JSON, validated and applied in one transaction, plus an automatic rolling backup on Android — Phase 1
- ✓ A single web codebase, packaged as a signed, sideloaded Android APK with Capacitor (the device of record) and also installable as a PWA — Phase 1
- ✓ Workout recap: Finish opens a recap of the session (figures, comparison with the last same-label session, per-exercise figures with record tags, hard sets per muscle group, average RIR), and opening a past session from History shows the same recap — Phase 6
- ✓ Stats tab (technical only): weekly volume over 4w / 12w / 6m / 1y with the change against the average, estimated 1RM per lift (Epley, RIR-adjusted) with best set and trend, hard sets and volume per muscle group (RIR ≤ 3, threshold configurable), average RIR per session as a trend, and attendance (sessions per week, weeks at target, longest gap, 12-week training-day calendar, current week against a configurable weekly target) — Phase 5
- ✓ Per-exercise history page: every past session of an exercise with all its sets, e1RM trend and best sets, reachable from Stats and from a past session — Phase 5
- ✓ Start an improvised workout by typing an exercise name and picking it from an autocomplete. No plan is required. — v1.0
- ✓ Give every session a label (e.g. Push, Pull, Legs), picked or typed at start even when improvising. Sessions with the same label are compared with each other. — v1.0
- ✓ Start a session from a saved workout (a single-day template: a named, ordered list of exercises). — v1.0
- ✓ The start screen shows saved workouts (exercise count, last date, last volume) and a summary of the last session (volume, sets, duration). — v1.0
- ✓ Session volume bar: current volume against the last session with the same label, with the remaining kg ("1,430 to go") and a marker at last session's total. — v1.0
- ✓ Per exercise: the last time's sets (kg × reps · RIR), volume against last time, and top-set e1RM against last time. — v1.0
- ✓ Log a set with rotating wheel selectors for kg (0.25 steps), reps (1 step) and RIR (0.5 steps, 0–5), prefilled from the previous set in this session, or for the first set from set 1 last time, or from sensible defaults. — v1.0
- ✓ RIR semantics: 0 = failure, 0.5 = partial rep left, 1 = one more full rep. It is called RIR, never RPE. — v1.0
- ✓ In a session: swap an exercise (autocomplete, session-only), remove an exercise, add an exercise. — v1.0
- ✓ The autocomplete ranks exercises done before (with last numbers and when) above the bundled exercise database. — v1.0
- ✓ A rest timer starts automatically after a set is logged. — v1.0
- ✓ At Finish, if a session started from a saved workout was modified, offer to update the saved workout with the changes. — v1.0
- ✓ A bundled, open-licensed exercise dataset (name, equipment, primary muscle) that works offline. — v1.0
- ✓ Users can create custom exercises. — v1.0
- ✓ Bodyweight exercises count bodyweight + added load in volume. Bodyweight is entered occasionally. — v1.0
- ✓ Create, edit, reorder and delete simple single-day workouts. There are no multi-day program structures. — v1.0
- ✓ Browse past sessions and edit or delete them (fix mistakes). — v1.0

### Active

(None. Next milestone requirements are defined by `/gsd-new-milestone`.)

### Out of Scope

- Motivational content (pep talks, streak celebrations, badges, quotes) — the app is for tracking, prescriptive info and stats only.
- Multi-day program structures (Day A / Day B / Day C plans) — the user dislikes them. Plans are single-day workouts only.
- Requiring a plan before training — improvising must always be first-class.
- Accounts, multi-user, cloud sync — single user, local-first. Backup is by export.
- Automatic progression suggestions / programmed target sets — v1 shows last time + volume to beat only.
- Importing history from another app — starting fresh.
- lb units — kg only.
- A separate native Kotlin/Compose app (Jellybeam's actual stack) — one web codebase, wrapped with Capacitor.
- RPE — replaced by RIR.

## Context

- The design prototype is in `specs/app.html`: a bundled set of five 390px-wide mobile screens (Start, Live workout, Log a set, Swap exercise, Stats). Dark theme (#0E0F11 background, #17191C cards, #C6F432 lime accent), Space Grotesk for numbers and headings, Inter for body text, tabular numerals. Bottom nav: Train / Workouts / Stats.
- The raw idea notes are in `specs/notes/training-app.md`.
- Android reference: the open-source app Jellybeam (https://github.com/packetinspector/jellybeam). Research (2026-12-04) found it is a native Kotlin/Compose app over a Rust core, not a web wrapper. Decision: wrap the web codebase with Capacitor and copy only Jellybeam's release practices (signed APK sideloaded via GitHub Releases, keystore kept outside the repo (no 1Password; see Phase 1 D-14), versions injected at build, R8).
- The Android app and the PWA have separate local databases that never sync. **The Android app is the device of record.** Export/import bridges the two.
- Volume = weight × reps, summed (bodyweight + added load for bodyweight exercises).
- e1RM = Epley, adjusted for RIR (effective reps = reps + RIR).
- "Same session" = same session label.
- The user currently uses another training app and wants this to replace it.

## Constraints

- **Platform**: Web + Android from one codebase — avoids maintaining two apps.
- **Offline**: Must work fully offline — gyms have poor connectivity.
- **Ergonomics**: One-handed, thumb-reachable, large touch targets. Logging a set must take seconds — it's used between sets.
- **Data**: Local-only storage with export/import — no backend.
- **Units**: kg only.
- **Tone**: No motivational copy anywhere in the UI.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Single user, local-first, no backend | Personal tool, used offline in the gym | ✓ Good — Phase 1 |
| One web codebase, Capacitor-wrapped APK (Jellybeam = release-hygiene reference only, since it is native Kotlin/Rust) | One codebase to maintain | ✓ Good — Phase 1 |
| Android app is the device of record | PWA and APK storage are separate silos | — Pending |
| Prescriptive = last time + volume to beat (no auto-progression) | Keep v1 simple, user drives decisions | — Pending |
| Session label chosen at start, even when improvising | Gives improvised sessions a baseline for the volume comparison | — Pending |
| Mid-session template edits are session-only; offer to update the template at Finish | Flexibility without silently mutating templates | — Pending |
| Bundled open exercise dataset + custom exercises | Offline autocomplete from day one | — Pending |
| RIR in 0.5 steps replaces RPE | Matches how the user rates effort in weight training | — Pending |
| e1RM via Epley, RIR-adjusted | As in the prototype | — Pending |
| No history import, kg only | Scope control | — Pending |
| Set types: normal / warm-up / drop; warm-ups excluded from volume, hard sets, e1RM | Keep stats clean | — Pending |
| RIR shown on the wheel when logging is recorded as entered (no "prefilled" flag) | User's choice: simpler; trusts the wheel | — Pending |
| UI built with Chakra UI v3, themed from the prototype tokens (approximate, not pixel-exact) | User's choice (2026-12-04): standard accessible components instead of hand-written CSS | — Pending |
| e1RM: Epley on reps + RIR, sets above 10 effective reps excluded | Epley unreliable at high reps | — Pending |
| Attendance target counts sessions (not distinct days) | User's choice | — Pending |
| Swap only before sets are logged; otherwise add a new exercise | Keeps logged history attached to the right exercise | — Pending |
| Recap is "as of" its session: baselines and record tags use only earlier sessions | A past recap never changes when later sessions are logged | ✓ Good — Phase 6 |
| Finish and History open the same recap screen; editing a past session sits behind "Edit session" | One screen and one loader for both entry points | ✓ Good — Phase 6 |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-09 after v1.0 milestone*
