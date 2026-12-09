---
phase: 03-volume-to-beat-rest-timer
plan: 03
subsystem: ui
tags: [rest-timer, dexie-meta, react, chakra, haptics, capacitor, vitest]

requires:
  - phase: 03-volume-to-beat-rest-timer
    provides: "03-02 loadSessionSettings (restSeconds); 03-01 Session.tsx volume slot"
  - phase: 02-live-session-logging
    provides: "logSet command, LogSetSheet, haptics port, meta table"
provides:
  - "restTimer meta row {sessionId, setId, startedAt, endsAt} (device-local, never exported, no Dexie version change)"
  - "restTimer.ts domain module: parse, phase, aligned tick delay, adjustEnd, canLengthen, formatMmSs"
  - "restService (start / adjust / skip / hide / clear) over the meta row, never rejects"
  - "useRestTimer and useAlignedNow hooks (clock-derived, aligned repaint, visibilitychange)"
  - "RestBar on /session with -30s, +30s, Skip, past-rest state, Hide, single vibration, polite announcement"
  - "hapticRestEnd with Android Haptics plugin vibrate and navigator.vibrate fallback"
  - "--session-sticky-bottom CSS custom property on the Session root while the bar shows"
affects: [03-04, 03-07, 03-09, 03-10]

actuals:
  tokens: 13300
  tasks: 3
  commits: 5
plan_head_before: 94e71000e696f8857ceb4d325371ad7df488351d
plan_head_after: 4661a2c

tech-stack:
  added: []
  patterns:
    - "Time shown is read from the clock at render (Date.now()); a state counter only forces repaints on second boundaries aligned to endsAt"
    - "Deps-injected service factory over a meta row (scheduler.ts analog) with clock read at call time"
    - "Live-crossing rule for one-shot side effects: same endsAt, previous render running, now - endsAt < 2 s, page visible, once per endsAt"

key-files:
  created:
    - src/domain/session/restTimer.ts
    - src/domain/session/restTimer.test.ts
    - src/app/rest/restService.ts
    - src/app/rest/restService.test.ts
    - src/ui/hooks/useRestTimer.ts
    - src/ui/session/RestBar.tsx
    - src/ui/session/RestBar.test.tsx
    - src/ui/copy/rest.ts
  modified:
    - src/db/schema.ts
    - src/ui/screens/Session.tsx
    - src/ui/session/LogSetSheet.tsx
    - src/platform/haptics.ts
    - src/platform/haptics.test.ts

key-decisions:
  - "useAlignedNow returns Date.now() read during render instead of storing now in state, so a row that arrives later or a remount never paints a stale clock"
  - "Vibration fires only on a live crossing (now - endsAt < 2 s) so a visibilitychange wake long after the end shows overtime silently"
  - "useAlignedNow stops re-arming its timeout once the hide time has passed"
  - "restService default clock is () => Date.now() (resolved per call), not a captured Date.now reference"

patterns-established:
  - "Rest end vibration is never silently lost on Android: Haptics plugin first, navigator.vibrate on missing plugin, throw or rejection (error name logged once)"

requirements-completed: [LOG-05]

