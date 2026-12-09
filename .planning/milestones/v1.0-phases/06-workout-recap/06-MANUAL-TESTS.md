---
phase: 06-workout-recap
status: pending
source: [06-01..06-06 SUMMARY phone-only checks, 06-UI-SPEC.md (Android back, UI Considerations), 06-CONTEXT.md]
created: 2026-12-09
---

# Phase 6 phone checklist

Everything here needs the Android phone (OnePlus 7 Pro) because a browser cannot show it: the
hardware Back button in every recap state, a reload of the just-finished recap (A6), TalkBack
names, the largest system font at 360 dp, and the tone of the recap. The browser half is proven by
`e2e/recap.spec.ts` (Finish opens the recap and Done returns to Train, History opens the same recap
and Edit session edits it, and the 360 px backstops for the exercise figures, both record tags and
the edit-mode header) and `e2e/exercise-history.spec.ts` (the exercise page from the recap's
exercise link, and a session header opening that session).

Use a release build installed over the Phase 5 build. Mark each item `[x]` when it behaves as
expected, or write what you saw on its Result line. Items marked "decision" are choices for you to
confirm or change, not pass or fail. Nothing here is a blocker for the phase.

Rules for these checks, because the phone is the device of record:

- Never uninstall the app. Uninstalling deletes all data. Install over the existing app
  (RELEASING.md, "Installing on the phone").
- Keep the release keystore outside the repository. Nothing in this checklist needs it opened,
  copied or committed.
- The checks write test sessions to the phone. The last section removes them.

## 0. Before anything else

- [ ] **0.1 Export data and keep the file.** Setup: the Phase 5 build is on the phone. Steps:
  Settings, Export data, share the file to somewhere off the phone. Expected: an export JSON file
  exists outside the phone. If something goes wrong later, Import data restores it. Note the
  Sessions and Sets counts shown in Settings.
  Proves: DATA-02.
  Result:

## 1. Hardware Back (D-13, D-14, UI-SPEC "Android back")

Setup for 1.1 to 1.4: at least one earlier finished session with the same label as the one you log
now (so the recap shows a comparison line and, ideally, a record tag), and a second session in
History to open from the list.

- [ ] **1.1 Back on the just-finished recap goes to Train (D-13).** Steps: start a session with a
  label, log a few sets, Finish and confirm. On the recap that opens, press the hardware Back
  button once. Expected: Train opens. Not History, and not the finished session or the live session
  screen. Press Back again on Train: the app minimises as it did before this phase.
  Proves: PLAT-03.
  Result:
- [ ] **1.2 Back on the History recap returns to History (D-14).** Steps: open History, tap a past
  session so its recap opens, press Back. Expected: History opens, at the list you came from. Then
  open a session from History, tap its comparison link (the earlier session of the same label) and
  press Back: you return to the first recap.
  Proves: PLAT-03.
  Result:
- [ ] **1.3 Back in edit mode leaves edit mode, then follows the variant.** Steps: on a History
  recap tap the menu and Edit session. Press Back. Expected: edit mode ends and the recap shows
  with the `Session recap.` announcement; nothing was lost. Press Back again: History opens.
  Repeat on a just-finished recap: Edit session, Back leaves edit mode, a second Back goes to
  Train. The header back arrow must do the same as the hardware button in each case.
  Proves: PLAT-03.
  Result:
- [ ] **1.4 Back with the Edit-set sheet open closes the sheet only.** Steps: in edit mode tap a
  set so the Edit-set sheet opens, change the weight, press Back. Expected: the sheet closes, the
  change is not saved, and edit mode is still on (the Edit set buttons and `Tap a set to edit it.`
  are still there). Check the same with the Session menu and an exercise card menu open: Back
  closes only the menu.
  Proves: PLAT-03.
  Result:

## 2. Reload of the just-finished recap (A6)

- [ ] **2.1 Reload or resume of a just-finished recap.** Steps: Finish a session so the recap
  opens, then reload the page the way the phone can: open the recents list, swipe the app away and
  reopen it from the launcher (a cold start), or use Chrome remote debugging (`chrome://inspect`,
  reload) if you cannot force it. Expected: either the recap still shows with its `Done` button
  (the history state survived the reload), or it opens as the History variant with no `Done` and
  Back returning to History. Both are acceptable (A6, CONTEXT). Record which one happened, and
  that no spinner, blank screen or `This session no longer exists.` appeared.
  Proves: D-13 (A6).
  Result: ___ (Done kept / History variant)

## 3. TalkBack (names)

- [ ] **3.1 Comparison link, set rows, figures and muscle rows.** Steps: turn TalkBack on, open a
  recap with a comparison line, a record tag, a muscle card and a bodyweight exercise and swipe
  through the screen. Expected: the comparison line reads as a link that names the earlier session
  and its deltas; each set row reads its weight, reps, RIR and its tag (`Heaviest set`, `Best e1RM`)
  as part of the same row; each exercise figure cell reads its label with its value and delta; each
  muscle row reads its group, hard-set count and volume; the exercise header reads as a link to the
  exercise page, and `Done` reads as a button. A figure that cannot be computed reads as a dash with
  no delta. Edit mode: the header `Done` reads `Done editing`.
  Proves: PLAT-04.
  Result:

## 4. Width and font scale

- [ ] **4.1 Largest system font at 360 dp.** Setup: Android Settings, Display, Font size at the
  largest, and Display size small enough to reach about 360 dp. Steps: open a recap with a long
  label, an exercise with a long name and a bodyweight exercise; read it top to bottom; then enter
  edit mode. Expected: the comparison line wraps to a second line with each delta kept whole and
  the link area growing; both record tags sit on their own line under the set and wrap inside the
  card; exercise figures with five digits and a four-digit delta (`12,345`, `+1,240`) fit their
  cell; the edit-mode header shows the label with an ellipsis and the `Done` and menu buttons do
  not wrap; nothing scrolls sideways. A bodyweight exercise with an unknown bodyweight shows a dash
  twice on its card (known and accepted, see 06-06). Put the font scale back afterwards.
  Proves: PLAT-04.
  Result:

## 5. Tone (PLAT-04, SC-3)

- [ ] **5.1 Nothing celebrates.** Steps: log a session that beats the last one of the same label
  and sets a record on a lift, Finish, and read the whole recap. Expected: it reads as plain
  figures: deltas with no colour, arrow or icon for better or worse (the same text colour for
  every sign), record tags as neutral outlined text (`Heaviest set`, `Best e1RM`) with no fill,
  badge or highlight, no count-up or animation, and no wording that praises, congratulates or
  grades. Weights read in kg and effort as RIR. Decision: say whether the record tags are neutral
  enough, or too prominent or too faint.
  Proves: PLAT-04.
  Result:

## 6. Clean up (RELEASING.md "Test-data hygiene")

- [ ] **6.1 Remove the test sessions.** Steps: delete the sessions you logged for these checks
  through History (Session menu, Delete session; deleting from a just-finished recap should land
  on Train), or import the export from 0.1 (Settings, Import data). Expected: Settings shows the
  Sessions and Sets counts you noted in 0.1; the backup folder setting stays. Delete nothing before
  the import check passes if real data existed.
  Proves: DATA-02.
  Result:
