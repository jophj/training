---
phase: quick-261206-ogc
plan: 01
subsystem: ui-shell
tags: [layout, desktop, chakra, drawer-recipe]
status: complete
commits: 2
plan_head_before: 0b1e2a8ab4c35c06fb696b1ef46b8a1e7176d677
plan_head_after: 2468658
key-files:
  created:
    - src/ui/theme/layout.ts
    - src/ui/components/AppColumn.tsx
    - e2e/desktop-layout.spec.ts
  modified:
    - src/main.tsx
    - src/ui/theme/system.ts
    - src/ui/theme/system.test.ts
    - src/ui/components/UpdatePrompt.tsx
actuals:
  tasks: 2
  commits: 2
---

# Quick 261206-ogc: Desktop layout column Summary

On desktop-width viewports the app is one centered column at most 480px wide; the tab bar, every bottom sheet and the update prompt stay inside it, and phones are unchanged.

## What was built

- `appColumnMaxW = '480px'` (src/ui/theme/layout.ts), shared by the shell column, the drawer recipe and the update prompt.
- `AppColumn` (Chakra `Box`, `maxW`, `mx="auto"`, `minH="100dvh"`, 1px side edge from the `md` breakpoint) wraps `BootGate > App` in src/main.tsx inside `AppProvider`. The e2e WheelHarness branch is untouched.
- A `slotRecipes.drawer` override in system.ts for `placement.bottom.positioner` (`maxW`, `insetInlineEnd: 0`, `mx: auto`) limits all 12 bottom sheets with no sheet file edited. The backdrop stays full-window.
- UpdatePrompt card gets `mx="auto"` and `maxW=calc(480px - 40px)`.
- Tests: unit case in system.test.ts (override applied, Chakra defaults and drawer slots kept, `placement.end` unlimited); e2e/desktop-layout.spec.ts with geometry checks at 1280x800 (tab bar, main, label sheet, exercise search sheet) and at the 390x844 touch viewport (tab bar and search sheet start at x=0 and fill the width).

## Trigger

Width-based: viewports wider than 480 CSS px get the column. That includes desktop windows, and also tablets and a phone held in landscape. Up to 480px (every phone in portrait) the max width does not bind and the layout is exactly as before.

## README screenshots

Not regenerated. They are taken at 390px (playwright.screenshots.config.ts), where nothing changes; the mobile e2e assertions prove the tab bar and sheets are still full width.

## Deviations from Plan

**1. [Rule 3 - Blocking] `slots: []` added to the drawer slot-recipe override**
- **Issue:** `tsc` rejects a `slotRecipes.drawer` config without `slots` (`SlotRecipeConfig`), and `drawerAnatomy` is not exported from `@chakra-ui/react`.
- **Fix:** `slots: []` with a comment. Chakra's merge keeps the default slots; the unit test asserts `backdrop`, `positioner` and `content` are still present, and the sheets e2e passes.
- **Files:** src/ui/theme/system.ts, src/ui/theme/system.test.ts

**2. [Rule 3 - Blocking] Worktree setup**
- `npm ci` and `npm run e2e:install` (browser binary for the pinned Playwright, installed under the worktree's node_modules) were needed because the worktree had neither. No package was added.

## Verification

- `npm run check`: green (Biome, tsc, 1678 unit tests).
- `E2E_PORT=4193 npm run test:e2e -- e2e/desktop-layout.spec.ts e2e/session.spec.ts`: 6 passed.
- No change to global.css, docs/screenshots, README.md, any screen or sheet file.
- The `<human-check>` (dev server at ~1440px) was not performed.

## Known Stubs

None.

## Self-Check: PASSED

Created files exist; commits e18cba2 and 2468658 are on the branch.
