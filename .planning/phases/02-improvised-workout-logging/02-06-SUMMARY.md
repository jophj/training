---
phase: 02-improvised-workout-logging
plan: 06
subsystem: ui
tags: [dexie, react, chakra, drawer, wheel, prefill, tdd, indexeddb]

requires:
  - phase: 02-improvised-workout-logging
    provides: "02-01 Wheel/readSettled, units, loggingCopy, hapticLogged; 02-02 EQUIPMENT_VALUES; 02-03 useBackClose, insets, CheckIcon; 02-04 ExerciseCard shell, sessionRepo, newId"
provides:
  - "logSet: idempotent single-transaction set write returning a LogSetOutcome union"
  - "LogSetSheet: bottom Drawer with three wheels, set type SegmentGroup, hints, Cancel and a settle-safe Log button"
  - "SetRow, SetGridHeader and SET_ROW_COLUMNS: the set grid Phase 3 extends through one constant"
  - "prefillSet, defaultLoad, DEFAULT_KG_BY_EQUIPMENT, nextSetIndex, stickyKind, lastTimeSets"
  - "ExerciseCard expanded: set grid, sticky Log set N button, polite live region, focus return"
affects: [02-07, 02-08, 02-09, 02-10, 02-11, phase-03]

plan_head_before: 15ce021fe1810066101699ac6abe9b0841dbdece
plan_head_after: 2a71ce689a33e5b1e79f15e0e3aa5e01028cfa0f

actuals:
  tokens: 15300
  tasks: 2
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Sheet body mounts per open: the set id is minted with useState(newId) and the wheels mount only after the prefill read resolves"
    - "Log reads all three wheels the way the 02-01 harness does: repeat readSettled while any wheel moves, then read once more"
    - "The opening card is held in a ref so set number, prefill and set type are decided once and do not follow the live query"
    - "Segment control state arrives a tick after a click, so tests wait on the item's data-state"

key-files:
  created:
    - src/app/commands/logSet.ts
    - src/app/commands/logSet.test.ts
    - src/ui/session/LogSetSheet.tsx
    - src/ui/session/LogSetSheet.test.tsx
    - src/ui/session/SetRow.tsx
    - src/domain/session/prefill.ts
    - src/domain/session/prefill.test.ts
    - src/domain/session/sets.ts
    - src/domain/session/sets.test.ts
    - src/domain/exercises/defaults.ts
    - src/domain/exercises/defaults.test.ts
    - src/db/prefillRepo.ts
    - src/db/prefillRepo.test.ts
  modified:
    - src/ui/session/ExerciseCard.tsx

key-decisions:
  - "prefillSet returns wheel-ready values (snapped to the 2.5 kg grid, reps clamped 1..50, RIR clamped 0..10) while source.set keeps the recorded values, so the source line shows what was actually logged and the wheels show what they can hold"
  - "A missing exercise row prefills with the unknown-equipment default (0 kg) instead of throwing"
  - "The failed-write text uses the literal #FF7B7F, the same value ExerciseSearch uses, until 02-07 adds the danger palette"
  - "lastTimeSets reads the exercise's sets newest first and looks each session's status up once; no new index and no schema change"
  - "The Log sheet's title, prefill and set type come from the card as it was when the sheet opened, so the title does not flip to 'Set 2' while the sheet slides out"

patterns-established:
  - "Sheets that read before showing wheels render a fixed-height placeholder so the Drawer does not resize when the wheels mount"
  - "Selection band is positioned with top: calc(24px + (100% - 24px) / 2 - 28px), valid for 3 or 5 visible wheel rows"

requirements-completed: [LOG-01, LOG-02, LOG-03, SESS-10]

