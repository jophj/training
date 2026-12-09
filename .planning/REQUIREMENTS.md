# Requirements: Training

**Defined:** 2026-12-04
**Core Value:** Logging a set mid-workout is fast and one-handed, and the app always shows what you did last time and how much volume is left to match or beat it.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Session

- [x] **SESS-01**: User can start an improvised session with one tap, without creating a plan first, then add exercises by typing a name and selecting it from the autocomplete (changed 2026-12-05, quick 261205-d6n)
- [x] **SESS-02**: The session label is optional: the user can add, change or clear it at any time from the live session (existing labels suggested), and saving a session as a workout gives it the workout's name. Labels are compared case- and whitespace-insensitively, and sessions with the same label are compared with each other; an unlabeled session shows as "Workout" and has no same-label comparison (changed 2026-12-05, quick 261205-d6n).
- [x] **SESS-03**: User can start a session from a saved workout, and its exercises appear in the saved order
- [x] **SESS-04**: Start screen shows saved workouts (exercise count, last date, last volume) and a summary of the last session (volume, sets, duration)
- [x] **SESS-05**: During a session, user sees a volume bar comparing current volume against the last finished session with the same label, with kg remaining and a marker at last session's total. The first session of a label shows a clear no-baseline state.
- [x] **SESS-06**: User can add an exercise mid-session via the autocomplete
- [x] **SESS-07**: User can swap an exercise that has no logged sets yet for another one (this session only). Once sets exist, the user adds a new exercise instead.
- [x] **SESS-08**: User can remove an exercise from the current session
- [x] **SESS-09**: User can reorder exercises in the current session
- [x] **SESS-10**: Every logged set is saved immediately. If the app is killed or the phone restarts, reopening the app returns to the active session with no sets lost.
- [x] **SESS-11**: The screen stays awake during an active session (setting to turn this off)
- [x] **SESS-12**: User can finish a session. Its duration is measured to the last logged set.
- [x] **SESS-13**: When finishing a session started from a saved workout that was modified, user is offered per-change toggles to update the saved workout. The default is to keep the workout as it is.

### Logging

- [x] **LOG-01**: User logs a set with rotating wheel selectors: kg (0.25 kg steps), reps (1 step) and RIR (0.5 steps, 0–5). A value still settling after a flick is never logged.
- [x] **LOG-02**: Wheels prefill from the previous set of that exercise in this session (kg, reps and RIR); for the exercise's first set in a session, from set 1 of that exercise last time; otherwise from sensible defaults. The RIR shown when logging is recorded as the set's RIR.
- [x] **LOG-03**: User can mark a set as normal, warm-up or drop. Warm-up sets are excluded from volume, hard sets and e1RM. Failure is RIR 0, not a set type.
- [x] **LOG-04**: Each exercise card shows last time's sets (kg × reps · RIR, with date), this exercise's volume against last time, and top-set e1RM against last time
- [x] **LOG-05**: A rest timer starts at 0:00 automatically after a set is logged and counts up until the next set is logged, with no rest configuration; it shows the correct elapsed time after the app is backgrounded and reopened (changed 2026-12-05, quick 261205-d6m)
- [x] **LOG-06**: ~~On Android, when rest ends, the user gets a notification/vibration even with the screen locked~~ Dropped 2026-12-05 (quick 261205-d6m): the rest timer counts up and has no end, so there is no rest-end alert.

### Exercises

- [x] **EXER-01**: The app bundles an open-licensed exercise dataset (strength exercises from free-exercise-db: name, equipment, primary muscle) that works offline
- [x] **EXER-02**: The autocomplete matches by prefix and fuzzily, and ranks exercises done before (with last numbers and when) above dataset results
- [x] **EXER-03**: User can create a custom exercise (name, equipment, primary muscle, load type) from the autocomplete when nothing matches
- [x] **EXER-04**: User can mark an exercise as bodyweight and enter their bodyweight in Settings (one value). A bodyweight set's volume = (current bodyweight + added load) × reps; changing the value restates past bodyweight sets (changed 2026-12-06, quick 261206-ogd).

### Workouts

- [x] **TMPL-01**: User can create a saved workout: a name plus an ordered list of exercises, for a single day (no multi-day structure)
- [x] **TMPL-02**: User can edit a saved workout (rename, add, remove and reorder exercises) and delete it
- [x] **TMPL-03**: User can save a finished session as a new saved workout

### History

- [x] **HIST-01**: User can browse past sessions (date, label, volume, sets, duration)
- [x] **HIST-02**: User can open a past session and edit or delete its sets and exercises, or delete the whole session. Stats and "last time" reflect the edits.
- [x] **HIST-03**: User can open a per-exercise history: every past set, best sets and an e1RM trend

### Stats

- [x] **STAT-01**: User sees weekly volume over 4w / 12w / 6m / 1y ranges, with this week's change against the range average (the partial current week is excluded from the average)
- [x] **STAT-02**: User sees estimated 1RM per lift using Epley with effective reps = reps + RIR (reps + RIR = 1 gives the weight itself; sets with effective reps above 10 are excluded), with best set, change and trend
- [x] **STAT-03**: User sees hard sets per week per muscle group (non-warm-up sets with RIR at or below the threshold)
- [x] **STAT-04**: User can configure the hard-set RIR threshold (default 3)
- [x] **STAT-05**: User sees weekly volume per muscle group
- [x] **STAT-06**: User sees average RIR per session as a trend
- [x] **STAT-07**: User sees attendance: average sessions per week, weeks at target, longest gap (including the current open gap), a training-day calendar for the last 12 weeks, and the current week against the target
- [x] **STAT-08**: User can configure the weekly session target. Every finished session counts toward it.

