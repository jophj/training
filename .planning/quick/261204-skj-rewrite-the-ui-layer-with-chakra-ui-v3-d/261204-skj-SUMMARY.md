---
phase: quick-261204-skj
plan: 01
subsystem: ui
tags: [chakra-ui, emotion, theming, react]
requires: []
provides:
  - Chakra UI v3 dark-only system built from specs/design tokens
  - AppProvider and test render helper
  - SectionCard primitive
affects: [01-13, 01-14]
tech-stack:
  added: ["@chakra-ui/react 3.38.0", "@emotion/react 11.14.0"]
  patterns: ["Chakra style props, no class names", "theme Button default size xl (48px)"]
key-files:
  created:
    - src/ui/theme/system.ts
    - src/ui/theme/system.test.ts
    - src/ui/AppProvider.tsx
    - src/ui/test/render.tsx
    - src/ui/components/SectionCard.tsx
  modified:
    - package.json
    - package-lock.json
    - index.html
    - src/main.tsx
    - src/ui/BootGate.tsx
    - src/ui/components/BottomNav.tsx
    - src/ui/components/ScreenHeader.tsx
    - src/ui/components/TabLayout.tsx
    - src/ui/components/UpdatePrompt.tsx
    - src/ui/screens/Train.tsx
    - src/ui/screens/Workouts.tsx
    - src/ui/screens/Stats.tsx
    - src/ui/screens/Settings.tsx
    - src/ui/settings/DataSection.tsx
    - src/ui/settings/ImportFlow.tsx
    - src/ui/theme/global.css
  deleted:
    - src/ui/theme/tokens.css
    - src/ui/components/Shell.module.css
    - src/ui/components/UpdatePrompt.module.css
    - src/ui/settings/DataSection.module.css
key-decisions:
  - "Chakra works with TS 7.0.2, React 19.3.1, happy-dom 21 and Vite 8: the Task 1 STOP RULE did not fire"
  - "Dark-only: overridden semantic tokens use the same value for _light and _dark"
  - "Theme Button default size is xl (48px tap minimum); call sites choose accent (primary) or subtle/gray (secondary)"
duration: ~12min
completed: 2026-12-04
status: complete
actuals:
  tokens: 40000
  tasks: 3
  commits: 3
plan_head_before: 4f2dc5f13b8dcb20b840a8af8ff8906a5e01f390
plan_head_after: b67d3dc209cbef75b20b4e9479a3d97ac541b136
---

# Quick 261204-skj: Chakra UI v3 UI rewrite Summary

