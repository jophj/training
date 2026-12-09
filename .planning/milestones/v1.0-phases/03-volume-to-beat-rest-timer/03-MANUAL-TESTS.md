---
phase: 03-volume-to-beat-rest-timer
status: pending
source: [03-01..03-09 SUMMARY phone-only checks, 03-10-PLAN.md, 03-11-PLAN.md, 03-CONTEXT.md, 03-RESEARCH.md, 03-UI-SPEC.md]
created: 2026-12-05
---

# Phase 3 phone checklist

Everything here needs the Android phone (OnePlus 7 Pro, Android 17, WebView 157) because a browser
cannot show it: a locked screen, Doze, the notification shade, system permission dialogs, the
Alarms and reminders screen, keep-awake, vibration, a release build under R8, and the look on a real
360 to 412 px screen. The browser half is proven by `e2e/volume.spec.ts` (volume card, card
comparison, LAST column, the 360 px backstops) and `e2e/rest-timer.spec.ts` (rest timer with a
controlled clock, shorten, reload, rest over, Hide, Skip).

Items (a) to (p) are the plan's device list; (q) is the in-app vibration fallback named in plan
03-11; (r) to (u) collect the remaining phone-only checks from the 03-01 to 03-09 SUMMARY files.
Items that need the native plugins (`@capacitor/local-notifications`, `@capacitor-community/keep-awake`)
need the APK built after plan 03-11, which installed both (the user confirmed them on 2026-12-05).
Run them on that build.

Mark each item `[x]` in its Result line when it behaves as expected, or write what you saw. Items
marked "decision" are choices for you to confirm or change, not pass or fail.

Rules for these checks, because the phone is the device of record:

- Never uninstall the app. Uninstalling deletes all data. Install the release build over the
  previous version (RELEASING.md, "Installing on the phone").
- Keep the release keystore outside the repository. Nothing in this checklist needs it opened,
  copied or committed.
- Export data first (Settings, Export data, share the file off the phone). The checks write test
  sessions to the phone; the last section removes them.
- Unplugged, screen off and 2-minute rests are the realistic case. A rest of 2:00 is the default;
  Settings, Session, Rest time changes it.

## 0. Before anything else

### 0.1 Export data and keep the file

- Setup: current release build installed.
- Steps: Settings, Export data, share the file to somewhere off the phone (Drive, or Files then
  the computer).
- Expected: an export JSON file exists outside the phone. If something goes wrong later, Import
  data restores it.
- Result: [ ]

### 0.2 Install the Phase 3 build over the previous version

- Setup: you run this on the computer after plan 03-11 has landed: `JAVA_HOME` and `ANDROID_HOME`
  set, then `bash scripts/build-android.sh` (RELEASING.md "Release steps"), then install the
  signed APK over the existing app.
- Steps: open Settings.
- Expected: Version and Build are the new ones; Sessions, Sets and Custom exercises counts are
  unchanged from 0.1. Train opens without a visible stall.
- Result: [ ]

## 1. Rest alert (LOG-06)

### (a) Locked-screen rest alert

- Setup: release build, notification permission allowed (see (d)). Rest time 2:00 (or 0:30 to save
  time).
- Steps: start a session, log a set, press the power button to lock the screen, wait for the
  rest to end.
- Expected: at the rest end a heads-up notification titled "Rest over" appears on the lock screen,
  the phone vibrates and makes no sound. Tapping it unlocks to the app on `/session` with the
  rest bar showing "Rest over" and a counting-up time.
- Result: [ ]

### (b) Back-to-back 2-minute rests in Doze

- Setup: phone unplugged, release build, rest time 2:00. Capacitor documents that allowWhileIdle
  alerts can fire at most once per about 9 minutes per app under Doze, so this is the case that
  matters (RESEARCH F9).
- Steps: log a set, switch the screen off, and leave it for more than 10 minutes. Log again after
  each alert (screen on, log, screen off) so there are at least four back-to-back rests. Write down,
  for each alert, the time the rest should have ended and the time the notification arrived.
- Expected: every alert arrives. Note each delay. A delay of seconds is fine; a delay of minutes is
  recorded as a finding (the in-app timer still shows the correct time on return).
- Result: [ ]  (delays: )

### (c) Early log cancels the alert; delivered alerts are removed

