# Roadmap: Training

## Overview

Five vertical slices, each usable on the Android phone (the device of record). Phase 1 puts a signed, offline, data-safe app on the phone and fixes the decisions that are expensive to change once real data exists: storage schema, app identity, signing key and export format. Phase 2 makes the app usable in the gym for improvised workouts: find an exercise, log sets with the wheels, never lose a set. Phase 3 completes the core value on the live screen: what you did last time, the volume left to beat, and a count-up rest timer between sets. Phase 4 adds single-day saved workouts and history editing. Phase 5 adds the technical stats and attendance views over the data collected by then. Design reference for every UI phase: `specs/app.html` (Start, Live workout, Log a set, Swap exercise, Stats).

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Installable Shell & Data Safety** - Signed APK and PWA that cold-start offline, with export, import and rolling backup over a fixed schema (completed 2026-12-09)
- [x] **Phase 2: Improvised Workout Logging** - Start a labelled session, find exercises offline, log sets with thumb wheels, survive app kills (completed 2026-12-09)
- [x] **Phase 3: Volume to Beat & Rest Timer** - Last time's sets, volume and e1RM per exercise, the session volume bar, a count-up rest timer, screen kept awake (completed 2026-12-09)
- [x] **Phase 4: Saved Workouts & History** - Single-day saved workouts, start from one, update it at Finish, browse and fix past sessions (completed 2026-12-09)
- [x] **Phase 5: Stats & Attendance** - Weekly volume, e1RM, hard sets, RIR trend, attendance and per-exercise history (completed 2026-12-09)
- [x] **Phase 6: Workout Recap** - A recap of the session shown at Finish and when opening a past session from History (completed 2026-12-09)

## Phase Details

### Phase 1: Installable Shell & Data Safety
**Goal**: The app installs on the Android phone as a signed APK (and in the browser as a PWA), cold-starts offline, and can export, import and automatically back up all its data, with the storage schema, app identity and signing key fixed before any real data exists
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: DATA-01, DATA-02, DATA-03, DATA-04, PLAT-01, PLAT-02, PLAT-04
**Success Criteria** (what must be TRUE):
  1. User downloads a signed APK from a GitHub Release, installs it on the phone, then installs a newer build over it, and data imported before the update is still there (no uninstall, no signature mismatch).
  2. With the phone in airplane mode, the app cold-starts into the dark-themed shell with Train / Workouts / Stats navigation, both as the Android app and as a PWA installed from the browser.
  3. User exports all data to a versioned JSON file through the Android share sheet or file system, imports it into a clean install and gets the same data back. A malformed or newer-format file is rejected and the current data is left untouched.
  4. On Android, a rolling backup file is written to device storage automatically after data changes, and it can be imported like a manual export.
  5. No UI copy contains exclamation marks, emoji, praise, or streak or badge language, and a copy check fails the build if any is added.
**Plans:** 15/15 plans complete

Plans:
**Wave 1**
- [x] 01-01-PLAN.md — Walking skeleton start: package gate, scaffold, identity pin and guard, dark Train screen, theme and bundled fonts, Biome (W1)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 01-02-PLAN.md — Dexie v1 schema, boot, local-time helpers, hash router, gear to Settings with live counts (W2)
- [x] 01-03-PLAN.md — Copy guard wired into every build (W2)
- [x] 01-04-PLAN.md — Design extract from specs/app.html into specs/design (W2)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 01-05-PLAN.md — Android project, fail-hard release signing, first signed APKs, install-over-update on the phone (W3)
- [x] 01-06-PLAN.md — Three-tab shell: bottom nav, screen header, empty states (W3)
- [x] 01-07-PLAN.md — Export: versioned JSON format, deterministic serializer, download or share sheet (W3)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 01-08-PLAN.md — PWA manifest, service worker, prompt-only update (W4)
- [x] 01-09-PLAN.md — Placeholder PWA and Android icons from one source image (D-18) (W4)
- [x] 01-10-PLAN.md — Import validation: ULIDs, strict parse, migration chain, file summary (W4)
- [x] 01-11-PLAN.md — Device spike: locked-screen notification, keep-awake on Capacitor 9 (W4)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 01-12-PLAN.md — Import with one-transaction replace and pre-import snapshot (D-16 web download, D-08 app-private) (W5)
- [x] 01-13-PLAN.md — Backup folder Capacitor plugin, flush, Settings backup section, R8 keep rules (W5)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 01-14-PLAN.md — Rolling backup scheduler, import trigger, snapshot to the backup folder (W6)

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 01-15-PLAN.md — PWA e2e, Pages-only workflow (D-17), release APKs 0.2.x, RELEASING.md, publish (W7)
**UI hint**: yes
**Notes**: Pin `server.androidScheme: 'https'` and `appId` in the first commit, with a guard test. Create the release keystore before the first install and keep it outside the repo (no 1Password; see Phase 1 CONTEXT D-14). Schema v1 fixes: ULID keys, integer units (centi-kg, half-RIR), frozen `localDate` + timezone, set `kind`, `labelKey`, `baseSlots`, `loadType` (including assisted), `archivedAt`, dataset `sourceId`/`datasetVersion`, export `formatVersion`. No "prefilled RIR" flag (the RIR on the wheel is the recorded RIR).
**Spikes**: On a physical phone, early: IndexedDB survives install-over-update; `persist()` behaviour in the WebView; export via Filesystem + Share (not Blob download); a local notification fires with the screen locked (de-risks LOG-06); Capacitor 9 plugin compatibility (fallback 8.x).

