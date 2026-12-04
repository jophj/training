---
phase: quick-261204-skj
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - package.json
  - package-lock.json
  - index.html
  - src/main.tsx
  - src/ui/theme/system.ts
  - src/ui/theme/system.test.ts
  - src/ui/theme/global.css
  - src/ui/theme/tokens.css
  - src/ui/AppProvider.tsx
  - src/ui/test/render.tsx
  - src/ui/BootGate.tsx
  - src/ui/BootGate.test.tsx
  - src/ui/App.test.tsx
  - src/ui/shell.test.tsx
  - src/ui/components/TabLayout.tsx
  - src/ui/components/BottomNav.tsx
  - src/ui/components/ScreenHeader.tsx
  - src/ui/components/SectionCard.tsx
  - src/ui/components/UpdatePrompt.tsx
  - src/ui/components/UpdatePrompt.test.tsx
  - src/ui/components/Shell.module.css
  - src/ui/components/UpdatePrompt.module.css
  - src/ui/screens/Train.tsx
  - src/ui/screens/Workouts.tsx
  - src/ui/screens/Stats.tsx
  - src/ui/screens/Settings.tsx
  - src/ui/settings/DataSection.tsx
  - src/ui/settings/DataSection.test.tsx
  - src/ui/settings/DataSection.module.css
  - src/ui/settings/ImportFlow.tsx
  - src/ui/settings/ImportFlow.test.tsx
autonomous: true
requirements: [PLAT-04, PLAT-02, DATA-01, DATA-02, DATA-03]

estimate:
  tokens: 90000
  raw_tokens: 90000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "Every UI surface (boot gate, tab shell with bottom nav, Train, Workouts, Stats, Settings, Data section, import flow, update prompt) renders with Chakra UI v3 components themed from the design tokens: dark background #0E0F11, surface #17191C, hairline #2A2D32, text #F2F3F5, muted #9BA1A9, lime accent #C6F432 with ink #0E0F11, Space Grotesk headings, Inter body, tabular numbers"
    - "Behaviour, copy and routing are unchanged: hash routes #/, #/workouts, #/stats, #/settings; exactly three nav tabs with aria-current=page on the active one; Settings has no nav and is reached by the Train gear and left by the back link; export, import (summary, confirm, cancel, rejection lines) and pre-import share behave as before"
    - "Every visible string still comes from src/ui/copy; the copy tests (no motivational wording, no literal aria-label/title/alt/placeholder/label in TSX) pass"
    - "Every tappable control is at least 48px tall: theme Button default size is xl (3rem), icon links and nav tabs are 48px"
    - "No global CSS classes and no CSS Modules remain; the only static CSS is the self-hosted @font-face rules plus a dark first-paint background"
    - "The app still works offline: npm run build succeeds, both woff2 fonts are emitted and every emitted JS/CSS/woff2 asset is in the service worker precache"
  artifacts:
    - path: "src/ui/theme/system.ts"
      provides: "Chakra system: createSystem(defaultConfig, config) with design tokens, dark-only semantic tokens, accent palette, Button recipe defaults, globalCss"
      exports: ["system"]
    - path: "src/ui/AppProvider.tsx"
      provides: "ChakraProvider wrapper used by main.tsx and the test render helper"
      exports: ["AppProvider"]
    - path: "src/ui/test/render.tsx"
      provides: "Testing Library render that wraps the UI in AppProvider"
      exports: ["render"]
    - path: "src/ui/components/SectionCard.tsx"
      provides: "Card.Root rendered as a section with the surface colour, 16px radius and an optional muted h2"
      exports: ["SectionCard"]
    - path: "src/ui/theme/system.test.ts"
      provides: "Theme-level guard for the 48px tap minimum and the design colour/font tokens"
  key_links:
    - from: "src/main.tsx"
      to: "src/ui/AppProvider.tsx"
      via: "AppProvider wraps BootGate and App inside StrictMode"
      pattern: "<AppProvider>"
    - from: "src/ui/AppProvider.tsx"
      to: "src/ui/theme/system.ts"
      via: "ChakraProvider value={system}"
      pattern: "ChakraProvider value=\\{system\\}"
    - from: "index.html"
      to: "src/ui/theme/system.ts"
      via: "class dark on <html> activates Chakra _dark semantic tokens for palettes not overridden"
      pattern: "class=\"dark\""
    - from: "src/ui/test/render.tsx"
      to: "src/ui/AppProvider.tsx"
      via: "Testing Library wrapper option"
      pattern: "wrapper: AppProvider"
---

<objective>
Rewrite the UI layer (src/ui) on Chakra UI v3 with a dark-only system built from the design tokens in specs/design/README.md, keeping behaviour, copy, routing and test intent identical.

