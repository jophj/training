---
phase: 03-volume-to-beat-rest-timer
plan: 10
subsystem: testing
tags: [playwright, e2e, fixtures, rest-timer, volume, manual-tests]

requires:
  - phase: 03-volume-to-beat-rest-timer
    provides: "volume card, exercise comparison, LAST column, rest bar, bodyweight (plans 03-01 to 03-09)"
provides:
  - "Backup fixtures built with the app's own serializer and imported through Settings (volumeBackup, narrowBackup, importBackupFile)"
  - "Production-build proof of the prototype's volume and e1RM numbers, the new-label empty state, the rest timer under a controlled clock and the 360 px backstops"
  - "03-MANUAL-TESTS.md: 21 device items plus clean-up"
affects: [03-11, phase-3-verification]

actuals:
  tokens: 21000
  tasks: 3
  commits: 3
plan_head_before: 32b49b672fdfa2ce5e277c9b092966225a9329e2
plan_head_after: 90844bff6bfc518ca6b22017c99c67292c58bb86

tech-stack:
  added: []
  patterns:
    - "E2E fixtures are AllData built with buildBackup/toBackupJson and loaded through the real Settings import, so Zod validation runs (T-03-18)"
    - "page.clock.install before the first goto, clock left running; fast-forward for jumps; readings asserted in a small window instead of one exact second"

key-files:
  created:
    - e2e/phase3-data.ts
    - e2e/volume.spec.ts
    - e2e/rest-timer.spec.ts
    - .planning/phases/03-volume-to-beat-rest-timer/03-MANUAL-TESTS.md
  modified: []

key-decisions:
  - "Warm-up of the 'Push' fixture sits at set index 4 (after the four working sets), so working sets stay set numbers 1 to 4, row 1's LAST cell is 80x8 / RIR 2 and the prefill for set 1 is 80x8 RIR 2, as the plan requires; the grid therefore has five rows, not four"
  - "Rest timer readings are asserted within a 3 s window (6 s after the reload) because the installed clock keeps running and a tap-to-paint gap can move '2:00' to '1:59'"
  - "Clock advance uses page.clock.fastForward throughout; Dexie live queries did not stall under the installed clock, so no runFor fallback was needed"

patterns-established:
  - "Phase 3 specs share live-screen helpers (startSession, openLogSheet, wheel, sheetLogButton, setRows) exported from e2e/phase3-data.ts"

requirements-completed: [SESS-05, SESS-11, LOG-04, LOG-05, LOG-06, EXER-04]

coverage:
  - id: D1
    description: "Second 'Push' session after an imported finished 'Push' session shows the session card and exercise card with the prototype numbers (1,300; / 2,305 kg; 1,005 to go; 107.3; / 106.7 kg; +0.6; Last: Mon 30 Nov · 4 sets; LAST 80x8 / RIR 2)"
    requirement: "SESS-05, LOG-04"
    verification:
      - kind: e2e
        ref: "e2e/volume.spec.ts#import last Push, start Push, log two sets: what to beat (SESS-05, LOG-04)"
        status: pass
    human_judgment: false
  - id: D2
    description: "First session of a new label shows 'No earlier {label} session to compare.'"
    requirement: "SESS-05"
    verification:
      - kind: e2e
        ref: "e2e/volume.spec.ts#the first session of a new label has nothing to compare (SESS-05)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Rest bar: 2:00 after logging, 1:30 after a 30 s clock jump, 1:00 after -30s, kept across a reload, 'Rest over' with +0:0x and only Hide, Hide and Skip remove it, a new set shows it again"
    requirement: "LOG-05"
    verification:
      - kind: e2e
        ref: "e2e/rest-timer.spec.ts#rest timer: start, shorten, reload, end, hide and skip (LOG-05)"
        status: pass
    human_judgment: false
  - id: D4
    description: "360 px backstops: five-digit volume row wraps its right side below the total and inside the card, no overflow in the volume card or set grid, BW+112.5 breaks onto a second line, BW+12.5x10 is untruncated"
    requirement: "SESS-05, EXER-04"
    verification:
      - kind: e2e
        ref: "e2e/volume.spec.ts#360 px: five-digit volume wraps, loads break after BW and nothing overflows"
        status: pass
    human_judgment: false
  - id: D5
    description: "Device-only checks (locked-screen alert, Doze, permission paths, exact alarms, keep-awake, channel, force-stop and reboot, R8 release, notification text, bodyweight on the phone, foreground banner, notification tap, 360-412 px look)"
    requirement: "LOG-06, SESS-11"
    verification: []
    human_judgment: true
    rationale: "Alarm delivery, lock screen, Doze, system permission dialogs and keep-awake exist only on the physical phone; written up in 03-MANUAL-TESTS.md"

duration: 22min
completed: 2026-12-05
status: complete
---

# Phase 3 Plan 10: End-to-end proof and device checklist Summary

**Four Playwright tests against the production build prove the volume card, exercise comparison, rest timer and 360 px layouts with the prototype's exact numbers, using backup fixtures imported through the real Settings import; 03-MANUAL-TESTS.md lists every device-only check.**

## Performance

- **Duration:** 22 min
- **Started:** 2026-12-05T02:19:00Z
- **Completed:** 2026-12-05T02:41:00Z
- **Tasks:** 3
- **Files created:** 4

## Accomplishments

