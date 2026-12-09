# Phase 3: Volume to Beat & Rest Timer - Context

**Gathered:** 2026-12-05
**Status:** Ready for planning
**Mode:** Smart discuss in an unattended overnight run. The user was asleep and had asked for the build to go ahead "using your own assumptions", so Claude made every call. Hard-to-reverse choices took the recommended answer and carry a Reversibility note. Product choices are under Claude's Discretion for the user to review in the morning.

<domain>
## Phase Boundary

The live session screen shows what to beat and keeps time between sets.

- **Session volume card.** It sits in the slot Phase 2 reserved above the exercise cards and is always visible. It compares the session's working volume with the last finished session of the same label: kg remaining ("1,430 to go"), a marker at last session's total, and a clear no-baseline state for the first session of a label.
- **Exercise cards.** Each card shows last time's sets (kg × reps · RIR, with date) beside this session's sets, this exercise's volume against last time, and its top-set e1RM against last time. Warm-up sets count toward none of these.
- **Bodyweight.** The user can mark an exercise as bodyweight and records their bodyweight occasionally. A bodyweight set counts as (bodyweight on or before the session date + added load) × reps in every volume figure.
- **Rest timer.** Logging a set starts a rest timer that shows the right remaining time after the app is backgrounded, killed or reopened. On Android, a native notification vibrates when rest ends, also with the screen locked.
- **Keep-awake.** The screen stays on during an active session unless a setting turns this off.

Requirements: SESS-05, SESS-11, LOG-04, LOG-05, LOG-06, EXER-04.

Storage stays on Dexie schema version(1) and export formatVersion 1. Everything Phase 3 needs already exists: `sets.kind`, `exercises.loadType`, the `bodyweights` table, the `settings` key/value table and the device-local `meta` table.

Not in this phase:
- Saved workouts, starting from a saved workout, and the Train screen's last-session summary and saved-workout last volume (SESS-03, SESS-04, TMPL-01..03, Phase 4).
- In-session reorder (SESS-09, Phase 4).
- History browse and edit (HIST-01/02, Phase 4).
- Weekly stats, e1RM per lift and trends, hard sets, attendance and per-exercise history (STAT-01..08, HIST-03, Phase 5).
- Assisted exercises (EXER-05, v2) and the bodyweight trend chart (STAT-09, v2).
- Tap-to-type, undo or edit of a logged set, per-exercise weight step and notes (LOG-07..10, v2).
- Any progression suggestion or target (out of scope).

</domain>

<decisions>
## Implementation Decisions