Purpose: the user asked to rebuild the app with Chakra UI, approximating the prototype screens with Chakra components while taking the overall theme and feel from the designs. The user also said: if Chakra does not work for this app, say so and an alternative will be chosen. That makes the first task a go/no-go tracer.

Output: pinned @chakra-ui/react 3.38.0 and @emotion/react 11.14.0, a Chakra system plus provider, a test render helper, every screen and settings component rewritten with Chakra components, the old global classes, CSS Modules and tokens.css removed, and tests updated only where they were tied to the old markup.

User request (verbatim): "The goal for this session is to completely rewrite the application using Chakra UI. https://chakra-ui.com/llms.txt you don't need to adhere to what's in the design file exactly. Use Chakra UI components to approximate the design. the general theming and look and feel should be taken from the designs. If chakra doesn't work for this application, let me know and we will find an alternative."

Precedence note: the project CLAUDE.md stack section says to avoid component libraries and use plain CSS. The user's explicit request in this session overrides that for this task. Updating CLAUDE.md or PROJECT.md is not part of this plan; the orchestrator raises it.
</objective>

<execution_context>
@.claude/gsd-core/workflows/execute-plan.md
@.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@.claude/CLAUDE.md
@specs/design/README.md
@specs/design/start-a-workout.html
@specs/design/stats.html

Current UI files (read each once before rewriting it): src/main.tsx, src/ui/App.tsx, src/ui/BootGate.tsx, src/ui/components/{BottomNav,ScreenHeader,TabLayout,UpdatePrompt}.tsx, src/ui/screens/{Train,Workouts,Stats,Settings}.tsx, src/ui/settings/{DataSection,ImportFlow}.tsx, src/ui/theme/{tokens.css,global.css}, src/ui/copy/{shell,settings,data}.ts (read-only), src/ui/copy/copy.test.ts (read-only).

Optional Chakra docs from this session (outside the repo, grep them, do not read whole): /private/tmp/claude-501/s/728327924487/scratchpad/chakra/llms-theming.txt, llms-styling.txt, llms-components.txt. The facts below were verified against the @chakra-ui/react 3.38.0 package source, so the executor does not need those files.

<interfaces>
Verified in the @chakra-ui/react 3.38.0 tarball (dist/esm, dist/types):
- `createSystem(defaultConfig, defineConfig({ theme: { tokens, semanticTokens, recipes, slotRecipes, textStyles }, globalCss }))`. Configs are deep-merged (mergeConfigs uses mergeWith), so a partial `theme.recipes.button` override keeps every default variant.
- `ChakraProvider({ value })` renders no DOM element, only two Emotion `Global` style injections plus children. So `container.innerHTML === ''` and `container.textContent === ''` assertions still hold under the provider.
- Dark condition is `.dark &` (preset-base `conditions.dark`). Default semantic tokens use `{ _light, _dark }` values. Default html globalCss sets `colorPalette: 'gray'`, `bg: 'bg'`, `color: 'fg'`.
- Button recipe sizes: md h=10 (40px), lg h=11 (44px), xl h=12 (48px), 2xl h=16 (64px). defaultVariants `{ size: 'md', variant: 'solid' }`. Variants: solid (colorPalette.solid / colorPalette.contrast, hover colorPalette.solid/90), subtle (colorPalette.subtle / colorPalette.fg, hover colorPalette.muted), surface, outline, ghost, plain. Button always renders a native `<button type="button">`, forwards `disabled` and `aria-busy`, and its `loading` prop swaps children for a spinner (do NOT use `loading`; tests find buttons by their copy text).
- `system.getRecipe('button')` returns the merged recipe config. `system.token('sizes.12')` returns `'3rem'` for non-semantic tokens; semantic tokens return a CSS var ref, so check colours through `system.getTokenCss()`.
- The `colorPalette` style prop type includes `AnyString`, so `colorPalette="accent"` type-checks without running Chakra typegen. Do not add @chakra-ui/cli.
- Card slot recipe: root `borderRadius: 'l3'`, `--card-padding` sm=spacing.4 (16px) md=spacing.6; variants elevated (bg.panel + shadow), outline (bg.panel + 1px border), subtle (bg.muted).
- DataList: Root=`dl`, Item=`div`, ItemLabel=`dt`, ItemValue=`dd`; orientation horizontal|vertical.
- Condition `_currentPage` = `&[aria-current=page]`.
- Radii tokens: 2xl = 1rem (16px), full = 9999px. Spacing: 1 = 0.25rem, so 5 = 20px, 6 = 24px, 12 = 48px, 14 = 56px.
- Chakra's own package typechecks with `tsgo --noEmit` (the TS native compiler), a good sign for TypeScript 7.0.2 here.
- Emotion runtime CSS uses cascade layers and color-mix (Chromium 111+). The PWA targets current Chrome and the device of record has a current Android WebView, so no fallback is planned.

