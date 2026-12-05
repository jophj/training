---
status: testing
phase: 04-saved-workouts-history
source: [04-VERIFICATION.md]
started: 2026-12-05T04:12:58.784Z
updated: 2026-12-05T04:12:58.784Z
---

## Current Test

number: 1
name: Run the phone checklist in 04-MANUAL-TESTS.md on the OnePlus 7 Pro (sections 0 to 7): upgrade keeps data, Train at 360/390 px, Start from a saved workout, Reorder sheet, Finish sheet with per-change switches, workout editor ergonomics and discard guard
expected: |
  Each item behaves as written in its Expected text; every Result line is filled in. Nothing may delete data (import fixtures/export-v1-empty.json and then the 0.1 export only in section 7).
awaiting: user response

## Tests

### 1. Run the phone checklist in 04-MANUAL-TESTS.md on the OnePlus 7 Pro (sections 0 to 7): upgrade keeps data, Train at 360/390 px, Start from a saved workout, Reorder sheet, Finish sheet with per-change switches, workout editor ergonomics and discard guard
expected: Each item behaves as written in its Expected text; every Result line is filled in. Nothing may delete data (import fixtures/export-v1-empty.json and then the 0.1 export only in section 7).
result: [pending]

### 2. Hardware Back matrix (04-MANUAL-TESTS.md 4.1), including cold-start deep links to #/history/{id}, #/workouts/new and #/workouts/{id}
expected: Back closes only the topmost layer and writes nothing; with nothing open it goes to the in-app parent; deep links land on History / Workouts and then minimise. This exercises the WR-04 in-app-depth rewrite (src/platform/inAppHistory.ts, src/ui/hooks/useTrackedHashLocation.ts) against the real Capacitor Back handler.
result: [pending]

### 3. History detail edits on the device (04-MANUAL-TESTS.md 5.1), TalkBack (6.1), insets (6.2), no praise wording (6.3), export then import with saved workouts (5.3)
expected: Wheels in the Edit-set sheet feel like the Log sheet and store the value they came to rest on; announcements are spoken; headers and footers clear the cutout and gesture bar; only factual text appears; saved workouts and their order survive Export and Import.
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps
