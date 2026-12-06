---
phase: quick-261206-ogc
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/ui/theme/layout.ts
  - src/ui/components/AppColumn.tsx
  - src/main.tsx
  - src/ui/theme/system.ts
  - src/ui/theme/system.test.ts
  - src/ui/components/UpdatePrompt.tsx
  - e2e/desktop-layout.spec.ts
autonomous: true

must_haves:
  truths:
    - "In a 1280x800 desktop browser without touch, every screen (the boot frame, Train/Workouts/Stats with the bottom tab bar, and the full-screen routes such as Session and Settings) renders in one centered column at most 480px wide. The page background stays empty on both sides, and the bottom tab bar spans only that column."
    - "In a desktop browser, every bottom sheet (all Drawer.Root placement='bottom' sheets, e.g. the session label sheet and the full-height exercise search sheet) opens inside the same centered column, at most 480px wide. Only the dimmed backdrop covers the whole window."
    - "In a desktop browser, the service-worker update prompt card sits inside the column, above the tab bar."
    - "At a 390x844 touch viewport, and at any viewport up to 480px wide (phones in portrait, the Android app on the phone of record), nothing changes: the tab bar and the sheets start at x=0 and fill the whole viewport width."
    - "The change uses only Chakra style props and a theme slot-recipe override. global.css is unchanged and no CSS file is added. README screenshots (docs/screenshots, taken at 390px) are not regenerated."
  artifacts:
    - path: "src/ui/theme/layout.ts"
      provides: "appColumnMaxW, the single column width shared by the shell column, the sheet recipe and the update prompt"
      contains: "appColumnMaxW"
    - path: "src/ui/components/AppColumn.tsx"
      provides: "AppColumn, the centered phone-width column that wraps the whole app"
      contains: "appColumnMaxW"
    - path: "src/ui/theme/system.ts"
      provides: "Drawer slot-recipe override for placement bottom that limits the fixed positioner to the column"
      contains: "slotRecipes"
    - path: "e2e/desktop-layout.spec.ts"
      provides: "Geometry checks at desktop width (column centered, sheets inside the column) and at mobile width (full width, unchanged)"
      contains: "isMobile: false"
  key_links:
    - from: "src/main.tsx"
      to: "src/ui/components/AppColumn.tsx"
      via: "<AppColumn> wraps <BootGate><App /></BootGate> inside AppProvider"
      pattern: "<AppColumn>"
    - from: "src/ui/theme/system.ts"
      to: "src/ui/theme/layout.ts"
      via: "theme.slotRecipes.drawer.variants.placement.bottom.positioner.maxW = appColumnMaxW"
      pattern: "appColumnMaxW"
    - from: "src/ui/components/UpdatePrompt.tsx"
      to: "src/ui/theme/layout.ts"
      via: "maxW calc(appColumnMaxW - 40px) with mx auto on the fixed card"
      pattern: "appColumnMaxW"
---

<objective>
Desktop layout. On a desktop-width viewport the app keeps its phone shape: a vertical column at most 480px wide, centered, with empty background on the left and right. The bottom tab bar, every bottom sheet and the update prompt stay inside that column. Mobile and Android are unchanged.

Purpose: The PWA and the /training/demo/ instance are also opened in desktop browsers. Today every screen, the tab bar and every sheet stretch across the whole window.

Decisions made at the planner's discretion (no CONTEXT.md for quick items):
- Width-based trigger, as the item says ("desktop-width viewport"). The column is `maxW 480px` + `mx auto`, so any viewport up to 480 CSS px (every phone in portrait, the device of record) gets exactly today's layout. Viewports wider than 480px (desktop windows, and also tablets or a phone held in landscape) get the centered column. This is what keeps "Mobile/Android behavior unchanged" true for the phone in portrait. 480px is Chakra's own `sm` breakpoint.
- One app-level wrapper (`AppColumn` in src/main.tsx) instead of editing each screen. Screen roots are in normal flow (`h="100dvh"`/`minH="100dvh"` Flex/Stack, and BottomNav is a grid row inside TabLayout), so they all inherit the column width.
- Sheets are portalled to `<body>`, so the wrapper cannot reach them. All 12 `Drawer.Root` sheets use `placement="bottom"`, so one theme slot-recipe override in src/ui/theme/system.ts limits all of them, and no sheet file is touched. This also keeps this item off the bodyweight files that sibling item 261206-ogd edits. Dialogs (`placement="center"`, `maxW="sm"` = 384px) and anchored menus need no change.
- The backdrop stays full-window. Only the sheet panel is limited to the column.
- From the `md` breakpoint (768px) up, the column gets a 1px side edge in the `border` token colour, so the column reads as a phone frame against the same-coloured empty sides. Below `md` there is no edge.
- README screenshots are not regenerated. They are taken at 390px (playwright.screenshots.config.ts), where nothing changes, and the item says to update them only if the visible mobile UI changes.

Output: src/ui/theme/layout.ts, src/ui/components/AppColumn.tsx, the src/main.tsx wrap, the drawer recipe override plus its unit test, the UpdatePrompt limit, and e2e/desktop-layout.spec.ts.
</objective>

<execution_context>
@/Users/jop/Documents/Projects/jophj/training/.claude/gsd-core/workflows/execute-plan.md
@/Users/jop/Documents/Projects/jophj/training/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@/Users/jop/Documents/Projects/jophj/training/.planning/STATE.md
@/Users/jop/Documents/Projects/jophj/training/.claude/CLAUDE.md

# Shell and screens (read once; the column wraps these, they are not edited)
@/Users/jop/Documents/Projects/jophj/training/src/main.tsx
@/Users/jop/Documents/Projects/jophj/training/src/ui/components/TabLayout.tsx
@/Users/jop/Documents/Projects/jophj/training/src/ui/components/BottomNav.tsx
@/Users/jop/Documents/Projects/jophj/training/src/ui/theme/insets.ts
@/Users/jop/Documents/Projects/jophj/training/src/ui/theme/system.ts
@/Users/jop/Documents/Projects/jophj/training/src/ui/theme/system.test.ts
@/Users/jop/Documents/Projects/jophj/training/src/ui/components/UpdatePrompt.tsx

# Sheet shape (every sheet is Drawer.Root placement="bottom" size="full", Portal > Backdrop > Positioner > Content)
@/Users/jop/Documents/Projects/jophj/training/src/ui/session/ExerciseSearchSheet.tsx
@/Users/jop/Documents/Projects/jophj/training/node_modules/@chakra-ui/react/dist/esm/theme/recipes/drawer.js

# e2e patterns (copy imports, tap vs click, getByRole('dialog'), page.goto('./'))
@/Users/jop/Documents/Projects/jophj/training/e2e/session.spec.ts
@/Users/jop/Documents/Projects/jophj/training/playwright.config.ts

Interface facts the executor can rely on (verified by the planner at base 0b1e2a8):
- Chakra 3.38 drawer recipe: `base.positioner` = `{ display: flex, width: 100vw, height: 100dvh, position: fixed, insetInlineStart: 0, top: 0, ... }`, `variants.placement.bottom.positioner` = `{ justifyContent: 'stretch', alignItems: 'flex-end' }`, `variants.placement.bottom.content.maxW` = `'100%'`.
- `createSystem(defaultConfig, config)` deep-merges `theme.slotRecipes.drawer.variants.placement.bottom.positioner` into the default. A planner probe produced `{"justifyContent":"stretch","alignItems":"flex-end","maxW":"480px","insetInlineEnd":"0","mx":"auto"}` with `base.positioner.width` still `"100vw"`.
- `system.getSlotRecipe(key)` exists (same shape the existing test reads through `system.getRecipe('button')`).
- Chakra breakpoints: sm 480px, md 768px.
- Copy keys used by e2e: `shellCopy.nav.label` ('Main'), `sessionCopy.train.improviseName` ('Start session'), `sessionCopy.header.menu` ('Session menu'), `sessionCopy.header.addLabel` ('Add label'), `sessionCopy.card.add` ('Add exercise').
- Playwright project defaults: viewport 390x844, `isMobile: true`, `hasTouch: true`. The webServer runs `npm run build:pages && npm run preview` on `E2E_PORT` (base /training/).
</context>

<tasks>

<task type="tracer">
  <name>Task 1: End-to-end desktop column for the app shell (Train screen + bottom tab bar), proven at desktop and mobile width</name>
  <files>src/ui/theme/layout.ts, src/ui/components/AppColumn.tsx, src/main.tsx, e2e/desktop-layout.spec.ts</files>
  <precondition>The Playwright Chromium binary is installed (run `npm run e2e:install` if `npm run test:e2e` reports it missing) and port 4193 is free (`lsof -i :4193` prints nothing; if it is taken, use another free port in the same E2E_PORT position, never 4410).</precondition>
  <action>
