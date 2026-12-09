---
phase: 02-improvised-workout-logging
plan: 03
subsystem: ui
tags: [capacitor, android-back-button, safe-area, chakra, react, wouter]

requires:
  - phase: 01-foundation
    provides: "@capacitor/app 9.0.2, the hash-routed tab shell, BootGate, Settings, BottomNav"
provides:
  - "One handler stack behind a single Capacitor backButton listener (pushBackHandler, dispatchBack, installBackButton, BackAction)"
  - "useBackClose(open, onClose) for sheets and dialogs"
  - "BackButtonBridge in App.tsx: Back on Settings returns to Train, Train with no history minimises, /session minimises"
  - "insetTop / insetBottom safe-area expressions used by TabLayout, BootGate, Settings and BottomNav"
  - "Seven inline-SVG icons on Chakra Icon: Search, Close, Plus, Check, More, Swap, Trash"
affects: [02-04, 02-05, 02-06, 02-07, 02-08, 02-09, 02-10, 02-11]

plan_head_before: 725ab704b52d556a783c1dc1784bde0f7437e046
plan_head_after: e6ba4bb26041427bab40ccec757a9b59f338933b

actuals:
  tokens: 5000
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Module-level back-handler stack with per-registration entry objects; the native listener only delegates to dispatchBack"
    - "Route read through a ref in BackButtonBridge so route changes never reinstall the native listener"
    - "Chakra Icon asChild around an svg; accessibility attributes go on the Icon, not the svg"

key-files:
  created:
    - src/platform/backButton.ts
    - src/platform/backButton.test.ts
    - src/ui/hooks/useBackClose.ts
    - src/ui/theme/insets.ts
    - src/ui/components/icons.tsx
    - src/ui/components/icons.test.tsx
  modified:
    - src/ui/App.tsx
    - src/ui/shell.test.tsx
    - src/ui/components/TabLayout.tsx
    - src/ui/components/BottomNav.tsx
    - src/ui/BootGate.tsx
    - src/ui/screens/Settings.tsx

key-decisions:
  - "dispatchBack pops the top handler before calling it, so a handler that is slow to close cannot run twice for two quick Back presses"
  - "Handler registrations are entry objects, so the same function registered twice stays two separate stack entries and each remover only removes its own"
  - "installBackButton resolves to a no-op remover and logs only the error name on any failure, never throwing into the UI"

patterns-established:
  - "Every sheet or dialog calls useBackClose(open, close); Back closes the most recently opened one first"
  - "Full-screen routes take pt={insetTop}; scrollers and sheets add pb that includes insetBottom"

requirements-completed: [PLAT-03]

coverage:
  - id: D1
    description: "Back runs through one Capacitor backButton listener and one handler stack: top handler first, /session minimises, other routes go back or minimise"
    requirement: PLAT-03
    verification:
      - kind: unit
        ref: "src/platform/backButton.test.ts#dispatchBack and installBackButton (9 tests)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Hardware Back on Settings returns to Train and Back on Train with no history minimises, through the App bridge, listener installed once"
    requirement: PLAT-03
    verification:
      - kind: integration
        ref: "src/ui/shell.test.tsx#Android hardware Back (PLAT-03)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Tab shell, BootGate and Settings use insetTop; bottom nav is 64px plus insetBottom with insetBottom padding"
    requirement: PLAT-03
    verification:
      - kind: other
        ref: "grep acceptance criteria (no pt=\"14\", no h=\"84px\", insetTop/insetBottom present); npm run check; npm run build"
        status: pass
    human_judgment: true
    rationale: "Display cutouts and system bar heights exist only on the phone; confirm on device (02-MANUAL-TESTS.md item d)"
  - id: D4
    description: "Seven Phase 2 icons exist as inline SVG components with no icon package"
    verification:
      - kind: unit
        ref: "src/ui/components/icons.test.tsx (14 tests)"
        status: pass
    human_judgment: false

duration: 8min
completed: 2026-12-05
status: complete
---

# Phase 2 Plan 03: Android Back, Safe Areas and Icons Summary

**Single Capacitor backButton listener over a handler stack (sheets close first, /session minimises, other routes go back), safe-area insets on the whole shell, and seven inline-SVG Chakra icons**

## Performance

- **Duration:** about 8 min
- **Started:** 2026-12-05T00:39Z (approx)
- **Completed:** 2026-12-05T00:46Z (approx)
- **Tasks:** 2
- **Files modified:** 12 (6 created, 6 modified)

## Accomplishments

- `src/platform/backButton.ts`: `pushBackHandler`, `dispatchBack`, `installBackButton`, `BackAction`. Exactly one native `addListener('backButton', ...)`; `/session` can only minimise, never end or discard (threat T-02-03).
- `useBackClose(open, onClose)` registers a close handler while a sheet or dialog is open and keeps the latest callback in a ref.
- `BackButtonBridge` inside the Router installs the listener once (route read through a ref), removing it on unmount even if installation resolves after unmount.
- `insetTop` / `insetBottom` replace the fixed 56px top padding in TabLayout, both BootGate containers and Settings; the bottom nav is `calc(64px + insetBottom)` high with `insetBottom` padding. `100dvh` containers kept.
- Search, Close, Plus, Check, More, Swap and Trash icons, 24px by default, `currentColor` stroke, `aria-hidden` unless given a `label`.

Tracer gate: the tracer verify (`vitest run src/platform/backButton.test.ts src/ui/shell.test.tsx`, `npm run check`) was re-run end-to-end and passed before expanding to Task 2.

## Task Commits

1. **Task 1: Back handler stack, native listener, bridge in the app (tracer)** - `678a61e` (feat)
2. **Task 2: Shared safe-area insets on the shell and the Phase 2 icon set** - `e6ba4bb` (feat)

**Plan metadata:** committed as `docs(02-03): complete back button, insets and icons plan` (this SUMMARY).

## Files Created/Modified

- `src/platform/backButton.ts` - handler stack, `dispatchBack` decision, single native listener install
- `src/platform/backButton.test.ts` - 9 tests: stack order, removers, `/session`, history, web no-op, native listener, cleanup
- `src/ui/hooks/useBackClose.ts` - register a close handler while open
- `src/ui/App.tsx` - `BackButtonBridge`
- `src/ui/shell.test.tsx` - mocks `@capacitor/core` (native toggle) and `@capacitor/app`; Back on Settings returns to Train, Train with no history minimises, listener installed once across route changes
- `src/ui/theme/insets.ts` - `insetTop`, `insetBottom`
- `src/ui/components/icons.tsx`, `icons.test.tsx` - the seven icons and their tests
- `src/ui/components/TabLayout.tsx`, `BottomNav.tsx`, `src/ui/BootGate.tsx`, `src/ui/screens/Settings.tsx` - inset-aware paddings and nav height

## Decisions Made

- `dispatchBack` removes the handler it runs, as the plan's behavior block specifies. A sheet whose `onClose` does not actually close it would lose its Back handler until it re-opens; every Phase 2 sheet closes on `onClose`, so this is acceptable.
- Handler registrations are entry objects rather than the bare function (the research sketch used `lastIndexOf(handler)`), so duplicate registrations of one function cannot remove each other.
- `installBackButton` swallows errors (logging only the error name) and resolves to a no-op remover, so a plugin failure cannot break boot.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Chakra `Icon` overrides `aria-hidden` set on the child svg**
- **Found during:** Task 2 (new icons test)
- **Issue:** With the accessibility attributes on the inner `svg`, Chakra's `Icon` still forced `aria-hidden="true"`, so a labelled icon was invisible to assistive tech.
- **Fix:** Put `role`, `aria-label` and `aria-hidden` on `Icon` (asChild merges them onto the svg) and added a scoped `biome-ignore` for `noSvgWithoutTitle` with the reason.
- **Files modified:** `src/ui/components/icons.tsx`
- **Verification:** `icons.test.tsx` 14 tests pass (decorative and labelled cases); `npm run check` and `npm run build` exit 0.
- **Committed in:** `e6ba4bb`