The UI layer (src/ui) now runs on Chakra UI v3 with a dark-only system derived from the design tokens (#0E0F11 bg, #17191C panel, #2A2D32 hairline, lime #C6F432 accent, Space Grotesk headings, Inter body, pill buttons, 16px cards). Behaviour, copy, routing and test intent are unchanged.

## Go/no-go result

Chakra is compatible with this stack. Typecheck (TypeScript 7.0.2), React 19.3.1 rendering under happy-dom 21, Vitest 5, the Vite 8 production build and the Android build all work with no ts-ignore, casts, downgrades or patches.

## Tasks and commits

| Task | Commit | Result |
| ---- | ------ | ------ |
| 1 Tracer: system, provider, BootGate | 818a2c7 | Packages pinned exactly, system.ts, AppProvider, test render helper, BootGate on Chakra, system.test.ts |
| 2 Tab shell, Train/Workouts/Stats, update prompt | 0d7820d | SectionCard, TabLayout, BottomNav, ScreenHeader, UpdatePrompt on Chakra; two CSS Modules removed |
| 3 Settings, Data, Import; remove old CSS | b67d3dc | Settings rows as DataList dt/dd; tokens.css and DataSection CSS Module removed; global.css reduced to @font-face and a dark first paint |

## Gate results

- `npm run check` (biome + tsc --noEmit + vitest, 19 files, 167 tests): green
- `npm run build:android`: green
- `npm run build` (PWA, run last): green; 15 precache entries (782.84 KiB), every dist/assets JS/CSS/woff2 listed in dist/sw.js, 2 woff2 fonts emitted
- Scope guard (`git diff --name-only 4f2dc5f -- src/db src/domain src/platform src/app src/pwa src/ui/copy`): empty
- Greps: className= in non-test TSX 0; btn-primary/btn-secondary/icon-button under src 0; `^.` rules in global.css 0; tokens.css reference in main.tsx 0; @font-face count 2; no CSS Modules remain
- Task 3 human check (visual, 390x844, no white flash): NOT done by the executor (no browser). Left for the end-of-task review.

## Old-to-new primitive mapping (for phase-01 plans 01-13 BackupSection, 01-14)

| Old | New |
| --- | --- |
| `<section className="card">` + `<h2 className="muted">` | `<SectionCard heading={...}>` (src/ui/components/SectionCard.tsx) |
| `.row` label/value (spans) | `DataList.Root orientation="horizontal"` item (dt/dd) with `minH="12"`, or an `HStack justify="space-between" minH="12"` row |
| `.btn-primary` | `<Button colorPalette="accent">` |
| `.btn-secondary` | `<Button variant="subtle" colorPalette="gray">` |
| `.muted` | `<Text color="fg.muted" fontSize="13px">` |
| `.icon-button` link | Chakra `<Link href=... boxSize="12" display="inline-flex" alignItems="center" justifyContent="center">` |
| `.screen` main | `<Stack as="main" gap="6" px="5" pt="14" pb="5" minH="100dvh">` |
| CSS tokens (`var(--color-*)`) | semantic tokens: bg, bg.panel, fg, fg.muted, border, accent.fg, accent.solid |
| In tests: `closest('.row')` | `closest('dt')` then `nextElementSibling` (must be `dd`) |
| In tests: Testing Library `render` | `render` from `src/ui/test/render` (wraps AppProvider) |

## UpdatePrompt 48px test change

The case "gives both buttons the shared button classes that enforce the 48px tap minimum" (asserted className `btn-primary` / `btn-secondary`) is now "uses the theme Button (48px default size) for both actions". It asserts `classList.contains('chakra-button')` on both buttons. The 48px minimum itself moved to the theme: button recipe `defaultVariants.size = 'xl'` (h 12 = sizes.12 = 3rem), asserted in `src/ui/theme/system.test.ts`.

## Main JS chunk size

- Before (plan time): dist/assets/index-*.js 444 KB
- After: 709.84 kB (204.22 kB gzip), PWA build. Android build 709.59 kB. Precache total 782.84 KiB, well under workbox's 2 MiB per-file limit. Vite emits a >500 kB chunk warning (no split configured, same as before in kind).

## Deviations from Plan

**1. [Rule 1 - Bug] Dropped `WebkitFontSmoothing` from body globalCss**
- **Found during:** Task 1 typecheck
- **Issue:** Chakra's `SystemStyleObject` type rejects `WebkitFontSmoothing` (and the hyphenated form) in globalCss, a type error on a plan-specified property.
- **Fix:** Removed it. Chakra's own preflight already sets `WebkitFontSmoothing: 'antialiased'` (and Moz grayscale) on html, so behaviour is the same. This is a limitation in the app-level typing of one style key, not a Chakra runtime or toolchain failure, so the STOP RULE did not apply.
- **Files modified:** src/ui/theme/system.ts
- **Commit:** 818a2c7

Biome auto-formatting reordered a few imports (for example `render as baseRender, type RenderOptions` and the `virtual:pwa-register/react` import placement); no semantic effect.

## Known Stubs

None.

## Threat Flags

None. No new network endpoints, auth paths or file access; imported data is still rendered only as React text children inside Chakra `Text`.

## Notes for the orchestrator

- The project CLAUDE.md stack section still says "avoid component libraries, plain CSS"; the user's request overrides this, but CLAUDE.md and PROJECT.md now need updating (outside this plan).
- Install printed an `npm install-scripts` warning for fsevents (pre-existing, unrelated).

## Self-Check: PASSED

- Files exist: system.ts, system.test.ts, AppProvider.tsx, test/render.tsx, SectionCard.tsx; deleted files confirmed gone.
- Commits 818a2c7, 0d7820d, b67d3dc are ancestors of HEAD.