- `e2e/phase3-data.ts`: `volumeBackup()` (custom 'E2E Bench', finished 'Push' of 2026-11-30 with 80x8 RIR 2, 80x8 RIR 1, 80x7 RIR 0.5, 77.5x6 RIR 0 and a 40x10 warm-up), `narrowBackup()` (active and finished 'Pull', 12,345 against 13,775, a bodyweight 'E2E Weighted Dip' with 112.5 kg added now and 12.5 kg x 10 last time), `importBackupFile()` through the Settings file chooser with the confirm and snapshot download, plus the shared live-screen helpers.
- `e2e/volume.spec.ts`: three tests. After two logged sets the session card and the exercise card both read 1,300, / 2,305 kg and 1,005 to go; e1RM reads 107.3, / 106.7 kg and +0.6; the card line reads "Last: Mon 30 Nov · 4 sets"; row 1 shows LAST 80x8 and RIR 2. A new label shows the no-baseline sentence. At 360 px the volume row wraps, nothing overflows and the BW loads break or fit as specified.
- `e2e/rest-timer.spec.ts`: the whole rest bar story under an installed clock, including a reload that keeps the remaining time.
- `03-MANUAL-TESTS.md`: 24 headed items: items (a) to (p) from the plan, (q) the in-app vibration fallback named in 03-11, (r) to (u) the remaining phone-only checks collected from the 03-01 to 03-09 SUMMARY files, and clean-up.

## Task Commits

1. **Task 1 (tracer): import last Push, start Push, log two sets, see what to beat** - `367555b` (test)
2. **Task 2: rest timer with a controlled clock, and the 360 px backstops** - `dc87302` (test)
3. **Task 3: device checklist 03-MANUAL-TESTS.md and the full suite** - `90844bf` (docs)

Tracer gate: the tracer `<verify>` (2 passed) was green before any expansion task started; logged as "Tracer verified end-to-end, expanding".

## Files Created/Modified

- `e2e/phase3-data.ts` - fixtures (built with `buildBackup`/`toBackupJson`) and shared helpers
- `e2e/volume.spec.ts` - volume card, card comparison, empty state, 360 px backstops
- `e2e/rest-timer.spec.ts` - rest timer with a controlled clock
- `.planning/phases/03-volume-to-beat-rest-timer/03-MANUAL-TESTS.md` - device checklist

## Decisions Made

See `key-decisions`. In short: the warm-up fixture row sits last; timer readings use a small window; `fastForward` works under the installed clock.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug in own test] Timer assertion raced the tap**
- **Found during:** Task 2
- **Issue:** `expectRemaining` polled "at least N-3 s" and then asserted "at most N s" separately; right after tapping -30s the bar still read 1:30, so the second assertion failed before the repaint.
- **Fix:** one polled predicate that requires both bounds.
- **Files modified:** e2e/rest-timer.spec.ts
- **Commit:** dc87302

**2. [Rule 1 - Bug in own test] Overflow scan counted the visually hidden spoken text**
- **Found during:** Task 2
- **Issue:** the `scrollWidth > clientWidth` scan flagged the clipped 1 px `VisuallyHidden` span ("Last time: BW+12.5 × 10, RIR 2"), which is hidden by design.
- **Fix:** the scan ignores elements with `clientWidth <= 1`.
- **Files modified:** e2e/volume.spec.ts
- **Commit:** dc87302

### Plan wording versus real behaviour (no code change)

- The plan says "four pending rows" before logging. With the 40x10 warm-up fixture the grid has five rows (last time's warm-ups are included by `buildGridRows`); the test asserts five. The warm-up is placed after the working sets so set 1 still prefills 80x8 RIR 2.
- Plan task 2 lists `phase3-data.ts` under files, but `narrowBackup()` was written in Task 1's commit together with the other fixtures, so Task 2 did not touch it.
- The plan's first rest reading '2:00' is asserted as within 3 s below 120 (the clock keeps running).

**Total deviations:** 2 auto-fixed (both test-code races), 0 production-code changes.
**Impact:** none on scope; no app code was modified.

## Issues Encountered

None beyond the two test fixes above. No Dexie live-query stalls under the installed clock, so the `runFor` fallback was not needed.

## Verification

- `E2E_PORT=4174 npm run test:e2e -- e2e/volume.spec.ts` (task 1): 2 passed.
- `E2E_PORT=4174 npm run test:e2e -- e2e/rest-timer.spec.ts e2e/volume.spec.ts` (task 2): 4 passed.
- `E2E_PORT=4174 npm run test:e2e` (full suite): 10 passed.
- `npm run check`: biome, tsc and vitest (71 files, 935 passed, 1 skipped) exit 0.
- `npm run build`: exit 0.
- Acceptance greps: `buildBackup(` in phase3-data.ts = 1, `page.clock.install` in volume.spec.ts = 1, `setViewportSize({ width: 360` = 1, `page.reload` in rest-timer.spec.ts = 1, `^### ` in 03-MANUAL-TESTS.md = 24 (>= 16), "Locked-screen rest alert" = 1.
- Port 4173 and pid 42417 were left alone; the 4174 preview server was stopped by Playwright after each run.

## Known Stubs

None.

## Threat Flags

None. T-03-18 is mitigated as planned: fixtures are built with the app's serializer and imported through Settings, so validation runs.

## Next Phase Readiness

- Plan 03-11 owns the install of `@capacitor/local-notifications` and `@capacitor-community/keep-awake` behind the blocking package confirmation. Its Task 3 text says to add item (q) and the item (k) command to 03-MANUAL-TESTS.md; both already exist here (item (q) and item (k)), so it only needs to adjust the (k) wording if its allowlist differs.
- Phone-only checks for Phase 3 are in 03-MANUAL-TESTS.md, none are blockers.

## Self-Check: PASSED

- FOUND: e2e/phase3-data.ts, e2e/volume.spec.ts, e2e/rest-timer.spec.ts, 03-MANUAL-TESTS.md
- FOUND commits: 367555b, dc87302, 90844bf
