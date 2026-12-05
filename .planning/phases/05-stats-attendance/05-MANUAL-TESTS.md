---
phase: 05-stats-attendance
status: pending
source: [05-01..05-10 SUMMARY phone-only checks, 05-UI-SPEC.md, 05-CONTEXT.md]
created: 2026-12-05
---

# Phase 5 phone checklist

Everything here needs the Android phone (OnePlus 7 Pro) because a browser cannot show it: thumb
scrubbing next to vertical scroll, TalkBack, the real load time with a year of data, a midnight or
a resume on a new day, hardware Back, a force stop, the largest system font and the real device
width. The browser half is proven by `e2e/stats.spec.ts` (an imported 9-week history read on every
Stats card, two sessions logged in the live UI, the threshold and the target changed, a History edit
and delete, the 4w range, and the 360 px backstops) and `e2e/exercise-history.spec.ts` (the exercise
page from an Estimated 1RM row and from the History exercise menu, Back, and a session header).

Use a release build installed over the Phase 4 build. Mark each item `[x]` when it behaves as
expected, or write what you saw on its Result line. Items marked "decision" are choices for you to
confirm or change, not pass or fail. Nothing here is a blocker for the phase.

Rules for these checks, because the phone is the device of record:

- Never uninstall the app. Uninstalling deletes all data. Install over the existing app
  (RELEASING.md, "Installing on the phone").
- Keep the release keystore outside the repository. Nothing in this checklist needs it opened,
  copied or committed.
- The checks write test sessions and settings to the phone. The last section removes them.

## 0. Before anything else

- [ ] **0.1 Export data and keep the file.** Setup: the Phase 4 build is on the phone. Steps:
  Settings, Export data, share the file to somewhere off the phone. Expected: an export JSON file
  exists outside the phone. If something goes wrong later, Import data restores it. Note the
  Sessions, Sets and Custom exercises counts shown in Settings, and the weekly target and the
  hard-set threshold shown under Stats.
  Proves: DATA-02.
  Result:

## 1. Touch scrubbing and shapes

- [ ] **1.1 Scrub the weekly bars at 12w and 1y (STAT-01, D-30).** Setup: Stats with at least 12
  weeks of sessions. Steps: with one thumb, drag horizontally across the Weekly volume bars at 12w,
  then choose 1y (52 bars of about 5.5 px) and drag again, reaching the first and the last bar at
  the edges; then swipe vertically starting on the bars. Expected: the selected week and the
  readout line follow the finger and read `Week of {date} · {kg} kg`; the last bar reads `This
  week so far`; a vertical swipe on the chart still scrolls the page and does not select a week.
  Proves: STAT-01.
  Result:
- [ ] **1.2 Sparkline and RIR chart shapes (05-06, 05-08).** Setup: a lift with at least three
  sessions and one session whose average RIR is above 3. Steps: look at the sparkline of an
  Estimated 1RM row, the Average RIR chart and an exercise page trend chart at the normal display
  size. Expected: dots are round (not stretched sideways), the line ends in the latest dot, hollow
  dots above RIR 3 sit on the top edge, the y-axis labels line up with the top and the bottom of
  the plot, and the first and latest date labels sit under the start and the end of the plot.
  Proves: STAT-02, STAT-06, HIST-03.
  Result:

## 2. TalkBack

- [ ] **2.1 Chart names, range chips and the week slider (05-04, 05-05).** Steps: turn TalkBack on,
  open Stats and swipe through the screen. Expected: each range chip reads as `Last 4 weeks` and so
  on in a radio group named `Range`; the weekly bars read as a chart with their name, and the
  slider reads `Select week` with the readout as its value; the Average RIR chart, the calendar
  (`Training days, last 12 weeks: {d} days trained.`) and every sparkline read their names; each
  muscle row and each attendance figure reads as one group; the saved-setting announcement
  (`Hard-set threshold set to RIR 3.5.`) is spoken once.
  Proves: STAT-01, STAT-02, STAT-06, STAT-07.
  Result:
- [ ] **2.2 Many clipped RIR points (backstop, 05-08).** Setup: five or more sessions with an
  average RIR above 3 inside the range (log or import them). Steps: focus the Average RIR chart
  with TalkBack. Expected: the name stays readable: it ends with `Above 3:` and the dates and
  values. If it is too long to follow, note it as a follow-up to cap the listed points at 5 and
  rely on the hidden table, which carries every value.
  Proves: STAT-06.
  Result:

## 3. Load time with a year of data (D-19)

- [ ] **3.1 1y range with a year of sessions (decision if slower).** Setup: import a generated
  backup with about a year of sessions (about 150 sessions with their sets), then open Stats.
  Steps: connect the phone to Chrome (`chrome://inspect`), open the Performance panel, record, tap
  `1y`, and stop when every card shows its 1y figures. Expected: the figures appear within about 1
  second of the tap; write the time in milliseconds on the Result line. If it is slower, this is a
  decision item: say whether to measure the loader first or to accept the wait (D-19: measure
  first).
  Proves: STAT-01, D-19.
  Result: ___ ms

## 4. Time rolling over (D-17)

- [ ] **4.1 Stats left open across midnight.** Steps: leave Stats open on screen with the screen on
  past local midnight (or set the phone clock to 23:59 and wait). Expected: after midnight the
  current week, `this week` on the axes and the calendar's today outline move to the new day
  without a reload; on a Sunday night to Monday the bars gain a new current week.
  Proves: STAT-01, STAT-07.
  Result:
- [ ] **4.2 Resume on a new day.** Steps: open Stats, press Home, set the phone clock one day
  ahead (set it back afterwards), open the app again from the recents list. Expected: the today
  outline sits on the new date and `This week` counts the new week if the week changed.
  Proves: STAT-07.
  Result:

## 5. Back button (D-13, UI-SPEC "Android back and system behaviour")

- [ ] **5.1 Sheets.** Steps: on Stats open the weekly target sheet, press Back; open the
  threshold sheet, change the value, press Back. Expected: each sheet closes and nothing is saved
  (the buttons keep their old text).
  Proves: STAT-04, STAT-08.
  Result:
- [ ] **5.2 Exercise page.** Steps: from an Estimated 1RM row open an exercise page and press Back;
  then open an exercise page from a History card (`Exercise menu`, `Exercise history`) and press
  Back. Expected: the first returns to Stats, the second to the session detail; the app stays open
  both times.
  Proves: HIST-03.
  Result:
- [ ] **5.3 Cold start.** Steps: force stop the app, reopen it on Stats (last tab) and press Back.
  Then open the app on an exercise page (open it, force stop with the page open, reopen it) and
  press Back. Expected: Back on Stats minimises the app; Back on a cold-started exercise page lands
  on Stats rather than closing the app.
  Proves: HIST-03, PLAT-03.
  Result:

## 6. Settings survive (D-12, D-27, D-29)

- [ ] **6.1 Target and threshold survive a force stop.** Steps: set the weekly target to 4 and the
  threshold to RIR 3.5, force stop the app, reopen it. Expected: Stats and Settings show
  `Target: 4 / week` and `RIR ≤ 3.5`; the figures use them.
  Proves: STAT-04, STAT-08.
  Result:
- [ ] **6.2 They appear in the backup.** Steps: with a backup folder chosen, change the target,
  wait about three seconds, open the newest `training-backup` file in the folder. Expected: the
  file holds `weeklySessionTarget` and `hardSetMaxRirHalves` with the new values (the threshold in
  half-RIR: 3.5 is 7).
  Proves: STAT-08, DATA-02.
  Result:
- [ ] **6.3 The range returns to 12w after a force stop.** Steps: choose `1y` on Stats, force stop
  the app, reopen it. Expected: Stats opens on `12w` and its scroll position is at the top.
  Proves: STAT-01.
  Result:
- [ ] **6.4 Scroll is restored after a tab round trip.** Steps: scroll down Stats, open Train and
  then Stats again. Expected: Stats is at the same scroll offset.
  Proves: STAT-01.
  Result:

## 7. Width and font scale

- [ ] **7.1 Largest system font at 360 dp.** Setup: Android Settings, Display, Font size at the
  largest, and Display size small enough to reach about 360 dp. Steps: read Stats top to bottom,
  open an exercise page and the target and threshold sheets. Expected: no figure, Estimated 1RM
  row, muscle value block, calendar row or button overlaps or is cut off; nothing scrolls sideways;
  the long exercise name in an Estimated 1RM row ends in an ellipsis and its full name reads on the
  exercise page. Put the font scale back afterwards.
  Proves: STAT-02, STAT-05, STAT-07, HIST-03.
  Result:
- [ ] **7.2 One-handed reach and rows.** Steps: with one thumb tap an Estimated 1RM row, a session
  header on an exercise page, `Show more sessions` on a lift with more than 20 sessions, the target
  button and the threshold button. Expected: each target is comfortable to hit (48 px tall) and the
  calendar row labels (`21 Sept`, `19 Oct`, `16 Nov`) fit their column; best-set rows on the
  exercise page wrap cleanly (for example `BW+12.5 × 10 · RIR 0.5 · Mon 30 Nov 2025`).
  Proves: STAT-07, HIST-03.
  Result:

## 8. Tone (PLAT-04)

- [ ] **8.1 Nothing celebrates.** Steps: log sessions until this week reaches the weekly target,
  and log a set that gives a new best e1RM for a lift. Open Stats and the exercise page. Expected:
  `2 of 3` becomes `3 of 3` and the new best is just the latest number; no wording, colour,
  highlight, icon or badge changes, and no streak or record wording anywhere. Weights read in kg
  and effort as RIR.
  Proves: PLAT-04, STAT-02, STAT-08.
  Result:

## 9. Clean up (RELEASING.md "Test-data hygiene")

- [ ] **9.1 Remove the test sessions.** Steps: delete the sessions you logged for these checks
  through History (Session menu, Delete session), or import the export from 0.1 (Settings, Import
  data). Reset the weekly target and the threshold to the values you noted in 0.1. Expected:
  Settings shows the counts you noted before the checks; the backup folder setting stays. Delete
  nothing before the import check passes if real data existed.
  Proves: DATA-02.
  Result:
