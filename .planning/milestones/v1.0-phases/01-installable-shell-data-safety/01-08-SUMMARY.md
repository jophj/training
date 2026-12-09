---
phase: 01-installable-shell-data-safety
plan: 08
subsystem: pwa
tags: [pwa, vite-plugin-pwa, workbox, service-worker, web-manifest, update-prompt, vitest]

requires:
  - phase: 01-installable-shell-data-safety
    provides: "vite.config.ts with __PWA_ENABLED__ and the /training/ base (01-01), copy guard that scans src/pwa/manifest.ts (01-03), hash-router App shell and theme primitives (01-06)"
provides:
  - "pwaManifest: web manifest options (Training, standalone, relative start_url and scope, #0E0F11, 192/512/maskable icon entries)"
  - "VitePWA in prompt mode with injectRegister off, disabled in android mode; dist/sw.js and dist/manifest.webmanifest in the PWA build only"
  - "UpdatePromptView (pure) and default-export UpdatePrompt (useRegisterSW wrapper) mounted lazily from App"
  - "shellCopy.update catalog keys (line, reload, later)"
affects: [01-09, 01-15]

actuals:
  tokens: 2800
  tasks: 2
  commits: 2
plan_head_before: ab6cb0952f44096a2dc2fd3da8fe3b8b49dfcbfc
plan_head_after: e00d20d74e5f21ead7331b971ea6315be9293cbf

tech-stack:
  added: []
  patterns:
    - "Service worker is registered by the React hook (injectRegister false), so registration code exists only in the lazily imported UpdatePrompt chunk"
    - "Android build is clean by construction: __PWA_ENABLED__ is false, the ternary in App.tsx is dead code, and the lazy import is tree-shaken together with virtual:pwa-register"
    - "Pure view plus thin hook wrapper in one module, so tests import the view without touching service worker APIs"

key-files:
  created:
    - src/pwa/manifest.ts
    - src/pwa/manifest.test.ts
    - src/ui/components/UpdatePrompt.tsx
    - src/ui/components/UpdatePrompt.test.tsx
    - src/ui/components/UpdatePrompt.module.css
  modified:
    - vite.config.ts
    - src/ui/App.tsx
    - src/ui/copy/shell.ts
    - tsconfig.json

key-decisions:
  - "registerType 'prompt' with injectRegister false: a waiting worker only takes over when the user taps Reload; no silent reload mid-workout"
  - "Android build needed no alias or no-op module for virtual:pwa-register/react (RESEARCH A10 did not materialise): the gated lazy import is tree-shaken, so the module is never resolved in android mode"
  - "Later dismisses the prompt for the current page load only (component state); a manual reload shows it again while the worker is still waiting"
  - "vite.config.ts imports ./src/pwa/manifest.ts with its extension, which needs allowImportingTsExtensions in tsconfig.json; without it Vite warns that configLoader native cannot load the extensionless import"

requirements-completed: [PLAT-02, DATA-01]

duration: 10 min
completed: 2026-12-04
status: complete
---

# Phase 1 Plan 08: PWA manifest, precaching service worker and prompt-only update Summary

**VitePWA in prompt mode emits a precaching service worker and a Training web manifest for the PWA build, the app registers the worker through a lazily loaded `useRegisterSW` wrapper that shows a neutral Reload / Later prompt, and the Android build contains no service worker and no registration code.**

## Performance

- **Duration:** 10 min
- **Tasks:** 2 of 2 (task 1 tracer, task 2 tests)
- **Files:** 9 touched (5 created, 4 modified)

## Accomplishments