coverage:
  - id: D1
    description: "Every logged set (normal, warm-up, drop) writes the restTimer meta row from loggedAt plus the configured rest time and replaces any earlier one"
    requirement: LOG-05
    verification:
      - kind: unit
        ref: "src/app/rest/restService.test.ts#restService.start"
        status: pass
      - kind: integration
        ref: "src/ui/session/RestBar.test.tsx#shows the rest countdown from the configured rest time after a set is logged"
        status: pass
    human_judgment: false
  - id: D2
    description: "Rest bar shows Rest and an m:ss countdown derived from endsAt, correct after a 90 s jump, a remount and visibilitychange"
    requirement: LOG-05
    verification:
      - kind: automated_ui
        ref: "src/ui/session/RestBar.test.tsx#shows the right remaining time on a remount after a 90 s jump with no ticks, silently"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/RestBar.test.tsx#repaints at once on visibilitychange after the clock jumped without any tick"
        status: pass
    human_judgment: false
  - id: D3
    description: "-30s, +30s (disabled above 9:30), Skip and Hide behave per UI-SPEC; -30s reaching now ends the rest silently"
    requirement: LOG-05
    verification:
      - kind: unit
        ref: "src/domain/session/restTimer.test.ts#adjustEnd and canLengthen"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/RestBar.test.tsx#Rest bar in the live session (LOG-05)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Past-rest state counts up with only Hide, announces Rest over. once, hides after 10 minutes, vibrates once only on a live crossing while visible"
    requirement: LOG-05
    verification:
      - kind: automated_ui
        ref: "src/ui/session/RestBar.test.tsx#vibrates and announces once at the crossing, also across re-renders"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/RestBar.test.tsx#counts on second boundaries, ends with one vibration and hides itself ten minutes later"
        status: pass
    human_judgment: false
  - id: D5
    description: "hapticRestEnd falls back to navigator.vibrate(400) exactly once when the Android Haptics plugin is unavailable or rejects"
    requirement: LOG-05
    verification:
      - kind: unit
        ref: "src/platform/haptics.test.ts#hapticRestEnd"
        status: pass
    human_judgment: false
  - id: D6
    description: "Layout: main bottom padding 16px and --session-sticky-bottom 16px while the bar shows; Phase 2 values otherwise; sticky Log button follows the bar"
    requirement: LOG-05
    verification:
      - kind: automated_ui
        ref: "src/ui/session/RestBar.test.tsx#reserves the bar: 16px under the scroller and --session-sticky-bottom while it shows"
        status: pass
    human_judgment: true
    rationale: "The Log set button following --session-sticky-bottom lands with 03-04's ExerciseCard change; the actual 16px gap above the bar needs a look on a phone"
  - id: D7
    description: "Real vibration on the phone when a rest ends with the app open (Android WebView needs android.permission.VIBRATE from 03-07 or 02-12)"
    verification: []
    human_judgment: true
    rationale: "Device haptics cannot be observed in tests; listed for 03-MANUAL-TESTS.md"

duration: 12min
completed: 2026-12-05
status: complete
---

# Phase 3 Plan 03: Rest timer bar Summary

**Rest bar on /session driven by a device-local `restTimer` meta row: clock-derived m:ss countdown aligned to `endsAt`, -30s/+30s/Skip/Hide, a single live-crossing vibration with an Android navigator.vibrate fallback, and 16px layout offsets through `--session-sticky-bottom`.**

## Performance

- **Duration:** ~12 min
- **Started:** 2026-12-05T01:48:00Z (approximate; not recorded at start)
- **Completed:** 2026-12-05T01:59:30Z
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files modified:** 13 (8 created, 5 modified)

## Accomplishments

- Logging any set (normal, warm-up, drop) starts a rest: `LogSetSheet` calls `appRestService.start(outcome.set)` after a `logged` outcome, outside the `logSet` transaction. The row is `{ sessionId, setId, startedAt: loggedAt, endsAt: loggedAt + restSeconds*1000 }` and a later set replaces it.
- `RestBar` renders below the scroller. Remaining time is `Math.ceil((endsAt - Date.now())/1000)`, repainted by a `setTimeout` re-armed with `nextTickDelay` (aligned to `endsAt`) and immediately on `visibilitychange`; no interval, no counter.
- Controls: `-30s` (silent end when it reaches now), `+30s` (disabled above 9:30, cap 10:00), `Skip`. After the end: `Rest over`, `+m:ss` counting up, only `Hide`; hides itself 10 minutes after the end.
- One vibration through `hapticRestEnd` only on a live crossing while visible, plus a polite `Rest over.` announcement once per `endsAt`.
- `hapticRestEnd`: web uses `navigator.vibrate(400)`; Android calls the Haptics plugin `vibrate({duration: 400})` and falls back to `navigator.vibrate(400)` when the plugin is unavailable (before 02-12), throws, or rejects.
- Session layout: while the bar shows, `main` has `pb="4"` and the root Flex carries `--session-sticky-bottom: 16px`.

## Task Commits

1. **Task 1: Tracer, row + service + hook + bar + mount** - `a4b9b92` (feat). Tracer verified end-to-end (RestBar and LogSetSheet tests, `npm run check`) before expansion.
2. **Task 2 RED: timer rules and service tests** - `42d2cbb` (test)
3. **Task 2 GREEN: adjustEnd, canLengthen, adjust/skip/hide/clear** - `597ba14` (feat)
4. **Task 3 RED: bar controls, vibration, haptics fallback, layout tests** - `1bb30e3` (test)
5. **Task 3 GREEN: RestBar controls, hapticRestEnd, layout offsets** - `4661a2c` (feat)