Build one path through every layer this item touches: theme constant, then app-level wrapper, then a real browser at desktop and mobile width.

1. Create src/ui/theme/layout.ts, following the src/ui/theme/insets.ts pattern (doc comment plus exported string constants for Chakra style props). Export `appColumnMaxW = '480px'`. The doc comment says: this is the maximum width of the app column. Phones in portrait are at most 480 CSS px wide, so there the column equals the viewport and the layout is unchanged. Wider viewports (desktop windows, and also tablets or a phone in landscape) get a centered column of this width. 480px matches Chakra's `sm` breakpoint. The shell column, the bottom-sheet recipe and the update prompt all read this constant.

2. Create src/ui/components/AppColumn.tsx. Export `function AppColumn({ children }: { children: ReactNode })`. It renders a Chakra `Box` with `maxW={appColumnMaxW}`, `mx="auto"`, `minH="100dvh"`, `bg="bg"`, and the side edge from the `md` breakpoint up: `borderXWidth={{ base: '0', md: '1px' }}` with `borderColor="border"`. Chakra's preflight already sets border-style solid, the same way BottomNav's `borderTopWidth="1px"` works. Use Chakra style props only: no className, no CSS file, no `css` string. Give it no role or landmark, because screens own `main` and `nav`. Add a one-line doc comment: it wraps the whole app so every in-flow screen and the tab bar share one phone-width column; sheets are portalled and limited by the drawer recipe in system.ts.

3. In src/main.tsx, import `AppColumn` and wrap the normal render branch so the tree is `StrictMode > AppProvider > AppColumn > BootGate(onReady=onDatabaseReady) > App`. AppColumn must sit inside AppProvider so the `bg`/`border` tokens resolve. The BootGate booting and error frames are then also in the column. Leave the `__E2E_HARNESS__` WheelHarness branch exactly as it is: it already has its own 390px column, and the wheel e2e depends on it. Do not edit src/ui/App.tsx, TabLayout, BottomNav or any screen. Unit tests render `<App />` without the column, and that stays correct.

4. Create e2e/desktop-layout.spec.ts. Add a header comment: the desktop column (quick 261206-ogc) is checked by geometry at desktop width, and the unchanged mobile layout at the project's 390x844 touch viewport. Import `expect`, `test`, `type Page`, `type Locator` from '@playwright/test' and `shellCopy` from '../src/ui/copy/shell'. Add these helpers:
   - `viewportWidth(page)` returns `document.documentElement.clientWidth` via `page.evaluate`.
   - `expectInColumn(page, locator)` uses `expect.poll` on `locator.boundingBox()` and asserts: width at least 470 and at most 480; the box center within 2px of `viewportWidth / 2`; left gap (x) at least 300; right gap (viewport width minus x plus width) at least 300.
   - `expectFullWidth(page, locator)` uses `expect.poll` and asserts: x within 0.5 of 0, and width within 0.5 of `viewportWidth`.

   Add `test.describe('desktop', ...)` with `test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })`. In it, add the test "tab shell is a centered phone-width column": `page.goto('./')`. Take `page.getByRole('navigation', { name: shellCopy.nav.label })`, expect it visible, then `expectInColumn` on it. Also assert the Train `page.getByRole('main')` box lies horizontally within the nav box, within 1px. Use only `.click()` in this describe block, because `.tap()` needs touch.

   Add `test.describe('mobile', ...)` with no `test.use`, so it keeps the project's 390x844 touch defaults. Add the test "tab bar spans the full viewport, unchanged": `page.goto('./')`, then `expectFullWidth` on the same nav.
  </action>
  <verify>
    <automated>npm run typecheck && npm run lint && E2E_PORT=4193 npm run test:e2e -- e2e/desktop-layout.spec.ts</automated>
    <automated>test "$(grep -v '^\s*//' src/main.tsx | grep -c '<AppColumn>')" -ge 1 && test "$(grep -v '^\s*//' src/ui/components/AppColumn.tsx | grep -c 'appColumnMaxW')" -ge 1 # [HEAD=0 EXPECT>=1 @0b1e2a8] (main.tsx has no AppColumn at HEAD; AppColumn.tsx does not exist at HEAD)</automated>
  </verify>
  <done>At 1280x800 without touch, the bottom tab bar is 470-480px wide, centered within 2px, and has at least 300px of empty space on each side. The Train main area sits inside the same column. At the default 390x844 touch viewport the tab bar starts at x=0 and is 390px wide. The spec passes against the build:pages preview, and tsc and Biome are clean. The work is committed.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Bottom sheets and the update prompt stay inside the column (theme drawer override + e2e for sheets at both widths)</name>
  <files>src/ui/theme/system.ts, src/ui/theme/system.test.ts, src/ui/components/UpdatePrompt.tsx, e2e/desktop-layout.spec.ts</files>
  <behavior>
    - Unit (src/ui/theme/system.test.ts, new `it`): `system.getSlotRecipe('drawer')`, read through a narrow cast the way the button test does. Its `variants.placement.bottom.positioner` has `maxW === appColumnMaxW` (imported from './layout'), `insetInlineEnd === '0'` and `mx === 'auto'`. Chakra's defaults are kept: the same positioner still has `justifyContent === 'stretch'` and `alignItems === 'flex-end'`, `base.positioner.width === '100vw'`, and `variants.placement.end.positioner.maxW` is undefined (only bottom sheets are limited). This test fails before the override exists.
    - e2e desktop (new test in the existing 'desktop' describe, "session sheets open inside the column"): click `sessionCopy.train.improviseName`. Expect the URL to match `/#\/session$/`. `expectInColumn` on `page.getByRole('main')`. Click the `sessionCopy.header.menu` button, then the `sessionCopy.header.addLabel` menuitem. Expect `page.getByRole('dialog')` visible, then `expectInColumn` on it (label sheet, auto height). Press Escape and expect the dialog count to be 0. Click the `sessionCopy.card.add` button and run `expectInColumn` on the dialog (the full-height exercise search sheet).
    - e2e mobile (new test in the existing 'mobile' describe, "sheets span the full viewport, unchanged"): tap `sessionCopy.train.improviseName`, tap `sessionCopy.card.add`, then `expectFullWidth` on `page.getByRole('dialog')`.
  </behavior>
  <action>
