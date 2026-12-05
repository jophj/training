---
phase: 02-improvised-workout-logging
plan: 01
subsystem: ui
tags: [wheel, scroll-snap, react, chakra, playwright, capacitor-haptics, vite-define]

requires:
  - phase: 01-foundation
    provides: "AppProvider/Chakra system, copy catalogue scan (copy.test.ts), Playwright e2e setup, @capacitor/core registerPlugin pattern"
provides:
  - "Wheel component (scroll-snap spinbutton) with imperative readSettled settle tracker"
  - "units: kg/reps/RIR wheel grids, index snapping and formatting"
  - "loggingCopy: full Log-sheet and wheel string tree"
  - "haptics port: web vibrate and native Capacitor Haptics selection calls, rejections swallowed"
  - "build-flagged wheel harness (__E2E_HARNESS__) and 12-trial flick-then-Log e2e proof"
  - "E2E_PORT override (Playwright baseURL, preview script)"
affects: [02-04, 02-06, 02-11, 02-12]

actuals:
  tokens: 11500
  tasks: 3
  commits: 3

plan_head_before: 725ab704b52d556a783c1dc1784bde0f7437e046
plan_head_after: 1a3a842ada1ba2727d43b28ad4c71a8b1d4a5d70

tech-stack:
  added: []
  patterns:
    - "Motion state in refs, never React state: scroll handler repaints data-active/data-near and aria-value* imperatively"
    - "Settle-before-read: readSettled waits for scrollend (debounced scroll fallback), 400 ms safety only while no scroll events arrive"
    - "Compile-time vite define (__E2E_HARNESS__) gates test-only pages out of production bundles"
    - "Haptics via registerPlugin without an npm import until the native plugin lands (02-12)"

key-files:
  created:
    - src/domain/units.ts
    - src/domain/units.test.ts
    - src/ui/components/Wheel.tsx
    - src/ui/copy/logging.ts
    - src/ui/dev/WheelHarness.tsx
    - src/platform/haptics.ts
    - src/platform/haptics.test.ts
    - e2e/wheel-flick.spec.ts
  modified:
    - playwright.config.ts
    - package.json
    - vite.config.ts
    - src/vite-env.d.ts
    - src/main.tsx

key-decisions:
  - "aria-valuenow/min/max carry the display number (80, 8, 2) through an optional Wheel prop numeric(index), default the index; 02-06 must pass numeric functions so 02-11 can compare aria-valuenow with reps"
  - "format, valueText and numeric must be stable references (module-level functions): the 201 items are memoised on [count, format]"
  - "The all-three-wheels settle rule lives in the harness Log handler (Promise.all of readSettled, repeat if a wheel moved again, then read); no shared helper was added because the plan's interface list does not include one"
  - "Playwright project uses channel chromium (full Chromium, new headless) instead of the headless shell"
  - "e2e sends the Log tap after the synthetic finger lifts, while the fling is running"

patterns-established:
  - "Wheel items: 56 px pitch, snap center + snap-stop always, items aria-hidden, scroller is the role=spinbutton"
  - "Test-only UI is reachable only through __E2E_HARNESS__ and a hash route, verified by grepping dist in both builds"

requirements-completed: [LOG-01]

coverage:
  - id: D1
    description: "E2E_PORT overrides the Playwright port and the preview script port (default 4173); the existing e2e suite runs on 4174 while the stale 4173 server keeps running"
    verification:
      - kind: e2e
        ref: "E2E_PORT=4174 npm run test:e2e -- e2e/offline.spec.ts e2e/export-import.spec.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Wheel grids and formatting: kg 0-500 step 2.5 (201 items), reps 1-50, RIR 0-5 step 0.5 (11 items), round-half-up and clamped snapping, at most one decimal"
    requirement: LOG-01
    verification:
      - kind: unit
        ref: "src/domain/units.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Reading a wheel waits for it to stop and returns round(scrollTop / 56); flick-then-Log records the resting index on every wheel (12 trials, 0 mismatches, 9 with the wheel still moving at the tap)"
    requirement: LOG-01
    verification:
      - kind: e2e
        ref: "e2e/wheel-flick.spec.ts#twelve flick-then-Log trials across all wheels record the resting value every time (LOG-01)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Spinbutton semantics (aria-valuenow/min/max/valuetext) and keyboard stepping (ArrowUp/Down 1, PageUp/Down 10, clamped)"
    requirement: LOG-01
    verification:
      - kind: e2e
        ref: "e2e/wheel-flick.spec.ts#the harness wheels expose spinbutton values and a text per value (LOG-01)"
        status: pass
      - kind: e2e
        ref: "e2e/wheel-flick.spec.ts#keys step the wheel and Log records the stepped value (LOG-01)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Haptic tick throttled to 30 ms on web (vibrate 5/10) and native selection calls, with rejections swallowed and the error name logged once"
    requirement: LOG-01
    verification:
      - kind: unit
        ref: "src/platform/haptics.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "The wheel harness exists only in E2E_HARNESS=1 builds; normal and Android builds contain no harness code"
    verification:
      - kind: other
        ref: "E2E_HARNESS=1 npm run build && grep -rq wheel-harness dist; npm run build && ! grep -rq wheel-harness dist; npm run build:android && ! grep -rq wheel-harness dist"
        status: pass
    human_judgment: false
  - id: D7
    description: "Wheel feel under a real thumb flick on the OnePlus 7 Pro (WebView 157), haptic tick feel, and the 3-row layout on short screens"
    verification: []
    human_judgment: true
    rationale: "Chromium touch emulation proves the settle logic, not the feel of a physical flick, WebView scrollend behaviour or vibration strength; listed for 02-MANUAL-TESTS.md item (a)"

duration: 25min
completed: 2026-12-05
status: complete
---

# Phase 2 Plan 01: Wheel spike Summary

**Scroll-snap kg/reps/RIR Wheel whose reading waits for the wheel to stop (scrollend, debounced fallback, 400 ms safety), proven by 12 CDP touch flick-then-Log trials with 0 mismatches, plus units, full logging copy, haptics port and a build-flagged harness**

## Performance

- **Duration:** about 25 min
- **Started:** 2026-12-05T00:39Z (approximate)
- **Completed:** 2026-12-05T01:03Z
- **Tasks:** 3
- **Files modified:** 13 (8 created, 5 modified)

## Accomplishments

- `Wheel` (scroll-snap, 56 px pitch, 5 rows or 3 below 700 px height, mask fades, imperative `data-active`/`data-near`, neighbour tap, arrow/page/home/end keys) with `readSettled()` and `isMoving()`; no React state during scroll.
- Flick-then-Log proof in Chromium touch emulation at 390x844: 12 trials alternating direction and wheel (150 to 600 px), 0 mismatches, 9 trials with a scroll event after the tap. A control run with the settle wait removed (read at tap time) failed 8 of 12 trials, so the e2e does discriminate.
- `units.ts` grids/snapping/formatting, `loggingCopy` (UI-SPEC strings verbatim), `haptics.ts` (web vibrate, native selection calls, everything swallowed).
- Wheel harness behind compile-time `__E2E_HARNESS__`; the flagged build contains `wheel-harness`, normal and Android builds do not.
- `E2E_PORT` (default 4173) feeds the Playwright baseURL and the preview script; all runs used `E2E_PORT=4174` and pid 42417 on 4173 was never touched.

## Task Commits

1. **Task 1: Configurable e2e port (E2E_PORT, default 4173)** - `f436e1e` (chore)
2. **Task 2 (tracer): units, Wheel, harness, build flag, e2e** - `59a4194` (feat)
3. **Task 3: ten-plus-trial proof, keyboard access, haptic ticks** - `1a3a842` (feat)

Tracer gate: `<verify>` re-run end to end after Task 2, passed ("Tracer verified end-to-end, expanding").

**Plan metadata:** committed with this SUMMARY (docs: complete plan)

## Files Created/Modified

- `src/ui/components/Wheel.tsx` - the wheel (exports `Wheel`, `WheelHandle`, `WheelProps`, `WHEEL_PITCH`)
- `src/domain/units.ts`, `units.test.ts` - grids, `kgIndex`/`repsIndex`/`rirIndex`, `formatKg`/`formatRir`
- `src/ui/copy/logging.ts` - `loggingCopy` tree
- `src/platform/haptics.ts`, `haptics.test.ts` - `hapticGestureStart/Tick/GestureEnd/Logged`
- `src/ui/dev/WheelHarness.tsx` - three wheels and a Log button (no database writes)
- `e2e/wheel-flick.spec.ts` - spinbutton attributes, 12 flick trials, keyboard case
- `playwright.config.ts`, `package.json` - `E2E_PORT`, `E2E_HARNESS=1` for the web server, `channel: 'chromium'`
- `vite.config.ts`, `src/vite-env.d.ts`, `src/main.tsx` - `__E2E_HARNESS__` define, declaration, harness branch

## Interface notes for later plans

- `loggingCopy` shape: `sheet.{title(name,n), prefillLastTime(n,kg,reps,rir), prefillPrevious(kg,reps,rir), prefillDefault}`, `columns.{kg,reps,rir}`, `wheelNames.{kg,reps,rir}`, `valueText.{kg(text), reps(n), rir(text)}`, `kinds.{normal,warmup,drop}`, `setType`, `hintSwipe`, `hintRir`, `cancel`, `log(kg,reps,rir)`, `logged(n,kg,reps,rir)`, `failed`. Weights and RIR are passed already formatted (`formatKg`, `formatRir`).
- `Wheel` extras beyond the plan interface: optional `numeric(index)` prop (aria-valuenow/min/max number, default the index) and exported `WheelProps`. 02-06 should pass `numeric` (kg `index * 2.5`, reps `index + 1`, RIR `index / 2`) so 02-11's check of the reps wheel's `aria-valuenow` equals the reps value.
- Pass module-level (stable) `format`, `valueText` and `numeric` functions to `Wheel`; the items are memoised on `[count, format]` and the component is `memo`ed.
- Harness Log rule for 02-06 to mirror: `await Promise.all(handles.map(h => h.readSettled()))`, repeat while any `isMoving()`, then read all three with `readSettled()`.
- E2E for wheels locates spinbuttons with `getByRole('spinbutton', { name, exact: true })` (the name 'Reps' is a prefix of 'Reps in reserve').

## Decisions Made

See `key-decisions` above. The settle timers: a debounced 100 ms `scroll` fallback only when `onscrollend` is unsupported, and a 400 ms safety timer that is re-armed on each scroll event, so it can only fire while the wheel is silent.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Playwright's headless shell never fires requestAnimationFrame here**
- **Found during:** Task 1 (`E2E_PORT=4174 npm run test:e2e -- e2e/offline.spec.ts`)
- **Issue:** with the default headless shell, `requestAnimationFrame` never ran in this sandboxed shell, so every Playwright `click()` hung on its stability check ("waiting for element to be visible, enabled and stable") and the existing offline spec timed out at 60 s. Reproduced with a bare page and `rAF` probe: no callback in 2 s on the shell, immediate with full Chromium.
- **Fix:** the `chromium-mobile` project sets `channel: 'chromium'` (full Chromium build, new headless mode), with a comment saying why. `npm run e2e:install` already installs it.
- **Files modified:** playwright.config.ts
- **Verification:** offline, export-import and wheel-flick specs all pass on E2E_PORT=4174.
- **Committed in:** f436e1e