coverage:
  - id: D1
    description: "Tap Log set N opens a sheet titled '{name} · Set {n}' with the three wheels, a Normal / Warm-up / Drop control, both hints, Cancel and a Log button; Log writes one set (index previous max + 1, exerciseId denormalised, loggedAt now) before the sheet closes, the card shows the row and 'Log set N+1'"
    requirement: LOG-01
    verification:
      - kind: unit
        ref: "src/app/commands/logSet.test.ts (17 tests: indexes 0,1,2; concurrent logs 0 and 1; duplicate; not_active; not_found; invalid ranges; edges)"
        status: pass
      - kind: integration
        ref: "src/ui/session/LogSetSheet.test.tsx#Log-a-set sheet (LOG-01, SESS-10) (7 tests)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Log never writes a still-settling value: it awaits readSettled on all three wheels, repeats while any wheel moves, then reads"
    requirement: LOG-01
    verification:
      - kind: e2e
        ref: "e2e/wheel-flick.spec.ts#twelve flick-then-Log trials across all wheels record the resting value every time (LOG-01) (02-01, same Wheel and same read rule; re-run green on E2E_PORT=4175)"
        status: pass
      - kind: other
        ref: "scratch Playwright run in Chromium (not committed): kg wheel smooth-scrolled 40 -> 50 while Log was tapped; the row stored 50 kg, 12 reps, RIR 3"
        status: pass
    human_judgment: true
    rationale: "The finger-down-at-Log branch and real WebView 157 scrollend exist only on the phone; 02-01 already lists it (02-MANUAL-TESTS.md item a)"
  - id: D3
    description: "A double tap or a retry never writes twice: the set id is minted when the sheet opens, the in-flight button is disabled and a reused id returns duplicate"
    requirement: SESS-10
    verification:
      - kind: unit
        ref: "src/app/commands/logSet.test.ts#returns duplicate and writes nothing for a reused id"
        status: pass
      - kind: integration
        ref: "src/ui/session/LogSetSheet.test.tsx#leaves one row when Log is tapped twice at once"
        status: pass
    human_judgment: false
  - id: D4
    description: "Wheels open on the same-index set of the last finished session (any kind), else the highest-index set of this session, else the D-03 equipment default; the sheet names the source ('Last time set n: ...', 'Previous set: ...', 'No history. Default values.'); off-grid history snaps to the grid"
    requirement: LOG-02
    verification:
      - kind: unit
        ref: "src/domain/session/prefill.test.ts (12 tests), src/domain/exercises/defaults.test.ts (30 tests), src/db/prefillRepo.test.ts (6 tests)"
        status: pass
      - kind: integration
        ref: "src/ui/session/LogSetSheet.test.tsx#Log-a-set sheet prefill (LOG-02, LOG-03) (6 tests)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The set type opens on the previous set's type in this session (Normal for the first set) and the chosen type and the wheel RIR are stored"
    requirement: LOG-03
    verification:
      - kind: unit
        ref: "src/domain/session/sets.test.ts (7 tests)"
        status: pass
      - kind: integration
        ref: "src/ui/session/LogSetSheet.test.tsx (opens on the previous set ... its type; starts the first set as Normal; stores the chosen set type)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Cancel and Escape close the sheet without writing; a failed write shows 'Set not saved. Try again.' and keeps the sheet open; no praise or progress copy appears on a log"
    requirement: LOG-01
    verification:
      - kind: integration
        ref: "src/ui/session/LogSetSheet.test.tsx (Cancel, Escape, keeps the sheet open when the write fails)"
        status: pass
      - kind: unit
        ref: "src/ui/copy/copy.test.ts (catalogue scan, unchanged and passing)"
        status: pass
    human_judgment: true
    rationale: "Android Back and a backdrop tap are wired through useBackClose and the Drawer's outside-click close but only the phone proves them; 'no celebration' is a copy judgment"
  - id: D7
    description: "Sheet layout and feel on the OnePlus 7 Pro: content-height sheet clears the gesture bar (max(inset, 24px)), one-handed reach, dimmed Log text while a wheel moves, light haptic on Log, sticky Log set button on a tall card, focus return"
    verification: []
    human_judgment: true
    rationale: "Insets, haptics and thumb reach exist only on the phone; layout and focus return were checked once in desktop Chromium at 390x844 (screenshot read, focus on Log set 2 after Cancel)"