- Setup: release build, permission allowed.
- Steps: (1) log a set, wait until about 20 s remain, log the next set before the rest ends, lock
  the screen and wait out the first rest's original end time. (2) Let a rest end with the screen
  locked so "Rest over" is delivered, unlock without tapping it, then log the next set. (3) Log a set,
  let the rest end with the screen locked, unlock, then tap Hide on the "Rest over" bar; start another
  rest and tap Skip while it runs; check the shade after each. (4) Repeat (2) and then Finish the session. (5) Repeat (2) and then
  Discard the session.
- Expected: (1) no alert at the first rest's old end; one alert at the new rest's end. (2), (4) and (5)
  the delivered "Rest over" notification disappears from the shade as soon as the next set is
  logged, Skip is tapped, or the session is finished or discarded (Hide only hides the bar; note
  whether the notification stays).
- Result: [ ]

### (d) Permission offer on a fresh install, first rest only

- Setup: a fresh install of the release build where the offer flags are unset: an emulator or a spare
  device. Never uninstall the phone's real copy to get a fresh state (that deletes its data). On the
  real phone you can only check the offer if you have not answered it yet.
- Steps: open the app, start a session, log the first set.
- Expected: nothing is asked at app start or session start. The first rest shows the offer "Rest
  alerts need notification permission." above the timer, with Turn on alerts and Dismiss. The
  system dialog opens only from Turn on alerts. Allow: the current rest's alert is scheduled and
  fires on the locked phone. Dismiss: the offer never returns.
- Result: [ ]

### (e) Denied once, then denied again

- Setup: permission not yet decided (or reset), release build.
- Steps: Turn on alerts from the offer or from Settings, Session, Rest alerts, and deny the
  system dialog. Open Settings. Tap Turn on alerts and deny again.
- Expected: after the first denial, Settings shows Rest alerts "Off" with a Turn on alerts button
  that opens the dialog again. After the second (permanent) denial Settings shows "Off" with the
  Android-settings helper text and no button. Changing the permission in Android settings and
  returning updates the row without restarting the app.
- Result: [ ]

### (f) Exact alarms

- Setup: Android 13 or newer, release build, notification permission allowed.
- Steps: (1) Open Settings, Session, Rest alerts. (2) In Android Settings, Apps, Training,
  Alarms and reminders, turn the permission off, return to the app. (3) Tap Open alarm settings
  from the Settings row or the exact offer on the next rest and turn it back on.
- Expected: (1) "On" with `USE_EXACT_ALARM` granted at install. (2) Settings shows "May arrive
  late"; on the next rest the offer "Rest alerts may arrive late on this phone." shows once. (3)
  Open alarm settings opens the Alarms and reminders screen for the app, and returning shows "On"
  again without a restart.
- Result: [ ]

### (g) Keep-awake over a full session

- Setup: release build with the keep-awake plugin, Android screen timeout set to 30 seconds,
  Settings, Session, Keep screen on set On.
- Steps: start a session and leave the phone untouched on `/session` for more than a minute. Then
  press Home, wait, come back through recents, and leave it again. Turn the setting Off and repeat.
  Turn it On again, then Finish.
- Expected: the screen stays on through the whole session, including after backgrounding and
  returning. With the setting Off the screen times out after 30 s. After Finish (and after
  Discard) the screen times out normally.
- Result: [ ]

### (h) Battery saver

- Setup: Android battery saver on, phone unplugged, release build.
- Steps: log a set, lock the screen, wait for the rest to end.
- Expected: the alert still arrives. Note any delay.
- Result: [ ]  (delay: )

### (i) Notification channel

- Setup: release build, at least one alert delivered.
- Steps: Android Settings, Apps, Training, Notifications, "Rest timer".
- Expected: importance High (heads-up), vibration on, no sound. If the silent sound resource
  (`rest_silent.wav`) misbehaves (a click, a default tone), note it: the fallback is a new channel
  id with sound off (RESEARCH Open Question O1, F4). The channel id is `rest-timer-v1`; changing it
  needs a new APK and this checklist again.
- Result: [ ]

### (j) Force-stop and reboot during a rest

- Setup: release build, permission allowed, rest time 2:00.
- Steps: (1) log a set, then force-stop the app (Android Settings, Apps, Training, Force stop, or
  `adb shell am force-stop com.jophj.training`), reopen before the rest ends. (2) Log a set, force-stop,
  wait until after the rest end, reopen. (3) Log a set and restart the phone, leave it locked.
- Expected: (1) the app opens on `/session` with the remaining time correct and the alert set again
  for the future end, and it fires. (2) the bar shows "Rest over" with the time since the end and no
  new alert is scheduled for the past end. (3) the alert still fires after the reboot (RESEARCH F6).
  If it does not, note whether the reboot happened before or after the end.
