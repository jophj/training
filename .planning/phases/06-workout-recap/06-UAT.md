---
status: testing
phase: 06-workout-recap
source: [06-VERIFICATION.md]
started: 2026-12-09T16:53:49Z
updated: 2026-12-09T16:53:49Z
---

## Current Test

number: 1
name: Hardware Back on the just-finished recap (06-MANUAL-TESTS 1.1 to 1.4)
expected: |
  Back on the just-finished recap opens Train (never History or /session); Back on a History recap returns to History; in edit mode Back leaves edit mode first, then follows the variant; with the Edit-set sheet, Session menu or an exercise card menu open, Back closes only that.
awaiting: user response

## Tests

### 1. Hardware Back on the just-finished recap (06-MANUAL-TESTS 1.1 to 1.4)
expected: Back on the just-finished recap opens Train (never History or /session); Back on a History recap returns to History; in edit mode Back leaves edit mode first, then follows the variant; with the Edit-set sheet, Session menu or an exercise card menu open, Back closes only that.
result: [pending]

### 2. Reload or cold start of the just-finished recap (06-MANUAL-TESTS 2.1)
expected: Either the recap still shows with Done (history.state survived) or it opens as the History variant without Done. No spinner, blank screen or 'This session no longer exists.'
result: [pending]

### 3. TalkBack names (06-MANUAL-TESTS 3.1)
expected: Comparison link, set rows (with record tag), figure cells, muscle rows, exercise link and Done are announced with their values. Note WR-01: the comparison link may read only 'Open the {label} session of {date}' without the deltas.
result: [pending]

### 4. Largest system font at 360 dp (06-MANUAL-TESTS 4.1)
expected: Comparison line wraps with each delta whole, record tags wrap inside the card, five-digit figures fit, edit-mode header keeps Done and menu buttons on one line, nothing scrolls sideways.
result: [pending]

### 5. Tone of the recap (06-MANUAL-TESTS 5.1)
expected: Plain figures, uncoloured deltas, neutral outlined record tags, no praise. Decision: are the tags neutral enough.
result: [pending]

## Summary

total: 5
passed: 0
issues: 0
pending: 5
skipped: 0
blocked: 0

## Gaps