**Plan metadata:** docs commit follows this file (SUMMARY.md).

## TDD Gate Compliance

- **Task 2 RED:** `restTimer.test.ts` (19 tests) and `restService.test.ts` (15 tests). 16 failed intentionally (`adjustEnd is not a function`, `service.adjust is not a function`), the rest passed. `gsd check tdd-red-evidence` returned `RED_EVIDENCE_OK` for target "moves the end 30 s back with 90 s left, leaving 60 s" (5 failing of 19 in that file). Semantic assessment: the target executed and failed on the missing planned export, no load or fixture fault.
- **Task 2 GREEN:** all 34 pass.
- **Task 3 RED:** 17 failed (10 in RestBar.test.tsx, 7 in haptics.test.ts), pre-existing tests still passing. `RED_EVIDENCE_OK` for target "falls back to navigator.vibrate(400) exactly once when the native call rejects, logging only the error name" (TypeError: `hapticRestEnd` is not a function). Semantic assessment: executed and failed on the planned missing behavior.
- **Task 3 GREEN:** all pass.
- Some silent-case tests (no vibration on remount, other-session row, etc.) already pass at RED because their negative behavior held before the feature; they are regression guards, not RED targets.
- REFACTOR: none needed. Task 1 is a tracer (not TDD) and its tests were written with it.

## Files Created/Modified

- `src/domain/session/restTimer.ts` - `RestTimerRow`, `parseRestTimerRow`, `restPhase`, `nextTickDelay`, `adjustEnd`, `canLengthen`, `formatMmSs`, `HIDE_AFTER_MS`, `MAX_REMAINING_MS`
- `src/app/rest/restService.ts` - `createRestService`, `appRestService` (start/adjust/skip/hide/clear, never reject, log error name only)
- `src/ui/hooks/useRestTimer.ts` - `useRestTimer(sessionId)`, `useAlignedNow(row)`, `RestTimerState`
- `src/ui/session/RestBar.tsx` - the bar
- `src/ui/copy/rest.ts` - `restCopy` (UI-SPEC verbatim, U+2212 in `−30s`)
- `src/db/schema.ts` - `'restTimer'` added to `MetaKey` only; `version(1)` untouched
- `src/ui/screens/Session.tsx` - hook, `RestBar` mount, 16px padding and `--session-sticky-bottom`
- `src/ui/session/LogSetSheet.tsx` - starts the rest after a logged set
- `src/platform/haptics.ts` - `vibrate` on `HapticsNative`, `REST_END_VIBRATE_MS`, `hapticRestEnd`
- Tests: `restTimer.test.ts` (19), `restService.test.ts` (15), `RestBar.test.tsx` (19), `haptics.test.ts` (13)

## Decisions Made

- `useAlignedNow` reads `Date.now()` at render rather than keeping a `now` in state. A row arriving after mount (or a remount after a long gap) would otherwise paint one frame with a stale clock (for example 62:00). State is only a repaint trigger.
- Vibration additionally requires `now - endsAt < 2 s`. Without it, `visibilitychange` after the page was hidden across the end would see running -> over with the same `endsAt` and vibrate on return; UI-SPEC and RESEARCH say a reopen after the fact shows overtime silently.
- The hook stops re-arming after `HIDE_AFTER_MS` past `endsAt` (nothing left to repaint).
- `restService` takes its clock as `() => Date.now()` resolved per call. A captured `Date.now` reference made the service ignore faked time in tests and would be fragile under any clock override.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Stale clock and wake-time vibration in the sketched hook**
- **Found during:** Task 1 and Task 3 design
- **Issue:** RESEARCH's sketch keeps `now` in state (stale first paint when the row arrives later) and vibrates whenever a render goes running -> over with the same `endsAt`, which includes a wake long after the end.
- **Fix:** clock read at render; live-crossing window of 2 s in the vibration effect (see Decisions).
- **Files modified:** `src/ui/hooks/useRestTimer.ts`, `src/ui/session/RestBar.tsx`
- **Verification:** RestBar tests "remount after a 90 s jump", "visibilitychange", "silent when found already over".
- **Committed in:** `a4b9b92`, `4661a2c`

