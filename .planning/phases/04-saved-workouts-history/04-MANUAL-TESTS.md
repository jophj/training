---
phase: 04-saved-workouts-history
status: pending
source: [04-01..04-10 SUMMARY phone-only checks, 04-UI-SPEC.md, 04-CONTEXT.md, 04-11-PLAN.md]
created: 2026-12-05
---

# Phase 4 phone checklist

Everything here needs the Android phone (OnePlus 7 Pro) because a browser cannot show it: hardware
Back, the on-screen keyboard, the display cutout and gesture bar, wheel momentum and haptics,
TalkBack, the real device font at 360 to 412 px and a cold start onto a deep link. The browser half
is proven by `e2e/workouts.spec.ts` (create a workout, start it, reorder, finish with one switch on,
the unswitched change never applied, edit and delete) and `e2e/history.spec.ts` (browse, edit a set
and see it as the next prefill, delete a set, save as workout, and the 360 px layout backstops).

Use a release build installed over the Phase 3 build. Mark each item `[x]` when it behaves as
expected, or write what you saw on its Result line. Nothing here is a blocker for the phase.

Rules for these checks, because the phone is the device of record:

- Never uninstall the app. Uninstalling deletes all data. Install over the existing app
  (RELEASING.md, "Installing on the phone").
- Keep the release keystore outside the repository. Nothing in this checklist needs it opened,
  copied or committed.
- The checks write test sessions and workouts to the phone. The last section removes them.

## 0. Before anything else

- [ ] **0.1 Export data and keep the file.** Setup: the Phase 3 build is on the phone. Steps:
  Settings, Export data, share the file to somewhere off the phone. Expected: an export JSON file
  exists outside the phone. If something goes wrong later, Import data restores it. Note the
  Sessions, Sets and Custom exercises counts shown in Settings.
  Result:

## 1. Upgrade and Train

- [ ] **1.1 Upgrade keeps data (D-01, plan 04-01).** Setup: build the Phase 4 APK the way
  RELEASING.md describes and install it over the Phase 3 build. Steps: open the app, then
  Settings. Expected: Version and Build are the new ones; Sessions, Sets and Custom exercises
  counts are unchanged from 0.1; there is no migration prompt and no wait on a blank screen; Train
  opens with your earlier sessions behind it (Workouts, History lists them).
  Result:
- [ ] **1.2 Train at 360 and 390 px (04-04, 04-05).** Setup: at least one saved workout with five
  exercises that has been done, and one finished session. Steps: open Train at the normal display
  size, then Android Settings, Display, Display size (smaller and larger) to reach about 360 and
  390 px widths. Expected: the Improvise field first, then Saved workouts with the Start pills,
  then the Last-session card. A saved row's meta (`5 exercises · last Mon 30 Nov · 11,400 kg`)
  wraps to two lines and the row grows; the name stays on one line with an ellipsis when long. The
  Last-session card shows `11,400` and `1 h 12` on one line each and its heading ends in an
  ellipsis on a long label; the whole card is at least 48 px high and opens the session. Each
  Start pill is reachable with one thumb.
  Result:
- [ ] **1.3 Start from a saved workout (SESS-03, 04-05).** Steps: tap Start on a saved workout.
  Expected: `/session` opens at once on the first exercise (its card expanded, the others
  collapsed in saved order); the pill disables for the moment of the write; while the session is
  active the Start pills are not shown on Train.
  Result:

## 2. Changing the session and finishing it

- [ ] **2.1 Reorder sheet (SESS-09, 04-06).** Setup: a session started from a saved workout with at
  least three exercises. Steps: session menu, Reorder exercises, move an exercise up and another
  down with the 48 px arrows, tap Done; open it again and close it with hardware Back; open it
  once more and close it with a tap on the backdrop. Expected: the sheet is at most 85% of the
  screen height, Done is 56 px and the bottom padding clears the gesture bar; each move shows at
  once and focus stays on the moved row; Back and the backdrop close it without changing the
  order; the expanded card stays expanded after the sheet closes.
  Result:
- [ ] **2.2 Finish sheet (SESS-13, 04-02).** Setup: a session from a saved workout where you
  removed one exercise, swapped one for another with a long name, added one with a set and
  reordered. Steps: Finish session. Expected: the sheet lists Remove, Replace, Add and the order
  line, all switches off and `{workout} stays as it is.` below; the switch rows are comfortable to
  tap one-handed; long names wrap beside a top-aligned switch with no sideways overflow; with
  many changes the body scrolls and the title and the footer stay visible, the footer clearing
  the gesture bar. Switch one on, tap Keep logging, open Finish again: the switch is still on.
  Hardware Back on the sheet equals Keep logging (nothing written); a second Back minimises the
  app. Switch on only the order change and finish: the saved workout follows the session order and
  the removed exercise is still in it.
  Result:

## 3. Workout editor

- [ ] **3.1 Editor ergonomics and the discard guard (TMPL-01, TMPL-02, 04-01, 04-08).** Steps:
  Train, New workout. Tap Name and Session label with the keyboard open, add an exercise, add
  another, use Move up, Move down and Remove, then Save workout. Edit it again and make a change,
  then tap Back, choose Keep editing, tap Back again, then Discard changes. Open the workout menu
  and Delete workout. Expected: the keyboard never covers the focused field or Save workout (the
  editor scrolls, nothing is pinned to the bottom); header Back, Save workout and the menu are
  48 px and thumb-reachable; after picking an exercise focus lands on its row's Move up button
  and is not pulled back to the Add row; a duplicate pick closes the sheet, scrolls to the row and
  outlines it until the next edit; row buttons are comfortable at 360 px with a long exercise
  name (two-line clamp); the discard dialog asks again after Keep editing; the delete dialog names
  the workout and its text is factual; Delete workout is in the danger colour.
  Result:

## 4. Hardware Back

- [ ] **4.1 Back matrix (04-UI-SPEC, 04-01, 04-07, 04-08, 04-10).** Steps and expected, one line
  each:
  - Editor with no changes: Back goes to where it was opened from (Train, Saved, or the history
    detail after Save as workout).
  - Editor with changes: Back opens Discard changes?; Keep editing, then Back asks again.
  - Editor with the workout menu, a dialog or the search sheet open: Back closes only that layer.
  - History detail with nothing open: Back goes to History, then the tab root rule applies.
  - History detail with the Edit-set sheet, the Exercise menu, the Session menu or a delete dialog
    open: Back closes only that layer and writes nothing; with a delete dialog opened from the
    sheet, Back closes the dialog first, then the sheet.
  - Saved, then History, then Back: leaves the Workouts tab in one press, not back to Saved.
  - Cold start onto a deep link: force-stop the app, then on the computer run
    `adb shell am start -a android.intent.action.VIEW -d "https://localhost/#/history/{id}"` with a
    real session id (or reload the app while on the detail). Back lands on History, then
    minimises on the list. The same for `#/workouts/new` and `#/workouts/{id}`, which land on
    Workouts.
  - `/session` with nothing open: Back still minimises the app.
  Result:

## 5. History

- [ ] **5.1 History detail edits on the device (HIST-02, 04-07, 04-10).** Setup: a finished session
  with at least two exercises. Steps: open it from History. Tap a set, flick a wheel in the
  Edit-set sheet and tap Save set at once. Add a set from the card menu. Delete a set. Rename the
  label. Save as workout. Change an exercise (long name). Delete an exercise, then the session.
  Expected: the three wheels feel the same as in the Log sheet (momentum, haptic ticks) and the
  stored value is the one the wheel came to rest on; Add set 13 and Close without saving each stay
  on one line at 360 px; the keyboard does not cover the field or buttons in Rename label and
  Save as workout, the field is focused on open and menu rows are 48 px; the menu hands over to
  the sheet with no focus flash or stuck overlay; the Change exercise banner wraps cleanly for a
  long name; delete set, delete exercise and delete session ask first, their buttons in the
  danger colour, with factual text; a long label ends in an ellipsis in the header.
  Result:
- [ ] **5.2 History list (HIST-01, 04-09).** Setup: finished sessions with a 40-character label among them;
  for the Show more check, at least 31 finished sessions (skip that part with fewer). Steps:
  Workouts, History. Expected: a row with a 40-character label keeps the date on one line,
  cuts the label with an ellipsis, and `11,400 kg · 17 sets · 1 h 12 min` fits on one line; the
  Saved and History segment items are comfortable to tap one-handed and the selected one is clearly
  distinguishable; Show more sessions extends the list below the button without the scroll
  jumping to the top.
  Result:
- [ ] **5.3 Export then import with saved workouts (DATA-02, DATA-03).** Setup: at least one saved
  workout and one session started from it. Steps: Settings, Export data, share the file off the
  phone, then Import data with the same file and confirm. Expected: the workouts and the order of
  their exercises survive, sessions that started from a workout still say `From {workout}` in
  their detail, and the counts in Settings are unchanged.
  Result:

## 6. Accessibility, insets and tone

- [ ] **6.1 TalkBack (04-01, 04-06, 04-07).** Steps: turn TalkBack on and use the editor, the
  reorder sheet and the history detail. Expected: `Set {n} updated.` is spoken after Save set and
  focus returns to the edited row; `Label changed to {label}.` is spoken after renaming;
  `{name} moved to position {n} of {total}.` is spoken after each move and focus stays on the
  moved row's button; `{name} saved.` is spoken before the editor leaves (it may be cut off by the
  route change; note what you hear).
  Result:
- [ ] **6.2 Insets (02-03 rules, Phase 4 screens).** Steps: open the full-screen editor and the
  history detail, then the reorder and Finish sheets. Expected: the editor and detail headers
  clear the status bar and the display cutout; the scrollers, the Done button and the sheet
  footers clear the gesture bar; the editor and the detail have no bottom nav.
  Result:
- [ ] **6.3 No praise anywhere (PLAT-04).** Steps: create, save, start, finish and delete a
  workout, finish a session, edit and delete in History. Read every line shown. Expected: only
  factual text; no praise, streak or badge wording, no exclamation marks, no emoji; weights in kg
  and effort as RIR.
  Result:

## 7. Clean up (RELEASING.md "Test-data hygiene")

- [ ] **7.1 Remove the test data.** On the phone, import `fixtures/export-v1-empty.json` (Settings,
  Import data). Expected: Settings shows 0 sessions, 0 sets and 0 custom exercises and no saved
  workouts remain; the backup folder setting stays.
  Result:
- [ ] **7.2 If real data existed**, import the file you exported in 0.1 right after 7.1. Expected:
  Settings shows the counts you noted before the checks. Delete nothing before this passes.
  Result:
