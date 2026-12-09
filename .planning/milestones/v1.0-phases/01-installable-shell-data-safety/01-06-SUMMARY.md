---
phase: 01-installable-shell-data-safety
plan: 06
subsystem: ui
tags: [react, wouter, hash-routing, css-modules, bottom-nav]

requires:
  - phase: 01-installable-shell-data-safety
    provides: "01-02 Dexie boot, hash router and Settings route; 01-03 copy guard; 01-04 decoded prototype screens"
provides:
  - "Three-tab shell: BottomNav (Train, Workouts, Stats) inside TabLayout"
  - "ScreenHeader with uppercase date eyebrow, 34px title and right slot"
  - "Routes /workouts and /stats; Settings stays full-screen outside TabLayout"
  - "shellCopy keys nav.label/train/workouts/stats, workouts.title/empty, stats.title/empty"
affects: [01-15, phase-02-exercises, phase-03-logging, phase-04-stats]

plan_head_before: 49d4b914d77f612138f70970ce01b1d94bf17a79
plan_head_after: 3c86b7f7779903d43a08d9eeb92673cddec637a4

actuals:
  tokens: 7000
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "One component per file; layout CSS in Shell.module.css over the 01-01 tokens"
    - "Tab screens return fragments and render inside TabLayout's single main landmark"
    - "All user-visible strings, including nav aria-label, come from shellCopy"

key-files:
  created:
    - src/ui/components/BottomNav.tsx
    - src/ui/components/TabLayout.tsx
    - src/ui/components/ScreenHeader.tsx
    - src/ui/components/Shell.module.css
    - src/ui/screens/Workouts.tsx
    - src/ui/screens/Stats.tsx
    - src/ui/shell.test.tsx
  modified:
    - src/ui/App.tsx
    - src/ui/screens/Train.tsx
    - src/ui/copy/shell.ts

key-decisions:
  - "Added shellCopy.nav.label ('Main') so the nav landmark has an accessible name that passes the copy guard"
  - "Train is active in the nav for unknown routes, matching the router fallback to Train"
  - "TabLayout owns the single main element and the 56px/20px/20px frame padding; screens do not use the global .screen class"

patterns-established:
  - "Tab screen = ScreenHeader plus one .card with .muted empty line"
  - "Settings (and later full-screen pages) route outside TabLayout"

requirements-completed: [PLAT-02, DATA-01, PLAT-04]

coverage:
  - id: D1
    description: "Bottom nav with exactly three tabs (Train, Workouts, Stats), prototype icons, accent active state, aria-current=page"
    requirement: PLAT-02
    verification:
      - kind: unit
        ref: "src/ui/shell.test.tsx#shows exactly three tabs with Train active and aria-current=page"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each tab shows a date eyebrow and exactly one neutral empty-state line, no sample data"
    requirement: PLAT-04
    verification:
      - kind: unit
        ref: "src/ui/shell.test.tsx#shows a date eyebrow and exactly one empty-state line on every tab"
        status: pass
    human_judgment: false
  - id: D3
    description: "Settings opens full-screen without the nav from the gear and from a direct #/settings load; back link returns to Train with the nav"
    requirement: DATA-01
    verification:
      - kind: unit
        ref: "src/ui/shell.test.tsx#shows Settings without the nav when opened directly at #/settings"
        status: pass
      - kind: unit
        ref: "src/ui/shell.test.tsx#returns from Settings to Train with the nav through the back link"
        status: pass
    human_judgment: false
  - id: D4
    description: "Visual fidelity of the shell (header spacing, nav, thumb-sized targets) against the decoded prototype"
    requirement: PLAT-02
    verification: []
    human_judgment: true
    rationale: "Visual fidelity to the prototype cannot be asserted by unit tests; queued for the end-of-phase human check"

duration: 4 min
completed: 2026-12-04
status: complete
---

# Phase 1 Plan 06: Three-tab shell Summary

**Bottom-nav shell (Train / Workouts / Stats) with prototype date-eyebrow headers and one neutral empty card per tab, Settings kept full-screen outside the tab layout, built on wouter hash routing and a CSS module.**

## Performance

- **Duration:** 4 min
- **Started:** 2026-12-04T18:09:00Z
- **Completed:** 2026-12-04T18:13:25Z
- **Tasks:** 2
- **Files modified:** 10 (7 created, 3 modified)

## Accomplishments

- `BottomNav` reproduces the prototype nav (3-column grid, 84px, top border, 24px line icons, 12px/600 labels), accent colour and `aria-current="page"` on the active tab, 48px minimum tap height.
- `TabLayout` stacks a scrolling `main` (56px 20px 20px padding, 24px gap) above the nav; `/settings` routes outside it, so Settings has no nav (D-10).
- `ScreenHeader` renders `formatEyebrowDate(Date.now())` (uppercase through CSS) plus the 34px title and an optional right slot; Train puts the existing 48px gear anchor there.
- `Workouts` and `Stats` screens, each with one muted empty line in a `.card`, no sample data (D-11).
- `shell.test.tsx` (6 cases, happy-dom, real `App` over fake-indexeddb): three tabs with aria-current, tab clicks, eyebrow plus single empty line on every tab, gear to Settings, direct `#/settings` load, Settings back link returning to Train with the nav.

## Task Commits

1. **Task 1 (tracer): nav, layout, routes, screens** - `73431d1` (feat)
2. **Task 2: prototype header on every tab** - `3c86b7f` (feat)

## Verification

- `npx vitest run src/ui/shell.test.tsx src/ui/App.test.tsx`: 8 passed
- `npm run check` (Biome, tsc, Vitest including copy guard): 71 tests passed
- `npm run build`: passed
- Acceptance greps: `aria-current` 1, nav icon path 1, `TabLayout` in App.tsx 3, `#/settings` in shell.test.tsx 3, `formatEyebrowDate` in ScreenHeader 2, `ScreenHeader` in Train 2, `href="#/settings"` in Train 1
- `git diff --name-only 73431d1^..3c86b7f -- src/ui/screens/Settings.tsx` prints nothing (FIRST_SHA 73431d1, LAST_SHA 3c86b7f)
- The tracer feedback gate was an automated-only verify: re-ran the tracer tests before Task 2, passed, expanded.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Accessible name for the nav landmark**
- **Found during:** Task 1
- **Issue:** The plan's binding `shellCopy` keys had no label for the `nav` element; an unnamed nav is a weaker landmark, and the copy guard forbids a literal `aria-label` in TSX.
- **Fix:** Added `shellCopy.nav.label` ("Main") and used it as the nav `aria-label`.
- **Files modified:** src/ui/copy/shell.ts, src/ui/components/BottomNav.tsx
- **Commit:** 73431d1

**Total deviations:** 1 auto-fixed (1 missing-critical). **Impact:** additive copy key only.

Note: between Task 1 and Task 2 commits `Train.tsx` still carried its own `main.screen` wrapper (Task 1's declared files do not include it), giving a transient nested main and double padding on Train only; Task 2 removed it.

## Deferred / Not Done

- No `android/` work was in this plan, nothing deferred for 01-05.
- Human visual check at 390x844 against `specs/design/start-a-workout.html` (Task 2 `<human-check>`) is queued for the end of the phase; not performed by this executor.

## Known Stubs

None. The empty-state lines are the intended Phase 1 content (D-11), not stubs.

## Threat Flags

None. No new input, storage or network surface.

## Next

Ready for the wave merge; 01-15 builds the APK carrying this shell.

## Self-Check: PASSED

- FOUND: src/ui/components/BottomNav.tsx, TabLayout.tsx, ScreenHeader.tsx, Shell.module.css, src/ui/screens/Workouts.tsx, Stats.tsx, src/ui/shell.test.tsx
- FOUND commits: 73431d1, 3c86b7f