duration: 28min
completed: 2026-12-05
status: complete
---

# Phase 2 Plan 06: Log a set Summary

**Tapping Log set N opens a content-height sheet whose three wheels are prefilled from last time, the previous set or the equipment default (with a source line); Log waits for every wheel to settle, then writes one set in one transaction and the card shows it**

## Performance

- **Duration:** about 28 min
- **Completed:** 2026-12-05T00:32Z
- **Tasks:** 2 (tracer, TDD)
- **Files modified:** 14 (13 created, 1 modified)

## Accomplishments

- `logSet` is one `rw` transaction over sessions, sessionExercises and sets: reused id is `duplicate`, finished session `not_active`, card of another session or missing `not_found`, out-of-range or non-integer values `invalid`, otherwise `index` is the card's max plus 1, computed inside the transaction (two simultaneous logs got 0 and 1). Errors return `failed` and log only the error name.
- `LogSetSheet` (bottom Drawer, `size="full"` with `h="auto"`, `bg.panel`, top radius 24, no handle, no swipe) mints the set id per open, mounts the wheels after `lastTimeSets` + `prefillSet` resolve, reads wheels via the 02-01 rule (repeat `readSettled` while any `isMoving`, then read), and on `logged` fires `hapticLogged`, calls `onLogged` and closes. `duplicate` closes; every other outcome shows `Set not saved. Try again.` and keeps the sheet and wheels.
- `ExerciseCard` expanded shows the set grid (`SetGridHeader` + `SetRow` rows, accent check or Warm-up/Drop tag), the sticky 56px `Log set N` button, a visually hidden polite live region ('Set n logged: ...') and returns focus to the button through the Drawer's `finalFocusEl`.
- LOG-02 prefill is applied literally (same index, any kind), D-03 defaults cover every dataset equipment value (a test fails on a new one), D-02 sticky type is the highest-index set's kind.
- Real-browser check (desktop Chromium, 390x844, via a scratch Playwright spec that was not committed): imported the sample fixture, started a session on the imported 'Cable Row', opened Log set 1 (source 'Last time set 1: 40 kg × 12 · RIR 3', kg wheel at scrollTop 16 x 56), smooth-scrolled the kg wheel to 50 while tapping Log: the row stored 50 / 12 / 3. Log set 2 opened with 'Last time set 2: 65 kg × 10 · RIR 1.5'; Cancel returned focus to `Log set 2`.

## Task Commits

1. **Task 1: Tap Log set 1, set the wheels, tap Log, see the set in the card (tracer)** - `cdfb731` (feat)
2. **Task 2: Prefill from last time, previous set or defaults, and the sticky set type (TDD)**
   - RED - `c21ecab` (test)
   - GREEN - `07c80fa` (feat)
   - Sheet wiring - `2a71ce6` (feat)
   - REFACTOR - none needed

Tracer gate: the tracer `<verify>` (vitest for logSet and LogSetSheet, then `npm run check`) was re-run end to end after Task 1 and passed ("Tracer verified end-to-end, expanding").

**Plan metadata:** committed with this SUMMARY (docs: complete plan).

## TDD Gate Compliance

`test(02-06)` `c21ecab` precedes `feat(02-06)` `07c80fa` and `2a71ce6`; no refactor commit.

RED evidence (Task 2):

- Command: `NO_COLOR=1 npx vitest run --reporter=tap-flat src/domain/session/prefill.test.ts`, exit 1, 12 tests, 12 failed.
- Classifier: `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`) for `prefillSet > uses the last-time set with the same index`.
- Semantic assessment: the target ran and failed on the planned assertion (`expected -1 to be 8250`) because the committed stub has no behaviour. The defaults, sets and prefillRepo test files were run in the same vitest invocation and failed on their own assertions too (defaults: 28 of 32 failed, the 4 passing are the reps 8 / RIR 2 constants the stub already returns; lastTimeSets: 6 of 6; sets: 6 of 7, the passing one is the `stickyKind` highest-index case whose answer 'drop' the stub returns by coincidence). I read those messages directly; only the prefill report was submitted to the classifier. Those coincidental passes are stub artefacts, not existing behaviour.
- Evidence files live under the ignored `.gsd/tdd-evidence/02-06/` and are removed with the worktree.