**2. [Rule 1 - Bug] Captured `Date.now` default in restService**
- **Found during:** Task 3 (the App-level -30s tests ignored the faked clock)
- **Issue:** `now = Date.now` bound the real function at module load.
- **Fix:** `now = () => Date.now()`.
- **Files modified:** `src/app/rest/restService.ts`
- **Committed in:** `4661a2c`

**3. [Rule 2 - Missing critical] Stop repainting after the hide time**
- **Found during:** Task 3 (10-minute hide test)
- **Issue:** the aligned timeout would keep firing every second for as long as a row existed, even once the bar is hidden.
- **Fix:** `tick` re-arms only while `Date.now() - endsAt <= HIDE_AFTER_MS`.
- **Files modified:** `src/ui/hooks/useRestTimer.ts`
- **Committed in:** `4661a2c`

---

**Total deviations:** 3 auto-fixed (2 bug, 1 missing critical)
**Impact on plan:** All within the plan's files; no scope creep.

## Issues Encountered

- A Biome format pass reformatted two test and source files after writing; no behavior change.
- The plan's Task 1 `RestBar.test.tsx` freezes only `Date` (not timers) so the 2:00 reading cannot lose a second to a slow run.

## Known Stubs

None.

## Threat Flags

None. T-03-05 (junk row) mitigated by `parseRestTimerRow` with table tests plus an App-level junk-row case; T-03-06 (background drift) mitigated by clock-derived rendering with the 90 s jump and visibilitychange tests.

## Authentication Gates

None.

## User Setup Required

None - no external service configuration required.

## Notes for sibling and later plans

- **03-04:** `ExerciseCard`'s sticky Log button still uses `bottom: calc(insetBottom + 16px)`. It must switch to `bottom="var(--session-sticky-bottom, calc(env(safe-area-inset-bottom, 0px) + 16px))"` to sit exactly 16px above the bar. This plan deliberately did not touch `ExerciseCard.tsx` (not in `files_modified`; 03-04 owns it).
- **03-07:** the alert scheduling attaches to the same `RestService` methods; the vibration rule "app adds none when a native alert was scheduled" is not applied yet (the bar always vibrates on a live crossing). Finish/Discard clearing and the orphan reconcile also land there. 03-07 adds `android.permission.VIBRATE` to the manifest.
- Phone-only checks for 03-MANUAL-TESTS.md: (1) vibration at rest end with the app open (Android WebView needs `android.permission.VIBRATE`; plugin path once 02-12 lands, `navigator.vibrate` before); (2) remaining time after locking the phone mid-rest and reopening; (3) the gap between the sticky Log button and the bar at 360px and with a gesture-navigation inset.

## Verification Results

- `npx vitest run src/domain/session src/app/rest src/ui/session src/platform/haptics.test.ts`: pass
- `npm run check`: pass (60 files, 716 tests passed, 1 skipped, Biome and `tsc` clean)
- `npm run build`: pass
- Existing Playwright suite on port 4174 (`E2E_PORT=4174 npm run test:e2e`): 6 passed (session offline flow and wheel-flick Log flows still work with the bar present). No e2e spec was added by this plan.
- Acceptance greps: `'restTimer'` in schema.ts 1; `database.version(2)` 0; `appRestService.start(outcome.set)` 1; `RestBar` in Session.tsx 2; `setInterval` in useRestTimer.ts 0; `export function adjustEnd` 1; `readAllData` in restService.test.ts 2; `export function hapticRestEnd` 1; `isPluginAvailable('Haptics')` 1; `session-sticky-bottom` in Session.tsx 2; `canLengthen(` in RestBar.tsx 1; RestBar.test.tsx 19 tests, restTimer + restService 34 tests.

## Next Phase Readiness

- `RestService` and `useRestTimer` are in place for 03-07 (native alert, reconcile, Finish/Discard clearing) and the rest-offer UI plans.
- No blockers.

---
*Phase: 03-volume-to-beat-rest-timer*
*Completed: 2026-12-05*

## Self-Check: PASSED

All created files exist on disk and all five task commits are ancestors of HEAD.
