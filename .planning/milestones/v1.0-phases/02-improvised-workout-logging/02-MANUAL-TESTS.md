---
phase: 02-improvised-workout-logging
status: pending
source: [02-01..02-11 SUMMARY phone-only checks, 02-UI-SPEC.md, 02-CONTEXT.md]
created: 2026-12-05
---

# Phase 2 phone checklist

Everything here needs the Android phone (OnePlus 7 Pro, WebView 157) because a browser cannot show it:
touch momentum, hardware Back, the on-screen keyboard, the display cutout and gesture bar, process
kill, haptics and system font scale. The browser half is proven by `e2e/session.spec.ts` and the rest
of the e2e suite.

Mark each item `[x]` when it behaves as expected, or write what you saw next to it. Items marked
"decision" are choices for you to confirm or change, not pass or fail.

Rules for these checks, because the phone is the device of record:

- Never uninstall the app. Uninstalling deletes all data. Install over the existing app.
- Keep the release keystore outside the repository. Nothing in this checklist needs it opened,
  copied or committed.
- The checks write test sessions to the phone. The last section removes them.

## 0. Before anything else

- [ ] **0.1 Export data and keep the file.** Settings, Export data, share the file to somewhere off
  the phone (Drive, or the Files app, then copy it to the computer). Expected: an export
  JSON file exists outside the phone. If something goes wrong later, Import data restores it.
  Proves: DATA-01, T-02-23.