### Phase 2: Improvised Workout Logging
**Goal**: User can run a complete improvised workout on the phone: pick a session label, find or create exercises offline, log every set with thumb wheels and finish, without losing a set if the app is killed
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: EXER-01, EXER-02, EXER-03, SESS-01, SESS-02, SESS-06, SESS-07, SESS-08, SESS-10, SESS-12, LOG-01, LOG-02, LOG-03, PLAT-03
**Success Criteria** (what must be TRUE):
  1. User starts a session by picking or typing a label (existing labels suggested, "push" and " Push " treated as the same label) and typing an exercise name. Offline, the autocomplete matches by prefix and fuzzily, lists exercises done before (with last numbers and when) above dataset results, and offers to create a custom exercise (name, equipment, primary muscle, load type) when nothing matches.
  2. On a real phone, user logs sets with kg (0.25 steps), reps (1 step) and RIR (0.5 steps, 0-5) wheels and marks each set as normal, warm-up or drop. A flick followed immediately by Log never records a still-settling value. Wheels prefill from the previous set of that exercise in this session; the first set prefills from set 1 last time, else defaults.
  3. Mid-session, user adds an exercise, swaps one that has no logged sets (once sets exist, only adding a new exercise is offered), and removes one.
  4. Force-stopping the app or restarting the phone mid-session and reopening returns to the same session with every logged set present. After Finish, the session is closed, its duration ends at the last logged set, and the next session prefills from it.
  5. On Android, the back button closes an open sheet first and never silently leaves an active session, and the autocomplete, sheets and wheels stay clear of system bars, the notch and the on-screen keyboard.
**Plans:** 12/12 plans complete

Plans:
**Wave 1**
- [x] 02-01-PLAN.md — Wheel spike first: configurable e2e port (E2E_PORT), Wheel with settle-safe read, units, haptics port, logging copy, build-flagged harness, 10-trial browser flick proof (W1)
- [x] 02-02-PLAN.md — Exercise catalogue: pinned free-exercise-db fetch with SHA-256 and licence check, THIRD_PARTY_NOTICES first, generated module, curated names and aliases, relative-day copy (W1)
- [x] 02-03-PLAN.md — Shell: Android Back handler stack, safe-area insets on the tab shell, BootGate, Settings and bottom nav, icon set (W1)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 02-04-PLAN.md — Start an improvised session (label rules, recent labels) and the live screen accordion (W2)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 02-05-PLAN.md — Catalogue seed at boot and after import, MiniSearch ranking engine, Done before data, custom-only Settings count (W3)
- [x] 02-06-PLAN.md — Log sets: Log-a-set sheet on the proven wheel, logSet, LOG-02 prefill, D-03 defaults, sticky set type (W3)
- [x] 02-07-PLAN.md — Finish and discard: session header, confirmations, zero-set finish, lifecycle rules, danger palette (W3)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 02-08-PLAN.md — Search UI: Done before over Exercise database, Create row, New exercise sheet selected immediately (W4)
- [x] 02-09-PLAN.md — Boot resume, 6-hour stale guard, Train Active session card, strict durability (W4)
- [x] 02-10-PLAN.md — Add, swap (before sets only) and remove exercises mid-session (W4)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 02-11-PLAN.md — Offline session e2e on E2E_PORT=4174, phone checklist, full regression (W5)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 02-12-PLAN.md — Native haptics plugin after a blocking legitimacy check (not autonomous) (W6)
**UI hint**: yes
**Spikes**: Wheel picker first, on a physical Android phone, before the live-workout screen is built: flick-then-tap, scroll-snap and scroll-end behaviour in the WebView, minimum WebView version. Verify the free-exercise-db licence at the pinned commit and add THIRD_PARTY_NOTICES before the dataset enters the repo.

