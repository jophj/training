---
status: testing
phase: 05-stats-attendance
source: [05-VERIFICATION.md]
started: 2026-12-05T04:53:54.404Z
updated: 2026-12-05T04:53:54.404Z
---

## Current Test

number: 1
name: 05-MANUAL-TESTS 1.1 and 1.2: scrub the weekly bars at 12w and 1y with one thumb (vertical swipe must still scroll); check sparkline, RIR chart and trend chart shapes
expected: |
  Selected week and readout follow the finger, last bar reads 'This week so far', dots are round, axis labels align
awaiting: user response

## Tests

### 1. 05-MANUAL-TESTS 1.1 and 1.2: scrub the weekly bars at 12w and 1y with one thumb (vertical swipe must still scroll); check sparkline, RIR chart and trend chart shapes
expected: Selected week and readout follow the finger, last bar reads 'This week so far', dots are round, axis labels align
result: [pending]

### 2. 05-MANUAL-TESTS 2.1 and 2.2: TalkBack through Stats (range radio group, chart names, Select week slider, muscle rows, attendance figures, saved-setting announcement spoken once, long RIR chart name)
expected: Every chart and group reads its name once and in order
result: [pending]

### 3. 05-MANUAL-TESTS 3.1: 1y range with about 150 sessions, timed in chrome://inspect
expected: Figures appear within about 1 second of tapping 1y (decision item if slower, D-19)
result: [pending]

### 4. 05-MANUAL-TESTS 4.1 and 4.2: leave Stats open across local midnight; resume the app on a new day
expected: Current week, 'this week' axis label and the calendar today outline move to the new day without a reload
result: [pending]

### 5. 05-MANUAL-TESTS 5.1 to 5.3: hardware Back on the sheets, exercise page (from Stats and from History), and after a force stop on Stats and on an exercise page
expected: Sheets close without saving; exercise page returns to Stats or session detail; cold-started exercise page lands on Stats; the app stays open
result: [pending]

### 6. 05-MANUAL-TESTS 6.1 to 6.4: settings survive a force stop, appear in the rolling backup file, range resets to 12w, scroll restores after a tab round trip
expected: Target 4 and threshold RIR 3.5 persist and are in the backup file (weeklySessionTarget, hardSetMaxRirHalves = 7); range back to 12w after force stop
result: [pending]

### 7. 05-MANUAL-TESTS 7.1 and 7.2: largest system font at 360 dp; one-handed reach of rows and buttons
expected: No overlap, clipping or sideways scroll; 48 px targets comfortable
result: [pending]

### 8. 05-MANUAL-TESTS 8.1: reach the weekly target and set a new best e1RM, then read Stats and the exercise page
expected: Numbers change only; no wording, colour, icon or badge celebrates
result: [pending]

## Summary

total: 8
passed: 0
issues: 0
pending: 8
skipped: 0
blocked: 0

## Gaps