- [ ] **0.2 Build and install the phone build the way RELEASING.md describes.** You run it, on the
  computer: set `JAVA_HOME` and `ANDROID_HOME`, then `bash scripts/build-android.sh` (see "Release
  steps" and "Prerequisites" in RELEASING.md), then install `dist-release/training-X.Y.Z.apk` over
  the existing app (see "Installing on the phone"). Expected: Settings shows the new Version and
  Build, and the data from 0.1 is still there (Sessions, Sets and Custom exercises counts
  unchanged). Never uninstall to fix an install problem.
- [ ] **0.3 First launch seeds the catalogue.** Open the app after installing. Expected: Train
  appears without a visible stall; Improvise, then typing `bench` in the Start sheet finds
  "Barbell Bench Press" (the 739 bundled exercises are not counted in Settings, which shows
  `Custom exercises` 0 on a clean install). Proves: SESS-01 catalogue, 02-05 seed.

## 1. Wheels and Log

- [ ] **1.1 Wheel feel (LOG-01, 02-01 item a).** Start a session, open Log set 1. Flick each of
  the three wheels hard and tap Log at once, 10 times (use different wheels and let your thumb
  drift into a neighbouring wheel on some). Expected: every logged row shows exactly the value the
  wheel came to rest on; a value that was still moving is never written. Also confirm that
  momentum and snapping feel natural, and that a value tapped (neighbour tap) scrolls to it.
- [ ] **1.2 `scrollend` on WebView 157.** Same flicks as 1.1. Expected: the Log button text updates
  right after each wheel stops (no lag of about a tenth of a second beyond the snap).
- [ ] **1.3 Real sheet, not just the harness.** Do 1.1 about 50 times in total across a session.
  Expected: not one mismatch between the resting value and the logged row.
- [ ] **1.4 Tall card.** Log 15 or more sets on one exercise. Expected: the card grows without an
  inner scroll and the sticky `Log set N` button stays reachable above the gesture bar.
- [ ] **1.5 Haptics (needs a build that contains plan 02-12).** The native Haptics plugin
  (`@capacitor/haptics` 9.0.0) is now installed and synced into the Android project, so install a
  build made after 02-12 (see 0.2) and flick each wheel in the Log sheet. Expected: one short native
  tick per wheel value step, no buzz storm on fast flicks, a light impact when a set is logged;
  nothing vibrates when the sheet is cancelled. If the native tick is missing on a build that
  contains 02-12, note it as a defect. Proves: LOG-01 feel.
- [ ] **1.6 Large font scale.** Android Settings, Display, Font size: 130% and then 150%. Open
  Train, the Start sheet, a session with sets, the Log sheet and the Finish dialog. Expected: no
  clipped text, the wheels are still usable (their row pitch is fixed on purpose), Log and Cancel
  are still reachable. Put the font scale back afterwards.
- [ ] **1.7 TalkBack (optional).** With TalkBack on, open the Log sheet. Expected: the title is
  announced, each wheel reads as "Weight, kg", "Reps" and "Reps in reserve", and
  "Set n logged: ..." is announced after Log; focus returns to `Log set N+1`.

## 2. Back button matrix (PLAT-03, UI-SPEC "Android back and system behaviour")

Press the hardware or gesture Back once per row. Expected result is in the right column. After each
row check the session is still active (Train shows the Active session card, or you are on
`/session`).

- [ ] **2.1** Finish or Discard dialog open: the dialog closes, nothing is finished or deleted.
- [ ] **2.2** Remove exercise dialog open (an exercise that has sets): closes it, the card stays.
- [ ] **2.3** Stale dialog ("Session still open", see 5.1): closes it, Train shows the Active
  session card, the session is still active.
- [ ] **2.4** New exercise sheet open over search: closes only that sheet; the search and the typed
  text are kept.
- [ ] **2.5** Start, Add or Swap sheet open: closes it, nothing changes, nothing is written.
- [ ] **2.6** Log sheet open: closes it, nothing is logged.
- [ ] **2.7** Session menu open: closes the menu only.
- [ ] **2.8** `/session` with nothing open: the app minimises. Reopen from recents: you are on
  `/session` with every set. The session is never ended or discarded by Back.
- [ ] **2.9** Settings: Back returns to Train. Train with no history: Back minimises the app.

## 3. Keyboard, status bar, notch and gesture bar

- [ ] **3.1 On-screen keyboard (02-04, 02-08, 02-10).** Open the Start sheet, then the Add exercise
  sheet. Tap the label field and the exercise search. Expected: the label field and the search
  input both stay visible above the keyboard; the results list scrolls above the keyboard; nothing
  important hides behind it; the error line under the search stays visible. Then type a name with
  no match and tap Create: the New exercise sheet is reachable one-handed with the keyboard open and
  `Create exercise` is not hidden by it.
- [ ] **3.2 System bars (02-03).** Open Train, Workouts, Stats, Settings, `/session`, the Start sheet,
  the Add sheet, the Log sheet and the Finish dialog. Expected: headers and sheet titles clear the
  status bar and the display cutout; the bottom nav, the last card, the Log set button and the
  sheet buttons clear the gesture bar. Settings and `/session` have no bottom nav.
- [ ] **3.3 Header at 360 and 390 px (02-07).** On `/session` with a long label: the label shows an
  ellipsis; the Finish pill and the 48 px menu button do not overlap or wrap. The danger red reads
  clearly in the dialog and the menu; the Finish confirm is the only lime button in its dialog.
- [ ] **3.4 One-handed reach (02-04, 02-10).** With one thumb, reach the Add exercise row at the
  bottom of a long card list, and the 48 px Swap and Remove buttons next to a two-line exercise
  name. The recent-label chips scroll sideways without scrolling the sheet.
- [ ] **3.5 Search at a narrow width.** In the Add sheet type
  `Wide-Grip Decline Barbell Bench Press` (or any very long bundled name). Expected: the name wraps
  inside its row, no sideways scroll, nothing cut off by the screen edge.

## 4. Losing no set (SESS-10)

- [ ] **4.1 Force-stop.** Start a session and log a set. Right after the Log, on the computer run
  `adb shell am force-stop com.jophj.training` (or Android Settings, Apps, Training, Force stop).
  Reopen the app. Expected: it lands on `/session`, the same session, every set present, including
  the one logged just before the stop.
- [ ] **4.2 Phone restart.** Log a set, restart the phone, reopen the app. Expected: same result as
  4.1 (strict durability).
- [ ] **4.3 Finish then reopen.** Finish a session, close the app, reopen it. Expected: Train shows
  no Active session card. With a backup folder chosen, a `training-backup` file is written about
  three seconds after Finish.

## 5. Stale session guard (SESS-12)

- [ ] **5.1 Stale dialog.** Start a session, log a set, then leave it idle for more than 6 hours (or
  set the phone clock 7 hours ahead; set it back afterwards, with the session left untouched
  meanwhile), then reopen. Expected: Train shows "Session still open" with the label and the last
  activity time. Check each button:
  - [ ] Resume session: opens `/session` with the sets.
  - [ ] Finish at last set: Duration ends at the last set, not now; the rolling backup runs.
  - [ ] Discard session: asks nothing more than its dialog says and deletes the session.
  - [ ] Back closes the dialog and leaves the session active (see 2.3).
  - [ ] The three buttons are at least 48 px high and readable at 360 px width.

## 6. Decisions and content for you to confirm

- [ ] **6.1 Dumbbell convention (decision, CONTEXT, 02-06).** The wheel value is recorded as entered,
  which for dumbbells is one dumbbell's weight, and volume uses it as recorded; the Log sheet does
  not say so. Confirm this is what you want, or note a change (for example a label, or doubling).
- [ ] **6.2 Exercise override list (decision, 02-05).** Open `scripts/exercise-overrides.json` and
  read the names and aliases for the lifts you actually do. Typing `bench`, `db press`, `ohp`, `rdl`,
  `squat`, `pullup`, `incl` and your own shorthand should put the lift you mean first. Note any
  alias or name to add or change.
- [ ] **6.3 Warm-up-first prefill (decision, LOG-02, 02-06).** The prefill follows the last session
  literally: if last time's set 1 was a 20 kg warm-up, set 1 now prefills at 20 kg, not at the
  first working weight. Confirm this is acceptable, or note a change.
- [ ] **6.4 Same exercise added twice (decision, 02-10, UI-SPEC open question).** In a session that
  already has Barbell Bench Press, open Add exercise and pick Barbell Bench Press again. Expected:
  no duplicate card; the existing card opens. Confirm, or note that you want a second card.
- [ ] **6.5 Done before column (02-08).** In the Start sheet, a lift you did earlier shows its top
  set and when ("82.5 × 7", "3 days ago") against what you really did.
- [ ] **6.6 Tone.** Read the Train, Start, session, Log and dialog screens. Expected: no praise,
  streak or badge wording, no exclamation marks, no emoji. Weights read in kg, effort reads as RIR.

## 7. Clean up (RELEASING.md "Test-data hygiene")

- [ ] **7.1 Remove the test sessions.** On the phone, import `fixtures/export-v1-empty.json` (Settings,
  Import data). Expected: Settings shows 0 sessions, 0 sets and 0 custom exercises; the backup
  folder setting stays.
- [ ] **7.2 If real data existed**, import the file you exported in 0.1 right after 7.1. Expected:
  Settings shows the counts you noted before the checks. Delete nothing before this check passes.