### Phase 3: Volume to Beat & Rest Timer
**Goal**: The live screen shows what to beat (last time's sets, per-exercise volume and e1RM, and session volume against the last session with the same label) and keeps time between sets with a count-up rest timer
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: SESS-05, SESS-11, LOG-04, LOG-05, LOG-06 (dropped 2026-12-05, quick 261205-d6m), EXER-04
**Success Criteria** (what must be TRUE):
  1. During a session, a volume bar shows current volume against the last finished session with the same label, with the kg remaining (e.g. "1,430 to go") and a marker at last session's total. The first session of a label shows a clear no-baseline state.
  2. Each exercise card shows last time's sets (kg × reps · RIR, with date), this exercise's volume against last time and its top-set e1RM against last time. Warm-up sets count toward none of these.
  3. User marks an exercise as bodyweight and enters their bodyweight occasionally. A bodyweight set counts as (current bodyweight + added load) × reps in every volume figure; bodyweight is one value edited in Settings, so changing it restates past bodyweight sets (changed 2026-12-06, quick 261206-ogd).
  4. Logging a set starts a rest timer that counts up from 0:00 and shows the correct elapsed time after the app is backgrounded or reopened. There is no rest-end alert (changed 2026-12-05, quick 261205-d6m).
  5. The screen stays awake during an active session, and a setting turns this off.
**Plans:** 11/11 plans complete

Plans:
**Wave 1**
- [x] 03-01-PLAN.md — Session volume card: volume and bodyweight math in centikg, baseline by label, VolumeBar with to-go and marker, no-baseline state (W1)
- [x] 03-02-PLAN.md — Keep screen on: keepAwake port (native plugin, Wake Lock fallback), SessionRuntime, Settings toggle and session menu item (W1)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 03-03-PLAN.md — Rest timer: persisted meta row, restService, RestBar with -30s/+30s/Skip/Hide, start on set logged, rest-end vibration (W2)
- [x] 03-04-PLAN.md — Per-exercise comparison: Epley e1RM on effective reps, lastTimeFor, card volume and e1RM lines, collapsed summary (W2)
- [x] 03-05-PLAN.md — Bodyweight entries: dated entry command, entry sheet, Settings bodyweight section (W2)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 03-06-PLAN.md — LAST column: last time's sets beside each set row with W/D markers and next-set cue (W3)
- [x] 03-07-PLAN.md — Native rest alert: restAlerts port (Android channel, exact alarm, cancel/remove, tap to session, web fallback), reconcile on resume (W3)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 03-08-PLAN.md — Count as bodyweight: per-exercise load type toggle, added-kg logging and prefill, bodyweight line on the card (W4)
- [x] 03-09-PLAN.md — Rest alert offers: one-time permission and exact-alarm offers, Settings rest alert rows (W4)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 03-10-PLAN.md — Phase e2e (volume and rest timer specs on E2E_PORT) and the 03-MANUAL-TESTS.md device checklist (W5)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 03-11-PLAN.md — Native install (blocking-human legitimacy check): local-notifications 9.0.0 and keep-awake 8.0.1 exact pins, manifest exact-alarm permissions, silent sound, status icon, APK permission allowlist (W6)

**Cross-cutting constraints:** <!-- gsd:generated -->
- The rest timer counts up from 0:00 after each logged set and shows the correct elapsed time after the app is backgrounded (LOG-05); there is no rest-end alert (LOG-06 dropped)

**UI hint**: yes
**Spikes**: Confirm keep-awake works with the Capacitor version chosen in Phase 1. (The exact-alarm and POST_NOTIFICATIONS spike for the rest alert no longer applies; LOG-06 was dropped.)

### Phase 4: Saved Workouts & History
**Goal**: User can train from simple single-day saved workouts, keep them matched to what they actually did, and browse and correct past sessions
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: SESS-03, SESS-04, SESS-09, SESS-13, TMPL-01, TMPL-02, TMPL-03, HIST-01, HIST-02
**Success Criteria** (what must be TRUE):
  1. User creates a saved workout (a name plus an ordered list of exercises, single day only), renames it, adds, removes and reorders its exercises, and deletes it. A finished session can be saved as a new saved workout.
  2. The start screen lists saved workouts with exercise count, last date and last volume, plus a summary of the last session (volume, sets, duration). Starting from a saved workout loads its exercises in the saved order, and the user can reorder exercises during the session.
  3. When finishing a session started from a saved workout that was changed, user gets one toggle per change to update the saved workout. All toggles default to keeping the workout as it is, and only the toggled changes are applied.
  4. User browses past sessions (date, label, volume, sets, duration), opens one, and edits or deletes its sets and exercises or deletes the whole session. "Last time", prefill and the volume baseline reflect the change immediately.
**Plans:** 11/11 plans complete

Plans:
**Wave 1**
- [x] 04-01-PLAN.md — Saved workouts: create/update/delete/save-as commands, saved list on Train, full-screen editor for new and existing workouts, routes (W1)
- [x] 04-02-PLAN.md — Update at Finish: pure diff/apply by slotId, per-change switches all off, applied in the finish transaction (W1)
- [x] 04-03-PLAN.md — History data path: seven edit commands with loggedAt/endedAt/renumber/no-empty-session invariants, figures adapter over Phase 3 math (W1)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 04-04-PLAN.md — Last-session card on Train with SessionStats; Phase 1 Train placeholder removed (W2)
- [x] 04-05-PLAN.md — One-tap Start from a saved workout, saved-row last date and volume, export/import round trip (W2)
- [x] 04-06-PLAN.md — In-session reorder: Reorder exercises sheet with Move up/down (W2)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 04-07-PLAN.md — History detail: route, set rows, Edit-set sheet (edit, add, delete), Delete session, Back fallback (W3)
- [x] 04-08-PLAN.md — Editor completion: move/remove rows, In workout search mode, unsaved-changes guard, Delete workout (W3)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 04-09-PLAN.md — History list: Workouts tab Saved/History segments, 30-row paging, nav highlight (W4)
- [x] 04-10-PLAN.md — Past-session structure: rename label, change/delete exercise, save session as workout (W4)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 04-11-PLAN.md — Phase e2e (workouts and history specs on E2E_PORT, 360px backstops) and the 04-MANUAL-TESTS.md phone checklist (W5)
**UI hint**: yes

### Phase 5: Stats & Attendance
**Goal**: User sees neutral, technical stats derived from logged sets (weekly volume, e1RM per lift, hard sets and volume per muscle group, average RIR, attendance against a weekly target) and a per-exercise history
**Mode:** mvp
**Depends on**: Phase 4
**Requirements**: STAT-01, STAT-02, STAT-03, STAT-04, STAT-05, STAT-06, STAT-07, STAT-08, HIST-03
**Success Criteria** (what must be TRUE):
  1. User sees weekly volume over 4w / 12w / 6m / 1y, with this week's change against the range average (the partial current week is left out of the average), and weekly volume per muscle group.
  2. User sees e1RM per lift (Epley on reps + RIR; reps + RIR = 1 gives the weight itself; sets above 10 effective reps and warm-ups excluded) with best set, change and trend, and can open a per-exercise history with every past set, best sets and the e1RM trend.
  3. User sees hard sets per week per muscle group and average RIR per session as a trend, and changing the hard-set RIR threshold (default 3) updates the hard-set counts.
  4. User sees average sessions per week, weeks at target, longest gap (including the current open gap), a 12-week training-day calendar, and the current week against a weekly session target they can configure. Every finished session counts toward the target.
  5. Weeks follow the local date frozen at session start (correct across midnight, DST changes and ISO week 53), weeks without sessions show as zero, and editing or deleting a past session updates every stat.
**Plans:** 10/10 plans complete

Plans:
**Wave 1**
- [x] 05-01-PLAN.md — Stats tracer: week algebra, read-only loader, live hook, screen states, Weekly volume headline and change vs the range average, full Stats copy (W1)
- [x] 05-02-PLAN.md — Stats settings: weekly session target and hard-set RIR threshold readers, clamped commands, stepper sheets, Settings 'Stats' section (W1)
- [x] 05-03-PLAN.md — Exercise history tracer: #/exercises/:exerciseId route, loader, every past session and set, paging and states, muscle-group lookup (W1)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 05-04-PLAN.md — Range chips and view store, useToday rollover, calendar matrix (DST, W53, midnight, three time zones), loader tests, 'No stats yet.' (W2)
- [x] 05-05-PLAN.md — Weekly volume bars with the scrubbable week selector and accessible data table (W2)
- [x] 05-06-PLAN.md — Exercise page e1RM trend and Best sets on Phase 3's e1RM functions, line chart (W2)
- [x] 05-07-PLAN.md — 'Exercise history' in the History detail exercise menu and the Back fallback for /exercises (W2)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 05-08-PLAN.md — Estimated 1RM card (per-lift rows, sparklines, links) and Average RIR per session card (W3)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 05-09-PLAN.md — Per muscle group card (hard sets / volume, threshold button) and Attendance card (figures, 12-week calendar, target button) (W4)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 05-10-PLAN.md — Phase e2e (stats and exercise-history specs on E2E_PORT, 360px backstops) and the 05-MANUAL-TESTS.md phone checklist (W5)
**UI hint**: yes

### Phase 6: Workout Recap
**Goal**: When the user finishes a workout they see a recap of that session, and opening a past session from History shows the same recap
**Depends on**: Phase 5
**Requirements**: TBD
**Success Criteria** (what must be TRUE):
  1. Finishing a workout opens a recap of that session instead of dropping straight back to Start.
  2. Selecting a session in History shows the same recap component, built from the same data.
  3. The recap is neutral and technical (no motivational copy).
**Plans:** 9/9 plans complete

Plans:
**Wave 1**
- [x] 06-01-PLAN.md — Wave 1: History opens the read-only recap (figures, exercises, set rows, history links); editing behind "Edit session"; recap copy catalog

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 06-02-PLAN.md — Wave 2: Finish lands on the just-finished recap; Done, back arrow and Android Back go to Train; discard unchanged
- [x] 06-03-PLAN.md — Wave 2: Session comparison line as of that session
- [x] 06-05-PLAN.md — Wave 2: Hard sets per muscle group card (shared Phase 5 bar row)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 06-04-PLAN.md — Wave 3: Exercise figures against the as-of exercise baseline

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 06-07-PLAN.md — Wave 4: Record tags as of the session (Best e1RM, Heaviest set)
- [x] 06-08-PLAN.md — Wave 4: Average RIR row with the baseline's value, bodyweight note

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 06-06-PLAN.md — Wave 5: Playwright recap spec with 360px backstops, existing specs migrated

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 06-09-PLAN.md — Wave 6: Full unit and e2e gate, README screenshots, phone checklist
**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Installable Shell & Data Safety | 15/15 | Complete    | 2026-12-09 |
| 2. Improvised Workout Logging | 12/12 | Complete    | 2026-12-09 |
| 3. Volume to Beat & Rest Timer | 11/11 | Complete    | 2026-12-09 |
| 4. Saved Workouts & History | 11/11 | Complete    | 2026-12-09 |
| 5. Stats & Attendance | 10/10 | Complete    | 2026-12-09 |
| 6. Workout Recap | 9/9 | Complete    | 2026-12-09 |

## Backlog

Ideas we may build eventually. Not scheduled, not numbered, and not part of the current milestone.

- **Set prescriptions in saved workouts** (parked 2026-12-07): a saved workout prescribes, per exercise, the number of sets and reps per set, plus a load per set: either a static weight (e.g. Squat 3x10 @ 100 kg) or a percentage of the exercise's 1RM (e.g. 70% / 80% / 90%). The 1RM comes from the tracked e1RM, or from a manually entered value when there is no history. Starting from such a workout prefills the wheels with the prescribed reps and resolved weight. Open questions when picked up: which e1RM counts as the 1RM, where a manual 1RM lives, rounding of %-based weights, editor UX, prefill precedence, Finish-update and workouts-file (v2) support. Note: PROJECT.md lists programmed target sets as out of scope for v1, so this needs that decision revisited.
