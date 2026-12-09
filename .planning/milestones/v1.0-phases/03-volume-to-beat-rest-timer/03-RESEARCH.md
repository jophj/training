# Phase 3: Volume to Beat & Rest Timer - Research

**Researched:** 2026-12-05
**Domain:** Local-first PWA/Capacitor 9 workout logger: pure volume/e1RM math over Dexie, a persisted-timestamp rest timer, native Android alert (local notifications, exact alarms, Doze) and keep-awake behind ports
**Confidence:** MEDIUM-HIGH (plugin behaviour read from the real 9.0.0 / 8.0.1 package sources; device-only behaviour is flagged and routed to the device checklist)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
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

### Deferred Ideas (OUT OF SCOPE)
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
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SESS-05 | Volume bar vs last finished same-label session, kg remaining, marker, no-baseline state | Baseline query over `[labelKey+startedAt]` (Pattern 2), pure volume + rounding + bar-scale functions (Pattern 1, Code Examples), live-query split (Pitfall 11) |
| SESS-11 | Screen awake during an active session, setting to turn off | `KeepAwakePort` (Pattern 5): native `FLAG_KEEP_SCREEN_ON` via keep-awake 8.0.1 (no permission, no web impl without npm import), Screen Wake Lock fallback for web, `SessionRuntime` mount point (Pattern 7) |
| LOG-04 | Card shows last time's sets, exercise volume and top-set e1RM vs last time | `lastTime` source = newest finished session containing the exercise (`prefillRepo.lastTimeSets` is a Phase 2 plan name, see Phase 2 Name Audit), e1RM functions (Pattern 1), SET_ROW_COLUMNS LAST column |
| LOG-05 | Rest timer starts after a set, correct after background/reopen | `endsAt` in device-local `meta` row, derived remaining time, second-aligned `setTimeout` repaint, resume re-derivation (Pattern 3) |
| LOG-06 | Android notification + vibration at rest end with the screen locked | `RestAlertsPort` Android adapter (Pattern 4) with plan-critical plugin findings F1-F9 (manifest permissions, exact-alarm prompt trap, channel immutability, Doze limit) |
| EXER-04 | Mark exercise bodyweight, enter bodyweight; set volume = (bodyweight on or before session date + added) x reps | `effectiveLoadCentikg`, `bodyweightOnOrBefore` with the session's frozen time zone (Pattern 1, Pitfall 8), `saveBodyweight`/`deleteBodyweight` commands, `Exercise menu` load-type toggle |
</phase_requirements>

## Summary

Phase 3 adds almost no new technology. The math (volume, Epley e1RM with effective reps, top set, baseline pick, bodyweight resolution) is pure TypeScript on centikg integers and belongs in `src/domain`, reused by Phases 4 and 5. The comparison data comes from Dexie live queries over finished sessions through indexes that already exist in schema version(1). The rest timer is data, not a widget: one device-local `meta` row holds `endsAt`, the UI derives the remaining time, and an alert port keeps one native notification in step with that row. Two native plugins are needed only for the Android alert and keep-awake; both are reached through `registerPlugin` with local types, exactly like `src/platform/haptics.ts`, so every plan except the last runs and is tested without the install.

The decisive research result is that reading the real `@capacitor/local-notifications` 9.0.0 sources changes four things the CONTEXT assumed. (1) Its own manifest already merges `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED` and `WAKE_LOCK`, so the app manifest only needs to add `USE_EXACT_ALARM`. (2) `schedule()` with the default `isExactNotification: true` opens the system "Alarms & reminders" screen when exact alarms are not allowed, and it shows the system permission dialog when `POST_NOTIFICATIONS` is not granted, so a naive call mid-workout would hijack the screen on every logged set. The adapter must read both states first and pass `isExactNotification: false` when exact alarms are denied. (3) A `schedule.at` in the past fires immediately, so a rescheduling hook must guard `endsAt`. (4) The plugin's `createChannel` cannot pass a null sound, so a vibrate-only channel needs a silent raw resource (default channel sound is [ASSUMED]; verify on the phone through `listChannels`).

Device-only facts cannot be proven in a browser: Doze throttling (Android documents at most one `allowWhileIdle` alarm per nine minutes per app), `USE_EXACT_ALARM` reporting `granted` on the OnePlus 7 Pro / Android 17 phone, R8 behaviour of the two plugins in the minified release build (the 01-11 spike was a debug build), and whether `navigator.wakeLock` exists in the Android System WebView. Each is a named check in the device checklist and none blocks planning.

**Primary recommendation:** Build the pure math and settings/bodyweight/timer data layers first (fully testable in Vitest with fake ports), put every native call behind two adapters (`restAlerts`, `keepAwake`) that never import the npm packages and never call `schedule()` unless notification permission is `granted`, and leave the package install, manifest additions, silent-sound/icon resources and `cap sync` to the single final non-autonomous plan.

## Project Constraints (from CLAUDE.md)

Directives extracted from `./.claude/CLAUDE.md` and the global `~/.claude/CLAUDE.md` that bind this phase (treated as locked):

- Offline-first: must work fully offline; local-only data with export/import; no backend. Kg only; RIR only (never "RPE"); no motivational copy anywhere (PLAT-04, copy guard in `src/ui/copy/rules.ts`).
- One-handed, thumb-reachable, large touch targets (48px); logging a set takes seconds.
- UI is Chakra UI v3 components and style props only. No other component library, no hand-written CSS classes or CSS modules. Custom widgets (bars, markers) are built from Chakra primitives (`Box`, `chakra`) with theme tokens. Fonts self-hosted.
- Rest timer: never `setInterval` as the source of truth. Store `endsAt`, derive remaining time on each visible tick, optional local notification at `endsAt`.
- Do not register a service worker inside Capacitor; `registerType: 'prompt'` stays.
- Never change `androidScheme`, origin or `appId` (identity guard in `capacitor.config.test.ts`); `allowBackup="true"` stays (guarded by a test).
- Capacitor 9 pins; Biome (not ESLint) for lint/format; Zod for untrusted data; Node 24.
- Dexie schema `version(1)` is never edited; export `formatVersion` stays 1 (CONTEXT).
- Work goes through GSD commands; no `Co-Authored-By` or Claude attribution in commits (global).
- macOS: BSD `sed -i ''`; quote variables for zsh. Port 4410 is often taken by another project; port 4173 was in use on this machine at research time, so Phase 3 e2e uses `E2E_PORT=4174` (the Phase 2 pattern).
- Run rules for this run: no commits by the researcher, no package installs, no servers started.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Volume, e1RM, top set, bar scale, rounding | Browser / WebView client (pure `src/domain`) | — | Pure functions on integers; reused by Phases 4-5; no I/O |
| Baseline pick (last same-label session), last-time per exercise | Database / Storage (Dexie indexes) read through a repo | Client (live query hook) | Computed on read (Anti-Pattern 3); history edits in Phase 4 must show at once |
| Bodyweight entries and resolution | Database / Storage (`bodyweights` table) | Client (pure resolution fn) | Dated entries, never a stored per-session snapshot (CONTEXT) |
| Load type (bodyweight/external) | Database / Storage (`exercises.loadType`) | Client (card menu command) | Property of the exercise, applied at read time to past and future sets |
| Rest timer state (`endsAt`) | Database / Storage (device-local `meta` row) | Client (derives remaining time) | Survives kill/reopen; never exported |
| Rest-end alert with screen locked | Native Android (AlarmManager via local-notifications plugin) | Client schedules, cancels and reschedules | Only native code runs when the WebView is suspended; web has no equivalent |
| Notification permission, exact-alarm state | Native OS | Client (reads at start and on every resume, requests in context) | OS-owned state the user can change in Android settings |
| Keep screen awake | Native window flag (Android keep-awake plugin) | Web: Screen Wake Lock API | Native flag is deterministic; WebView support of the web API is not proven |
| In-app end-of-rest vibration | Client (haptics port) | — | Only when no native alert was scheduled |
| Settings (`keepAwake`, `restSeconds`) | Database / Storage (`settings` rows, exported) | Client (typed repo with validation) | Imports bring untyped JSON; validate on read |

## Standard Stack

### Core (already installed; no new libraries except the two native plugins)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| dexie | 4.4.7 | Compound-index range queries, `liveQuery` | Already the store; `[labelKey+startedAt]` and `[exerciseId+loggedAt]` exist in version(1) [VERIFIED: package.json:32, src/db/schema.ts:134-143] |
| dexie-react-hooks | 4.4.0 | `useLiveQuery` for baseline and settings | Existing pattern (`Session.tsx`) [VERIFIED: package.json:33] |
| @capacitor/core | 9.0.0 | `registerPlugin`, `Capacitor.isNativePlatform`, `isPluginAvailable` | Adapter pattern of `src/platform/haptics.ts` [VERIFIED: package.json:25] |
| @capacitor/app | 9.0.2 | `appStateChange` for resume re-reads | Already used by `src/platform/backButton.ts`; fires on web via `visibilitychange` [VERIFIED: package.json:24; node_modules/@capacitor/app dist/esm/definitions.d.ts] |
| @chakra-ui/react | 3.38.0 | Volume card, bars, rest bar, menus, Switch, NativeSelect, Drawer | Locked UI library; parts already checked in the UI-SPEC [VERIFIED: package.json:28] |
| zod | 4.6.7 | Existing import validation (settings is `z.record(z.string(), z.json())`) | Imported settings are untyped, so read-side validation is mandatory [VERIFIED: src/domain/backup/format.ts:104] |
| wouter | 3.13.0 | Notification tap navigates to `/session` | Existing hash router [VERIFIED: package.json:38] |

### New native packages (final non-autonomous plan only)

| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| @capacitor/local-notifications | 9.0.0 (exact pin) | Native scheduled rest-end notification, channel, permission, exact-alarm settings | First-party Ionic plugin; spike-proven on the phone (01-11); `peerDependencies: @capacitor/core >=9.0.0` [VERIFIED: tarball package.json; gsd package-legitimacy check] |
| @capacitor-community/keep-awake | 8.0.1 (exact pin) | `FLAG_KEEP_SCREEN_ON` on the activity window | Spike-proven on Capacitor 9 (82 s against a 60 s timeout); `peerDependencies: @capacitor/core >=8.0.0` [VERIFIED: tarball package.json; 01-11-SUMMARY.md] |

The app code never imports either npm package: the adapters call `registerPlugin('LocalNotifications')` and `registerPlugin('KeepAwake')` with local types. The `package.json` entries exist only so `npx cap sync android` includes the native modules. Importing the npm package as well would call `registerPlugin` twice and log "already registered".