Write the unit test and the two e2e tests from the behavior block first. Run `npx vitest run src/ui/theme/system.test.ts` and see the new case fail. Then implement:

1. src/ui/theme/system.ts: import `appColumnMaxW` from './layout'. Inside `theme`, next to `recipes`, add `slotRecipes: { drawer: { variants: { placement: { bottom: { positioner: { maxW: appColumnMaxW, insetInlineEnd: '0', mx: 'auto' } } } } } }`. Add a comment above it covering these points:
   - Every sheet in the app is a Drawer with placement bottom, portalled to body. One override limits all of them to the app column, with no edit to any sheet file.
   - Chakra's positioner is fixed with left 0 and width 100vw. Adding right 0, the max width and auto margins centers it at the column width.
   - At viewports up to 480px the max width does not bind and the margins resolve to 0, so phones are unchanged.
   - The content keeps width 100% of the positioner. The backdrop is deliberately left full-window.
   - Center-placement dialogs (maxW sm) need nothing.

   Override only `placement.bottom`. Do not touch `size.full`, `base` or other placements. Keep everything else in system.ts as it is.

2. src/ui/components/UpdatePrompt.tsx: on the fixed `Card.Root` keep `left="5"`, `right="5"`, `bottom="104px"`, `zIndex="docked"`, and add `mx="auto"` and `maxW={`calc(${appColumnMaxW} - 40px)`}` (import `appColumnMaxW` from '../theme/layout'). Add a one-line comment: with an auto width the max width only binds above 480px viewports, and then the auto margins center the card on the column's 20px gutters, so phones are unchanged. Do not change copy or behaviour. The existing src/ui/components/UpdatePrompt.test.tsx must pass unmodified.

3. Add the e2e tests from the behavior block to e2e/desktop-layout.spec.ts and import `sessionCopy` from '../src/ui/copy/session'. Each describe gets a fresh browser context, so each starts from an empty database. In the desktop block use `.click()`, and in the mobile block use `.tap()`, like e2e/session.spec.ts.

4. README screenshots: do not run `npm run screenshots` and do not touch docs/screenshots or README.md. The screenshots are taken at 390px, where the mobile e2e assertions prove nothing changed. The item says to update them only if the visible mobile UI changes. Record this in the SUMMARY.

Use no hand-written CSS anywhere: Chakra style props and the theme recipe only (project CLAUDE.md). src/ui/theme/global.css stays byte-identical.
  </action>
  <verify>
    <automated>npx vitest run src/ui/theme/system.test.ts src/ui/components/UpdatePrompt.test.tsx && npm run check</automated>
    <automated>E2E_PORT=4193 npm run test:e2e -- e2e/desktop-layout.spec.ts e2e/session.spec.ts</automated>
    <automated>test "$(grep -v '^\s*//' src/ui/theme/system.ts | grep -c 'appColumnMaxW')" -ge 1 && test "$(grep -v '^\s*//' src/ui/components/UpdatePrompt.tsx | grep -c 'appColumnMaxW')" -ge 1 && test "$(grep -c "getSlotRecipe('drawer')" src/ui/theme/system.test.ts)" -ge 1 # [HEAD=0 EXPECT>=1 @0b1e2a8] (all three counts)</automated>
    <automated>OWN="$(git log --format= --name-only --grep=261206-ogc)" && DIRTY="$(git status --porcelain --untracked-files=all)" && test "$(printf '%s\n%s\n' "$OWN" "$DIRTY" | grep -cE 'src/.*\.css$|docs/screenshots/|(^| )README\.md$')" -eq 0 # [HEAD=0 EXPECT==0 @0b1e2a8 GUARD MUTATION: this item's commits or working tree touching global.css or any .css under src, docs/screenshots, or the root README.md]</automated>
    <human-check>Run `npm run dev` and open http://127.0.0.1:5180/training/ in a desktop browser window about 1440px wide. Check these: Train, Workouts and Stats show one centered phone-width column with a thin edge and empty dark space on both sides; the tab bar ends at the column edges; start a session, open Log set, Add label and Add exercise, and each sheet slides up inside the column while the backdrop dims the whole window; narrow the window below 480px and the layout fills the width as before. On the phone (or Chrome DevTools at 390x844 with touch) everything looks and behaves as before.</human-check>
  </verify>
  <done>The drawer recipe override is in place and unit-tested, with Chakra defaults kept. At desktop width the label sheet and the full-height exercise search sheet are 470-480px wide and centered, and the session main area is in the column. At 390x844 the search sheet is full width from x=0. e2e/session.spec.ts (mobile sheet flows) still passes. The update prompt is limited to the column on desktop and unchanged on phones. `npm run check` is green. global.css, docs/screenshots and README.md are untouched. The work is committed.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| none new | Layout-only change. No data, storage, import/export, network or permission path is touched. The relevant risk is usability on the phone of record (mid-workout logging must not regress). |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-ogc-01 | Denial of service | AppColumn wrapper and the drawer positioner override (phone layout) | medium | mitigate | Width-only constraint `maxW 480px` + `mx auto`: it never binds at phone-portrait widths, so the phone layout is identical. The e2e mobile tests assert the tab bar and the exercise search sheet start at x=0 and fill the 390px viewport, and e2e/session.spec.ts (full mobile logging flow through sheets) is re-run. |
| T-ogc-02 | Tampering | src/ui/theme/system.ts drawer slot recipe (Chakra defaults) | low | mitigate | The override touches only `variants.placement.bottom.positioner`. A unit test asserts the merged recipe keeps `justifyContent: stretch`, `alignItems: flex-end`, `base.positioner.width: 100vw`, and leaves `placement.end` unlimited. |
| T-ogc-SC | Tampering | npm/pip/cargo installs | low | accept | This plan installs no package. `npm run e2e:install` (only if the browser is missing) downloads the browser binary for the already-pinned @playwright/test 1.65.2. |
</threat_model>

<verification>
- `npm run check` (Biome, tsc, all unit tests) passes.
- `E2E_PORT=4193 npm run test:e2e -- e2e/desktop-layout.spec.ts e2e/session.spec.ts` passes (desktop column and sheets in the column; mobile full width; existing mobile session flow unaffected).
- `git diff --stat 0b1e2a8` lists only paths in files_modified (plus this item's SUMMARY). There is no change to global.css, docs/screenshots, README.md, any screen file or any sheet file.
- No push, tag, release or deploy.
</verification>

<success_criteria>
- In a desktop browser the app is one centered column at most 480px wide with empty space on both sides; the tab bar, the bottom sheets and the update prompt are inside it.
- At phone widths (390x844 e2e, any viewport up to 480px) the layout is unchanged.
- Chakra style props and the theme recipe only; README screenshots not regenerated.
</success_criteria>

<output>
Create `/Users/jop/Documents/Projects/jophj/training/.planning/quick/261206-ogc-desktop-layout-when-the-app-is-opened-on/261206-ogc-SUMMARY.md` when done. Record the width-based trigger: viewports wider than 480px, including tablets and a phone in landscape, also get the column. Also record why the README screenshots were not regenerated.
</output>