## Files Created/Modified

- `src/app/commands/logSet.ts`, `logSet.test.ts` - the command and 17 tests
- `src/ui/session/LogSetSheet.tsx`, `LogSetSheet.test.tsx` - the sheet (shell, body with prefill load, form) and 13 tests
- `src/ui/session/SetRow.tsx` - `SET_ROW_COLUMNS`, `SetGridHeader`, `SetRow`
- `src/ui/session/ExerciseCard.tsx` - grid, sticky button, live region, sheet
- `src/domain/session/prefill.ts`, `sets.ts` (+ tests) - LOG-02 and D-02 rules
- `src/domain/exercises/defaults.ts` (+ test) - D-03 table
- `src/db/prefillRepo.ts` (+ test) - last-time lookup

## Decisions Made

See `key-decisions`. The one worth confirming in the morning is the literal warm-up-first behaviour (below).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Signature-only stubs in the RED commit**
- **Found during:** Task 2 RED
- **Issue:** the four new modules did not exist, so the tests would fail on import (INVALID_RED, `fixture_or_load_failure`) and could not authorise GREEN.
- **Fix:** the RED commit includes signature-only stubs that return obviously wrong values, so every target test fails on its assertion.
- **Files modified:** `src/domain/exercises/defaults.ts`, `src/domain/session/sets.ts`, `src/domain/session/prefill.ts`, `src/db/prefillRepo.ts`
- **Committed in:** `c21ecab`