### Supporting (test tooling already installed)

| Library | Version | Purpose |
|---------|---------|---------|
| vitest | 5.1.2 | Table tests for math; fake timers for the timer state machine [VERIFIED: package.json:58] |
| happy-dom | 21.0.4 | Component tests (`// @vitest-environment happy-dom` per file; default environment is node) [VERIFIED: package.json:54; vite.config.ts test block] |
| fake-indexeddb | 6.2.8 | Dexie in Vitest (`setupFiles: ['fake-indexeddb/auto']`) [VERIFIED: package.json:53] |
| @playwright/test | 1.65.2 | e2e on `E2E_PORT`, 360px and 390px viewports [VERIFIED: package.json:45] |

`@vitest/browser-playwright` is NOT installed [VERIFIED: package.json devDependencies]. The UI-SPEC backstops that say "browser-mode test" must be written as Playwright e2e specs (set the viewport to 360x740 with `page.setViewportSize`), not as Vitest browser mode.

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Local-notifications plugin | Custom Java AlarmManager plugin (like `BackupFolderPlugin`) | Full control (no settings-screen trap, true silent channel) but new native code, tests and R8 rules to own; revisit only if the plugin's `schedule()` behaviour proves unworkable on the phone |
| Local notification at `endsAt` | Foreground service with live countdown | Heavy fallback; explicitly deferred (CONTEXT) |
| Keep-awake plugin | Screen Wake Lock API only | Unproven in the WebView (F11); kept only as fallback and as the web path |
| `setTimeout` aligned repaint | `requestAnimationFrame` | rAF stops when the WebView is hidden and burns frames at 60 Hz for a 1 Hz display; the aligned `setTimeout` plus resume re-derivation is enough |

**Installation (final plan, after the blocking-human legitimacy checkpoint):**
```bash
npm install --save-exact @capacitor/local-notifications@9.0.0 @capacitor-community/keep-awake@8.0.1
npx cap sync android
```

**Version verification:** `npm view @capacitor/local-notifications version` gave 9.0.0 (published 2026-11-30T19:00:15Z, `latest` tag); `npm view @capacitor-community/keep-awake version` gave 8.0.1 (published 2026-04-16, `latest` tag) [VERIFIED: npm registry, 2026-12-05]. Neither has an `install` or `postinstall` script [VERIFIED: `npm view <pkg>@<ver> scripts.postinstall scripts.install` returned nothing].

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| @capacitor/local-notifications 9.0.0 | npm | 5 days for 9.0.0 (package line has existed since Capacitor 3; dist-tags `latest-3` through `latest-8` exist) | 1,189,794/wk | github.com/ionic-team/capacitor-local-notifications | SUS (reason `too-new`) | Flagged. Planner MUST put a `checkpoint:human-verify` (blocking-human, never auto-approved) before the install, the same pattern as 02-12 for `@capacitor/haptics` |
| @capacitor-community/keep-awake 8.0.1 | npm | 7 months (8.0.1 published 2026-04-16) | 310,068/wk | github.com/capacitor-community/keep-awake | OK | Approved, but installed in the same final plan behind the same checkpoint (CONTEXT) |

**Packages removed due to SLOP verdict:** none.
**Packages flagged as suspicious (SUS):** `@capacitor/local-notifications` 9.0.0 (too-new only). Mitigating evidence the human can check: repository URL and maintainers match the Ionic Capacitor org already used by `@capacitor/app` and `@capacitor/filesystem`; no install scripts; the 9.0.0 tarball contents were read this session and contain only plugin sources, manifest, gradle and TypeScript definitions.
[VERIFIED: `gsd-tools query package-legitimacy check --ecosystem npm` output, 2026-12-05]

## Plan-Critical Findings (read before planning)

These come from reading the real package sources (tarballs unpacked in a scratch directory, nothing installed) and Android documentation. Each changes a task.

**F1. The plugin manifest already merges four permissions.** [VERIFIED: @capacitor/local-notifications 9.0.0 `android/src/main/AndroidManifest.xml` lines 26-29]
```xml
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"/>
    <uses-permission android:name="android.permission.WAKE_LOCK"/>
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM"/>
```
It also declares receivers `TimedNotificationPublisher`, `NotificationDismissReceiver` and `LocalNotificationRestoreReceiver` (handles `LOCKED_BOOT_COMPLETED`, `BOOT_COMPLETED`, `QUICKBOOT_POWERON`, `exported="false"`) and a FileProvider. So `cap sync` alone yields POST_NOTIFICATIONS and RECEIVE_BOOT_COMPLETED. The app manifest only needs to add `USE_EXACT_ALARM` (granted at install on Android 13+, cannot be revoked [CITED: developer.android.com/develop/background-work/services/alarms/schedule]). To honour the CONTEXT decision that `SCHEDULE_EXACT_ALARM` is limited to Android 12/12L, declare it in the app manifest with `android:maxSdkVersion="32"`: the manifest merger table gives "High-priority attribute Value A / Low-priority attribute No value -> Value A", so the app's `maxSdkVersion` survives the library's attribute-less declaration with no `tools:replace` needed [CITED: developer.android.com/build/manage-manifests, Table 1]. The keep-awake plugin manifest is `<manifest xmlns:android="http://schemas.android.com/apk/res/android"></manifest>`: it adds no permission [VERIFIED: tarball android/src/main/AndroidManifest.xml]. The merged result MUST be checked in the built APK (`aapt2 dump permissions`), not assumed.

**F2. `schedule()` has two UI side effects that must never happen mid-workout.** [VERIFIED: LocalNotificationsPlugin.kt:65-70, 101-102, 120-131]
- Permission: `schedule()` calls `shouldRequestNotificationPermission()` (`Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && getPermissionState(LOCAL_NOTIFICATIONS) != PermissionState.GRANTED`) and, when true, requests `POST_NOTIFICATIONS` itself, which shows the system dialog. The adapter must call `checkPermissions()` first and skip `schedule()` unless `display === 'granted'`. That keeps the CONTEXT rule "nothing is asked at app start, session start or while logging".
- Exact alarm: with the default `isExactNotification: true`, `if (honorExact && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !canScheduleExactAlarms())` the plugin starts `Intent(ACTION_REQUEST_SCHEDULE_EXACT_ALARM, ...)` and only schedules after the user returns. The definitions say so: "on `schedule()` (API 31+), if the app isn't yet allowed to schedule exact alarms the system 'Alarms & reminders' settings screen is opened ... Set to `false` to schedule this notification as inexact outright, regardless of permission state." So the adapter reads `checkExactNotificationSetting()` before every schedule and passes `isExactNotification: exact_alarm === 'granted'`. This is what makes the CONTEXT decision "alerts are scheduled anyway (inexact, with allowWhileIdle)" true. With `USE_EXACT_ALARM` declared, `canScheduleExactAlarms()` should return true on Android 13+, but that is [ASSUMED] until the device check (the AOSP implementation is not read here).

**F3. A `schedule.at` in the past fires immediately.** [VERIFIED: LocalNotificationManager.kt:213-232 comment "A one-shot `at` already in the past (isTriggered()) fires immediately instead of going through AlarmManager"; LocalNotification.kt:104-109 `isTriggered()` is `at.time <= Date().time`]. The adapter and the reschedule hook must only schedule when `endsAt > now + margin` (use 1,000 ms). A past `endsAt` after a long background shows as overtime with no new alert (CONTEXT).