**2. [Rule 2 - Missing critical] Added `src/ui/components/icons.test.tsx`**
- **Found during:** Task 2
- **Issue:** The plan lists no test for the icon set, so the decorative-versus-labelled accessibility contract would be unverified (and the bug above would have shipped).
- **Fix:** Added a small test over all seven icons (not in the plan's `files_modified`).
- **Committed in:** `e6ba4bb`

**3. [Rule 3 - Blocking] shell.test.tsx mock shape**
- **Found during:** Task 1
- **Issue:** Mocking `@capacitor/app` for the whole file also feeds `getAppInfo` (Settings) and a native flag that must default to web for the existing tests.
- **Fix:** `@capacitor/core` mock spreads the real module and overrides only `isNativePlatform` through a hoisted toggle (default web, flipped on only in the Back describe); the `@capacitor/app` mock also provides `getInfo` and a Promise-returning `minimizeApp`.
- **Files modified:** `src/ui/shell.test.tsx`
- **Verification:** all ten shell tests pass.
- **Committed in:** `678a61e`

---

**Total deviations:** 3 auto-fixed (1 bug, 1 missing critical, 1 blocking)
**Impact on plan:** None beyond one extra test file; no scope creep.

## Issues Encountered

- happy-dom does not replay hash history on `history.back()`, so the Settings-to-Train test replaces `history.back` with a spy that performs the hash step the browser would. The real browser/WebView path (`canGoBack` then `history.back()`) is the one the phone checklist exercises.
- The Vite build prints an `INEFFECTIVE_DYNAMIC_IMPORT` notice because `@capacitor/core` is dynamically imported in `backButton.ts` (as in the research sketch) but is also statically imported elsewhere. Harmless: it only means the dynamic import does not create a separate chunk.
- The top padding on full-screen routes drops from a fixed 56px to `max(env(safe-area-inset-top), 24px)` as specified, so on the web (no inset) headers sit 32px higher than before. Check the visual result on the phone.

## Deferred to the orchestrator and the phone

- Playwright e2e: none listed in this plan's verify steps, and none was run (port 4173 is occupied in this unattended run; `playwright.config.ts` untouched). The orchestrator's post-merge gate covers e2e.
- Human verification list for `02-MANUAL-TESTS.md`:
  - item (d): open Train, Workouts, Stats and Settings on the phone; headers clear the status bar and notch, the bottom nav clears the gesture bar.
  - Hardware Back on Settings returns to Train; Back on Train with no history minimises the app; (once 02-04+ land) Back on `/session` minimises and the session stays active on reopening.
  - Keyboard (IME) overlap and display cutout behaviour on the real WebView 157.

## User Setup Required

None - no external service configuration required.

## Known Stubs

None.

## Threat Flags

None - no new network endpoints, auth paths, file access or schema changes. T-02-03 (Back losing a session) and T-02-22 (layout under system bars) are mitigated as planned; no new packages (T-02-SC).

## Next Phase Readiness

- 02-04 onward can call `useBackClose(open, close)` for every sheet and dialog, and use `insetTop`/`insetBottom` and the seven icons.
- `/session` is the only route with special Back behaviour; it only takes effect once that route exists.

## Self-Check: PASSED

- Files created exist: backButton.ts, backButton.test.ts, useBackClose.ts, insets.ts, icons.tsx, icons.test.tsx (verified).
- Commits `678a61e` and `e6ba4bb` are ancestors of HEAD.
- Acceptance criteria re-run: all grep criteria met (`installBackButton` in App.tsx 2, single `addListener('backButton'` 1, `pushBackHandler` in useBackClose 2, no `pt="14"` or `h="84px"`, `insetTop` 2, `insetBottom` 3, `TrashIcon` export 1); backButton.test.ts has 9 tests.
- Plan verification: `npm run check` (Biome, tsc, 24 files, 230 tests passed, 1 skipped) and `npm run build` exit 0.

---
*Phase: 02-improvised-workout-logging*
*Completed: 2026-12-05*
