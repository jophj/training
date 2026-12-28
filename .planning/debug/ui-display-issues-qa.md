---
status: resolved
trigger: |
  DATA_START
  debug UI issues on display. Some elements are not visualised correclty under certain conditions. Use playwright or chrome to grab screenshots if needed
  DATA_END
created: 2026-12-22
updated: 2026-12-28
---

# Debug Session: ui-display-issues-qa

## Symptoms

DATA_START
- expected: Every screen, sheet and control renders fully and stays in place under all conditions.
- actual: In the browser, elements are cut off or overlapping, and text wraps or overflows. User asked for a full sweep: screenshot every screen under stress conditions and report what is broken. Specifically asked to check the bottom navigation bar position after some random scrolling.
- errors: none reported
- timeline: not relevant; general QA pass, do not assume a regression
- reproduction: small screen or zoom / large font; on-screen keyboard open while typing; bottom nav position after random scrolling
- platform: browser (mobile or desktop tab, including demo build)
DATA_END

## Current Focus

bug_class: Bohrbug (layout is deterministic for a given viewport, root font and data)
reasoning_checkpoint:
  hypothesis: |
    The findings D1 to D23 come from a few layout causes, not from one bug:
    (a) footers and headers are flex rows with nowrap items that cannot shrink or wrap (D10, D11);
    (b) auto-height sheets turn off scrolling on their only scrollable part (D9, D19, D22);
    (c) heights that do not follow the visible viewport: body 100vh, rem minimum in a px bar, no interactive-widget (D13, D15, D16, D20);
    (d) flex children of the tab scroller may shrink, and one scroller is shared by all tabs (D17, D18);
    (e) fixed-position or fixed-height chrome that ignores what is under it (D12, D21);
    (f) fixed column widths and overridden recipe paddings in single components (D1 to D8, D14, D23)
  confirming_evidence:
    - "(a) at 320px Save workout ends at x 323 of 320; at root 150 % the session title column is one character wide and the page is 462px wide in 390"
    - "(b) Log button at y 397..453 with a 375px viewport and no scroller above it in the DOM"
    - "(c) body min-height computed from 100vh: a 56px toolbar gives docExtra 56 and the nav 56px above the bottom; root 150 % gives docExtra 9"
    - "(d) last-session card box is 48px (401..449) while main.scrollHeight counts its content; Workouts opens with scrollTop 180"
    - "(e) elementFromPoint at the centre of Log set 3 returns the update prompt"
    - "(f) KG track resolves to 2px at 320px: 254px inner width minus 212px fixed tracks and 40px gaps"
  falsification_test: "each cause is wrong if the same sweep still reports the defect after only that cause is changed, or if reverting the change does not bring the defect back"
  fix_rationale: "each fix changes the rule that creates the conflict (wrap, scroll, dvh, no shrink, in-flow prompt, track minimums) and not the single screen where it was seen"
  blind_spots: "real mobile toolbar collapse, a real on-screen keyboard, iOS Safari and real safe areas cannot be run headless; 100vh vs 100dvh is simulated"
  candidate_causes:
    - "code: the layout rules above"
    - "environment: viewport units and keyboard behaviour differ per browser (D16, D20)"
    - "data: long or unbroken names and 6-digit volumes are needed for D3, D5 and part of D10"
  and_gate: "yes for D16 (100vh rule and a browser with a visible toolbar) and D3, D5 (missing wrap rule and long data); no for the rest, which reproduce with seed data at a given size"
hypothesis: confirmed, see reasoning_checkpoint
test: fix by cause on branch fix/ui-display-qa, then rerun the same sweep into after/
expecting: no unreachable control, no text outside its box, nav at 0px from the viewport bottom in every setup
next_action: none

## Evidence

Sweep scripts: /private/tmp/claude-501/s/224612129111/scratchpad/sweep (lib.mjs, scenes.mjs, run.mjs). Before shots:
/private/tmp/claude-501/s/224612129111/scratchpad/before/{pages,tall,overlays}/<scene>__<condition>.png (33 page scenes, 37 overlay scenes, 12 conditions).