- `npm run build` emits `dist/sw.js`, `dist/workbox-*.js` and `dist/manifest.webmanifest` (`short_name` Training, start_url and scope `.`, #0E0F11, icon entries 192, 512 and maskable 512); `dist/index.html` loads assets from `/training/assets/` and links `/training/manifest.webmanifest`. Precache covers 16 entries including both woff2 fonts, the UpdatePrompt chunk and the manifest.
- The registration code lives only in the `UpdatePrompt` chunk, which `App.tsx` imports lazily only when `__PWA_ENABLED__` is true and `Capacitor.isNativePlatform()` is false.
- `npm run build:android` emits only `index.html` and `assets/` (no `sw.js`, no workbox file, no UpdatePrompt chunk, no `serviceWorker`, `workbox` or `virtual:pwa` string anywhere in `dist`) and `index.html` uses the root base (`src="/assets/`).
- `UpdatePromptView` renders nothing without an update; with one it shows "Update available." with Reload (`btn-primary`) and Later (`btn-secondary`); both inherit `min-height: var(--tap-min)` (48px) from the global button classes. Reload calls `updateServiceWorker(true)`, nothing reloads on render.
- Smoke on `vite preview` at 127.0.0.1:4173 (server stopped afterwards): `/training/`, `/training/manifest.webmanifest` (application/manifest+json) and `/training/sw.js` all answer 200.

## Task Commits

| Task | Name | Commit | Type |
|------|------|--------|------|
| 1 | Manifest, VitePWA prompt mode, registration wrapper, App mount | bbc0053 | feat |
| 2 | Manifest contract and prompt-only update tests | e00d20d | test |

## Verification

- `npm run check` (Biome, tsc, Vitest): exit 0, 13 files, 115 tests passed (12 new: 6 manifest, 6 view).
- `npm run build`: exit 0; `test -f dist/sw.js && test -f dist/manifest.webmanifest && grep '"short_name":"Training"' && grep '/training/assets/' dist/index.html && grep serviceWorker dist/assets` all pass.
- `npm run build:android`: exit 0; `test ! -f dist/sw.js`, no `serviceWorker.register` in dist, `src="/assets/` present.
- Acceptance greps: `registerType: 'prompt'` 1, `autoUpdate` 0, `disable: mode === 'android'` 1, `__PWA_ENABLED__` in App.tsx 2 (>=1), `maskable` in manifest.ts 2, theme-color meta in index.html 1.

## TDD Gate Compliance

Task 2 is `tdd="true"` but its production code (`pwaManifest`, `UpdatePromptView`, `shellCopy.update`) is created by the tracer Task 1, which the plan orders first. No RED commit was therefore possible: the new tests passed on first run (unexpected green by construction, not because the feature pre-existed this plan). Commit order is `feat(01-08)` then `test(01-08)`; there is no `test(...)` commit before the `feat(...)` commit, and this is flagged here per the gate rules. The tests assert each `<behavior>` bullet directly (including the negative cases: no render without update, no `onReload` on render, Later does not reload), so they would fail if the view reloaded without a tap or the manifest drifted.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] vite.config.ts import needs a file extension for the native config loader**
- **Found during:** Task 1 (`npm run build:android` warning)
- **Issue:** Importing `./src/pwa/manifest` without an extension makes Vite 8 warn that `configLoader: 'native'` (future default) cannot load the config.
- **Fix:** Import `./src/pwa/manifest.ts` and enable `allowImportingTsExtensions` in `tsconfig.json` (tsc rejects the extension otherwise, TS5097).
- **Files modified:** `vite.config.ts`, `tsconfig.json` (tsconfig is outside the plan's declared file list; one added compiler option)
- **Commit:** bbc0053

**2. [Rule 3 - Blocking/placement] Prompt styling in a new CSS module instead of Shell.module.css**
- **Found during:** Task 1
- **Issue:** The prompt needs fixed positioning above the bottom nav; `Shell.module.css` is not in this plan's declared files and a parallel plan runs in another worktree.
- **Fix:** New `src/ui/components/UpdatePrompt.module.css` (new file, no merge overlap).
- **Files modified:** `src/ui/components/UpdatePrompt.module.css` (created)
- **Commit:** bbc0053

**Total deviations:** 2 auto-fixed (both Rule 3). **Impact:** none on behaviour; one extra tsconfig option and one extra new file.

## Issues Encountered

- RESEARCH A10 (virtual module unresolved in android mode) did not occur, so no alias or no-op module was added. Vitest resolves `virtual:pwa-register/react` through the plugin, so the existing `App` tests, which now include the lazy mount, pass unchanged.
- The `UpdatePrompt` hook wrapper itself (which wires `useRegisterSW` to the view) has no unit test; the plan covers only the pure view, and the real waiting-worker behaviour is in the deferred human check below.
- Icon files (`pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`) do not exist yet (plan 01-09, not yet merged), so they are absent from `dist/` and from the precache list until the merged tree is built; the manifest references them by the documented names. No placeholder icons were created.

## Deferred human verification

Per `workflow.human_verify_mode: end-of-phase`; run on the merged tree (icons from 01-09 present). Recorded verbatim from the plan.

**Test:** End of phase, on the merged tree (icons from 01-09 present), in desktop Chrome with one tab only and DevTools "Update on reload" left OFF. Install and offline: (1) `npm run build && npm run preview` and open `http://127.0.0.1:4173/training/` (D-15 base; never port 4410) at a 390x844 viewport; wait until DevTools, Application, Service workers shows the worker as activated; note the version on Settings, About. (2) Chrome offers Install app; install it, close it, set DevTools Network to Offline, reopen the installed app. Local two-build update check (addresses review concern L79@d832564): (3) set Network back to Online, stop the preview server, run `npm version 0.0.99-uat --no-git-tag-version`, then `npm run build && npm run preview` again on the same port. (4) In the already open tab, wait about 10 s or reload once so the browser fetches the new sw.js; Application, Service workers now lists a second worker as waiting. (5) Tap Later. (6) Reload the tab manually. (7) Tap Reload. (8) Stop the preview server and restore the version with `git checkout -- package.json package-lock.json`. Phone install from the Pages URL is part of the 01-15 UAT.

**Expected:** (1) The shell loads from /training/ and the worker activates. (2) The installed app opens offline to the dark shell. (4) The neutral update line with Reload and Later appears and the page does NOT reload by itself; About still shows the old version. (5) Later hides the prompt and nothing reloads. (6) After the manual reload the prompt appears again, because the new worker is still waiting. (7) The page reloads exactly once, the prompt is gone, Settings, About shows 0.0.99-uat, and Application, Service workers shows a single activated worker. (8) `git status --porcelain package.json package-lock.json` prints nothing.

**Why human:** Browser install UI and a real waiting service worker cannot be asserted by unit tests; the view tests cover only the pure prompt component.

## Known Stubs

None.

## Threat Flags

None. Mitigations T-01-05 (prompt mode, `cleanupOutdatedCaches`, update only on tap) and T-01-06 (`disable: mode === 'android'` plus the two run-time and build-time gates; android build checked for no `sw.js` and no registration code) are implemented. T-01-SC: no packages added.

## Next Phase Readiness

Ready for 01-15 (pwa-assets e2e): the manifest references the 01-09 icon file names; once 01-09 merges, rebuild and confirm the icons appear in `dist/` and in the precache list.

## Self-Check: PASSED

- FOUND: src/pwa/manifest.ts, src/pwa/manifest.test.ts, src/ui/components/UpdatePrompt.tsx, src/ui/components/UpdatePrompt.test.tsx, src/ui/components/UpdatePrompt.module.css
- FOUND commits: bbc0053, e00d20d (ancestors of HEAD)