### Data & Platform

- [x] **DATA-01**: All data is stored locally on the device, and the app works fully offline, including a cold start in airplane mode
- [x] **DATA-02**: User can export all data to a versioned JSON file (on Android via the file system / share sheet)
- [x] **DATA-03**: User can import a JSON export, replacing current data. The file is validated first, applied in one transaction, and older format versions are migrated.
- [x] **DATA-04**: On Android, the app automatically writes a rolling backup file to device storage
- [x] **PLAT-01**: The app ships as a signed Android APK (Capacitor) sideloaded from GitHub Releases. Updates install over the previous version without data loss.
- [x] **PLAT-02**: The same codebase is installable as a PWA from the browser
- [x] **PLAT-03**: On Android, the back button closes sheets first and never silently exits an active session, and the layout respects safe areas and the on-screen keyboard
- [x] **PLAT-04**: UI copy contains no motivational content: no streaks, badges, praise, exclamation marks or emoji

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Logging

- **LOG-07**: Tap a wheel value to type a number (for big jumps or accessibility)
- **LOG-08**: Undo the last logged set, and edit or delete a logged set during the live session
- **LOG-09**: Weight step per exercise (e.g. 2 kg dumbbells, 5 kg stack)
- **LOG-10**: Persistent per-exercise notes shown in the live card

### Session

- **SESS-14**: Add a past session with a chosen date
- **SESS-15**: Start a new session by repeating the last session of a label

### Exercises

- **EXER-05**: Assisted exercises (effective load = bodyweight − assist)

### Data & Stats

- **DATA-05**: CSV export for spreadsheet analysis
- **DATA-06**: Neutral "last backup N days ago" line and persistent-storage status in Settings
- **STAT-09**: Bodyweight trend chart

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Motivational content (pep talks, streak celebrations, badges, quotes) | The app is for tracking, prescriptive info and stats only |
| Multi-day program structures (Day A/B/C) | User dislikes them. Plans are single-day workouts only. |
| Requiring a plan before training | Improvising must always be first-class |
| Accounts, multi-user, cloud sync | Single user, local-first. Backup is by export. |
| Automatic progression suggestions / programmed targets | v1 shows last time + volume to beat only |
| Importing history from another app | Starting fresh |
| lb units | kg only |
| RPE | Replaced by RIR |
| Separate native Kotlin/Compose app | One web codebase wrapped with Capacitor |
| Google Play distribution | Sideloaded APK via GitHub Releases |
| Plate calculator, supersets, cardio/duration tracking | Not core to the logging-and-comparing value |
| Social features, sharing, leaderboards | Personal tool |
| Exercise images, instructions, demo videos | Licensing risk and bundle size. Text dataset only. |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| SESS-01 | Phase 2 | Complete |
| SESS-02 | Phase 2 | Complete |
| SESS-03 | Phase 4 | Complete |
| SESS-04 | Phase 4 | Complete |
| SESS-05 | Phase 3 | Complete |
| SESS-06 | Phase 2 | Complete |
| SESS-07 | Phase 2 | Complete |
| SESS-08 | Phase 2 | Complete |
| SESS-09 | Phase 4 | Complete |
| SESS-10 | Phase 2 | Complete |
| SESS-11 | Phase 3 | Complete |
| SESS-12 | Phase 2 | Complete |
| SESS-13 | Phase 4 | Complete |
| LOG-01 | Phase 2 | Complete |
| LOG-02 | Phase 2 | Complete |
| LOG-03 | Phase 2 | Complete |
| LOG-04 | Phase 3 | Complete |
| LOG-05 | Phase 3 | Complete |
| LOG-06 | Phase 3 | Dropped (quick 261205-d6m) |
| EXER-01 | Phase 2 | Complete |
| EXER-02 | Phase 2 | Complete |
| EXER-03 | Phase 2 | Complete |
| EXER-04 | Phase 3 | Complete |
| TMPL-01 | Phase 4 | Complete |
| TMPL-02 | Phase 4 | Complete |
| TMPL-03 | Phase 4 | Complete |
| HIST-01 | Phase 4 | Complete |
| HIST-02 | Phase 4 | Complete |
| HIST-03 | Phase 5 | Complete |
| STAT-01 | Phase 5 | Complete |
| STAT-02 | Phase 5 | Complete |
| STAT-03 | Phase 5 | Complete |
| STAT-04 | Phase 5 | Complete |
| STAT-05 | Phase 5 | Complete |
| STAT-06 | Phase 5 | Complete |
| STAT-07 | Phase 5 | Complete |
| STAT-08 | Phase 5 | Complete |
| DATA-01 | Phase 1 | Complete |
| DATA-02 | Phase 1 | Complete |
| DATA-03 | Phase 1 | Complete |
| DATA-04 | Phase 1 | Complete |
| PLAT-01 | Phase 1 | Complete |
| PLAT-02 | Phase 1 | Complete |
| PLAT-03 | Phase 2 | Complete |
| PLAT-04 | Phase 1 | Complete |

**Coverage:**
- v1 requirements: 45 total
- Mapped to phases: 45
- Unmapped: 0

---
*Requirements defined: 2026-12-04*
*Last updated: 2026-12-04 after roadmap creation*