**F4. Channel: importance, vibration and sound are fixed at creation, and the plugin cannot create a null-sound channel.** [VERIFIED: NotificationChannelManager.kt createChannel: `CHANNEL_SOUND` read with `call.getString(CHANNEL_SOUND, null)`, `setSound` is only called when the string is non-empty]. Android: "Only modifiable before the channel is submitted to createNotificationChannel" and "Notification channels with an importance of at least IMPORTANCE_DEFAULT should have a sound" [CITED: developer.android.com/reference/android/app/NotificationChannel#setSound]. So a channel created with importance 4 and no `sound` property keeps the platform default sound [ASSUMED: AOSP initialises `mSound` to the default notification URI; not stated in the docs]. The CONTEXT choice "vibrates without sound" therefore needs an explicit silent resource: pass `sound: 'rest_silent.wav'` with a short silent PCM WAV in `android/app/src/main/res/raw/` (the plugin builds `android.resource://<package>/raw/<name>`). Release builds have `minifyEnabled true` but no `shrinkResources` [VERIFIED: android/app/build.gradle:54, no shrinkResources key], so the raw file is not stripped. Verify on the phone with `listChannels()` (the plugin returns `sound`) and by actually hearing nothing. Fallback if the silent file misbehaves: accept the default sound (the ringer mode then governs it) and tell the user (Open Question O1).

**F5. Cancelling does not remove a delivered notification; scheduling the same id does.** [VERIFIED: LocalNotificationManager.kt:137-138 `dismissVisibleNotification(id)` + `cancelTimerForNotification(id)` run inside `schedule`; `cancel()` lines 377-398 only cancels the alarm and marks a delivered record cancelled]. So: a new `schedule` with the fixed id already removes the previous delivered "Rest over" and cancels the pending alarm (this satisfies "removed when the next set is logged"). Skip, Finish and Discard must call `cancel({notifications:[{id}]})` AND `removeDeliveredNotificationsById({ids:[id]})` (exists in 9.0.0 [VERIFIED: LocalNotificationsPlugin.kt]). Do `cancel` before `schedule` as well: if the new `schedule` rejects, an old pending alert for the previous rest would otherwise still fire at its stale time.

**F6. The plugin re-arms pending alerts after a reboot itself.** [VERIFIED: LocalNotificationRestoreReceiver.kt] It reschedules stored not-yet-fired notifications at `BOOT_COMPLETED` (past-due ones fire 15 s after boot); fired one-shots are not re-armed. The CONTEXT's JS reschedule on boot/resume is therefore an idempotent safety net (cancel then schedule the same id), not the primary mechanism. A force-stop by the user cancels all alarms until the next launch, which the resume reschedule covers.

**F7. Revoking the exact-alarm setting restarts the app and deletes exact alarms.** [CITED: plugin README "If a user disables this setting, the app will restart and any notification scheduled with an exact alarm will be deleted"; developer.android.com alarms/schedule: "When the SCHEDULE_EXACT_ALARM permission is revoked for your app, your app stops, and all future exact alarms are canceled"]. Re-read state at start and on every `appStateChange`; the reschedule on boot restores a lost alert.

**F8. Notification tap.** The content intent is `Intent(context, activity.javaClass)` with `ACTION_MAIN`, `CATEGORY_LAUNCHER` and `FLAG_ACTIVITY_SINGLE_TOP or FLAG_ACTIVITY_CLEAR_TOP` [VERIFIED: LocalNotificationManager.kt:284-297]; `MainActivity` is `launchMode="singleTask"` [VERIFIED: android/app/src/main/AndroidManifest.xml]. With the app alive, `handleOnNewIntent` emits `localNotificationActionPerformed` [VERIFIED: LocalNotificationsPlugin.kt `handleOnNewIntent`]: register a listener (also via `registerPlugin`) that navigates to `#/session`. On a cold start no such event is [ASSUMED] to fire; `ResumeGate` (Phase 2) already routes an active session to `/session` (within 6 hours).

**F9. Doze.** Android: "Neither `setAndAllowWhileIdle()` nor `setExactAndAllowWhileIdle()` can fire alarms more than once per nine minutes, per app" [CITED: developer.android.com/training/monitoring-device-state/doze-standby]. The plugin picks `setExactAndAllowWhileIdle` when exact is allowed and `setAndAllowWhileIdle` otherwise [VERIFIED: LocalNotificationManager.kt:347-370]. Whether permission-holding exact alarms are exempt from the nine-minute limit is not stated in what was read; treat it as unknown. The 01-11 spike used 1-2 minute waits while charging, so deep/light Doze was not exercised. This stays on the device checklist (back-to-back 2-minute rests, unplugged, screen off more than 10 minutes). Nothing in scope mitigates a real throttle except the deferred foreground service.

**F10. Keep-awake plugin facts.** [VERIFIED: KeepAwakePlugin.java] `keepAwake()` runs `window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)` on the main thread; `allowSleep()` clears it; `isKeptAwake()` reads the flag; `isSupported()` always resolves true. The web implementation (`dist/esm/web.js`) uses `navigator.wakeLock` but it only exists if the npm module is imported, which the adapters never do, so the web path must be in the adapter itself. `Capacitor.isPluginAvailable('KeepAwake')` is true only when the native header exists (before the install it is false, so the adapter falls back without any rejected call) [VERIFIED: node_modules/@capacitor/core/dist/index.js isPluginAvailable]. An unimplemented `registerPlugin` method rejects with code `UNIMPLEMENTED` ("\"X\" plugin is not implemented on android") [VERIFIED: same file, createPluginMethod].

**F11. Screen Wake Lock in the Android System WebView is not independently established.** MDN browser-compat-data lists `webview_android` for `api.Navigator.wakeLock` and `api.WakeLock` as `"mirror"` of Chrome Android, and Chrome is `version_added: "84"` [VERIFIED: raw `mdn/browser-compat-data` api/Navigator.json and api/WakeLock.json fetched 2026-12-05]. A mirror means derived, not tested. CONTEXT's "MDN lists WebView from 84" is the same fact; treat the API as unproven in the WebView. The native plugin is the Android primary; the Wake Lock path stays as the PWA path and a silent Android fallback (feature-detect `'wakeLock' in navigator`, catch every rejection). MDN: the lock is released when the document is hidden and "Only visible documents can acquire the screen wake lock", so re-acquire on `visibilitychange` [CITED: developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API].

**F12. Imported settings are untyped.** `settings: z.record(z.string(), z.json())` accepts any JSON for `keepAwake` and `restSeconds` [VERIFIED: src/domain/backup/format.ts:104]. Validate and clamp on every read.

**F13. Imported sets can have zero reps.** `reps: z.number().int().nonnegative()` and `weightCentikg: centikg` (non-negative, no upper bound) [VERIFIED: src/domain/backup/format.ts:67, 66]. The Log sheet cannot produce `reps 0`, an import can. e1RM eligibility must require `reps >= 1`.

**F14. Imported sessions can carry any time-zone string.** `timezone: z.string()` [VERIFIED: src/domain/backup/format.ts:81]. `new Intl.DateTimeFormat(..., { timeZone })` throws `RangeError` for an invalid name: catch and fall back to the device zone.

**F15. Phase 2 name audit.** See the "Phase 2 Name Audit" section: several modules Phase 3 must extend exist only in plans or unmerged worktrees. The real `SET_ROW_COLUMNS` in the 02-06 worktree is `'28px minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) auto'`, not the UI-SPEC's new six-column value.

## Verified In-Repo Values

Read with `Read` this session; quoted verbatim.

`src/db/schema.ts`:
- Lines 7-8: `export type LoadType = 'external' | 'bodyweight' | 'assisted';` and `export type SetKind = 'normal' | 'warmup' | 'drop';`
- Lines 38-52 (`Session`): `status: 'active' | 'finished';`, `startedAt: number;`, `endedAt: number | null;`, `localDate: string;` ("YYYY-MM-DD in the device's local time, frozen when the session starts."), `timezone: string;` ("IANA time zone name, frozen when the session starts.")
- Lines 63-76 (`SetEntry`): `weightCentikg: number;` ("Centi-kg: 2.5 kg is stored as 250."), `reps: number;`, `rirHalves: number;` ("Half-steps of reps in reserve, 0..10 (RIR 0 to 5)."), `kind: SetKind;`, `loggedAt: number;`, `exerciseId: string;`, `sessionExerciseId: string;`
- Lines 78-82 (`Bodyweight`): `id: string; measuredAt: number; weightCentikg: number;`
- Lines 89-98 (`MetaKey`): `'firstLaunchAt' | 'backupFolderUri' | 'backupFolderName' | 'lastBackupAt' | 'backupDirtySince' | 'backupLastError' | 'lastSnapshotAt' | 'lastSnapshotRef' | 'bundledDatasetVersion'`. Phase 3 adds keys to this union; no Dexie version bump.
- Lines 134-143 (indexes): `sessions: 'id, status, startedAt, localDate, [labelKey+startedAt], sourceTemplateId'`, `sets: 'id, sessionId, sessionExerciseId, [exerciseId+loggedAt]'`, `bodyweights: 'id, measuredAt'`, `settings: 'key'`, `meta: 'key'`.

`src/app/backup/scheduler.ts` lines 9-14: `'folder-chosen' | 'import' | 'session-finished' | 'history-edit' | 'settings-change'` (so `requestBackup('settings-change')` and `requestBackup('history-edit')` exist as CONTEXT requires).

`src/db/sessionRepo.ts`: `SessionCard = { sessionExercise; exercise: Exercise | undefined; sets: SetEntry[] }`, `SessionView = { session; cards }`, `loadActiveSessionView(database)` (lines 3-15, 52-55).

`src/app/commands/startSession.ts` lines 14-18 (the established range pattern for the baseline index): `.where('[labelKey+startedAt]').between([labelKey, Dexie.minKey], [labelKey, Dexie.maxKey])`.

`src/domain/units.ts`: `formatKg(weightCentikg)` returns `trimmed(weightCentikg / 100)` (max one decimal, no trailing zero); `formatRir(rirHalves)` returns `trimmed(rirHalves / 2)`.

`src/domain/time.ts`: `localDay(d: Date)` reads device-local date parts; there is NO time-zone-aware day helper, so Phase 3 adds one (Intl with the session's zone).

`src/platform/haptics.ts`: `registerPlugin<HapticsNative>('Haptics')` where `HapticsNative` declares only `selectionStart`, `selectionChanged`, `selectionEnd` and `impact`; every call goes through `safely()` and is swallowed. Phase 3's in-app end vibration needs `vibrate({ duration })`, which exists in `@capacitor/haptics` 9.0.0 (`vibrate(options?: VibrateOptions)` with `duration: number`; its manifest adds `android.permission.VIBRATE`) [VERIFIED: haptics 9.0.0 tarball definitions.d.ts and AndroidManifest.xml].

## Phase 2 Name Audit

State of `main` at research time: Phase 2 waves 1-2 merged; waves 3-6 in flight in unmerged worktrees under `.claude/worktrees/` (read only to name things; not authoritative until merged).

| Name Phase 3 extends | Where it really is | Status |
|---|---|---|
| `src/ui/screens/Session.tsx` (reserved `Box h="4"` slot, inline header, `main` scroller) | main | MERGED [VERIFIED: file read] |
| `src/ui/session/ExerciseCard.tsx` (name `Heading` + collapsed meta; comment "Reserved slot ... for Phase 3 volume lines (LOG-04)") | main | MERGED (no grid, no Log button yet) |
| `src/platform/haptics.ts`, `src/platform/backButton.ts`, `src/ui/hooks/useBackClose.ts`, `src/ui/theme/insets.ts`, `src/ui/components/icons.tsx` | main | MERGED |
| `src/domain/units.ts`, `src/domain/time.ts`, `src/ui/copy/relative.ts`, `src/app/commands/startSession.ts`, `src/db/sessionRepo.ts`, `src/ui/copy/{session,settings,logging}.ts` | main | MERGED |
| `src/db/prefillRepo.ts` `lastTimeSets(database, exerciseId, excludeSessionId): Promise<SetEntry[]>` | 02-06 worktree (`agent-af75c...`) | PLAN/UNMERGED. It loads ALL of the exercise's sets newest-first with `.toArray()` and returns only sets (no session/date) |
| `src/ui/session/SetRow.tsx` `SET_ROW_COLUMNS`, `SetRow`, `SetGridHeader` | 02-06 worktree | PLAN/UNMERGED. Real value `'28px minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) auto'`, `columnGap="2"`, non-normal sets show a word tag and normal sets show the accent check; Phase 3 replaces all of that (UI-SPEC: six columns, `columnGap="1"`, check on every row, `W`/`D` under the number) |
| `src/app/commands/logSet.ts` (`logSet(database, input, now?)` returning `{kind:'logged', set}` ...), `src/ui/session/LogSetSheet.tsx`, `src/domain/session/{prefill,sets}.ts`, `src/domain/exercises/defaults.ts` | 02-06 plan/worktree | PLAN/UNMERGED |
| `src/app/commands/finishSession.ts` (`finishSession(database, sessionId)`, transaction over sessions, sessionExercises, sets), `discardSession.ts`, `src/domain/session/lifecycle.ts`, `src/ui/session/SessionHeader.tsx`, `src/ui/components/ConfirmDialog.tsx`, `src/ui/hooks/useNow.ts` | 02-07 worktree (`agent-a13d3...`) | PLAN/UNMERGED |
| `src/ui/session/ResumeGate.tsx`, `StaleSessionDialog.tsx`, strict-durability `schema.ts` change | 02-09 | PLAN (no code yet) |
| `src/app/commands/sessionExercises.ts`, `ExerciseSearchSheet.tsx`, card `onSwap`/`onRemove` | 02-10 | PLAN (no code yet) |
| `src/db/exerciseRepo.ts`, `seedExercises.ts` | 02-05 worktree | PLAN/UNMERGED |

Planner rule: every Phase 3 plan that edits one of the unmerged files must declare `depends_on` the Phase 2 plan that creates it (02-06 for SetRow/ExerciseCard/LogSetSheet/prefillRepo/logSet; 02-07 for SessionHeader/finishSession/discardSession/useNow/ConfirmDialog; 02-09 for ResumeGate; 02-10 for the card Remove button that moves into the new `Exercise menu`), and its `read_first` must re-verify the names against the merged code. `lastTimeSets` is a strong candidate to extend with a sibling that returns the session too (Pattern 2).

## Architecture Patterns

### System Architecture Diagram

```
 LOG A SET (LogSetSheet, Phase 2)                      SETTINGS / SHEETS
   logSet() ---> sets row                                keepAwake, restSeconds ---> settings rows (validated on read)
      |  logged                                          Count as bodyweight ------> exercises.loadType (+ requestBackup 'history-edit')
      v                                                  BodyweightSheet ----------> bodyweights row (same local day replaces)
 restService.start(set)                                       |
   writes meta.restTimer {sessionId,setId,startedAt,endsAt}   |  live queries (Dexie liveQuery)
      |                                                       v
      |                                            +---------------------------+
      |                                            |  useSessionComparison     |<-- pure domain fns (centikg ints)
      v                                            |  baseline session + sets  |    volume / e1RM / toGo / barScale
 RestAlertsPort.schedule(endsAt) --native-->       |  per-exercise last time   |    bodyweightOnOrBefore(tz)
   check perm == granted?  no -> 'none'            |  bodyweights, loadTypes   |
   check exact? -> isExactNotification flag        +-------------+-------------+
   cancel(id) then schedule(id, allowWhileIdle)                  |
      |                                                          v
      |  AlarmManager fires with screen locked        SessionVolumeCard / ExerciseComparison / SetRow LAST col / collapsed summary
      v
 Android notification (channel rest-timer-v1: heads-up + vibration, silent)
      | tap -> localNotificationActionPerformed -> navigate('#/session')

 SessionRuntime (mounted in App next to ResumeGate)
   - useRestTimer: row + second-aligned setTimeout repaint + re-derive on appStateChange/visibilitychange
   - reconcile: row.sessionId != active session -> clear row + cancel alert + remove delivered
   - useKeepAwake(active session && setting): acquire/release via KeepAwakePort
   - refresh permission + exact state on start and on every resume
   - boot/resume: row.endsAt > now + 1s -> cancel then schedule same id; endsAt past -> overtime, no alert
```

### Recommended Project Structure (NEW = does not exist yet)

```
src/
├── domain/stats/                    # NEW pure math, reused by Phases 4-5
│   ├── load.ts                      # effectiveLoadCentikg, isWorkingSet
│   ├── volume.ts                    # volumeCentikg, remainderDisplay, wholeKg, barScale
│   ├── e1rm.ts                      # e1rmEligible, e1rmTenths, topSetE1rm, formatE1rm, deltaTenths
│   └── bodyweight.ts                # localDateIn(ms, tz), bodyweightOnOrBefore(entries, localDate, tz)
├── domain/session/restTimer.ts      # NEW pure state: restPhase, nextTickDelay, adjustEnd, formatMmSs
├── db/
│   ├── settingsRepo.ts              # NEW typed get/set + useSetting with defaults and validation
│   ├── comparisonRepo.ts            # NEW findBaseline, lastTimeFor (session + sets), loadBodyweights
│   └── schema.ts                    # EXTEND MetaKey union only: 'restTimer' | offer flags
├── app/
│   ├── commands/bodyweight.ts       # NEW saveBodyweight (same-day replace), deleteBodyweight
│   ├── commands/setLoadType.ts      # NEW toggle exercises.loadType + requestBackup('history-edit')
│   └── rest/restService.ts          # NEW createRestService({database, alerts, haptics, now}) + appRestService
├── platform/
│   ├── restAlerts.ts                # NEW port + web and Android adapters (registerPlugin, no npm import)
│   └── keepAwake.ts                 # NEW port + web and Android adapters
├── ui/
│   ├── hooks/{useRestTimer,useSessionComparison,useKeepAwake}.ts   # NEW
│   ├── session/{SessionVolumeCard,VolumeBar,ExerciseComparison,RestBar,RestOffer,BodyweightSheet,SessionRuntime}.tsx  # NEW per UI-SPEC names
│   ├── settings/{SessionSettingsSection,BodyweightSection}.tsx     # NEW
│   └── copy/{volume,rest,bodyweight}.ts                            # NEW (copy guard walks the folder)
android/app/src/main/res/{raw/rest_silent.wav, drawable/ic_stat_rest.xml}   # NEW (final plan)
```
Module and file names other than the UI-SPEC component names are recommendations, not facts about the repo.

### Pattern 1: Pure math on centikg integers

**What:** One shared function set feeds the live card and bar now and Phases 4-5 later. No floats until display.
**When to use:** Every volume or e1RM figure.
**Rules (all from CONTEXT, restated as code contracts):**
- Working sets are `kind !== 'warmup'` (normal and drop).
- Effective load = `bodyweightCentikg + weightCentikg` for `loadType === 'bodyweight'`, else `weightCentikg` (`assisted` is treated as external).
- Volume (centikg x reps) = sum of effective load x reps.
- e1RM: eligible when working, `reps >= 1` and `2*reps + rirHalves <= 20` (effective reps at most 10). Epley `load x (1 + r/30)` with `r = reps + RIR`, except `r = 1` returns the load itself. Integer form: tenths of kg = `floor((load x (60 + twice) + 300) / 600)` where `twice = 2*reps + rirHalves`.
- Display rounding only: totals to whole kg (half up, `floor((c + 50) / 100)`), remainder rounded UP (`ceil`), surplus rounded DOWN (`floor`), e1RM one decimal, e1RM delta computed from the two already-rounded tenths.

**Example (fixtures checked with node this session: 82.5x8 RIR 1 gives 107.3, 80x8 RIR 2 gives 106.7, delta +0.6):**
```ts
// src/domain/stats/e1rm.ts. Values below are the verified schema types: SetKind 'warmup', rirHalves 0..10.
import type { SetEntry } from '../../db/schema';

export function e1rmEligible(s: Pick<SetEntry, 'kind' | 'reps' | 'rirHalves'>): boolean {
  return s.kind !== 'warmup' && s.reps >= 1 && 2 * s.reps + s.rirHalves <= 20;
}

/** Tenths of kg, half up, integers only. loadCentikg is the EFFECTIVE load (bodyweight included). */
export function e1rmTenths(loadCentikg: number, reps: number, rirHalves: number): number {
  const twice = 2 * reps + rirHalves; // twice the effective reps
  if (twice === 2) return Math.floor((loadCentikg + 5) / 10); // reps + RIR = 1 gives the load itself
  return Math.floor((loadCentikg * (60 + twice) + 300) / 600); // load x (1 + r/30), r = twice / 2
}

export const formatTenths = (t: number): string => (t / 10).toFixed(1);
export function formatDeltaTenths(thisT: number, lastT: number): string {
  const d = thisT - lastT; // from the rounded values, so the three numbers agree
  return d === 0 ? '0.0' : `${d > 0 ? '+' : '−'}${(Math.abs(d) / 10).toFixed(1)}`;
}
```
```ts
// src/domain/stats/volume.ts
export const wholeKg = (centi: number): number => Math.floor((centi + 50) / 100); // half up
export function remainderDisplay(lastCenti: number, currentCenti: number) {
  const diff = lastCenti - currentCenti;
  return diff > 0
    ? ({ kind: 'to-go', kg: Math.ceil(diff / 100) } as const) // never "0 to go" while something remains
    : ({ kind: 'over', kg: Math.floor(-diff / 100) } as const); // equal reads +0
}
/** Marker sits at 87.5% until the total passes 114% of last time, then the fill is full and the marker moves left. */
export function barFractions(lastCenti: number, currentCenti: number) {
  const scale = Math.max(lastCenti / 0.875, currentCenti);
  return { fill: currentCenti / scale, marker: lastCenti / scale };
}
```
Group digits with a fixed locale: `new Intl.NumberFormat('en-GB').format(kg)` gives `6,420` regardless of device locale (UI-SPEC).

### Pattern 2: Baseline and last-time queries (computed on read)

**What:** Baseline session = newest finished session with the same `labelKey` having at least one working set, never the active one. Per-exercise last time = newest finished session containing the exercise, any label, warm-up-only sessions included (the collapsed summary needs `Last: warm-up sets only`).
**Example:**
```ts
// src/db/comparisonRepo.ts. Index range pattern is the one startSession.ts already uses.
import Dexie from 'dexie';
import type { Session, SetEntry, TrainingDb } from './schema';

export async function findBaseline(db: TrainingDb, labelKey: string, excludeId: string) {
  const newestFirst = await db.sessions
    .where('[labelKey+startedAt]')
    .between([labelKey, Dexie.minKey], [labelKey, Dexie.maxKey])
    .reverse()
    .toArray(); // fine at this scale; switch to .each with an early return if it ever matters
  for (const session of newestFirst) {
    if (session.status !== 'finished' || session.id === excludeId) continue;
    const sets = await db.sets.where('sessionId').equals(session.id).toArray();
    if (sets.some((s) => s.kind !== 'warmup')) return { session, sets };
  }
  return null; // no-baseline state
}
```
- Per-exercise last time must return the session too (for `Last: Mon 30 Nov` use `session.localDate` or `startedAt`, not a set's `loggedAt`) and its sets sorted by `index`. Write a sibling of `lastTimeSets` that walks `[exerciseId+loggedAt]` newest-first with an early-exit cursor (`.reverse().each` / `until`), because the 02-06 version `.toArray()`s every set the exercise ever had on every live-query re-run.
- Use `loadType` from the exercise rows (current), bodyweight from the entry resolved for THAT session's own `localDate` and `timezone` (the baseline and last-time sessions use their own dates, never today's). This keeps history stable and is the Pitfall 12 rule.
- Live-query shape: one `useLiveQuery` per concern. The baseline/last-time query touches other sessions' rows (range-invalidated, so logging in the active session does not re-run the baseline range itself); the "current" figures are computed in render with `useMemo` from the already-live `SessionView`. The `[exerciseId+loggedAt]` range does include the active session's new sets, so last-time re-runs per logged set; that is cheap with the early-exit cursor.
- A label change mid-session is automatic: key the query on `view.session.labelKey`.

### Pattern 3: Rest timer as data

**What:** `meta.restTimer = { sessionId, setId, startedAt, endsAt }` written right after `logSet` returns `logged` (`startedAt = set.loggedAt`, `endsAt = loggedAt + restSeconds*1000`). A pure function derives the phase; a hook repaints on second boundaries relative to `endsAt`.
**Example:**
```ts
// src/domain/session/restTimer.ts
export interface RestTimerRow { sessionId: string; setId: string; startedAt: number; endsAt: number }
export const HIDE_AFTER_MS = 600_000; // bar hides 10 minutes after rest ended
export const MAX_REMAINING_MS = 600_000; // +30s disabled above 9:30 remaining

export type RestPhase =
  | { kind: 'running'; displaySeconds: number } // Math.ceil, so it reads 0:01 until the end
  | { kind: 'over'; overSeconds: number }       // +0:00, +0:01 ...
  | { kind: 'hidden' };

export function restPhase(row: RestTimerRow | null, now: number): RestPhase {
  if (row === null) return { kind: 'hidden' };
  if (now < row.endsAt) return { kind: 'running', displaySeconds: Math.ceil((row.endsAt - now) / 1000) };
  const over = now - row.endsAt;
  return over > HIDE_AFTER_MS ? { kind: 'hidden' } : { kind: 'over', overSeconds: Math.floor(over / 1000) };
}

/** Milliseconds until the next whole-second boundary measured from endsAt, in both directions. */
export function nextTickDelay(row: RestTimerRow, now: number): number {
  const phase = (((row.endsAt - now) % 1000) + 1000) % 1000;
  return phase === 0 ? 1000 : phase;
}

/** -30s / +30s. Returns null when the rest is over (silent end: the caller cancels the alert). */
export function adjustEnd(row: RestTimerRow, deltaMs: number, now: number): RestTimerRow | null {
  const next = Math.min(row.endsAt + deltaMs, now + MAX_REMAINING_MS);
  return next <= now ? null : { ...row, endsAt: next };
}
```
- The hook: `useEffect` with `setTimeout(tick, nextTickDelay(...))` re-armed on every tick, plus `visibilitychange` and `App.addListener('appStateChange')` calling the same `setNow(Date.now())`. One handler, not two listeners that both reschedule. `setInterval` as a source of truth is forbidden (CLAUDE.md).
- Vibrate-once rule: when the live tick crosses `endsAt` while the page is visible and the last `schedule()` result was not `'native'`, call the haptics port once. When the app reopens after the fact, show overtime silently. Hold "already fired for this `endsAt`" in memory so a re-render or StrictMode double effect cannot repeat it.
- Reconcile rule (the safety net that removes every "forgot to clear" bug, including Phase 4 deleting a session): a `restTimer` row whose `sessionId` is not the active session's id is deleted, and the alert is cancelled and the delivered notification removed. Run it at start, on resume and whenever the active session changes. Also delete the row inside the `finishSession`/`discardSession` transactions (add `database.meta` to their table lists) so the DB is right even before the UI notices.
- Notification body needs the exercise name: resolve `setId -> set.exerciseId -> exercise.name` at (re)schedule time. If the set was removed (CONTEXT: "removing an exercise does not stop it") the lookup is empty; use a copy fallback body that has only the duration (`{m:ss} rest`). The UI-SPEC lists only `{exercise} · {m:ss} rest`, so this fallback string is a copy addition the planner must include (Open Question O5, RESOLVED).
- Duration for the body: `Math.round((endsAt - startedAt) / 1000)` formatted `m:ss`, so ±30s adjustments are reflected.

### Pattern 4: `RestAlertsPort` Android adapter (no npm import)

**What:** All native calls live in `src/platform/restAlerts.ts`; nothing else touches the plugin. Web adapter shares the port.
**Example (types are local; method and field names verified in the 9.0.0 definitions):**
```ts
import { Capacitor, registerPlugin } from '@capacitor/core';

const REST_ALERT_ID = 3201;            // one fixed int32 id; every schedule replaces it (CONTEXT)
const REST_CHANNEL_ID = 'rest-timer-v1'; // versioned: a later change makes -v2 and deletes -v1 (CONTEXT)
type Perm = 'prompt' | 'prompt-with-rationale' | 'granted' | 'denied';

interface LocalNotificationsNative {
  checkPermissions(): Promise<{ display: Perm }>;
  requestPermissions(): Promise<{ display: Perm }>;
  checkExactNotificationSetting(): Promise<{ exact_alarm: Perm }>;
  changeExactNotificationSetting(): Promise<{ exact_alarm: Perm }>;
  createChannel(c: { id: string; name: string; description?: string; importance?: number;
    vibration?: boolean; sound?: string; visibility?: number }): Promise<void>;
  schedule(o: { notifications: unknown[] }): Promise<{ notifications: { id: number }[]; warning?: { code: string; message: string } }>;
  cancel(o: { notifications: { id: number }[] }): Promise<void>;
  removeDeliveredNotificationsById(o: { ids: number[] }): Promise<void>;
  addListener(e: 'localNotificationActionPerformed', fn: () => void): Promise<{ remove(): Promise<void> }>;
}
const native = registerPlugin<LocalNotificationsNative>('LocalNotifications');
const available = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('LocalNotifications');

let channelReady = false;
async function ensureChannel() {
  if (channelReady) return;
  await native.createChannel({
    id: REST_CHANNEL_ID, name: restCopy.channel.name, description: restCopy.channel.description,
    importance: 4,       // heads-up
    vibration: true,
    sound: 'rest_silent.wav', // silent raw resource, see F4; remove only if Open Question O1 falls back
  });
  channelReady = true; // creating an existing channel does not modify it
}

/** Returns where the alert lives so the caller knows whether to vibrate in-app at zero. */
export async function scheduleRestAlert(endsAt: number, title: string, body: string): Promise<'native' | 'none'> {
  if (!available() || endsAt <= Date.now() + 1000) return 'none';
  try {
    if ((await native.checkPermissions()).display !== 'granted') return 'none'; // F2: schedule() would show the system dialog
    const exact = (await native.checkExactNotificationSetting()).exact_alarm === 'granted';
    await ensureChannel();
    await native.cancel({ notifications: [{ id: REST_ALERT_ID }] }); // F5
    await native.schedule({ notifications: [{
      id: REST_ALERT_ID, title, body, channelId: REST_CHANNEL_ID,
      schedule: { at: new Date(endsAt), allowWhileIdle: true }, // 01-11: ~7 ms late with it, 14 s without
      isExactNotification: exact, // F2: false stops the plugin opening "Alarms & reminders" mid-workout
      foreground: true, autoCancel: true,
    }] });
    return 'native';
  } catch { return 'none'; } // UNIMPLEMENTED before the install, or any native error: the in-app end state covers it
}
export async function cancelRestAlert() {
  if (!available()) return;
  try {
    await native.cancel({ notifications: [{ id: REST_ALERT_ID }] });
    await native.removeDeliveredNotificationsById({ ids: [REST_ALERT_ID] });
  } catch { /* nothing to cancel */ }
}
```
- Permission flow: `Turn on alerts` calls `requestPermissions()`; read states with `checkPermissions()`. Mapping for UI: `'prompt'` = never asked (show the one-time offer); `'prompt-with-rationale'` = denied once, Android will still show the dialog (Settings shows `Off` + `Turn on alerts`); `'denied'` = denied permanently or notifications disabled (Settings shows `Off` + the Android-settings helper). [VERIFIED: node_modules/@capacitor/android Bridge.java `validatePermissions` stores `PROMPT_WITH_RATIONALE` when `shouldShowRequestPermissionRationale` is true, else `DENIED`]. On Android 12 and older `checkPermissions` returns `granted` or `denied` from `areNotificationsEnabled()` [VERIFIED: LocalNotificationsPlugin.kt `checkPermissions`].
- Exact alarms: `exact_alarm` is `granted` or `denied` (always `granted` below Android 12). The `Open settings` offer calls `changeExactNotificationSetting()`.
- `schedule()` result may carry `warning` code `OS-PLUG-LNOT-0017` ("Scheduled as an inexact alarm instead"); with the flag set from the check it should not appear, but ignore it either way.
- Notification tap: register `addListener('localNotificationActionPerformed', ...)` once (in `SessionRuntime`) that calls wouter `navigate('/session')`.
- Small icon: the plugin's default is `android.R.drawable.ic_dialog_info` [VERIFIED: LocalNotificationManager.kt getDefaultSmallIcon]. Add a white vector `ic_stat_rest.xml` drawable and `plugins: { LocalNotifications: { smallIcon: 'ic_stat_rest' } }` in `capacitor.config.ts` (the config test only guards appId, appName, webDir, androidScheme, hostname, `server.url` and WebView debugging, so a `plugins` block does not break it). Also set `iconColor` only if wanted.
- Web adapter (same port): a `setTimeout` to `endsAt`; if the page is visible do nothing extra (the in-app end state vibrates once); if hidden and `Notification.permission === 'granted'`, call `(await navigator.serviceWorker.ready).showNotification(...)` (Android Chrome throws on `new Notification()`). Best effort only. `Turn on alerts` on web calls `Notification.requestPermission()` from the click handler. Never register a service worker in Capacitor (CLAUDE.md); the web adapter is only used when `!Capacitor.isNativePlatform()`.

### Pattern 5: `KeepAwakePort`

```ts
import { Capacitor, registerPlugin } from '@capacitor/core';
interface KeepAwakeNative { keepAwake(): Promise<void>; allowSleep(): Promise<void>; isSupported(): Promise<{ isSupported: boolean }> }
const native = registerPlugin<KeepAwakeNative>('KeepAwake');

let sentinel: WakeLockSentinel | null = null;
async function acquireWeb() {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
  try { sentinel = await navigator.wakeLock.request('screen'); } catch { sentinel = null; } // NotAllowedError etc. are silent
}
export const keepAwake = {
  async acquire() {
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('KeepAwake')) {
      try { await native.keepAwake(); return; } catch { /* fall through to the web API */ }
    }
    await acquireWeb();
  },
  async release() {
    try { if (Capacitor.isPluginAvailable('KeepAwake')) await native.allowSleep(); } catch { /* ignore */ }
    try { await sentinel?.release(); } catch { /* ignore */ }
    sentinel = null;
  },
  isWebSupported: () => typeof navigator !== 'undefined' && 'wakeLock' in navigator,
};
```
`useKeepAwake(active)`: effect acquires when `active` (active session AND `keepAwake` setting) and the app is foreground, re-acquires on `visibilitychange`/`appStateChange` becoming active (the web sentinel is released by the browser when hidden), releases on cleanup (Finish, Discard, setting off, background). Idempotent calls make StrictMode's double effect harmless. Settings shows `Not supported in this browser.` only when `!keepAwake.isWebSupported()` on web; on Android the plugin always supports it.

### Pattern 6: Typed settings with validation

```ts
// src/db/settingsRepo.ts. Imported settings are untyped JSON (format.ts:104), so every read validates.
export const REST_SECONDS_DEFAULT = 120;
export const readRestSeconds = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(300, Math.max(30, Math.round(v / 15) * 15)) : REST_SECONDS_DEFAULT; // 0:30..5:00 in 15 s steps
export const readKeepAwake = (v: unknown): boolean => (typeof v === 'boolean' ? v : true);
```
Write with `db.settings.put({ key, value })` then `requestBackup('settings-change')`. Use `useLiveQuery(() => db.settings.get('keepAwake'))` with a default; a missing key means the default (CONTEXT).

### Pattern 7: `SessionRuntime` mount point

A single component rendered in `App` next to `BackButtonBridge`/`ResumeGate` (inside the `Router`, so `navigate` works). It owns: keep-awake, rest restore + reconcile + reschedule at boot/resume, the `appStateChange` listener (permission + exact-alarm refresh, timer re-derive, keep-awake re-acquire), the notification-tap navigation, and the one-time offers' state. Putting these in `Session.tsx` would lose them when the user navigates to Train or Settings during a session, but keep-awake and the alert must hold on any screen (CONTEXT). The `RestBar` itself renders only inside `/session`.

### Suggested plan decomposition (for the planner)

1. Pure math + tests (`domain/stats`, `restTimer.ts`) with the prototype fixtures. Depends on nothing.
2. Settings repo, bodyweight and load-type commands, meta keys, copy modules (`volume.ts`, `rest.ts`, `bodyweight.ts`).
3. Comparison repo + `useSessionComparison` + `VolumeBar` + `SessionVolumeCard` (needs 02-04 merged).
4. `ExerciseComparison`, SET_ROW_COLUMNS LAST column, pending/next rows, collapsed summary, `Exercise menu` (needs 02-06 and 02-10).
5. `BodyweightSheet`, Settings `Session` and `Bodyweight` sections, session-menu keep-awake item (needs 02-07).
6. `restAlerts` + `keepAwake` ports and tests with fake ports; `restService`; `RestBar`, `RestOffer`, `SessionRuntime` (needs 02-06, 02-07, 02-09).
7. Playwright e2e for the bar, timer and 360px backstops, plus the device checklist file.
8. FINAL, `autonomous: false`: blocking-human legitimacy checkpoint, exact pins, `npx cap sync android`, manifest (`USE_EXACT_ALARM`, `SCHEDULE_EXACT_ALARM` with `maxSdkVersion 32`), silent WAV, status-bar icon, `capacitor.config.ts` `smallIcon`, R8 keep rules, merged-manifest check, device tests.

### Anti-Patterns to Avoid

- **Calling `schedule()` without reading permission and exact-alarm state first.** It hijacks the screen (F2).
- **A decrementing counter or `setInterval` as the timer's truth.** Derive from `endsAt`.
- **Storing totals or rest state in rows that Phase 4 edits.** Volume is computed on read; the timer row is reconciled against the active session.
- **Re-scheduling a past `endsAt`.** It fires at once (F3).
- **Per-set copies of load type or bodyweight.** Schema v1 has no field; the CONTEXT decision is read-time resolution.
- **Reading "current bodyweight" for historical sessions.** Always the entry on or before that session's own date.
- **Importing `@capacitor/local-notifications` or the keep-awake package in app code.** Double registration, and the web build would bundle plugin code.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Scheduling an alert that survives a locked phone | A WebView timer, a service worker timer, or push | `@capacitor/local-notifications` via `registerPlugin` | Only native AlarmManager runs while the WebView is suspended; the plugin also re-arms after reboot (F6) |
| Boot re-arm of the alert | Your own boot receiver | The plugin's `LocalNotificationRestoreReceiver` plus the idempotent JS reschedule | Already shipped and manifest-registered (F1, F6) |
| Keep screen on | A video/audio hack or repeated touches | `FLAG_KEEP_SCREEN_ON` (plugin) / Screen Wake Lock API | One flag, no permission (F10) |
| Reactive comparison figures | A store plus manual invalidation | Dexie `liveQuery` / `useLiveQuery` | Re-runs when affected ranges change, including after Phase 4 edits |
| Time-zone-correct dates | Manual offset arithmetic | `Intl.DateTimeFormat(..., { timeZone }).formatToParts` | DST and zone rules; node 24 ICU verified this session (a 23:30 UTC instant on 2026-12-04 formats as 2026-12-04 in London, 2026-12-05 in Tokyo, 2026-12-04 in Los Angeles) |
| Number grouping | String regex for commas | `Intl.NumberFormat('en-GB')` | Fixed locale per the UI-SPEC |
| Menu checkbox, switch, select, drawer, dialog | Custom controls | Chakra `Menu.CheckboxItem`, `Switch`, `NativeSelect`, `Drawer`, project `ConfirmDialog` | Locked UI library; parts already verified in the UI-SPEC |

**Key insight:** every hard part of this phase (alerting while the process is frozen, the exact-alarm permission model, reboot restore) already exists in the platform or the first-party plugin. The work is (a) never triggering their UI side effects at the wrong moment and (b) keeping the numbers correct under rounding, bodyweight and history edits.

## Common Pitfalls

### Pitfall 1: The alert call opens a system screen or dialog
**What goes wrong:** Logging a set pops the "Alarms & reminders" settings page or the notification permission dialog.
**Why it happens:** `schedule()` defaults `isExactNotification: true` and auto-requests `POST_NOTIFICATIONS` (F2).
**How to avoid:** Read `checkPermissions()` and `checkExactNotificationSetting()` first; skip when not `granted`; set `isExactNotification` from the check. Unit test the adapter with a fake plugin: permission `prompt` must result in zero `schedule` calls.
**Warning signs:** A settings screen appears on the second logged set during the device test.

### Pitfall 2: Stale or immediate alert
**What goes wrong:** A "Rest over" fires right after reopening the app, or an old alert fires during the next set.
**Why it happens:** A past `at` fires immediately (F3); a rejected `schedule` leaves the previous alarm pending (F5).
**How to avoid:** Schedule only when `endsAt > now + 1000`; `cancel` before `schedule`; reschedule on resume only for a future `endsAt`.
**Warning signs:** A notification arrives in the first second after unlocking the phone.

### Pitfall 3: Channel settings that cannot be changed
**What goes wrong:** Importance, vibration or sound edited in code do nothing on a phone where the channel already exists.
**Why it happens:** Channel settings are fixed once created (Android) and creating an existing channel is a no-op.
**How to avoid:** Versioned id `rest-timer-v1`; a change creates `-v2` and deletes `-v1`. Decide sound and importance before the first device install of this build.
**Warning signs:** The phone's channel settings screen still shows old values after an update.

### Pitfall 4: Delivered notification lingers after Skip, Finish, Discard
**What goes wrong:** "Rest over" stays in the shade after the session ended.
**Why it happens:** `cancel` only removes the pending alarm (F5).
**How to avoid:** Skip, Finish, Discard and the reconcile rule call `cancelRestAlert()` which also runs `removeDeliveredNotificationsById`.

### Pitfall 5: Timer drifts or freezes in the background
**What goes wrong:** Wrong remaining time after reopening.
**Why it happens:** WebView timers pause while backgrounded; a counter keeps its old value.
**How to avoid:** Derive from `endsAt` (Pattern 3), re-derive on `visibilitychange` and `appStateChange`, display with `Math.ceil`. Fake-timer tests with `vi.setSystemTime` jumps (advance 90 s in one step and expect the right phase).

### Pitfall 6: Orphaned timer row
**What goes wrong:** The bar or a native alert survives a finished/discarded/removed session (stale dialog "Finish at last set", import, Phase 4 history delete).
**How to avoid:** Reconcile rule plus deleting the row inside the finish/discard transactions (Pattern 3).

### Pitfall 7: Imported junk in settings, sets or time zones
**What goes wrong:** `restSeconds: "abc"` renders NaN; `reps: 0` gives a divide-free but wrong e1RM; a bogus `timezone` throws.
**How to avoid:** F12-F14: validate on read, require `reps >= 1`, catch `RangeError` from Intl.

### Pitfall 8: Bodyweight date semantics
**What goes wrong:** Editing today's bodyweight changes old figures, or a session near midnight picks the wrong entry.
**Why it happens:** Using "latest overall" or device-zone dates instead of the session's frozen zone.
**How to avoid:** `bodyweightOnOrBefore(entries, session.localDate, session.timezone)`: convert each `measuredAt` to a local date in the SESSION's zone, take the latest entry whose date is `<=` the session date, else the earliest entry, else 0 with a "not set" flag (never a silent 0; the volume card line and the card line say so). Saving a bodyweight entry on the same device-local day replaces the first (`localDay(new Date(ms))` from `time.ts`; read only a +-48 h window of `measuredAt`).

### Pitfall 9: Rounded numbers that do not add up
**What goes wrong:** `to go` and `current / last` differ by 1 kg on screen.
**Why it happens:** Half-kg volumes are common (82.5 x 9 = 742.5) and the CONTEXT rule rounds the remainder up and the totals half up independently.
**How to avoid:** Keep the CONTEXT rule (it prevents `0 to go` while something remains), accept at most 1 kg display disagreement, and include a half-kg case in the table tests so the behaviour is deliberate. Never compute `to go` from already-rounded totals.

### Pitfall 10: Baseline that is trivially low
**What goes wrong:** A last same-label session with only warm-up sets gives a 0 kg baseline.
**How to avoid:** Baseline requires at least one working set (CONTEXT). A 0 kg total (for example bodyweight with no bodyweight entry) shows numbers with no bar (UI-SPEC).

### Pitfall 11: Live queries doing too much work
**What goes wrong:** `lastTimeSets` for N cards re-reads every set the exercise ever had on every logged set.
**How to avoid:** Early-exit cursor; per-concern queries; compute current figures in render. Table sizes here are small, so this is hygiene, not an emergency.

### Pitfall 12: Phase 2 tests and layout assumptions break
**What goes wrong:** Phase 2 tests that find `Remove exercise` by button name fail once it moves into the card `Exercise menu`; `SET_ROW_COLUMNS` tests assume five columns; `Session.tsx` slot is a plain `Box h="4"`.
**How to avoid:** The plan that edits `ExerciseCard` updates those tests in the same task (UI-SPEC assumption 5 states the Remove move). Phase 3 changes the sticky `Log set N` bottom offset when the rest bar is visible (UI-SPEC /session structure).

### Pitfall 13: R8 on the release build
**What goes wrong:** A plugin class renamed or stripped in the minified release works in the debug spike and not in the APK.
**Why it happens:** The release has `minifyEnabled true` [VERIFIED: android/app/build.gradle:54]; the spike was `assembleDebug`. `proguard-rules.pro` already keeps `@CapacitorPlugin` classes and `@PluginMethod`/`@ActivityCallback` methods [VERIFIED: android/app/proguard-rules.pro], and the plugin sources use no reflection library (only `org.json` and Capacitor classes).
**How to avoid:** Add cheap insurance: `-keep class com.capacitorjs.plugins.localnotifications.** { *; }` and `-keep class com.getcapacitor.community.keepawake.** { *; }`; and run the locked-screen test on the signed RELEASE APK, not a debug build.

### Pitfall 14: Manifest permission drift
**What goes wrong:** An unexpected permission ships (or `USE_EXACT_ALARM` is missing) and nobody notices.
**How to avoid:** Extend `scripts/verify-apk.sh` (it already runs `aapt2 dump badging`) to assert the permission allowlist from `aapt2 dump permissions`: `INTERNET`, `VIBRATE`, `POST_NOTIFICATIONS`, `USE_EXACT_ALARM`, `SCHEDULE_EXACT_ALARM` (with max SDK 32), `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`. This doubles as a supply-chain tripwire for the two new plugins. (VIBRATE arrives with the Phase 2 haptics plugin.)

### Pitfall 15: Foreground banner over the live screen
**What goes wrong:** The user sees a heads-up banner while looking at the app.
**Why it happens:** CONTEXT chose a single alert path that also fires while the app is open; the plugin has no Android "suppress in foreground" option (`silent` is iOS only).
**How to avoid:** Accept per CONTEXT. The alternative (cancel while foreground, vibrate in-app, reschedule on background) is a Claude's-discretion option the user can pick in the morning; it costs extra `appStateChange` handling.

## Code Examples

### Bodyweight resolution (time-zone aware)
```ts
// src/domain/stats/bodyweight.ts
const cache = new Map<string, Intl.DateTimeFormat>();
function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = cache.get(timeZone);
  if (!f) {
    try { f = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }); }
    catch { f = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit' }); } // F14
    cache.set(timeZone, f);
  }
  return f;
}
export function localDateIn(ms: number, timeZone: string): string {
  const p: Record<string, string> = {};
  for (const part of formatter(timeZone).formatToParts(ms)) p[part.type] = part.value;
  return `${p.year}-${p.month}-${p.day}`; // same shape as sessions.localDate ('YYYY-MM-DD')
}
export function bodyweightOnOrBefore(
  entries: readonly { measuredAt: number; weightCentikg: number }[],
  sessionLocalDate: string, timeZone: string,
): { weightCentikg: number; known: boolean } {
  if (entries.length === 0) return { weightCentikg: 0, known: false };
  const sorted = [...entries].sort((a, b) => a.measuredAt - b.measuredAt);
  let chosen = sorted[0]; // sessions older than the first entry use the earliest entry
  for (const e of sorted) if (localDateIn(e.measuredAt, timeZone) <= sessionLocalDate) chosen = e;
  return { weightCentikg: chosen.weightCentikg, known: true };
}
```
String comparison of `YYYY-MM-DD` is chronological.

### Table-test fixtures (from CONTEXT, verified numerically with node 24)
| Case | Input (kg x reps, RIR) | Expected |
|------|-------------------------|----------|
| This time | 82.5 x 8 RIR 1 (`weightCentikg 8250, reps 8, rirHalves 2`) | e1RM tenths 1073, shown `107.3` |
| Last time best | 80 x 8 RIR 2 (`8000, 8, 4`) | 1067, shown `106.7`; delta `+0.6` |
| Other last-time sets | 80x8 RIR 1 gives 104.0; 80x7 RIR 0.5 gives 100.0; 77.5x6 RIR 0 gives 93.0 | best is 106.7 |
| r = 1 | 100 x 1 RIR 0 | exactly 100.0 (not 103.3) |
| Excluded | warm-up; 30 x 12 RIR 0 (twice 24); reps 0 | not eligible |
| Remainder | last 785,000 centi (7,850 kg), current 642,000 | to go 1,430 |
| Half kg short | last 78,500 centi, current 78,451 | to go 1 (never 0) |
| Equal | last 78,500, current 78,500 | `+0` |
| Whole-kg total | 74,250 centi (742.5 kg) | shown 743 (half up) |
| Bar (session) | last 7,850 kg, current 6,420 kg | marker 0.875, fill 0.7156 (prototype measured 88% and 72%) |
| Bar past 114% | last 1,000 kg, current 1,200 kg | scale = current, fill 1.0, marker 0.833 |
| Bodyweight, entries 2026-11-20 (82.0 kg) and 2026-12-03 (82.4 kg) | session dated 2026-12-01 | 82.0 kg |
| Bodyweight, same entries | session dated 2026-11-01 (older than the first entry) | 82.0 kg (earliest entry) |
| Bodyweight, no entries | any session | 0 with `known: false` |

### Aligned repaint hook (sketch)
```ts
useEffect(() => {
  if (!row) return;
  let timer: ReturnType<typeof setTimeout>;
  const tick = () => { setNow(Date.now()); timer = setTimeout(tick, nextTickDelay(row, Date.now())); };
  timer = setTimeout(tick, nextTickDelay(row, Date.now()));
  const wake = () => setNow(Date.now()); // visibilitychange / appStateChange(isActive)
  document.addEventListener('visibilitychange', wake);
  return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', wake); };
}, [row?.endsAt]);
```

### Merged-manifest check (final plan)
```bash
# After npx cap sync android and a signed release build (scripts/build-android.sh):
"$ANDROID_HOME/build-tools/<newest>/aapt2" dump permissions android/app/build/outputs/apk/release/app-release.apk
# Expect USE_EXACT_ALARM, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, WAKE_LOCK, VIBRATE, INTERNET and
# SCHEDULE_EXACT_ALARM with maxSdkVersion 32. Merge decisions are logged in
# android/app/build/outputs/logs/manifest-merger-release-report.txt.
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Exact alarms need only a manifest line | Android 12 added `SCHEDULE_EXACT_ALARM`; Android 13 added auto-granted `USE_EXACT_ALARM`; Android 14: `SCHEDULE_EXACT_ALARM` "is not pre-granted to fresh installs of apps targeting Android 13 (API level 33) and higher" | 2021-2023 | Declare `USE_EXACT_ALARM` for a sideloaded timer; Play policy restricts it, a sideloaded APK is outside Play [CITED: developer.android.com alarms/schedule] |
| Notification permission implicit | Android 13 `POST_NOTIFICATIONS` runtime permission | Android 13 | Request in context; handle denial; plugin `schedule()` auto-requests, so guard it (F2) |
| Local-notifications plugin silent exact fallback | 8.3.0+ prompts for the exact-alarm screen on `schedule()` by default, `isExactNotification` / `isExactMandatory` options, structured error codes | 8.3.0 | Pass `isExactNotification` explicitly (F2) |
| Wake lock plugins only | Screen Wake Lock API is Baseline 2025 in browsers | 2025 | PWA path needs no plugin; WebView still unproven (F11) |

**Deprecated/outdated:**
- `areEnabled()` in the plugin is deprecated; use `checkPermissions()`.
- Notification Triggers (scheduled web notifications) never shipped: a backgrounded PWA cannot alert reliably; LOG-06 is Android only (CONTEXT, research ARCHITECTURE).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `AlarmManager.canScheduleExactAlarms()` returns true for an app that holds only `USE_EXACT_ALARM` (Android 13+), so `checkExactNotificationSetting` reports `granted` on the phone | F1, F2 | The rest-bar offer "alerts may arrive late" would show on the phone and alerts would be inexact (up to an hour late on Android 12+ per docs); fix by also relying on the settings route. Device check in the CONTEXT checklist |
| A2 | A channel created with importance 4 and no `sound` keeps the platform default notification sound | F4 | If it is actually silent, the silent WAV is unnecessary (harmless). If the silent WAV is not honoured, the alert is audible |
| A3 | Android-side behaviour when the app was cold-started by a notification tap: `localNotificationActionPerformed` does not fire (route comes from `ResumeGate`) | F8 | Tap opens the last route instead of `/session` after a cold start only if `ResumeGate` declines (stale session > 6 h) |
| A4 | Exact alarms from an app holding the exact-alarm permission are, or are not, exempt from the nine-minute `allowWhileIdle` throttle: undetermined | F9 | Back-to-back rests could alert late with the screen off for long periods; foreground service is the deferred fallback |
| A5 | `navigator.wakeLock` availability and behaviour in the Android System WebView 157 | F11 | Only matters before the plugin install or if the plugin fails; native plugin is primary |
| A6 | R8 keeps both plugins working in the minified release (no reflection libraries found; extra keep rules recommended) | Pitfall 13 | Plugin methods unavailable in the release APK only; caught by the release-APK device test |
| A7 | The two plugins' `WAKE_LOCK`/`RECEIVE_BOOT_COMPLETED` merge does not trip lint `lintVitalRelease` during `assembleRelease` | Pitfall 14 | A release build fails at lint; fix by lint baseline/ignore for the specific check |
| A8 | `Notification` on Android Chrome requires `ServiceWorkerRegistration.showNotification` (the constructor throws) | Pattern 4 | PWA background alert would not display; best effort anyway |
| A9 | Auto Backup (`allowBackup="true"`) restoring the plugin's SharedPreferences on a new phone does not re-arm a stale rest alert | F6 | A single spurious rest notification after a restore; low impact |

## Open Questions (RESOLVED)

1. **O1: Vibrate-only channel needs a silent sound resource (RESOLVED recommendation).**
   - What we know: the plugin cannot set a null channel sound (F4); the default sound is [ASSUMED] to be the platform default.
   - What's unclear: whether the OnePlus/LineageOS-based ROM plays the default sound for the channel.
   - Recommendation: ship `res/raw/rest_silent.wav` (about 0.2 s of PCM silence, generated by a one-line Node script in the final plan, or an equivalent tiny file) and pass `sound: 'rest_silent.wav'`; verify by `listChannels()` output and ears; if it misbehaves, drop the `sound` field and tell the user the alert uses the default sound (a product change for the morning review). Decide before the first device install, because channel settings are fixed afterwards (versioned id covers a later change).

2. **O2: Rounded display can disagree by 1 kg (RESOLVED).** Keep the CONTEXT rounding (Pitfall 9) and test it; no extra logic.

3. **O3: Should `restTimer` be written inside `logSet`'s transaction? (RESOLVED: no.)** CONTEXT says "written right after logSet succeeds". A kill between the two writes loses at most one rest timer, never a set (SESS-10 is untouched), and keeps `logSet` independent of settings and notification code. Call `restService.start(set)` from the Log sheet's `logged` branch, never from inside the command.

4. **O4: Where do Finish/Discard clear the timer? (RESOLVED.)** Inside the finish/discard transactions (delete the meta row; add `database.meta` to their table lists) plus the reconcile rule in `SessionRuntime` that cancels the native alert. Do not rely on the caller remembering.

5. **O5: Notification body when the logging exercise was removed (RESOLVED).** Fall back to a duration-only body (`{m:ss} rest`); add `restCopy.notification.bodyNoExercise` (copy-guarded). The UI-SPEC string `{exercise} · {m:ss} rest` is used otherwise.

6. **O6: Is `USE_EXACT_ALARM` honoured on this phone? (RESOLVED: designed for both outcomes; confirmed on device by check A1 in 03-MANUAL-TESTS.)** Not resolvable in a browser. Plan: log `checkExactNotificationSetting()` at start in the device checklist; if `denied`, the offer and Settings route work as designed.

7. **O7: `SCHEDULE_EXACT_ALARM` with `maxSdkVersion` 32 or plain? (RESOLVED.)** Follow CONTEXT (`maxSdkVersion="32"`), verified by the merge table; prove it with `aapt2 dump permissions` in the final plan.

8. **O8: Phase 2 names that exist only in plans (RESOLVED process rule).** Treat Phase 2 plan interfaces as `[ASSUMED]` until the files exist on `main`; each Phase 3 plan re-reads them in `read_first` (see Phase 2 Name Audit).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | build, tests | yes | v24.21.0 | none needed (engines `>=24`) |
| npm | install of the two plugins (final plan) | yes | 12.2.0 | none needed |
| JDK 21 | Gradle/AGP release build | partial | Homebrew `openjdk@21` 21.0.13.1 is installed but not registered with `java_home`; `java_home -v 21` currently resolves to JDK 27 and `scripts/build-android.sh` rejects non-21 | export `JAVA_HOME` to the `openjdk@21` home before building |
| Android SDK (platform 37, build-tools) | `assembleRelease`, `aapt2 dump permissions` | yes (present in the default per-user location with `build-tools`, `platforms`, `cmdline-tools` and `platform-tools` directories) | not enumerated | `ANDROID_HOME` is unset in this shell; export it before `scripts/build-android.sh` |
| adb | on-device checks | yes (`adb` on PATH) | not enumerated | none |
| Physical phone connected | device checklist (locked-screen alert, Doze, keep-awake) | no device attached at research time | OnePlus 7 Pro, Android 17 / API 37, WebView 157 (01-11 spike) | device checks stay a human/orchestrator step; plans must not claim them passed without it |
| Release keystore | signed APK | present (`~/.training-signing/` exists; never read) | — | build refuses to fall back to debug (by design) |
| Port 4173 | Playwright preview | in use by another node process | — | use `E2E_PORT=4174` (Phase 2 pattern) |

**Missing dependencies with no fallback:** none for planning. The physical-device verification cannot run unattended.
**Missing dependencies with fallback:** JDK 21 registration and `ANDROID_HOME` (export in the build shell).

## Validation Architecture

Omitted: `workflow.nyquist_validation` is `false` in `.planning/config.json` [VERIFIED: file read]. The CONTEXT's locked testing decision still applies: Vitest table tests for the pure math (fixtures above), fake-timer tests for the timer state machine with fake notification and keep-awake ports, happy-dom component tests for the volume card, card lines and rest bar, a Playwright e2e on `E2E_PORT` (including the 360px overflow backstops), and a device checklist (locked-screen alert, back-to-back rests unplugged, permission denied and permanently denied, `USE_EXACT_ALARM` reported granted, keep-awake over a full session and after backgrounding, battery saver on, `listChannels()` sound check, release-APK run).

## Security Domain

`security_enforcement` is enabled (ASVS level 1, block on high) [VERIFIED: .planning/config.json].

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | single local user, no accounts |
| V3 Session Management | no | not a web session; "session" here is a workout |
| V4 Access Control | no | no multi-user data; native components are not exported |
| V5 Input Validation | yes | bodyweight input validated 30-300 kg and rounded to 0.1 on Save; imported `settings`, `reps`, `timezone` validated on read (F12-F14); Zod already guards the import shape |
| V6 Cryptography | no | none introduced |
| V8 Data Protection | yes (low) | notification body shows an exercise name on the lock screen; the plugin sets `VISIBILITY_PRIVATE` so a secure lock screen can hide content [VERIFIED: LocalNotificationManager.kt:195]; no personal data in logs (log error names only, the repo pattern) |
| V14 Configuration | yes | minimal permission set verified in the built APK (Pitfall 14); `allowBackup="true"` unchanged; plugin receivers have no exported intent filters except the restore receiver which is `exported="false"` [VERIFIED: tarball manifest] |
| Supply chain | yes | blocking-human legitimacy checkpoint for the two plugins, exact pins, no install scripts, adapters never import the packages |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Malicious or typosquatted native plugin | Tampering | Package legitimacy gate + human checkpoint + exact pin + permission allowlist assertion in `verify-apk.sh` |
| Imported backup with hostile settings values (NaN, huge, wrong type) | Tampering | Validate and clamp on read; never trust `z.json()` values |
| Imported invalid IANA time zone throws and breaks the screen | Denial of service | try/catch around `Intl.DateTimeFormat`, fall back to device zone |
| Mutable PendingIntent in the plugin's notification content intent | Tampering | Plugin-owned, explicit intent to the app's own activity; accept, note for the review |
| Over-broad exact-alarm permission | Elevation of privilege (policy) | `USE_EXACT_ALARM` justified by a user-facing timer; sideloaded APK is outside the Play restriction (CONTEXT) |
| Notification content exposure | Information disclosure | Exercise name only; `VISIBILITY_PRIVATE` default of the plugin |

## Sources

### Primary (HIGH confidence)
- `@capacitor/local-notifications` 9.0.0 tarball (npm pack, unpacked in a scratch directory): `android/src/main/AndroidManifest.xml`, `LocalNotificationsPlugin.kt`, `LocalNotificationManager.kt`, `LocalNotification.kt`, `NotificationChannelManager.kt`, `LocalNotificationRestoreReceiver.kt`, `TimedNotificationPublisher.kt`, `dist/esm/definitions.d.ts`, `README.md`, `android/build.gradle`, `android/proguard-rules.pro`, `package.json`
- `@capacitor-community/keep-awake` 8.0.1 tarball: `KeepAwakePlugin.java`, `dist/esm/web.js`, `definitions.d.ts`, `android/src/main/AndroidManifest.xml`, `package.json`
- `@capacitor/haptics` 9.0.0 tarball: `definitions.d.ts` (`vibrate`), `AndroidManifest.xml` (`VIBRATE`)
- `node_modules/@capacitor/core` 9.0.0 `dist/index.js` (`registerPlugin`, `isPluginAvailable`, UNIMPLEMENTED) and `node_modules/@capacitor/android` `Bridge.java` (permission state mapping)
- In-repo files read this session: `src/db/schema.ts`, `src/db/sessionRepo.ts`, `src/platform/haptics.ts`, `src/domain/units.ts`, `src/domain/time.ts`, `src/app/backup/scheduler.ts`, `src/domain/backup/format.ts`, `src/ui/screens/Session.tsx`, `src/ui/session/ExerciseCard.tsx`, `src/ui/screens/Settings.tsx`, `package.json`, `android/app/build.gradle`, plus `spikes/device-spike/*`, `01-11-SUMMARY.md`, Phase 2 plans 02-05 to 02-12 and the unmerged 02-06/02-07 worktree files
- https://developer.android.com/develop/background-work/services/alarms/schedule (USE_EXACT_ALARM vs SCHEDULE_EXACT_ALARM, revoke behaviour, boot)
- https://developer.android.com/training/monitoring-device-state/doze-standby (nine-minute `allowWhileIdle` limit)
- https://developer.android.com/build/manage-manifests (merge Table 1, `tools:node`, merger report path)
- https://developer.android.com/reference/android/app/NotificationChannel (`setSound` text)
- `gsd-tools query package-legitimacy check` output for both packages; `npm view` for versions, dist-tags, publish times, install scripts

### Secondary (MEDIUM confidence)
- https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API (secure context, visibility, re-acquire)
- raw `mdn/browser-compat-data` `api/Navigator.json` and `api/WakeLock.json` (`webview_android: "mirror"`, Chrome 84)

### Tertiary (LOW confidence)
- AOSP internals for `canScheduleExactAlarms()` with `USE_EXACT_ALARM`, default channel sound and Doze exemptions: recalled, not read (A1, A2, A4)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. Nothing new except two spike-proven plugins whose real sources were read.
- Architecture: HIGH for the math, data and port shapes; MEDIUM for hook details that depend on unmerged Phase 2 files.
- Plugin behaviour (F1-F10): HIGH where quoted from source; MEDIUM/LOW where marked [ASSUMED].
- Device behaviour (Doze, exact alarm on the phone, WebView wake lock, R8): LOW until the device checklist runs.
- Pitfalls: HIGH.

**Research date:** 2026-12-05
**Valid until:** 2026-12-12 for the plugin findings (Capacitor 9 is days old and local-notifications 9.0.0 is five days old, so a 9.0.1 could change behaviour; re-check `npm view` at install time); 30 days for the rest.