- timestamp: 2026-12-22
  checked: all 33 page scenes with a 3400px high viewport (whole content visible), 320 to 1280px wide, seed and stress data
  found: |
    D1 session set grid, 320px, seed data: the KG cell is one character wide, "88.75" is stacked vertically over 5 lines and the KG and REPS headers overlap. SetRow.tsx:15 SET_ROW_COLUMNS has 28+80+44+36+24px fixed plus 5 gaps, so minmax(0,1.3fr) collapses. High.
    D2 menu checkbox items, every viewport: the check mark is drawn over the first letter ("Keep screen on", "Count as bodyweight"). SessionHeader.tsx and ExerciseCard.tsx pass px="4", which overrides the recipe's ps 8 reserved for the indicator. Medium.
    D3 confirm dialog title with an unbroken long name runs out of the dialog (delete exercise, delete workout), every phone width. ConfirmDialog.tsx:82 has no overflowWrap. Medium.
    D4 Stats weekly volume: "-73%vs 12w avg" has no space; the copy's leading space is dropped at the start of a flex item. Low.
    D5 Finish sheet change rows: wrapped names have line-height 1 (Chakra Switch.Label), lines nearly touch. Low.
    D6 Stats e1RM rows, 320px: the sparkline is drawn over the "best: ..." line. E1rmCard.tsx:64 fixed 72px 64px columns. Medium.
    D7 Settings, 320px: "Keep screen on during a session" runs under its switch. Medium.
    D8 Workouts Saved/History segment: selected and unselected differ by #2A2D32 vs #24272B only; the Stats segments override this, these do not. Low.
  implication: H9 and H8 (title) confirmed; the menu and segment defects were not predicted by code reading

- timestamp: 2026-12-22
  checked: 37 sheets, dialogs and menus at 320x568 to 1280x800, landscape 667x375 and 844x390, root font 125 to 200 %, 200 % zoom (195px)
  found: |
    D9 landscape, Log set, Edit set and Add set sheets: the footer is below the screen and cannot be reached. "Log 88.75 x 6" sits at y 397..453 with a 375px viewport, "Save set" at 403..459. LogSetSheet.tsx:209, EditSetSheet.tsx:388 set Body overflow visible, so nothing scrolls. High.
    D10 sheet and dialog footers, 320px and any enlarged text: the primary button is narrower than its text. "Save threshold" spills 24px, "Save workout" ends at x 323 of 320, at root 150 % the primary button is mostly off screen on every sheet. Cause: a nowrap secondary button that cannot shrink next to a flex 1 primary button. High.
    D11 session header at root 150/200 % and at 195px: the title column is one character wide and the page scrolls sideways (462 of 390px). Same in the recap edit header; the workout editor header overflows from root 125 % at 320px (354px) and hides its menu. SessionHeader.tsx, SessionDetail.tsx, WorkoutEditor.tsx headers: buttons cannot shrink or wrap. Medium.
    D12 /session on short screens: header, volume card and rest bar are fixed, so the exercise list is about 45px high at 667x375 and the sticky Log button covers the exercise title and its menu. Session.tsx:204-206. High in landscape, medium at 320x568.
    D13 bottom nav at root 200 %: labels cut by the screen edge. The link has minH 12 (96px) in a 64px bar. BottomNav.tsx. Medium.
    D14 "Warm-up" breaks into two lines in the set type control at 320px. Low.
  implication: H1, H2 (3 rows still too tall), H8 (buttons), H10 confirmed