Contracts that must not change (tests depend on them):
- Copy: all visible strings and aria-labels come from shellCopy, settingsCopy, dataCopy. Biome `noJsxLiterals` is on. copy.test.ts scans every non-test TSX under src for literal aria-label/title/alt/placeholder/label attributes (src/ui/test/render.tsx is scanned too).
- BootGate: states booting | blocked | error | ready. Booting renders an empty main. Blocked/error render one line plus a Retry button. The state machine, refs and effects stay as they are.
- BottomNav: `nav` with aria-label shellCopy.nav.label, three links in order Train, Workouts, Stats. A link's textContent is exactly its label (svg aria-hidden). `aria-current="page"` only on the active tab. `isActive` logic unchanged.
- Train gear: an anchor `href="#/settings"` with aria-label shellCopy.train.settingsLabel, containing the svg (role img, same aria-label). Settings back link: anchor `href="#/"` with aria-label settingsCopy.backLabel (same svg pattern). Plain anchors, not router links (hash navigation by href, as today).
- DataSection: the export status line (role status) is always rendered, even when empty. Export button disabled + aria-busy while running, label switches to dataCopy.export.running. Pre-import row only on native for a private snapshot, Share button, `data-testid="pre-import-status"` line with role status only on missing/failed.
- ImportFlow: hidden native `<input type="file" accept="application/json,.json" hidden tabIndex={-1} data-testid="import-file-input">` stays a plain element (do not swap it for Chakra FileUpload). Import button, `data-testid="import-status"` line with role status when not idle, snapshot note, Confirm (disabled + aria-busy while busy, label switches to dataCopy.import.running) and Cancel. Handlers and single-flight refs unchanged.
- UpdatePromptView({ needRefresh, onReload, onDismiss }) returns null when no update is waiting, otherwise a role status container with the line, Reload and Later. The default export wrapper with useRegisterSW is unchanged.
</interfaces>

## Package Legitimacy Audit (done at plan time, quick mode has no RESEARCH.md)

| Package | Version | Evidence | Verdict |
|---------|---------|----------|---------|
| @chakra-ui/react | 3.38.0 | Named by the user (chakra-ui.com). npm registry: repository github.com/chakra-ui/chakra-ui, maintainers segunadebayo + schroetier, modified 2026-11-03, no install/postinstall scripts, sideEffects false. Deps: @ark-ui/react 5.40.0 (repo github.com/chakra-ui/ark), @emotion/{utils,serialize,is-prop-valid,use-insertion-effect-with-fallbacks}, @pandacss/is-valid-prop, csstype | [VERIFIED] |
| @emotion/react | 11.14.0 | Required peer of Chakra (`>=11`). npm registry: repository github.com/emotion-js/emotion, maintainers tkh44, andarist, emmatown, emotion-release-bot; published 2024-12-09; peer react >=16.8 | [VERIFIED] |
</context>

<tasks>

<task type="tracer">
  <name>Task 1: Tracer: Chakra system and provider through the boot gate, end to end (go/no-go)</name>
  <files>package.json, package-lock.json, index.html, src/main.tsx, src/ui/theme/system.ts, src/ui/theme/system.test.ts, src/ui/AppProvider.tsx, src/ui/test/render.tsx, src/ui/BootGate.tsx, src/ui/BootGate.test.tsx</files>
  <read_first>src/main.tsx, src/ui/BootGate.tsx, src/ui/BootGate.test.tsx, src/ui/theme/tokens.css, src/ui/theme/global.css, index.html, package.json, specs/design/README.md</read_first>
  <behavior>
    - system.test.ts (node environment): the button recipe from system.getRecipe('button') has defaultVariants.size 'xl', variants.size.xl.h '12', and still has variants.variant.subtle and variants.size.md (merge kept the defaults). system.token('sizes.12') is '3rem' (48px tap minimum).
    - system.test.ts: the lower-cased JSON.stringify of system.getTokenCss() contains #0e0f11, #17191c, #f2f3f5, #9ba1a9, #2a2d32, #c6f432, plus the font names Space Grotesk Variable and Inter Variable.
    - BootGate.test.tsx: all four existing cases pass unchanged in intent, rendered through the provider (storage error + Retry recovers without delete; blocked line then opens by itself; onReady exactly once after Retry; empty while booting).
  </behavior>
  <action>
Work in the isolated worktree. node_modules is absent there, so run `npm ci` first. Then install the two packages as runtime dependencies with exact pins: `npm install --save-exact @chakra-ui/react@3.38.0 @emotion/react@11.14.0`. package.json must show exactly "3.38.0" and "11.14.0" with no caret, and package-lock.json is committed (per user request for Chakra; legitimacy audited in the plan context).

Create src/ui/theme/system.ts exporting `system = createSystem(defaultConfig, defineConfig({...}))`. The UI is dark-only: there is no color-mode toggle and no next-themes. Write every overridden semantic token with the same value for `_light` and `_dark`, so the UI is dark even where the dark class is missing (tests). Contents:
- theme.tokens.fonts: heading = "'Space Grotesk Variable', 'Space Grotesk', sans-serif"; body = "'Inter Variable', 'Inter', system-ui, sans-serif" (same family names as the existing @font-face rules).
- theme.semanticTokens.colors, mapping the design neutrals:
  - bg: DEFAULT #0E0F11, panel #17191C, subtle #17191C, muted #24272B, emphasized #2A2D32.
  - fg: DEFAULT #F2F3F5, muted #9BA1A9, subtle #6B7178.
  - border: DEFAULT #2A2D32, muted #22252A, emphasized #3A3E44.
  - gray palette (used by secondary buttons): subtle #2A2D32, muted #3A3E44, emphasized #4A4F56, fg #F2F3F5, solid #F2F3F5, contrast #0E0F11, border #2A2D32, focusRing #9BA1A9.
  - New accent palette so `colorPalette="accent"` works: solid #C6F432, contrast #0E0F11, fg #C6F432, subtle rgba(198, 244, 50, 0.12), muted rgba(198, 244, 50, 0.2), emphasized #E3FF8A, border #C6F432, focusRing #C6F432.
- theme.recipes.button partial override: base borderRadius 'full' (pill) and fontWeight 'semibold'; defaultVariants size 'xl' (48px, the tap minimum). Leave the default variant 'solid'. Call sites pick primary or secondary explicitly.
- globalCss: html gets colorScheme 'dark'. body gets bg 'bg', color 'fg', fontVariantNumeric 'tabular-nums', WebkitFontSmoothing 'antialiased', minHeight '100vh'.

Create src/ui/AppProvider.tsx exporting `AppProvider({ children }: { children: ReactNode })`, which renders `ChakraProvider value={system}` around children.

Create src/ui/test/render.tsx exporting a `render(ui, options?)` that calls Testing Library's render with `wrapper: AppProvider` and passes the remaining options through. Export only this function, no re-export-all barrel. This file is not a test file, so it must contain no literal label attributes.

In src/main.tsx, wrap `<BootGate><App /></BootGate>` in `<AppProvider>` inside StrictMode. Keep both existing CSS imports for now; Task 3 removes the token stylesheet and its import.

In index.html, set `class="dark"` on the html element (keep lang="en" and everything else) so Chakra's `.dark &` condition applies to any palette not overridden.

Rewrite only the JSX of src/ui/BootGate.tsx; the state machine, refs, effects and console.error stay byte-for-byte. Booting renders an empty Chakra main element: a `Box as="main"` (or a Stack) with px 5, pt 14, pb 5, minH 100dvh, bg 'bg'. Blocked and error render the same main as a Stack with gap 6, a `Text` with the copy line, and a primary `Button colorPalette="accent"` labelled shellCopy.retry (align it to the start; the default xl size keeps it at 48px).

In src/ui/BootGate.test.tsx, change only the render import to the helper from './test/render'. Keep the other Testing Library imports from '@testing-library/react'.

Write src/ui/theme/system.test.ts with the assertions listed in behavior. It runs in the default node environment, so no DOM is needed.

STOP RULE (user instruction "if chakra doesn't work, let me know"): stop and report instead of working around it if any of these happen: `tsc --noEmit` fails on errors that come from Chakra's or Emotion's own types (not app code), or React 19 / happy-dom throws a runtime error from inside Chakra or Emotion when rendering BootGate, or the vite build fails because of Chakra. Do not use @ts-ignore, `as any` casts around Chakra, a Chakra v2 downgrade, a different TypeScript version or patch-package. Write the exact error into the SUMMARY and end the plan there, leaving the code on the last green commit.

Commit with a conventional message and no Co-Authored-By or Claude attribution.
  </action>
  <verify>
    <automated>grep -c '"@chakra-ui/react": "3.38.0"' package.json # [HEAD=0 EXPECT==1 @2901503]</automated>
    <automated>grep -c '"@emotion/react": "11.14.0"' package.json # [HEAD=0 EXPECT==1 @2901503]</automated>
    <automated>grep -c 'class="dark"' index.html # [HEAD=0 EXPECT==1 @2901503]</automated>
    <automated>grep -c '<AppProvider>' src/main.tsx # [HEAD=0 EXPECT==1 @2901503]</automated>
    <automated>npm run typecheck && npx vitest run src/ui/theme/system.test.ts src/ui/BootGate.test.tsx src/ui/copy && npm run build && for f in dist/assets/*.js dist/assets/*.css dist/assets/*.woff2; do grep -q "$(basename "$f")" dist/sw.js || { echo "not precached: $f"; exit 1; }; done</automated>
  </verify>
  <done>Chakra 3.38.0 and Emotion 11.14.0 are pinned and locked. system.ts, AppProvider and the test helper exist. The app boots through the provider with BootGate rendered by Chakra components. Typecheck, system and BootGate tests, copy tests and the production build pass, and every built asset is precached. Or the STOP RULE fired and the SUMMARY records why Chakra does not work here.</done>
</task>

<task type="auto">
  <name>Task 2: Tab shell, Train/Workouts/Stats and the update prompt on Chakra</name>
  <files>src/ui/components/TabLayout.tsx, src/ui/components/BottomNav.tsx, src/ui/components/ScreenHeader.tsx, src/ui/components/SectionCard.tsx, src/ui/components/UpdatePrompt.tsx, src/ui/components/UpdatePrompt.test.tsx, src/ui/components/Shell.module.css, src/ui/components/UpdatePrompt.module.css, src/ui/screens/Train.tsx, src/ui/screens/Workouts.tsx, src/ui/screens/Stats.tsx, src/ui/shell.test.tsx, src/ui/App.test.tsx</files>
  <read_first>src/ui/components/TabLayout.tsx, src/ui/components/BottomNav.tsx, src/ui/components/ScreenHeader.tsx, src/ui/components/UpdatePrompt.tsx, src/ui/components/UpdatePrompt.test.tsx, src/ui/components/Shell.module.css, src/ui/components/UpdatePrompt.module.css, src/ui/screens/Train.tsx, src/ui/shell.test.tsx, src/ui/App.test.tsx, specs/design/start-a-workout.html (header, card and nav markup)</read_first>
  <behavior>
    - shell.test.tsx: three tabs in order with aria-current=page on the active tab only. Workouts and Stats open from the nav with their h1 and one empty line. Each tab shows a date eyebrow matching /^\w+ \d{1,2} \w{3}$/ directly before the h1, and exactly one card section inside main. The gear opens Settings without a nav, #/settings opens directly without a nav, and the back link returns to Train with three nav links.
    - App.test.tsx: gear to Settings end to end with live IndexedDB values (render through the helper; the row lookup is unchanged in this task).
    - UpdatePrompt.test.tsx: nothing rendered without an update. With one, it shows the line, Reload and Later. onReload is not called on render, called exactly once on Reload. Later calls onDismiss only. Both actions are theme Buttons with no per-instance size override.
  </behavior>
  <action>
Rewrite only markup; component logic (BottomNav TABS, OTHER_TAB_PATHS, isActive, UpdatePrompt hook wiring) stays byte-for-byte. Delete src/ui/components/Shell.module.css and src/ui/components/UpdatePrompt.module.css (git rm). No component keeps any class-name props; all styling goes through Chakra style props.

- New src/ui/components/SectionCard.tsx: `SectionCard({ heading?: string; children: ReactNode })` renders `Card.Root as="section"` with bg 'bg.panel', borderRadius '2xl' (16px) and borderWidth 0, then `Card.Body` with padding 4 (16px) and gap 3. When heading is given, it renders first as `Heading as="h2"` (about 15px, semibold, color fg.muted). This replaces the old card primitive for every screen and for Settings in Task 3.
- TabLayout: a `Flex direction="column" h="100dvh"`, then `Stack as="main"` with flex 1, minH 0, overflowY auto, gap 6, px 5, pt 14, pb 5 (the frame: padding 56px 20px 20px, gap 24px), then BottomNav.
- BottomNav: `Grid as="nav"` with aria-label shellCopy.nav.label, three equal columns, h 84px, pb 5, borderTopWidth 1px, borderColor 'border', bg 'bg'. Each tab is a Chakra `Link asChild` around the wouter `Link` (import wouter's Link under an alias such as RouterLink), or `chakra(RouterLink)`, whichever type-checks cleanly. Both must render one `<a>` per tab with aria-current set exactly as today. Tab styling: flex column, centered, gap 1, minH 12 (48px), fontSize 12px, fontWeight semibold, color fg.muted, no underline on hover, `_currentPage` color accent.fg (lime). The inline 24px svg icons stay as they are (aria-hidden).
- ScreenHeader: `Flex as="header"` with align center and justify space-between. Inside it, a `Stack gap="1"` with the eyebrow `Text` (13px, fg.muted, uppercase, letterSpacing 0.08em, formatEyebrowDate(Date.now())) directly followed by `Heading as="h1"` (fontFamily heading, 34px, bold, letterSpacing -0.02em, lineHeight 1.1), then the optional right node. The eyebrow must be the h1's previous element sibling; the shell test relies on it.
- Train: the gear becomes a Chakra `Link` with href "#/settings", aria-label shellCopy.train.settingsLabel, display inline-flex, boxSize 12 (48px), centered, color fg, borderRadius full, wrapping the same gear svg (keep role img and the aria-label from the catalog). The empty state is `SectionCard` holding one `Text` (fg.muted, about 14px) with shellCopy.train.empty. Workouts and Stats get the same empty-state SectionCard with their copy.
- UpdatePrompt view: `Card.Root variant="outline" size="sm"` with role status, borderRadius '2xl', position fixed, left 5, right 5, bottom 104px, zIndex docked or higher, `Card.Body` gap 3. Contents: a `Text` with shellCopy.update.line, then an `HStack gap="3"` with Reload as `Button colorPalette="accent"` (flex 1) and Later as `Button variant="subtle"` (flex 1, gray palette, which the theme maps to #2A2D32 with #F2F3F5 text). Do not pass a size prop; the theme default xl gives 48px.

Tests (change selectors and render import only, keep every assertion's intent):
- shell.test.tsx: import render from './test/render'. Replace the eyebrow lookup with the previousElementSibling of `within(main).getByRole('heading', { level: 1 })`. Replace the card count with `main.querySelectorAll('section')` having length 1.
- App.test.tsx: import render from './test/render'. The rowValue helper stays as is in this task because Settings is still unconverted.
- UpdatePrompt.test.tsx: use the helper render. Replace the last case's class-name assertion with this: both buttons have the Chakra button class (classList contains 'chakra-button'), meaning the theme Button recipe applies. Add a comment that the 48px tap minimum is now enforced by the theme (button defaultVariants size xl = sizes.12 = 3rem) and asserted in src/ui/theme/system.test.ts. Keep the test name meaningful, for example "uses the theme Button (48px default size) for both actions". Record this change in the SUMMARY.
  </action>
  <verify>
    <automated>ls src/ui/components/Shell.module.css src/ui/components/UpdatePrompt.module.css 2>/dev/null | wc -l # [HEAD=2 EXPECT==0 @2901503]</automated>
    <automated>ls src/ui/components/SectionCard.tsx 2>/dev/null | wc -l # [HEAD=0 EXPECT==1 @2901503]</automated>
    <automated>npx vitest run src/ui/shell.test.tsx src/ui/App.test.tsx src/ui/components/UpdatePrompt.test.tsx src/ui/copy && npm run check</automated>
  </verify>
  <done>The tab shell, nav, header, Train/Workouts/Stats empty states and update prompt render with Chakra components in the design theme. The two shell CSS Modules are gone. Shell, App, UpdatePrompt and copy tests pass with selector-only changes. npm run check is green.</done>
</task>

<task type="auto">
  <name>Task 3: Settings, Data section and import flow on Chakra; remove the old CSS layer; full gate</name>
  <files>src/ui/screens/Settings.tsx, src/ui/settings/DataSection.tsx, src/ui/settings/ImportFlow.tsx, src/ui/settings/DataSection.module.css, src/ui/settings/DataSection.test.tsx, src/ui/settings/ImportFlow.test.tsx, src/ui/App.test.tsx, src/main.tsx, src/ui/theme/global.css, src/ui/theme/tokens.css</files>
  <read_first>src/ui/screens/Settings.tsx, src/ui/settings/DataSection.tsx, src/ui/settings/ImportFlow.tsx, src/ui/settings/DataSection.test.tsx, src/ui/settings/ImportFlow.test.tsx, src/ui/App.test.tsx, src/ui/theme/global.css, src/main.tsx</read_first>
  <behavior>
    - App.test.tsx: Settings rows show First opened as a date-time, Sessions/Sets/Exercises '0', Version non-empty. The value is read from the definition that follows the label's term.
    - ImportFlow.test.tsx: neutral summary, no change until Confirm, then data replaced and the Sessions/Sets counts update (2 and 6). Cancel leaves data untouched. A wrong-app file is refused. A failing snapshot stops the import.
    - DataSection.test.tsx: export is single-flight with a disabled busy button, then names the file. Cancelled and failed lines work, and so does retry. The pre-import row appears only on native for a private snapshot, Share works, the not-found line shows, and there is no row on the web or for a non-private snapshot.
  </behavior>
  <action>
Rewrite only markup. All state, effects, live queries, handlers, refs and status-line functions in Settings, DataSection, ImportFlow and PreImportCopyRow stay byte-for-byte. No class-name props anywhere.

- Settings: `Stack as="main"` with gap 6, px 5, pt 14, pb 5, minH 100dvh. Header is `Flex as="header"` with align center and justify space-between: the back link is a Chakra `Link` with href "#/", aria-label settingsCopy.backLabel, boxSize 12, centered, color fg, wrapping the same back-arrow svg (role img, catalog aria-label). Then `Heading as="h1"` styled like ScreenHeader's title (no eyebrow on Settings, same as today). Then an aria-hidden `Box boxSize="12"` spacer. The About, Storage and Data cards become `SectionCard` with heading settingsCopy.about.heading, settingsCopy.storage.heading and settingsCopy.data.heading. Each holds a `DataList.Root orientation="horizontal"` whose items are label/value rows: item justify space-between, minH 12 (48px), `DataList.ItemLabel` with the label (color fg), `DataList.ItemValue` with the value (right-aligned, justify flex-end, tabular numbers). A small local row component in Settings.tsx is fine. Render the same values as today (empty string while loading). DataSection stays last.
- DataSection: `SectionCard` with heading dataCopy.heading, then a `Stack gap="3"` (stretch) containing: the Export primary `Button colorPalette="accent"` with disabled and aria-busy bound to busy and the same label switch; the always-present status `Text` with role status (fg.muted, about 13px); ImportFlow; and PreImportCopyRow. PreImportCopyRow's row becomes an `HStack` with justify space-between, gap 3, minH 12: a `Text` with the dataCopy.preImport.label line and a secondary `Button variant="subtle"` Share. The pre-import status `Text` keeps role status and its data-testid. Delete src/ui/settings/DataSection.module.css (git rm).
- ImportFlow: keep the hidden native file input exactly as is. Import is a secondary `Button variant="subtle"`, disabled while busy. The import status `Text` keeps role status and its data-testid. The snapshot note is a muted `Text`. Confirm is the primary `Button colorPalette="accent"` with disabled + aria-busy and the running label. Cancel is a secondary `Button variant="subtle"`, disabled while busy. Keep the fragment structure so the elements sit in DataSection's stack.
- Remove the old CSS layer: git rm the custom-property token stylesheet in src/ui/theme (the file that defines the old colour, radius, font and tap-size variables; it is listed in this task's files) and drop its side-effect import from src/main.tsx. Reduce src/ui/theme/global.css to the two existing @font-face rules (unchanged, bundled latin woff2 from @fontsource-variable, no CDN) plus one html rule setting background-color #0e0f11 and color-scheme dark. Add a comment saying the rule gives a dark first paint before the Emotion styles load. Remove the box-sizing reset, body, h1 and every class rule (Chakra's preflight and globalCss own those now). main.tsx keeps importing global.css.
- Tests (selector and render-import changes only): App.test.tsx's rowValue and ImportFlow.test.tsx's settingsCount locate `screen.getByText(label).closest('dt')`, take its nextElementSibling (must be a `dd`) and return its textContent; throw a clear error when the term or definition is missing. ImportFlow.test.tsx and DataSection.test.tsx import render from '../test/render'. Keep the vi.mock calls above the component import as they are.

Then run the full gate. Run the android build first and the PWA build last, so dist ends as the PWA build. In the SUMMARY:
(a) Old-to-new mapping for future phase-01 plans that still name the removed primitives (01-13 BackupSection, 01-14): card to SectionCard; label/value row to a DataList item (dt/dd) or HStack row with minH 12; primary button to Button colorPalette accent; secondary button to Button variant subtle; muted text to Text color fg.muted; icon link to a Chakra Link with boxSize 12.
(b) The UpdatePrompt 48px test change.
(c) Main JS chunk size before (dist/assets/index-*.js, 444 KB at plan time) and after.
(d) Any deviation.
Commit without Co-Authored-By or Claude attribution.
  </action>
  <verify>
    <automated>ls src/ui/theme/tokens.css src/ui/settings/DataSection.module.css 2>/dev/null | wc -l # [HEAD=2 EXPECT==0 @2901503]</automated>
    <automated>grep -rn 'className=' src --include='*.tsx' | grep -v '\.test\.tsx' | wc -l # [HEAD=52 EXPECT==0 @2901503]</automated>
    <automated>grep -rnE 'btn-primary|btn-secondary|icon-button' src | wc -l # [HEAD=19 EXPECT==0 @2901503]</automated>
    <automated>grep -c '^\.' src/ui/theme/global.css # [HEAD=11 EXPECT==0 @2901503]</automated>
    <automated>grep -c 'tokens.css' src/main.tsx # [HEAD=1 EXPECT==0 @2901503]</automated>
    <automated>grep -c '@font-face' src/ui/theme/global.css # [HEAD=2 EXPECT==2 @2901503 GUARD MUTATION: deleting or CDN-replacing the self-hosted font rules while shrinking global.css]</automated>
    <automated>npm run check && npm run build:android && npm run build && for f in dist/assets/*.js dist/assets/*.css dist/assets/*.woff2; do grep -q "$(basename "$f")" dist/sw.js || { echo "not precached: $f"; exit 1; }; done</automated>
    <automated>ls dist/assets/*.woff2 | wc -l # [HEAD=2 EXPECT==2 @2901503 GUARD MUTATION: fonts dropped from the bundle or loaded from a CDN]</automated>
    <human-check>
      <test>Check `lsof -i :5180` is free, run `npm run dev`, open http://127.0.0.1:5180/training/ in a 390x844 mobile viewport (Chrome devtools device mode), reload once, then visit Train, Workouts, Stats, the gear to Settings, and back.</test>
      <expected>No white flash on reload. Background #0E0F11. Train shows an uppercase muted date above a large Space Grotesk "Train" title with a 48px gear on the right and one rounded (16px) #17191C card with the muted empty line. The bottom nav has a hairline top border and three tabs, the active one lime. Settings shows back arrow, title, About/Storage/Data cards with label-left/value-right rows, a lime pill Export button and grey pill Import button, all thumb-sized. It reads as an approximation of specs/design/start-a-workout.html, not a pixel match.</expected>
      <why_human>Visual look and feel against the prototype cannot be asserted by grep or happy-dom (no layout engine).</why_human>
    </human-check>
  </verify>
  <done>Settings, Data section and import flow render with Chakra components. tokens.css, every CSS Module and every global class are gone, and global.css holds only the @font-face rules and the first-paint background. All tests pass with selector/render-import changes only. npm run check, the android build and the PWA build succeed, fonts stay bundled and everything built is precached. The SUMMARY has the old-to-new mapping for 01-13/01-14.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| npm registry to build | Two new runtime packages and their transitive deps enter the shipped bundle (PWA and APK) |
| imported backup file to UI | Untrusted JSON content reaches the import summary lines (behaviour unchanged by this plan) |
| runtime CSS injection | Emotion inserts style tags at runtime from theme constants |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-QSKJ-01 | Tampering | npm install of @chakra-ui/react 3.38.0, @emotion/react 11.14.0 (+ @ark-ui/react, @emotion/*, @pandacss/is-valid-prop) | high | mitigate | Exact pins (no caret), package-lock.json committed, `npm ci` from the lockfile, legitimacy verified at plan time (registry repository URLs and maintainers, no install scripts in @chakra-ui/react) |
| T-QSKJ-02 | Information disclosure / Tampering | import summary and status lines in ImportFlow | low | accept | Imported data is still rendered only as React text children of Chakra Text. No unsafe HTML injection is introduced, and the parse/validate logic is untouched |
| T-QSKJ-03 | Tampering | Emotion runtime style injection | low | accept | Styles come only from static theme constants and style props, never from user or imported data. No CSP exists today, so none is weakened |
| T-QSKJ-04 | Denial of service | offline availability after the bundle grows | medium | mitigate | Task 1 and Task 3 verify every emitted JS/CSS/woff2 asset is listed in dist/sw.js (workbox 2 MiB per-file precache limit) and both fonts stay bundled |
| T-QSKJ-SC | Tampering | npm installs | high | mitigate | Package legitimacy gate satisfied inline (both packages [VERIFIED], user-named library). No [ASSUMED]/[SUS] packages, so no blocking human checkpoint is needed |
</threat_model>

<verification>
- `npm run check` (biome check + tsc --noEmit + vitest run) is green.
- `npm run build:android` and `npm run build` succeed. Every dist/assets JS/CSS/woff2 file is precached in dist/sw.js, and two woff2 fonts are emitted.
- Scope guard: `git diff --name-only "$(git merge-base HEAD main)" -- src/db src/domain src/platform src/app src/pwa src/ui/copy` prints nothing (domain, db, platform, app, PWA and copy layers untouched).
- No class-name props in non-test TSX, no old primitive class names under src, no CSS Modules, no tokens.css.
- Human check from Task 3 harvested for the end-of-task review.
</verification>

<success_criteria>
- The UI is fully on Chakra UI v3 with a dark-only system derived from specs/design tokens, approximating the prototype (pill buttons, 16px cards, lime accent, Space Grotesk titles, hairline nav).
- Behaviour, copy, routing and test intent are unchanged; test edits are limited to render helper imports and markup selectors, and the 48px intent moved to a theme-level assertion.
- Offline guarantees hold (bundled fonts, full precache), and the Android build still succeeds.
- Or, if the Task 1 STOP RULE fired: a SUMMARY that states exactly why Chakra does not work here, so the user can pick an alternative.
</success_criteria>

<output>
Create `.planning/quick/261204-skj-rewrite-the-ui-layer-with-chakra-ui-v3-d/261204-skj-SUMMARY.md` with `status: complete` in its frontmatter, including the old-to-new primitive mapping, the UpdatePrompt 48px test change, the main-chunk size before/after, and any deviations.
</output>