- Result: [ ]

### (k) Signed release APK under R8

- Setup: the release APK from the build, not a debug build.
- Steps: on the computer run `bash scripts/verify-apk.sh <apk> <versionName> <versionCode>` (the
  build script already runs it). It checks the signature, that the build is not debuggable and that the
  permissions in `aapt2 dump permissions` match its allowlist (`check_permissions`): INTERNET, VIBRATE,
  POST_NOTIFICATIONS, USE_EXACT_ALARM, RECEIVE_BOOT_COMPLETED, WAKE_LOCK and SCHEDULE_EXACT_ALARM with
  max SDK 32 are required, the androidx dynamic-receiver permission is allowed, and anything else fails
  the check; add a legitimate new permission to the list in the script with a comment, never silently.
  `bash scripts/verify-apk.sh --self-test` proves the check without an SDK or APK. This is also the
  first time the real `aapt2` line format and the merged manifest are seen: if the check rejects a
  correct APK, read the printed dump and adjust the parser. Then repeat item (a) on that APK.
- Expected: the script prints that the permissions match the allowlist and exits 0, with
  SCHEDULE_EXACT_ALARM carrying maxSdkVersion 32 in the dump (the app line replaces the plugin's
  unlimited one). The locked-screen alert in (a) works under R8 (the plugin classes are kept in
  `proguard-rules.pro`; Pitfalls 13 and 14).
- Result: [ ]

### (l) Notification body with a 40-character exercise name

- Setup: release build, permission allowed. Create a custom exercise named with 40 characters, for
  example `Incline Dumbbell Press Close Neutral Gr`.
- Steps: log a set of it, lock the screen, let the rest end, look at the notification on the lock
  screen and expand it in the shade.
- Expected: the body reads "{exercise} · 2:00 rest" and Android shortens the name with an ellipsis
  where it must. The notification is not broken (no empty body, no overlap with the title).
- Result: [ ]

### (m) Bodyweight on the phone

- Setup: release build, a bodyweight exercise (for example a custom "Weighted Dip"), no bodyweight
  entry yet.
- Steps: (1) Open the exercise card menu and tick Count as bodyweight. (2) On the card tap Enter
  next to "Bodyweight not set". (3) Type `82,4` on the decimal comma keyboard and Save. (4) Log a set
  with added load. (5) Open Log set for the next set and read the wheel label.
- Expected: (1) the KG cells switch to "BW+n" (or "BW" with nothing added) at once and the change is
  announced. (2) the Bodyweight sheet opens with the decimal keypad and the field focused, and the
  sheet clears the gesture bar and the keyboard. (3) "82,4" is accepted as 82.4. (4) the session
  volume total changes by (bodyweight + added load) x reps once an entry exists; before the entry the
  card shows "Bodyweight not set. Bodyweight sets count added load only." (5) the wheel is named
  "Added weight, kg" and the prefill line reads like "Previous set: BW+10 × 8 · RIR 2". Android Back
  closes the Bodyweight sheet without saving.
- Result: [ ]

### (n) Foreground banner over the live screen (decision)

- Setup: release build, permission allowed, `/session` open and in front.
- Steps: log a set and keep the app open and visible until the rest ends.
- Expected: the rest bar switches to "Rest over" and the phone vibrates once. Look at whether
  Android also shows a heads-up banner over the open app at the same moment (Pitfall 15). Nothing is
  broken either way. Decide: keep the banner (it can read as a duplicate of the bar) or have it
  suppressed while the app is in front (CONTEXT, Claude's discretion; a change is a small follow-up).
- Result: [ ]  (decision: keep / change)

### (o) Notification tap, app alive and app swiped away

- Setup: release build, permission allowed.
- Steps: (1) Log a set, press Home, wait for the alert, tap it. (2) Log a set, swipe the app away from
  recents, wait for the alert, tap it. (3) Repeat (1) with Settings open instead of `/session`.
- Expected: each tap opens the app on `/session` with the live session and the rest bar showing
  "Rest over". Nothing is finished or discarded by the tap.
- Result: [ ]

### (p) The look at 360 to 412 px, and dumbbell volume (decision)

- Setup: release build. Use Android display size at the smallest and the default setting (about 360 and
  about 412 dp). A session with a 5-digit total against last time helps (log large sets, or
  import a backup that has them; the e2e fixture `narrowBackup()` in `e2e/phase3-data.ts` builds
  one, 12,345 against 13,775).
- Steps: open `/session` and look at the volume card, the exercise card (volume line, bar, e1RM
  line, "Last: ..." line), the set grid with a `BW+12.5` and a `BW+112.5` cell, and the collapsed
  card summary. Check the sticky Log set button with 5 or more pending rows and with the rest bar
  showing; on a screen shorter than 700 px tall note how much of the card list stays visible
  (UI-SPEC assumption: no compact layout; the scroller keeps about 330 px at 640 px).
- Expected: the volume card's right side wraps to its own line and nothing is clipped; a long label
  is one line with an ellipsis while the date never truncates; `BW+112.5` breaks after "BW" onto a
  second line and the row grows; the collapsed summary is one line with an ellipsis; the sticky Log
  set button clears the rest bar with a 16 px gap and the gesture bar; the card grid reads clearly.
  Decision: dumbbell volume is as recorded (one dumbbell's weight x reps, Phase 2 open confirmation):
  confirm it or note a change.
- Result: [ ]  (decision: dumbbell volume as recorded yes / change)

### (q) In-app rest end without a native alert

- Setup: release build. Either deny notification permission (or never allow it), or test before
  the Haptics plugin from plan 02-12 is installed.
- Steps: log a set and keep `/session` open and visible until the rest ends.
- Expected: the rest bar switches to "Rest over" and the phone vibrates once (the `navigator.vibrate`
  fallback from 03-03, `VIBRATE` declared by 03-07). With a native alert pending the app adds no
  vibration of its own, so only the alert vibrates.
- Result: [ ]

## 2. Remaining phone-only checks from the plan summaries

### (r) Rest bar, volume bar and settings controls by feel (03-01, 03-02, 03-03)

- Setup: release build.
- Steps: (1) On `/session` with a session that has a baseline, look at the volume bars. (2) Cross
  last time's total. (3) Open Settings, Session: operate the Keep screen on switch, the Rest time
  select and the Rest alerts row one-handed. (4) Cold-start the app on `/session`. (5) Lock the
  phone mid-rest and reopen after the rest ended.
- Expected: (1) lime fill on the dark track, a 2 px marker clearly visible, on both bars. (2)
  nothing changes colour, animates or gains wording when the total passes last time: only the
  numbers change ("to go" becomes "+n"). (3) 48 px rows, the Rest time select opens the native
  picker listing 0:30 to 5:00. (4) the volume card slot shows no visible layout jump before the
  first answer. (5) the bar shows the right remaining or "Rest over" time on the first paint.
- Result: [ ]

### (s) Exercise menu and Android Back (03-08, 03-05)

- Setup: release build, a session with an exercise that has sets.
- Steps: open the Exercise menu, then press Back; open it again and tap Count as bodyweight; open
  the Bodyweight sheet and the delete-entry dialog (Settings, Bodyweight) and press Back in each.
- Expected: the menu button and both items are comfortable one-handed (48 px); Back closes the open menu,
  sheet or dialog without leaving the session, saving or deleting anything.
- Result: [ ]

### (t) Rest offer and Rest alerts row layout at 360 px (03-09)

- Setup: release build, the offer showing (a fresh permission state), 360 px display size.
- Steps: look at the offer above the rest timer and at Settings, Session, Rest alerts in each state
  (On, May arrive late, Off, Not available).
- Expected: the offer text wraps to two lines at most, the buttons are 48 px, the main timer row keeps
  its 56 px height, and each Settings state shows only the one action that can fix it.
- Result: [ ]

### (u) Screen reader pass (optional, 03-06)

- Setup: TalkBack on, release build, a session with last-time sets.
- Steps: swipe through the set grid and the rest bar.
- Expected: a pending row reads "Set 3, not logged"; a row with last time reads like "Last time: 80 kg
  × 8, RIR 2" then "Logged"; the rest bar timer is readable and "Rest over." is announced once at
  the end.
- Result: [ ]

## 3. Clean up (RELEASING.md "Test-data hygiene")

### 3.1 Remove the test sessions

- Setup: finished with the checks.
- Steps: on the phone import `fixtures/export-v1-empty.json` (Settings, Import data). If real data
  existed, then import the file you exported in 0.1.
- Expected: Settings shows the counts you noted before the checks (0 sessions, 0 sets and 0 custom
  exercises if the phone was clean). Delete nothing before this passes. Set Android's display size,
  screen timeout and battery saver back to what they were.
- Result: [ ]