- timestamp: 2026-12-22
  checked: |
    bottom nav position: 328 measurements over 8 setups (320x568, 360x640, 390x844, 667x375, 1280x800, root 150 %, safe-area insets, 788px)
    with synthesized touch swipes (random, fast to end, past both ends, starting on the bar), tab taps, sheet open and close, resize as keyboard, rotation
  found: |
    287 of 328 ok: nav bottom equals the visual viewport bottom with 0px difference in 7 of 8 setups.
    D15 root 150 %: the tab links (minH 12 = 72px) overflow the 64px bar, the document gets 9px taller and the nav moves up 9px after a scroll to the end. BottomNav.tsx minH 12. Medium.
    D16 with the browser toolbar visible (simulated: 100vh replaced by 844 with 788 visible): the document is 56px taller than the screen and after scrolling to the end the nav sits 56px above the bottom with an empty strip below. theme/system.ts:118 body minHeight 100vh. High, and it is the reported "nav position after random scrolling".
    D17 the tab scroller is shared: tapping Workouts from a scrolled Train opens Workouts scrolled by 180px at 390x844 and 468px at 320x568, title out of view. TabLayout.tsx:9. Medium.
    D18 Train: when the content is taller than the screen, the last-session card is squashed to 48px and its figures spill out under its border (29 to 52px), at every size from 320 to 1280. A flex item with minH 12 shrinks inside the scroller. TabLayout.tsx:9 with LastSessionCard.tsx. High (normal use: active session, or 4 or more saved workouts).
- timestamp: 2026-12-22
  checked: keyboard (viewport 290px shorter after focus, and the overlay case where the layout does not shrink), 11 screens with inputs, 3 sizes
  found: |
    D19 label and rename sheets: Save and Close are below the keyboard and cannot be reached at 360x640 and 320x568 (y 296..352 of 278). Same cause as D9.
    D20 browsers that overlay the keyboard (Chrome for Android 108 and later by default, https://developer.chrome.com/blog/viewport-resize-behavior): the confirm button of every sheet ends 266px behind the keyboard. index.html:5 has no interactive-widget. High on Android browsers, not reproducible headless.
- timestamp: 2026-12-22
  checked: update prompt (module stubbed), just-finished recap, rotation with an open Log sheet, blocked gate, import confirmation, export status, SVG dots
  found: |
    D21 update prompt: fixed at 104px on every route, it covers "Log set 3" on /session, "Save bodyweight" at 320px, Start session in landscape. UpdatePrompt.tsx:24-32. High on /session.
    D22 rotation to landscape with the Log sheet open: 5 wheel rows stay, the set type, Cancel and Log are all below the screen. Wheel.tsx:57-59,77. Same family as D9.
    D23 dots on the RIR and e1RM trend charts are ellipses: 4.3x6 at 320px, 5.7x6 at 390px, 9.1x6 at desktop width. TrendLine.tsx, circles inside preserveAspectRatio none. Low.
    No defect: recap footer, blocked gate, import confirmation, export status.
  implication: H4, H5, H6, H7, H11 confirmed

## Eliminated

## Resolution

root_cause: the layout rules (a) to (f) above, plus D24 found on 2026-12-28.
D24: on /session the visually hidden texts in the set rows are absolute with no positioned scroller around them, so they
counted toward the document height (663 of 568px at 320px) and a swipe pushed the header off screen by 95px.
fix: |
  D1 to D23 by cause: SheetLayout.tsx (scrolling body, pinned footer), theme/actions.ts (wrapping button rows and headers),
  dvh and interactive-widget, one scroller per tab with children that never shrink, the update prompt at the top edge,
  set grid minimums, and the single-component fixes.
  D24: position relative on the scrollers in Session.tsx and TabLayout.tsx.
verification: |
  The same sweep on a build of main and of this branch: 12 scenes, 6 viewports (320x568, 360x640, 390x844, 667x375,
  390x844 at root 150 %, 360x350). main shows the unreachable buttons, cut labels, squashed card, shifted nav and carried
  scroll offset; the branch shows none of them. Update prompt checked with a real waiting service worker.
  1970 unit tests, 42 e2e tests (3 new in e2e/small-screens.spec.ts), typecheck and lint pass.
not_verified: a real phone, a real on-screen keyboard, iOS Safari, the Android app. D3, D5, D7, D8 and D23 were not measured again.