### Native rest alert and permissions (LOG-05, LOG-06)
- The rest-end alert on Android uses @capacitor/local-notifications 9.0.0, the first-party Ionic plugin, pinned exactly. The 01-11 spike already exercised schedule with allowWhileIdle, requestPermissions, checkExactNotificationSetting and changeExactNotificationSetting on the user's phone. It is installed only after a blocking-human legitimacy checkpoint — **Reversibility:** costly — a native plugin ships inside the signed APK and the Gradle project; replacing it means new native code or another package, a cap sync, a new APK and a new locked-screen test on the phone.
- The Android manifest declares POST_NOTIFICATIONS (a runtime permission, asked in context; see Claude's Discretion) and both exact-alarm permissions, as research recommends for a sideloaded APK (ARCHITECTURE.md Rest Timer, PITFALLS.md Pitfall 6). USE_EXACT_ALARM is granted at install on Android 13 and later and cannot be revoked by the user; Google Play's restriction does not apply to a sideloaded APK, and the rest alert is a user-facing timer. SCHEDULE_EXACT_ALARM is limited to Android 12/12L (maxSdkVersion 32); research confirms the final manifest form, including what the plugin's own manifest merges in. If the phone still reports exact alarms as unavailable, alerts are scheduled anyway and the app offers the spike-proven changeExactNotificationSetting route — **Reversibility:** costly — the permissions are part of the signed APK manifest, so changing them needs a new release and a device re-test. SCHEDULE_EXACT_ALARM alone would add a grant step for the user: the official Android docs say it is not pre-granted to fresh installs of apps targeting API 33 and later. Inexact alarms may arrive up to an hour late on Android 12 and later.
- Cancel rules (from the roadmap spike, not a preference): logging the next set before rest ends cancels the pending alert and schedules the new one. Skip, Finish and Discard cancel it. A delivered rest notification is removed when the next set is logged or the session ends.

### Keep-awake (SESS-11)
- Keep-awake on Android uses @capacitor-community/keep-awake 8.0.1, pinned exactly (peer @capacitor/core >=8). In the 01-11 spike it built on Capacitor 9 and kept the user's phone screen on for 82 s against a 60 s timeout. It is installed behind the same blocking-human checkpoint. The PWA uses the Screen Wake Lock API, which also serves as the Android fallback until the plugin is installed. MDN's compatibility data lists Android WebView support from version 84, carried over from Chrome Android rather than listed separately, and it was never tested in the Capacitor WebView (the phone runs WebView 157) — **Reversibility:** costly — a community native plugin ships in the APK; dropping or replacing it means a new APK, a cap sync and another long-session test on the phone (no user data is affected).

### Volume and e1RM semantics (SESS-05, LOG-04)
- The volume baseline is the newest finished session (by startedAt, through the [labelKey+startedAt] index) with the same labelKey that has at least one non-warm-up set. The active session never counts. A label with no such session shows the no-baseline state. The warm-up-only rule refines "last finished session" for a case that would otherwise give a zero baseline — **Reversibility:** costly — Phase 4 reuses the same rule for the start screen's last volume and for history totals, so changing it later shifts historical comparisons in several places.
- Per-exercise "last time" is the newest finished session that contains the exercise, under any label. This is the same source as the LOG-02 prefill (02-06 lastTimeSets). It matches the user's note ("what I did the last time I did it") and research FEATURES.md, which treats "last time" and "last Push" as two separate baselines — **Reversibility:** costly — the LAST column, the card's volume and e1RM comparisons, the collapsed-card summary and the wheel prefill all depend on it; a second source would make the LAST column disagree with the prefill.
- Volume is the sum of load × reps over non-warm-up sets (normal and drop), computed in centikg. Load is the recorded kg for external exercises, and bodyweight plus the recorded added kg for bodyweight exercises. The session figure sums every exercise in the session; the card figure covers one exercise — **Reversibility:** costly — one shared function feeds the live card and bar now, and the start screen, history and weekly stats later; changing the formula rewrites every historical volume figure.
- e1RM is Epley on effective reps (reps + RIR), as STAT-02 defines it: reps + RIR = 1 gives the load itself, and warm-ups and sets above 10 effective reps are excluded. The load is the effective load, so bodyweight exercises use bodyweight plus added load. "Top-set e1RM" is the highest e1RM among the eligible sets of that exercise in the session. This reproduces the prototype: 82.5 × 8 · RIR 1 gives 107.3, against 106.7 for 80 × 8 · RIR 2 — **Reversibility:** costly — Phase 5's e1RM per lift, its trend and the per-exercise history reuse this function; changing the load basis for bodyweight lifts or the top-set rule rewrites their whole e1RM history.
- Carried forward from earlier phases, not decided again here: a warm-up set is `sets.kind = 'warmup'` (schema v1, written by Phase 2 LOG-03); a dumbbell set records one dumbbell's weight and volume uses the value as recorded (Phase 2; the user still has to confirm this in 02-MANUAL-TESTS.md); an exercise appears at most once per session (Phase 2 Open Question 2).

### Bodyweight (EXER-04)
- Load type stays a property of the exercise (`exercises.loadType`, schema v1), applied when figures are read to every set of that exercise, past and future. Marking or unmarking an exercise as bodyweight recomputes all its volume and e1RM figures, and no per-set copy of the load type is stored. Correcting a wrong load type therefore also corrects history — **Reversibility:** one-way — the load type in force when each set was logged is never recorded. A later per-set model could only fill in past sets from the load type current at that point, and it would need a Dexie version(2) field on sets plus export formatVersion 2 with an importer migration.
- A session uses the latest bodyweight entry whose local date is on or before the session's localDate, so an entry saved during the session applies to it. Sessions older than the first entry use the earliest entry. With no entries at all, the bodyweight part counts as 0, and the bodyweight exercise's card says "Bodyweight not set" with an Enter shortcut instead of hiding it (research Pitfall 12: never a silent 0) — **Reversibility:** costly — this rule defines every bodyweight volume and e1RM figure on the live screen, in history and in stats; changing it later silently changes past numbers.

### Decided autonomously
- [Native rest alert] Q: "How does app code call the native notification and keep-awake plugins before they are installed?" → Selected: "Adapters in src/platform call registerPlugin('LocalNotifications') and registerPlugin('KeepAwake') with local TypeScript types and no npm import, swallow every rejection (UNIMPLEMENTED before the install) and include a web path, the same pattern as src/platform/haptics.ts (02-01)" — the adapters are the only call sites, so swapping the implementation touches two files.
- [Native rest alert] Q: "Where does the package install happen?" → Selected: "In one final non-autonomous plan, as in 02-12: a blocking-human legitimacy checkpoint for @capacitor/local-notifications 9.0.0 and @capacitor-community/keep-awake 8.0.1, exact pins, the manifest permissions and npx cap sync android; every other plan runs and is tested without it" — this only sets plan order; nothing in the app depends on when the install lands.
- [Native rest alert] Q: "Which schedule options does the rest alert use?" → Selected: "Schedule at endsAt with allowWhileIdle: true (01-11 spike: about 7 ms late with it, 14 s late without)" — one option in one adapter.
- [Native rest alert] Q: "How is the pending alert identified?" → Selected: "One fixed notification id for the rest alert; every schedule cancels that id first, so at most one alert is ever pending" — an adapter constant.
- [Native rest alert] Q: "How do Android channel settings stay changeable, given that a channel's importance, sound and vibration are fixed once it is created?" → Selected: "A versioned channel id (for example rest-timer-v1), created before the first schedule; a later change creates the next id and deletes the old channel" — the version suffix makes a change to a fixed channel a one-line edit.
- [Native rest alert] Q: "What vibrates at rest end when no native alert could be scheduled (permission denied, plugin missing, PWA)?" → Selected: "The in-app end state vibrates once through the haptics port (navigator.vibrate on web, the Haptics plugin on Android); when a native alert is scheduled, the app adds no vibration of its own" — adapter logic only.
- [Native rest alert] Q: "How does the web (PWA) adapter alert?" → Selected: "A timeout set to endsAt: if the page is visible, it vibrates; if the page is hidden and Notification permission is already granted, it shows a notification through the service worker registration; best effort only, with no background guarantee (LOG-06 is Android only)" — contained in the web adapter.
- [Native rest alert] Q: "When are notification permission and exact-alarm state read?" → Selected: "At start and on every App resume (appStateChange), so the rest-bar offer and Settings reflect changes made in Android settings" — one listener in one hook.
- [Native rest alert] Q: "What happens if the app was force-stopped or the phone rebooted during a rest?" → Selected: "On boot and resume, a running timer whose endsAt is still in the future is scheduled again (cancel, then schedule the same id); a past endsAt shows as overtime without a new alert" — rescheduling is idempotent and lives in the timer service.
- [Rest timer] Q: "How is the remaining time computed?" → Selected: "Store endsAt (epoch ms) and compute remaining = endsAt minus Date.now() on a once-a-second repaint aligned to endsAt, and again immediately on visibilitychange and App resume; never a decrementing setInterval counter (CLAUDE.md, research Anti-Pattern 2)" — the repaint mechanism is local to one hook.
- [Rest timer] Q: "When exactly does a rest start?" → Selected: "endsAt = the logged set's loggedAt + restSeconds, written right after logSet succeeds, so a kill or reopen rebuilds the same countdown" — computed from stored values.
- [Rest timer] Q: "Where is the running timer stored?" → Selected: "A device-local meta row 'restTimer' (sessionId, setId, startedAt, endsAt): only a MetaKey union addition, no Dexie version bump, never exported, untouched by import; cleared on Skip, Finish and Discard" — temporary state outside the export format.
- [Settings] Q: "Where are the new preferences stored?" → Selected: "Settings keys keepAwake (boolean, default true) and restSeconds (seconds, default 120, the key Phase 1 tests already use), exported through the free-form settings record with no formatVersion change; a missing key means the default" — settings is a key/value record, so renaming a key later needs only a read fallback.
- [Volume and e1RM] Q: "Where does the math live and how is it rounded?" → Selected: "Pure functions in src/domain (volume, e1RM, top set, baseline pick, bodyweight resolution) on centikg integers with table-driven tests, reused by Phases 4 and 5; rounding happens only at display: volume to whole kg, the remainder rounded up so a positive remainder never reads '0 to go', the surplus rounded down, e1RM to one decimal" — pure, tested functions are cheap to change.
- [Volume and e1RM] Q: "Are totals stored or computed?" → Selected: "Computed on every read through live queries over sets; no totals are cached in the database, so Phase 4 history edits show at once (research Anti-Pattern 3)" — nothing persisted to migrate.
- [Volume and e1RM] Q: "What if the session label changes mid-session?" → Selected: "The baseline follows the session's current labelKey through the live query" — the only consistent option, computed when read.
- [Bodyweight] Q: "How is a bodyweight entry's date compared with the session date?" → Selected: "The local date of measuredAt, computed in the timezone frozen at session start (Intl) and compared with session.localDate; no new field on bodyweight rows" — computed, not stored.
- [Bodyweight] Q: "How is the 'assisted' load type handled?" → Selected: "Treated like external until EXER-05 (v2); no UI creates it (Phase 2)" — applied when figures are read.
- [Keep-awake] Q: "How is keep-awake acquired and released?" → Selected: "One keepAwake port: on web it acquires navigator.wakeLock.request('screen') and acquires it again on visibilitychange; on Android it calls the native plugin and falls back to navigator.wakeLock while the plugin is missing; it is released on Finish, Discard, app background and when the setting is turned off" — one module behind a port.
- [Copy] Q: "Where do the new strings live, including the notification text passed to native code?" → Selected: "In src/ui/copy modules checked by the copy guard (no '!', emoji or banned terms), notification title and body included" — moving strings is cheap.
- [Backup] Q: "Which backup triggers do the new edits use?" → Selected: "Bodyweight entries and the new settings call requestBackup('settings-change'); a load-type change calls requestBackup('history-edit') because it rewrites past volume; logging sets still triggers nothing (Phase 1 D-03)" — existing reasons, one call each.
- [Testing] Q: "How is the phase tested?" → Selected: "Vitest table tests for the pure math, including the prototype's numbers; the timer state machine with fake timers and fake notification and keep-awake ports; component tests for the volume card, card lines and rest bar; a Playwright e2e on E2E_PORT for the bar and timer in the browser; and a device checklist (locked-screen alert, back-to-back rests unplugged, permission denied, exact alarm, keep-awake over a full session)" — choice of tests only.

### Claude's Discretion
All items below were chosen by Claude while the user was asleep during this overnight run. Each is open for the user to review in the morning.
- [Rest timer] Q: Default rest and how to adjust it? → Chose: one global rest time in Settings, default 2:00 (0:30 to 5:00 in 15-second steps), adjusted per rest with −30 s and +30 s on the running timer, plus Skip (user asleep, overnight autonomous run; alternatives: a 1:30 or 3:00 default; ±15 s buttons as FEATURES.md suggests; remembering the last rest used for each exercise, deferred).
- [Rest timer] Q: Where does the timer live and what does it show after zero? → Chose: a rest bar pinned to the bottom of /session, outside the scroller and above the bottom inset, in the thumb zone, with the 'Log set N' button sitting above it. It appears when a set is logged and shows 'Rest' with an m:ss countdown, −30 s, +30 s and Skip. At zero it counts up the time past rest (+0:42) until the next set or Skip, and hides 10 minutes after rest ended. Only /session shows it (user asleep, overnight autonomous run; alternatives: the countdown in the header meta line with controls in a small sheet; a row inside the expanded card above 'Log set N'; hiding the bar at zero instead of counting up).
- [Rest timer] Q: Which sets start the timer and what stops it? → Chose: every logged set (normal, warm-up or drop) starts a rest of the same length and replaces any running one. The timer belongs to the session, so removing an exercise does not stop it. Only a new set, Skip, the ±30 s buttons, Finish or Discard change it (user asleep, overnight autonomous run; alternatives: no timer after warm-up sets; a shorter fixed warm-up rest as FEATURES.md suggests; stopping the timer when the exercise that started it is removed).
- [Native rest alert] Q: When and how is notification permission requested? → Chose: the first time a rest timer runs while permission has not yet been granted or denied (Android 13 and later, or a browser with the Notification API), the rest bar shows a one-line offer that does not block anything: a Turn on button, which opens the system dialog, and a dismiss control. Nothing is asked at app start, at session start or while logging, and a dismissed offer does not come back; Settings keeps the control (user asleep, overnight autonomous run; alternatives: the system dialog right after the first logged set; asking at the first session start; Settings only).
- [Native rest alert] Q: What happens when notifications are denied? → Chose: the timer keeps working in the app (countdown, time past rest, one vibration at the end while the app is open), with no repeated prompts. Settings shows a neutral rest-alert status and an action that asks again while Android still allows it; after that it says that notifications for Training are turned on in Android settings (user asleep, overnight autonomous run; alternatives: offering again at every session start; no status in Settings).
- [Native rest alert] Q: What if exact alarms are reported unavailable? → Chose: alerts are still scheduled (inexact, with allowWhileIdle). The one-time rest-bar offer and Settings say neutrally that rest alerts may arrive late, with a button that opens Android's alarm setting (changeExactNotificationSetting) (user asleep, overnight autonomous run; alternatives: no alert until exact alarms are allowed; Settings only).
- [Native rest alert] Q: How does the rest-end notification look and sound? → Chose: a heads-up notification on a 'Rest timer' channel that vibrates without sound; the user can add a sound to that channel in Android settings. It does not bypass Do Not Disturb. The title is 'Rest over', the body names the exercise of the last logged set, and a tap opens the live session. It is the only alert, also while the app is open, so a banner can appear over the live screen while the bar silently switches to counting up. The PWA plays no beep (user asleep, overnight autonomous run; alternatives: a channel with the default notification sound; cancelling the alert while the app is in the foreground and vibrating in-app instead, then rescheduling when the app goes to the background, as PITFALLS.md suggests; a short beep).
- [Keep-awake] Q: When is the screen kept on, what is the default, and where is it turned off? → Chose: on by default, active whenever a session is active and the app is in the foreground (any screen), and released on Finish, Discard and background. Settings gets 'Keep screen on during a session', and the session overflow menu has the same toggle, because Settings cannot be reached from /session (user asleep, overnight autonomous run; alternatives: only while /session is shown; off by default; a toggle in Settings only).
- [Bodyweight] Q: Where is an exercise marked as bodyweight, and how do its sets read? → Chose: from its card in the live session, in both directions (the exact control is for the Phase 3 UI-SPEC); the Load type segment in the Create-exercise sheet stays. The kg wheel keeps meaning added load (Phase 2), and the KG cells, LAST cells and Log summary read 'BW' or 'BW+10' (user asleep, overnight autonomous run; alternatives: a load-type toggle in the Log-set sheet; a separate exercise settings screen, which does not exist before Phase 5).
- [Bodyweight] Q: How is bodyweight entered? → Chose: a Bodyweight section in Settings showing the latest value and date, a numeric field (0.1 kg precision, 30 to 300 kg, prefilled with the latest value) and recent entries with delete. The expanded card of a bodyweight exercise also has a shortcut and always shows the bodyweight in use ('Bodyweight 82.4 kg · 3 Dec', or 'Bodyweight not set' with Enter). Entries are dated now, a second entry on the same local day replaces the first, and there are no reminders (user asleep, overnight autonomous run; alternatives: a wheel picker; a prompt at every session start; entry on the Train screen; keeping every same-day entry).
- [Live screen] Q: What does a missing baseline look like? → Chose: the session volume card shows the current total with 'No earlier {label} session to compare.' and no bar or marker. An exercise never done before shows 'No earlier sets for this exercise.' with no LAST values or mini bar (user asleep, overnight autonomous run; alternatives: hiding the volume card until a baseline exists; drawing the bar against zero).
- [Live screen] Q: What does the bar show at or above last time? → Chose: below the baseline it shows '{n} to go'. At or above it, it shows the surplus as '+{n}' ('+0' when equal), with no colour change, animation or praise. Last session's marker sits at about 87% of the track, as in the prototype, and the scale grows once the current total passes the end of the track (user asleep, overnight autonomous run; alternatives: '{n} over' or 'Matched' wording; a fixed scale with the fill capped at the marker).
- [Live screen] Q: What does an exercise card show? → Chose: the prototype layout. The expanded card adds a volume line ('1,300 / 2,305 kg', '1,005 to go') with a thin bar and marker, and 'Top set e1RM 107.3 / 106.7 kg +0.6'; a missing side reads '—', and the line is hidden when neither side has an eligible set. It also adds 'Last: Mon 30 Nov · 4 sets', counting working sets only, and a LAST column aligned by set number that includes last time's warm-ups, marked as warm-up. Pending rows (LAST value, dashes) cover last time's remaining sets, and the next row is marked. Collapsed cards add a one-line last-time summary and a '{done}/{last}' working-set count (user asleep, overnight autonomous run; alternatives: a compact card without the mini bar or pending rows; leaving warm-ups out of the LAST column; dropping the LAST column on narrow screens).

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/db/schema.ts` version(1) is shipped and never edited. It already has:
  - `sets.kind` ('normal', 'warmup', 'drop')
  - `exercises.loadType` ('external', 'bodyweight', 'assisted')
  - `bodyweights` {id, measuredAt, weightCentikg}, indexed by measuredAt
  - `sessions` with status, localDate, timezone and the `[labelKey+startedAt]` index
  - the `settings` key/value table
  - the device-local `meta` table. MetaKey is a TypeScript union, so adding a key needs no Dexie version bump; Phase 2 did this for 'bundledDatasetVersion'.
- `src/domain/backup/format.ts`: settings is `z.record(z.string(), z.json())`, so new settings keys need no formatVersion change. Every row schema is a strictObject, so any new row field would need formatVersion 2 and an importer migration. Phase 1 tests already use the settings key `restSeconds` (values 90 and 120).
- A user's load-type choice survives dataset updates and export/import. 02-05 seedExercises updates only name, nameKey, equipment, primaryMuscle and datasetVersion of bundled rows, so a changed `loadType` on a bundled exercise is kept. Exports include every exercise row, bundled ones too.
- Phase 2 is being built in parallel. These names come from its plans; check them against the merged code:
  - `src/db/prefillRepo.ts` `lastTimeSets(db, exerciseId, excludeSessionId)`: the newest finished session containing the exercise, sets sorted by index, warm-ups included. This is the per-exercise last-time source.
  - `src/domain/session/prefill.ts`.
  - `src/ui/session/SetRow.tsx` `SET_ROW_COLUMNS`, `SetRow`, `SetGridHeader`: the single column constant where the LAST column goes.
  - `src/ui/session/ExerciseCard.tsx`, with a reserved Phase 3 slot between the name row and the set grid.
  - `src/ui/screens/Session.tsx`, with a reserved non-scrolling slot between the header and the cards.
  - `src/app/commands/logSet.ts` and `src/ui/session/LogSetSheet.tsx`: the rest starts after a successful log.
  - `src/app/commands/finishSession.ts` and `discardSession.ts`.
  - `src/ui/session/SessionHeader.tsx`, with the overflow Menu that holds Discard session.
  - `src/ui/hooks/useNow.ts`.
  - `src/domain/units.ts` (formatKg, formatRir) and `src/domain/time.ts` (localDay, localDaysBetween).
  - `src/ui/copy/relative.ts`.
  - `src/platform/haptics.ts`: `registerPlugin('Haptics')` with rejections swallowed, the adapter pattern to copy.
  - `src/platform/backButton.ts`: sheets register their close handlers here.
  - `src/ui/components/icons.tsx` and `ConfirmDialog`.
  - `src/db/sessionRepo.ts` (loadActiveSessionView, SessionView, SessionCard).
  - `src/ui/session/ResumeGate.tsx`: boot resume, where the timer and keep-awake are restored.
- Phase 1:
  - `src/platform/backupFolder.ts` and the custom Java BackupFolder plugin with R8 keep rules. This is the pattern to follow if a small native method is needed, for example to open the app's notification settings.
  - `src/ui/screens/Settings.tsx`, whose sections are built from `SectionCard` and `SettingsRow`.
  - `src/app/backup/scheduler.ts` and its `requestBackup` reasons.
- `spikes/device-spike/www/spike.js` and `patch-manifest.mjs` (01-11) have calls that worked on the phone through registerPlugin:
  - LocalNotifications.schedule with allowWhileIdle, requestPermissions, checkExactNotificationSetting and changeExactNotificationSetting
  - KeepAwake keepAwake, allowSleep and isKeptAwake
  - manifest permissions POST_NOTIFICATIONS and SCHEDULE_EXACT_ALARM.

### Established Patterns
- Each command is one Dexie transaction. The UI reads through useLiveQuery with a default value. Computed figures are never stored (research Anti-Pattern 3).
- Platform ports live in src/platform, each with a web path and a Capacitor path. Native plugins are reached by name through registerPlugin, with no npm import. A new native package is installed only in a final non-autonomous plan, after a blocking-human legitimacy check (02-12).
- Units are integers (centi-kg, half-RIR) and are converted only at the UI boundary.
- Copy lives in src/ui/copy/*. The copy guard fails the build on '!', emoji and banned terms (rules.ts).
- UI uses Chakra components and style props only, tokens from src/ui/theme/system.ts and insets from src/ui/theme/insets.ts. It follows the Phase 2 UI-SPEC: 48px tap targets, its typography (13/16/20/34, weights 400/600) and its accent reservation list.

### Integration Points
- /session:
  - the volume card goes in Session.tsx's reserved slot
  - the per-exercise lines go in ExerciseCard's reserved slot
  - the LAST column comes through SET_ROW_COLUMNS
  - the rest bar sits at the bottom of the screen
  - a successful logSet starts the rest
  - Finish and Discard clear the rest, cancel the alert and release keep-awake
  - the session overflow menu gets the keep-screen-on toggle.
- Boot and resume (ResumeGate and the App resume listener) restore the running timer from meta, schedule a still-future alert again, acquire keep-awake again, and read permission and exact-alarm state again.
- Settings gets new sections: one for the session (keep screen on, rest time, rest-alert status) and one for bodyweight.
- Android project: the manifest permissions, `npx cap sync android` after the two installs, and R8 keep rules if the plugins need them.
- Later phases reuse the pure functions: Phase 4 for the start screen's last volume and history totals, Phase 5 for weekly volume, e1RM per lift and trends.

</code_context>

<specifics>
## Specific Ideas

- The user's notes (specs/notes/training-app.md, 2026-12-03):
  - "during a workout, I want to hit at least the same volume as last time, for the same session" and "Maybe a bar that fills up to match or surpass the previous session's volume."
  - "For each exercise, I want to see what I did the last time I did it", including the weight, the reps in reserve and the sets.
- Session card in the prototype (specs/design/live-workout.html):
  - "Volume vs last Push" with the last date "Mon 30 Nov".
  - Current "6,420" over "/ 7,850 kg" and "1,430 to go".
  - A 14px track with a lime fill, a 2px light marker, and axis labels "0" and "last: 7,850".
  - Measured geometry: the fill is at 72% and the marker at 88% for 6,420 of 7,850, so the full scale of the track is about the last total ÷ 0.88. The exercise bar does the same (1,300 of 2,305: fill 49%, marker 87%).
- Exercise card in the prototype:
  - "1,300 / 2,305 kg" and "1,005 to go" with an 8px bar.
  - "Top set e1RM 107.3 / 106.7 kg +0.6" and "Last: Mon 30 Nov · 4 sets".
  - Grid columns SET, LAST, KG, REPS, RIR, with LAST cells such as "80×8 · 2".
  - Pending rows (LAST value, dashes) and a marked next row.
  - Collapsed cards read "Last: 3 × 10 @ 30 kg · RIR 1" and "0/3".
- The prototype's numbers check out with the chosen rules. Last time was 80×8·2, 80×8·1, 80×7·0.5 and 77.5×6·0, which gives a best e1RM of 106.7 (80 × (1 + 10/30)). This time, 80×8·2 and 82.5×8·1 give 107.3 (82.5 × 1.3), a delta of +0.6. These are the fixtures for the math tests.
- Number display: volume in whole kg with a comma thousands separator (6,420), e1RM with one decimal, and dates such as "Mon 30 Nov", with the year added when it is not the current year.
- The wording "last time" (per exercise) and "last {label}" (session) keeps the two baselines apart (research FEATURES.md).
- The prototype has no rest timer, bodyweight UI or keep-awake control, so the Phase 3 UI-SPEC designs them within Phase 2's tokens. It also has to:
  - fit the prototype's lime bar fills and lime "+0.6" into the Phase 2 accent reservation list
  - check the LAST column again at 360px width, where BW+12.5 cells are the widest case.
- Nothing is celebratory (PLAT-04). Passing the marker changes only numbers: no colour flash, no confetti, no "record" or praise wording. Notification copy follows the same rules. "To go" is a plain difference from last time, never a prescription or target.
- Device facts from the 01-11 spike:
  - OnePlus 7 Pro, Android 17 / API 37, WebView 157.
  - With SCHEDULE_EXACT_ALARM, the exact-alarm setting starts denied on a fresh install.
  - The allowWhileIdle alert arrived about 7 ms late, and 14 s late without allowWhileIdle. Waits were 1 to 2 minutes, with the phone charging and no deep Doze.
  - Keep-awake held the screen on for 82 s.
- Device checks the plan must include, because a browser cannot prove them:
  - the alert with the screen off over several back-to-back 2-minute rests, unplugged, with the screen off for more than 10 minutes (Capacitor docs warn that allowWhileIdle alerts can fire only once per 9 minutes per app under Doze)
  - the denied and permanently denied permission paths
  - USE_EXACT_ALARM reported as granted by checkExactNotificationSetting
  - keep-awake over a full session and after backgrounding and returning
  - battery saver on.
- References for research, the UI-SPEC and planning:
  - ROADMAP §Phase 3 and REQUIREMENTS (SESS-05, SESS-11, LOG-04..06, EXER-04, and STAT-02 for the e1RM rule)
  - 02-CONTEXT.md and 02-UI-SPEC.md (Phase 3 reserved slots, tokens, copy rules)
  - specs/design/live-workout.html and log-a-set.html
  - .planning/research/ARCHITECTURE.md (Rest Timer), FEATURES.md (rest timer behaviour, volume, e1RM) and PITFALLS.md (Pitfalls 6, 7, 10 and 12)
  - 01-11-SUMMARY.md and spikes/device-spike/README.md
  - Android's "Schedule alarms" guide (developer.android.com/develop/background-work/services/alarms/schedule) and the Capacitor Local Notifications API page (capacitorjs.com/docs/apis/local-notifications).

</specifics>

<deferred>
## Deferred Ideas

- Per-exercise rest durations, for example remembering the last rest used for each exercise. Research SUMMARY already lists a per-exercise rest default as deferred.
- A separate, shorter rest after warm-up sets, or no timer after warm-ups (FEATURES.md suggestion).
- An ongoing lock-screen notification with a live countdown, as a foreground service; research calls this the heavy fallback.
- The rest countdown on Train's Active session card.
- An in-app choice of alert sound (the user can already set the channel's sound in Android settings).
- A "comparable volume" caption next to the session total, for example "4 of 6 exercises shared" (PITFALLS.md Pitfall 12).
- A bodyweight trend chart (STAT-09, v2) and editing past bodyweight entries beyond deleting them.
- Assisted exercises and their volume (EXER-05, v2).
- The last-session summary on Train and the saved-workout last volume (SESS-04, Phase 4).
- e1RM per lift, its trend and the per-exercise history (STAT-02, HIST-03, Phase 5).

</deferred>

---

*Phase: 03-volume-to-beat-rest-timer*
*Context gathered: 2026-12-05 (smart discuss, overnight autonomous run)*