**2. [Rule 1 - Bug in test method] CDP tap while the synthetic finger is down cancels the gesture**
- **Found during:** Task 2 (first flick e2e run)
- **Issue:** the plan sends the unawaited `Input.synthesizeScrollGesture` and taps Log at once. A second touch dispatched while the synthetic finger is still down cancelled the gesture after one scroll event, so no real flick happened (the wheel's 400 ms safety timer still settled and the row logged, but the test proved nothing).
- **Fix:** the spec starts the gesture unawaited, waits for the wheel's `touchend` (recorded in-page), then taps Log immediately. The tap lands while the fling and snap are running, the flick-then-tap case that matters (same thumb), and 9 of 12 trials had a scroll event after the tap. The "finger still down at Log" branch of the component is not reachable through CDP and is covered only by the safety timer design (manual item for the phone).
- **Files modified:** e2e/wheel-flick.spec.ts
- **Committed in:** 59a4194

**3. [Rule 1 - Spec conflict] No shared `readAllSettled` helper**
- **Found during:** Task 2 acceptance criteria
- **Issue:** a first version exported a `readAllSettled` helper from Wheel.tsx, but the criterion `grep -c 'readSettled' src/ui/dev/WheelHarness.tsx >= 1` and the key link ("Log awaits readSettled() on all three handles") require the harness to call `readSettled` itself.
- **Fix:** removed the helper; the harness Log handler holds the rule (see interface notes).
- **Files modified:** src/ui/components/Wheel.tsx, src/ui/dev/WheelHarness.tsx
- **Committed in:** 59a4194

**4. [Rule 2 - Critical for downstream correctness] `numeric` prop for aria-valuenow**
- **Found during:** Task 2
- **Issue:** the plan's Wheel props only give `format` and `valueText`, so `aria-valuenow` could only be the index. 02-11's e2e compares the reps wheel's `aria-valuenow` with the reps value, which an index (reps minus 1) would fail.
- **Fix:** optional `numeric(index)` prop (default index); the harness passes real values (80, 8, 2).
- **Files modified:** src/ui/components/Wheel.tsx, src/ui/dev/WheelHarness.tsx
- **Committed in:** 59a4194

---

**Total deviations:** 4 auto-fixed (1 blocking, 2 bug/spec conflict, 1 missing critical)
**Impact on plan:** all necessary for a working test run or downstream consistency; no scope creep. The Task 1 e2e verify only passes with the Chromium channel change.

## Issues Encountered

- The `headless shell` problem above cost the first test runs; diagnosed with a scratch rAF probe in the scratchpad (nothing committed).
- No other problems. Ports: all Playwright runs used `E2E_PORT=4174` (free at the start). The stale pid 42417 on 4173 was left running. A scratch `vite preview` that was started for debugging on 4174 (pid 85614, started in this session) was stopped before the real runs.

## User Setup Required

None - no external service configuration required.

## Known Stubs

None. The haptics native calls are a deliberate no-op until 02-12 installs the Capacitor Haptics plugin (the UNIMPLEMENTED rejection is swallowed); web vibrate works now.

## Threat Flags

None. The only new surface is the harness route, which is exactly the threat register's T-02-25 and is mitigated (compile-time flag, both builds grepped).

## Manual verification (for 02-MANUAL-TESTS.md item (a) and the phone)

- Flick each wheel and tap Log at once on the OnePlus 7 Pro (WebView 157): the logged value equals the value the wheel comes to rest on, about 50 attempts including rapid flicks and thumb drift into a neighbouring wheel.
- `scrollend` fires on WebView 157 (otherwise the 100 ms fallback path runs).
- Tick feel (`selectionChanged` vs `impact`) once 02-12 installs the native plugin; whether the 10 ms vibrate on Log feels wrong.
- 3-row wheel layout on screens under 700 px height; OS font scale 130-150% (pitch is fixed px by design).

## Next Phase Readiness

- 02-04 and 02-06 can consume `Wheel`, `units`, `loggingCopy` and `hapticLogged` as specified (see interface notes).
- E2E for the rest of the phase must run with `E2E_PORT=4174` (or another free port); the Chromium channel is already set in the config.

## Self-Check: PASSED

- Files created exist: `src/domain/units.ts`, `src/ui/components/Wheel.tsx`, `src/ui/copy/logging.ts`, `src/ui/dev/WheelHarness.tsx`, `src/platform/haptics.ts`, `e2e/wheel-flick.spec.ts` (all present, see git log).
- Commits `f436e1e`, `59a4194`, `1a3a842` are on HEAD; `git rev-list --count 725ab70..HEAD` = 3 at write time.
- `npm run check` (Biome, tsc, vitest: 219 passed), `npm run build`, `npm run build:android` pass; `E2E_PORT=4174` e2e (offline, export-import, wheel-flick: 5 tests) pass; flagged build has the harness, normal and Android builds do not.

---
*Phase: 02-improvised-workout-logging*
*Completed: 2026-12-05*
