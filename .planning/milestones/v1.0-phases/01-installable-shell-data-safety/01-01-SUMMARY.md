---
phase: 01-installable-shell-data-safety
plan: 01
subsystem: infra
tags: [vite, react, typescript, biome, vitest, capacitor, pwa, css-tokens]

requires: []
provides:
  - "Vite 8 + React 19 + TS 7 project with exact-pinned dependencies and committed lockfile"
  - "Pinned Capacitor identity (appId, appName, webDir, androidScheme) with guard test in npm run check"
  - "Dark Train screen (h1, 48px gear to #/settings, neutral empty line) built through the real toolchain"
  - "Theme tokens and shared primitives (.card .row .btn-primary .btn-secondary .muted .icon-button)"
  - "Copy-catalog convention (src/ui/copy/<area>.ts, shellCopy) enforced by Biome style/noJsxLiterals"
  - "D-15 base paths: /training/ for the PWA build, / for the android-mode build"
affects: [01-02, 01-03, 01-05, 01-11, 01-15]

actuals:
  tokens: 2775
  tasks: 2
  commits: 1
plan_head_before: f215289a9908de6af4d27499e99f1d9f9b4a8c9e
plan_head_after: 7e8af938726393b8d3112fe921fbcd77fc590787

tech-stack:
  added:
    - react 19.3.1, react-dom 19.3.1
    - dexie 4.4.7, dexie-react-hooks 4.4.0, zod 4.6.7, ulid 3.0.2, wouter 3.13.0
    - "@fontsource-variable/inter 5.3.0, @fontsource-variable/space-grotesk 5.3.0"
    - "@capacitor/core 9.0.0, @capacitor/android 9.0.0, @capacitor/filesystem 9.0.0, @capacitor/share 9.0.2, @capacitor/app 9.0.2, @capacitor/cli 9.0.0, @capacitor/assets 4.0.0"
    - workbox-window 7.4.1, workbox-build 7.4.1, vite-plugin-pwa 2.0.0, "@vite-pwa/assets-generator 2.0.0"
    - vite 8.4.1, "@vitejs/plugin-react 6.3.1", typescript 7.0.2, "@biomejs/biome 2.6.10"
    - vitest 5.1.2, fake-indexeddb 6.2.8, happy-dom 21.0.4, "@playwright/test 1.65.2"
    - "@testing-library/react 16.3.3, @testing-library/dom 10.4.2, @types/react 19.3.3, @types/react-dom 19.3.0, @types/node 24.19.4"
  patterns:
    - "Every user-visible string lives in src/ui/copy/<area>.ts as an as-const object; JSX text literals are a lint error"
    - "Plain CSS with custom properties from tokens.css; shared primitives in global.css, no UI kit"
    - "Vite config is mode-aware: mode android -> base /, otherwise PWA_BASE or /training/"

key-files:
  created:
    - package.json
    - package-lock.json
    - tsconfig.json
    - vite.config.ts
    - biome.json
    - .gitignore
    - index.html
    - capacitor.config.ts
    - capacitor.config.test.ts
    - src/main.tsx
    - src/ui/screens/Train.tsx
    - src/ui/copy/shell.ts
    - src/ui/theme/tokens.css
    - src/ui/theme/global.css
  modified: []

key-decisions:
  - "TypeScript 7.0.2 type-checks this project cleanly, so the typescript@6.0.3 fallback was not used"
  - "vitest resolves the bare specifier fake-indexeddb/auto, so no node_modules path workaround was needed"
  - "Vite resolves the bare @fontsource-variable package paths inside url(), so no relative node_modules path was needed"
  - "Gear svg carries role=img and aria-label so Biome a11y rules (useAnchorContent, noSvgWithoutTitle) pass without disabling them"

patterns-established:
  - "Copy catalog: one as-const module per area, leaves are strings or functions of number/string parameters"
  - "Identity guard: capacitor.config.test.ts asserts the one-way values in npm run check"

requirements-completed: [PLAT-01, DATA-01, PLAT-04]

coverage:
  - id: D1
    description: "npm run build produces the dark Train screen: h1 Train, gear linking to #/settings, neutral 'No sessions yet.' line"
    requirement: PLAT-01
    verification:
      - kind: integration
        ref: "npm run build && grep -rqF 'No sessions yet.' dist/assets && grep -q '<title>Training</title>' dist/index.html"
        status: pass
    human_judgment: false
  - id: D2
    description: "App identity pinned in the first code commit and guarded by capacitor.config.test.ts in npm run check"
    requirement: PLAT-01
    verification:
      - kind: unit
        ref: "capacitor.config.test.ts#capacitor identity"
        status: pass
    human_judgment: false
  - id: D3
    description: "PWA build loads assets from /training/ and android-mode build from /"
    requirement: PLAT-01
    verification:
      - kind: integration
        ref: "npm run build && grep -q '/training/assets/' dist/index.html; npm run build:android && grep -q 'src=\"/assets/' dist/index.html"
        status: pass
    human_judgment: false
  - id: D4
    description: "Fonts come only from two bundled latin woff2 files, no font CDN"
    requirement: DATA-01
    verification:
      - kind: integration
        ref: "ls dist/assets/*.woff2 | wc -l == 2; ! grep -rEq 'fonts\\.(googleapis|gstatic)' index.html src"
        status: pass
    human_judgment: false
  - id: D5
    description: "Biome style/noJsxLiterals is an error so UI copy cannot bypass src/ui/copy"
    requirement: PLAT-04
    verification:
      - kind: other
        ref: "biome lint on a temporary JSX-literal file reports lint/style/noJsxLiterals (file removed afterwards)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Signing files (*.jks, *.keystore, keystore.properties) gitignored before any key exists"
    verification:
      - kind: other
        ref: "grep -c keystore.properties .gitignore"
        status: pass
    human_judgment: false
  - id: D7
    description: "Visual match of the Train screen to the prototype (dark theme, header spacing, gear placement)"
    verification: []
    human_judgment: true
    rationale: "No test asserts rendered appearance; the screen was built from tokens but not viewed in a browser in this plan"

duration: 3min (continuation segment after the Task 1 gate)
completed: 2026-12-04
status: complete
---

# Phase 1 Plan 01: Scaffold, Pinned Identity and Dark Train Screen Summary

**Vite 8 + React 19 + TS 7 scaffold with exact-pinned dependencies, a guarded Capacitor identity (com.jophj.training, https scheme) in the first code commit, and a dark Train screen with a 48px settings gear, two bundled latin fonts and D-15 base paths.**

## Performance

- **Duration:** about 3 min for this continuation segment (Task 1 gate ran in a prior executor and the user approval)
- **Started:** 2026-12-04T17:55Z (continuation)
- **Completed:** 2026-12-04T17:58:12Z
- **Tasks:** 2 (Task 1 checkpoint approved, Task 2 tracer committed)
- **Files modified:** 14 (all created)

## Accomplishments

- Package gate approved by the user and every pin installed at exactly the approved version; `npm ls --depth=0` matches the list and `package.json` has no `^` or `~`.
- `capacitor.config.ts` pins appId `com.jophj.training`, appName `Training`, webDir `dist`, `server.androidScheme: 'https'` with the one-way warning comment; `capacitor.config.test.ts` (7 assertions) fails on any change.
- `npm run check` (Biome, `tsc --noEmit` on TypeScript 7.0.2, Vitest) passes; `npm run build` emits exactly two woff2 files and `/training/assets/` URLs; `npm run build:android` emits `/assets/` URLs.
- Biome `style/noJsxLiterals` is an error (verified with a throwaway file that was deleted): the copy catalog is the only place for UI strings.

## Package gate (Task 1) results

User reply: "approved", no packages rejected. The prior executor re-ran the read-only `npm view NAME@VERSION version` for every row before the checkpoint; all resolved to exactly the listed version, no discrepancies:

| Row | Packages | `npm view` result |
|-----|----------|-------------------|
| 1 | react, react-dom | 19.3.1 |
| 2 | dexie / dexie-react-hooks | 4.4.7 / 4.4.0 |
| 3 | zod | 4.6.7 |
| 4 | ulid | 3.0.2 |
| 5 | wouter | 3.13.0 |
| 6 | @fontsource-variable/space-grotesk, /inter | 5.3.0 |
| 7 | @capacitor/core, android, filesystem | 9.0.0 |
| 7 | @capacitor/share, app | 9.0.2 |
| 8 | workbox-window | 7.4.1 |
| 9 | vite / @vitejs/plugin-react | 8.4.1 / 6.3.1 |
| 10 | typescript | 7.0.2 |
| 11 | @biomejs/biome | 2.6.10 |
| 12 | vitest / fake-indexeddb / happy-dom | 5.1.2 / 6.2.8 / 21.0.4 |
| 13 | vite-plugin-pwa / @vite-pwa/assets-generator / workbox-build | 2.0.0 / 2.0.0 / 7.4.1 |
| 14 | @capacitor/cli / @capacitor/assets | 9.0.0 / 4.0.0 |
| 15 | @playwright/test | 1.65.2 |
| 16 | @testing-library/react, /dom; @types/react, react-dom, node | 16.3.3, 10.4.2; 19.3.3, 19.3.0, 24.19.4 |
| 17 | typescript (fallback only) | 6.0.3 (not installed) |
| 18-20 | spike-only and Capacitor 8 fallback rows | resolved as pinned (not installed in this plan) |

Rows 1-16 installed; rows 17-20 not installed here.

## Task Commits

1. **Task 1: Package legitimacy gate** - checkpoint resolved by user ("approved"); no commit
2. **Task 2: End-to-end build of the dark Train screen with pinned identity (tracer)** - `7e8af93` (feat)

**Plan metadata:** committed with this SUMMARY (docs: complete plan)

## Tracer feedback gate