**2. [Rule 1 - Spec conflict] Tracer used a fixed fallback for the wheels, Task 2 replaced it**
- **Found during:** Task 1
- **Issue:** Task 1 must work before `defaultLoad`/`prefillSet` exist (they are Task 2's RED), so the tracer sheet opened on 0 kg, 8 reps, RIR 2 and the default source line, as the plan says ("default line until Task 2").
- **Fix:** Task 2's wiring commit replaced the fallback with the real prefill; the card's inline `nextSetNumber` became `nextSetIndex`.
- **Committed in:** `cdfb731`, `2a71ce6`

**3. [Rule 2 - Missing critical] Wheels mount after the prefill resolves, so tests and callers wait for them**
- **Found during:** Task 2
- **Issue:** the plan asks for one positioning of the wheels; the Log button therefore does not exist for the few milliseconds the IndexedDB read takes.
- **Fix:** a fixed-height placeholder (24 + rows x 56 px) holds the space; a failed history read falls back to previous set or default instead of blocking the sheet. Sheet tests wait for the kg spinbutton before acting.
- **Files modified:** `src/ui/session/LogSetSheet.tsx`, `src/ui/session/LogSetSheet.test.tsx`
- **Committed in:** `2a71ce6`

**4. [Rule 1 - Test tooling] `getByRole(..., { exact: true })` is not in the installed Testing Library types**
- **Found during:** Task 1 (`npm run check`)
- **Issue:** 02-01's hand-off suggests `{ name, exact: true }`; that option exists in Playwright only. Testing Library string names already match the whole accessible name, so 'Reps' does not match 'Reps in reserve'.
- **Fix:** tests use `{ name }`.
- **Files modified:** `src/ui/session/LogSetSheet.test.tsx`
- **Committed in:** `cdfb731`

---

**Total deviations:** 4 auto-fixed (1 blocking, 1 spec conflict, 1 missing critical, 1 test tooling)
**Impact on plan:** no scope change; no files outside `files_modified`.

## Issues Encountered

- The segmented control updates its value a tick after a click (Zag machine), so a test that clicked 'Drop' and logged at once stored 'normal'. The test now waits for the item's `data-state="checked"`. The component itself is unaffected: a real tap is followed by the render long before Log is tapped.
- Existing e2e suite (export-import, offline, wheel-flick: 5 tests) passes on `E2E_PORT=4175`; the plan adds no committed e2e spec. Port 4175 was free and the Playwright server stopped itself; pid 42417 on 4173 and port 4410 were not touched. `npm run e2e:install` fetched a headless shell build, the project config uses the full Chromium channel, as 02-01 recorded.

## Known Stubs

None. The haptics native calls stay a no-op until 02-12 installs the Capacitor plugin (web vibrate works now); that is 02-01's documented stub, not new here.

## Threat Flags

None. T-02-09 is mitigated three ways (id minted at open, `duplicate` outcome, in-flight disable plus a single-flight ref) with unit and sheet tests; T-02-10 by integer and range checks that return `invalid` before any write. No new packages, endpoints or schema change (`db.version(1)` untouched).

## Phone checks for 02-MANUAL-TESTS.md

- Open the Log sheet on the OnePlus 7 Pro: the sheet clears the gesture bar (bottom padding is max(inset, 24px)), the wheels, set type, hints and both buttons are reachable with one thumb, and the Log text dims while a wheel is moving.
- Android Back with the sheet open closes it without logging; a tap on the dimmed backdrop does the same; Back with the sheet closed still minimises as before.
- A light vibration on Log (web 10 ms; native impact arrives with 02-12); wheel tick feel is 02-01's item.
- Flick a wheel and tap Log at once, about 50 times, on the real sheet (not only the harness): the logged value equals the resting value.
- A tall card (15 or more sets): the card grows without an inner scroll and the sticky `Log set N` button stays reachable above the gesture bar. Flagged assumption from the plan.
- TalkBack: the sheet title is announced, each wheel reads as a spinbutton ('Weight, kg', 'Reps', 'Reps in reserve') and 'Set n logged: ...' is announced after Log; focus returns to `Log set N+1`.
- For confirmation (flagged assumptions): warm-up-first prefill is literal, so a 20 kg warm-up as last time's set 1 prefills set 1 at 20 kg; the dumbbell kg value is one dumbbell's weight and the sheet does not say so.

## Next Phase Readiness

- 02-07 (Session.tsx header, Finish) and 02-10 (Swap/Remove in the card's name-row slot) can build on the unchanged `ExerciseCard` props `{ card, expanded, onExpand }`; the Phase 3 volume slot between the name row and the grid is still a comment.
- Phase 3 extends the set grid by changing `SET_ROW_COLUMNS` (and adding a header cell) only, and hooks the rest timer where `LogSetSheet` calls `onLogged`.
- 02-09 owns boot resume; every set is already persisted before the sheet closes.

## Self-Check: PASSED

- Files created exist: logSet.ts, logSet.test.ts, LogSetSheet.tsx, LogSetSheet.test.tsx, SetRow.tsx, prefill.ts, prefill.test.ts, sets.ts, sets.test.ts, defaults.ts, defaults.test.ts, prefillRepo.ts, prefillRepo.test.ts (all committed; `git status` clean before this file).
- Commits `cdfb731`, `c21ecab`, `07c80fa`, `2a71ce6` are ancestors of HEAD; `git rev-list --count 15ce021..HEAD` = 4 at write time.
- Acceptance criteria re-run: `transaction('rw'` 1, `readSettled` 2, `SET_ROW_COLUMNS` 3, `LogSetSheet` in ExerciseCard 2, `'e-z curl bar'` 1, `prefillSet(` 1, `stickyKind(` 1; LogSetSheet tests 13 (>= 3); `src/domain/session`, defaults and prefillRepo tests pass.
- Plan verification: `npx vitest run src/domain src/db src/app/commands src/ui/session` (231 passed), `npm run check` (Biome, tsc, 37 files, 420 passed, 1 skipped) and `npm run build` exit 0; existing e2e 5/5 on `E2E_PORT=4175`.

---
*Phase: 02-improvised-workout-logging*
*Completed: 2026-12-05*