Task 2 is `type="tracer"` with an automated-only `<verify>` and `human_verify_mode` end-of-phase, no `blocking-human` gate. After the commit, the full `<verify>` (`npm run check`, `npm run build` plus dist assertions, `npm run build:android` plus root-base assertion) was re-run and passed: "Tracer verified end-to-end — expanding". This is the last task of the plan, so no expansion task follows.

## Files Created/Modified

- `package.json`, `package-lock.json` - hand-written manifest, exact pins, scripts (`dev`, `build`, `build:android`, `preview`, `lint`, `typecheck`, `test`, `check`), `engines.node >=24`
- `tsconfig.json` - strict ES2022 bundler config, types `vite/client`, `vite-plugin-pwa/react`, `node`
- `vite.config.ts` - mode-aware base, `__APP_VERSION__`/`__APP_BUILD__`/`__PWA_ENABLED__` defines, Vitest block with `fake-indexeddb/auto` setup
- `biome.json` - recommended preset, 2-space, single quotes, width 100, `style/noJsxLiterals` error
- `.gitignore` - build output plus signing files and Android build state
- `index.html` - dark theme-color, viewport-fit cover, title Training
- `capacitor.config.ts`, `capacitor.config.test.ts` - identity pin and its guard
- `src/main.tsx` - imports tokens and global CSS, renders Train
- `src/ui/screens/Train.tsx` - header with h1 and gear anchor (`#/settings`), empty-state line
- `src/ui/copy/shell.ts` - `shellCopy` (train.title, train.settingsLabel, train.empty, blocked)
- `src/ui/theme/tokens.css`, `src/ui/theme/global.css` - design tokens, dark base, bundled latin font faces, shared primitives

## Decisions Made

- TypeScript 7.0.2 type-checks the project, so the approved TS 6.0.3 fallback was not needed.
- `fake-indexeddb/auto` bare specifier and bare `@fontsource-variable/...` url() paths both resolve, so neither documented workaround was applied.
- `.screen` and `.screen-header` layout classes were added to `global.css` (not in the interfaces block) for the 56px/20px frame and header row from the prototype; the plan's named primitives are unchanged.
- Gear icon uses `role="img"` plus `aria-label` on the svg and the anchor so Biome's a11y rules pass while the link keeps an accessible name.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Biome formatter and a11y findings blocked `npm run check`**
- **Found during:** Task 2
- **Issue:** Biome's CSS formatter defaults to double quotes (the plan's single-quote setting applies to JavaScript), and `a11y/useAnchorContent` / `noSvgWithoutTitle` flagged the gear anchor with an `aria-hidden` svg.
- **Fix:** Ran `biome check --write` (CSS double quotes), replaced `aria-hidden` with `role="img"` and `aria-label` on the svg, and ran `biome migrate --write` to change the deprecated `"recommended": true` to `"preset": "recommended"`.
- **Files modified:** `src/ui/theme/tokens.css`, `src/ui/theme/global.css`, `src/ui/screens/Train.tsx`, `biome.json`
- **Verification:** `npm run check` exits 0
- **Committed in:** `7e8af93` (part of task commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Lint and formatting only; no scope change.

## Issues Encountered

- `npm audit` reports 5 advisories (4 moderate, 1 high), all transitive in dev tooling: `glob`/`minimatch` under `workbox-build` (via `vite-plugin-pwa`) and `tar` under the Capacitor CLI/assets chain. Fixing them requires versions off the approved list (npm suggests a `workbox-build` downgrade), so per the plan's pin rule they were left unchanged. They are build-time only and not bundled into the app. Flagged for the user to decide on later.
- npm blocked the `fsevents` install script (`allowScripts` not covering it). It is an optional macOS file-watching helper; Vite, Vitest and the build ran without it.

## Known Stubs

None.

## Threat Flags

None. No new network endpoints, auth paths or trust-boundary surface beyond the plan's threat model (T-01-02, T-01-03, T-01-04, T-01-SC all mitigated as planned).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 01-02 can add the Dexie boot and wouter hash router on top of `src/main.tsx` and will pick up the `#/settings` gear without changes to `Train.tsx`; `DB_NAME` identity guard joins `capacitor.config.test.ts` there.
- `__APP_VERSION__`, `__APP_BUILD__` and `__PWA_ENABLED__` are defined in Vite but have no TypeScript `declare` yet; the first consumer (01-02 or 01-05) must add the ambient declarations.
- The 5 transitive `npm audit` advisories above are open for a user decision.

## Self-Check: PASSED

- All 14 created files verified present and committed in `7e8af93`.
- Acceptance greps: androidScheme, appId, keystore.properties, noJsxLiterals, `'/training/'`, `fake-indexeddb/auto`, `href="#/settings"` all >= 1; no font CDN reference; no `^` or `~` in `package.json`; `@testing-library/dom` pinned at 10.4.2.
- `npm run check`, `npm run build` and `npm run build:android` pass.

---
*Phase: 01-installable-shell-data-safety*
*Completed: 2026-12-04*
