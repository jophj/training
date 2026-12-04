# Stack Research

**Domain:** Personal, local-first, offline-capable, mobile-first weight-training logger. One web codebase, shipped as an installable PWA and as a sideloaded Android app.
**Researched:** 2026-12-04
**Confidence:** HIGH for versions and core choices (verified against the npm registry, GitHub and official docs on 2026-12-04). MEDIUM for Android storage durability behavior and the library fit of niche pieces (picker, search ranking).

---

## 0. Jellybeam: what it actually uses (verified from the repo)

> **Headline: Jellybeam is NOT a web app wrapped for Android. There is no Capacitor, no TWA/Bubblewrap, no Tauri, no WebView, no PWA, no `package.json`, no web framework.** The PROJECT.md premise ("copy its native-packaging approach", "one web codebase wrapped") cannot be satisfied literally. Jellybeam is a fully native Android TV app. Only its release and packaging hygiene is reusable.

Source: https://github.com/packetinspector/jellybeam (inspected via `gh api`: repo description, full git tree of 964 files, `README.md`, `app/build.gradle.kts`, `gradle/libs.versions.toml`, `gradle/wrapper/gradle-wrapper.properties`, `app/src/main/AndroidManifest.xml`, `core/rust-toolchain.toml`, `docs/06-build-container.md`, `docs/26-app-updates.md`, releases list, `.github/` contents). Confidence: **HIGH** (read from the repo itself).

| Aspect | Exact finding |
|--------|---------------|
| What it is | "Native Android TV client for Jellyfin. Kotlin/Compose over a Rust core, Direct Play first." GPL-3.0. Target is Android TV (leanback, D-pad focus), minSdk 23. |
| Languages (GitHub) | Kotlin 6.3 MB, Rust 4.6 MB, Python 154 KB (tooling scripts), Shell, GLSL, Dockerfile. No TypeScript/HTML. The "JavaScript 10 KB" in the language stats is incidental; no `.js`, `.ts`, `.html`, `package.json`, `capacitor.config.*`, `twa-manifest.json` or `manifest.webmanifest` exists in the tree. |
| UI | Jetpack Compose (compose-ui 1.11.4), Kotlin 2.4.20, no navigation library (plain Compose state navigation), ViewModel/StateFlow. |
| Core | Rust workspace (`core/`: jellyfin-api, jellyfin-core, media-cache, playback-policy, seerr-api, ass-render, app-updates, ffi), Rust 1.98.1 pinned in `core/rust-toolchain.toml`, targets `aarch64/x86_64/armv7` Android, bridged to Kotlin via **UniFFI** (generated bindings, JNA 5.14.0) and `cargo-ndk`. Local data is a **SQLite mirror** owned by Rust. |
| Build tooling | AGP 8.13.2, Gradle 9.2.1 wrapper, compileSdk/targetSdk 36, NDK 28.2.13676358, JDK 21, `build-tools;35.0.0`. R8 (`isMinifyEnabled` + `isShrinkResources`), embedded Baseline Profile. |
| Build environment | A **Docker build container** (`Dockerfile`, `Dockerfile.arm64`, `docker-compose.yml`) driven by `build.sh` (`image`, `core`, `test`, `check`, `build`, `release`, `install`, `shell`). |
| CI | **None.** `.github/` has only issue templates and a PR template. No `workflows/`. Builds and releases are produced locally. |
| Signing | Gitignored `keystore.properties` at repo root (storeFile, storePassword, keyAlias, keyPassword); falls back to the debug keystore when absent. Version comes from Gradle properties (`jellybeam.updateVersionName`, `jellybeam.updateVersionCode`) with defaults in the script. |
| Distribution | **No Play Store.** Sideloaded APK published as GitHub Release assets (`jellybeam-tv-0.1.27.apk` plus Baseline Profile `.dm` files and `jellybeam-tv-update.json`). Installed through the "Downloader" app code or `adb install`. |
| Updates | In-app updater (spec `docs/26`): queries the GitHub Releases API, requires immutable non-draft release, pins asset id/size/SHA-256, verifies APK signature with `apksig`, then hands off to Android's install confirmation (`REQUEST_INSTALL_PACKAGES`). |
| Manifest choices | `allowBackup="false"` (it has no user data worth backing up; we do, so do NOT copy this), no telemetry/crash SDK. |

### What this means for our project

1. **Do not try to replicate "the technology".** Kotlin/Compose + Rust would be a second app, which PROJECT.md explicitly puts out of scope ("A separate native Kotlin/Compose app").
2. **Recommended replacement for "web codebase wrapped as native Android": Capacitor 9** (Section 2). It is the standard way to ship one web codebase as an Android APK with bundled assets, native APIs and a signed release pipeline.
3. **Copy these Jellybeam practices (they are transferable and good):**
   - Sideloaded, self-signed APK distributed via **GitHub Releases** (no Play Store needed for a personal app).
   - **Gitignored `keystore.properties`** signing config; release builds signed with a real key, debug otherwise. Keep the keystore itself in 1Password, never in the repo.
   - **`versionName` / `versionCode` injected from Gradle properties** so a script (or CI) stamps releases.
   - **R8 minify + resource shrinking** on release (Capacitor 9 turns R8 on by default anyway).
   - A single **`build.sh`/npm-script entry point** (`check`, `build`, `release`) as the one way to produce artifacts. A Docker build image is optional; for a web+Capacitor project a plain local toolchain plus a GitHub Actions workflow is simpler.
   - No analytics/telemetry; no network permission beyond what is needed (this app needs none at runtime).
   - Optional later: an in-app "check for update" against GitHub Releases (Jellybeam's `docs/26` is a good design reference). Defer; not v1.
4. **Raise this with the user before roadmap lock.** The one-line summary for them: "Jellybeam is native Kotlin/Rust, not a web wrapper. We will use Capacitor for the same outcome (signed sideloaded APK from GitHub Releases) from one web codebase."

---

## 1. Recommended Stack

### Core Technologies

| Technology | Version (verified 2026-12-04) | Purpose | Why Recommended | Confidence |
|------------|-------------------------------|---------|-----------------|------------|
| **TypeScript** | 7.0.2 (latest) | Language, type checking via `tsc --noEmit` | Stable 7.x (native compiler) is `latest`. Vite/Vitest transpile with their own toolchain, so TS only type-checks. Caveat: `typescript-eslint` 8.74 declares `typescript <6.1.0`, so do NOT use typescript-eslint; use Biome for lint/format (below). If any tool chokes on TS 7, pin the last 5.x/6.x line for type-checking only. | MEDIUM-HIGH |
| **React** + **react-dom** | 19.3.1 | UI | Largest ecosystem, best hook support for Dexie live queries (`dexie-react-hooks`), and the hand-rolled wheel/chart components are plain components. Prototype is static HTML with inline SVG, so any framework works; React is the lowest-risk choice for AI-assisted development and long-term maintenance. | HIGH |
| **Vite** | 8.4.1 | Dev server + bundler | Current `latest`. Node `^20.19 \|\| >=22.12`. First-class support from vite-plugin-pwa 2.0, Vitest 5, `@vitejs/plugin-react` 6. | HIGH |
| **@vitejs/plugin-react** | 6.3.1 | JSX/Fast Refresh | Requires `vite ^8`. (The `-swc` variant is also current at 4.3.3; no reason to use it.) | HIGH |
| **Chakra UI** (`@chakra-ui/react`) + **@emotion/react** | 3.38.0 / 11.14.0 | Component library and styling system | User decision 2026-12-04: the UI is built with Chakra UI v3 components. One dark-only system (`src/ui/theme/system.ts`, `createSystem(defaultConfig, …)`) carries the design tokens from `specs/design/README.md` (bg `#0E0F11`, surface `#17191C`, border `#2A2D32`, lime `accent` palette `#C6F432`/hover `#E3FF8A`/ink `#0E0F11`, Space Grotesk headings/numbers, Inter body, 16px card radius, pill buttons, 48px tap targets via Button size `xl`). Use Chakra components and style props, not hand-written CSS classes or CSS modules; approximate the prototype, pixel fidelity is not required. Wrap trees in the app provider (tests use the shared render helper). `class="dark"` on `<html>`, no color-mode toggle. Fonts stay self-hosted. Docs: https://chakra-ui.com/llms.txt. | HIGH |
| **Dexie** | 4.4.7 (Apache-2.0) | IndexedDB wrapper + reactive queries | See Section 3. `liveQuery()` re-runs queries when affected key ranges change, including across tabs/workers; typed schema + versioned migrations. | HIGH |
| **dexie-react-hooks** | 4.4.0 | `useLiveQuery()` | Idiomatic live UI. Returns `undefined` on first render (handle loading state). | HIGH |
| **vite-plugin-pwa** | 2.0.0 | Manifest + Workbox service worker | v2.0.0 (2026-10-03) peer-supports `vite ^8` and `workbox ^7.4.1`; node `>=20.19`. | HIGH |
| **workbox-window** | 7.4.1 | SW registration/update events | Peer of vite-plugin-pwa 2.0. | HIGH |
| **Capacitor** (`@capacitor/core`, `/cli`, `/android`) | 9.0.0 (GA 2026-11-30, `latest` tag) | Android wrapper | See Section 2. Requires Node >=24, Android Studio 2026.1.4+, AGP 9.4.1, Gradle 9.8.2, minSdk 26, compileSdk/targetSdk 37. Local Node is v24.21.0. **Fallback:** `@capacitor/*@8` (8.6.3 is the `latest-8` tag) if a Capacitor 9 regression blocks the first APK. | HIGH (versions) / MEDIUM (maturity: 4 days old) |

### Database

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| **IndexedDB via Dexie 4.4.7** | 4.4.7 | Single source of truth on web AND Android WebView | One storage engine for both targets, no native plugin, no WASM, no cross-origin-isolation headers, built-in reactive queries. Data volume is tiny (years of training is tens of thousands of set rows), so SQL is unnecessary. | HIGH |
| `navigator.storage.persist()` | Web API | Request non-evictable storage | Call at first launch and on every start until it returns `true`. Chromium auto-approves/denies based on site engagement (no prompt). Treat as best-effort; the real durability story is Export/Import (below). | MEDIUM |
| JSON export/import (own versioned schema) | n/a | Real backup | PROJECT.md already requires it. Validate imports with Zod. On Android use Share sheet / Filesystem to write the file out of the app sandbox. | HIGH |
| `fake-indexeddb` | 6.2.8 | Tests | Lets Vitest exercise Dexie schema, migrations and stats queries in Node. | HIGH |

### Infrastructure

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| **Node.js** | 24.x LTS (local is 24.21.0) | Toolchain | Capacitor CLI 9 `engines.node >=24`. Vitest 5 needs `^22.12 \|\| ^24 \|\| >=26`. | HIGH |
| **JDK** | 21 (Android Studio's bundled JBR is fine) | Gradle/AGP | Jellybeam also builds on JDK 21. Capacitor 9 docs do not state a JDK; AGP 9 needs 17+. | MEDIUM |
| **Android Studio** | 2026.1.4+ | SDK manager, emulator, signing wizard | Required by Capacitor 9 docs. | HIGH |
| **Static HTTPS host** (Cloudflare Pages or GitHub Pages) | n/a | Serve the PWA | Any static host works; the app has no backend. Use hash routing so no SPA-fallback config is needed (see below). | MEDIUM |
| **GitHub Releases** | n/a | Distribute signed APK | Same channel Jellybeam uses. | HIGH |
| **GitHub Actions** (optional, phase after first APK) | `actions/setup-node` (24), `actions/setup-java` (21) | Reproducible APK build | Jellybeam has none (local Docker only); a CI workflow is an easy improvement but not needed for v1. | MEDIUM |

### Supporting Libraries

| Library | Version | Purpose | When to Use | Confidence |
|---------|---------|---------|-------------|------------|
| **MiniSearch** | 7.2.0 (MIT) | Offline fuzzy/prefix exercise search | Section 6. | MEDIUM-HIGH |
| **wouter** | 3.13.0 | Router (use `useHashLocation`) | 3 tabs + a few screens. ~2 KB, no data-router baggage. Hash routing avoids server fallback config on the PWA host and works identically inside Capacitor. | MEDIUM |
| **Zod** | 4.6.7 | Validate imported backup JSON and Dexie migration inputs | Import is the one place untrusted data enters. | HIGH |
| **@fontsource-variable/space-grotesk** | 5.3.0 | Self-hosted heading/number font | Prototype uses Space Grotesk. MUST be bundled (no Google Fonts CDN) or the app loses its font offline. | HIGH |
| **@fontsource-variable/inter** | 5.3.0 | Self-hosted body font | Same reason. Enable `font-variant-numeric: tabular-nums`. | HIGH |
| **date-fns** | 4.4.0 | Week boundaries, ranges (4w/12w/6m/1y), calendar grid | Only if hand-rolling gets noisy. Store `startedAt` as epoch ms plus a local `dayKey` ("2026-12-04") per session so attendance/week queries are index lookups, not timezone math. | MEDIUM |
| **@capacitor/haptics** | 9.0.0 | Wheel tick, set-logged feedback | Native only; on web fall back to `navigator.vibrate()`. | HIGH |
| **@capacitor/local-notifications** | 9.0.0 | Rest-timer completion when the app is backgrounded / screen locked | WebView timers are throttled when backgrounded; schedule a native notification at `endsAt` when a set is logged. Optional for v1 (in-app timer first). | MEDIUM |
| **@capacitor/share** | 9.0.2 | Export backup file to Drive/Files | Pair with `@capacitor/filesystem` 9.0.0 to write the JSON first. | HIGH |
| **@capacitor/filesystem** | 9.0.0 | Write export file | Needed for native export. | HIGH |
| **@capawesome/capacitor-file-picker** | 8.1.1 (peer `core >=8`) | Pick import file natively | A plain `<input type="file">` also works in WebView; add this only if it misbehaves. | LOW-MEDIUM |
| **@capacitor-community/keep-awake** | 8.0.1 (peer `core >=8`) | Keep screen on during an active workout | Optional; on web use the Screen Wake Lock API. | MEDIUM |
| **@capacitor/app** | 9.0.2 | Android back-button handling, resume events | Needed so the hardware back button navigates screens instead of exiting mid-workout. | HIGH |
| **@capacitor/status-bar**, **@capacitor/splash-screen** | 9.0.2 / 9.0.2 | Dark status bar, splash | Match #0E0F11 background. Note Capacitor 9 changed System Bars `insetsHandling` default to `'native'` and splash fade to 0 ms. | MEDIUM-HIGH |
| **@capacitor/assets** | 4.0.0 | Generate Android icons/splash from one source image | Dev tool. | MEDIUM |
| **@vite-pwa/assets-generator** | 2.0.0 | Generate PWA icon set (192/512/maskable) | Dev tool; peer-supported by vite-plugin-pwa 2.0. | MEDIUM-HIGH |

### Development Tools

| Tool | Version | Purpose | Notes |
|------|---------|---------|-------|
| **Vitest** | 5.1.2 | Unit tests (stats math, e1RM, volume, search ranking, Dexie queries) | Peers `vite ^6.4 \|\| ^7 \|\| ^8`. Use `fake-indexeddb` for DB tests. Use `happy-dom` 21.0.4 (or jsdom 31.0.1) for component tests that do not need layout. |
| **@vitest/browser-playwright** | 5.1.2 | Component tests in a real browser | Needed for the wheel picker: jsdom/happy-dom have no layout, so scroll-snap math cannot be tested there. |
| **Playwright** (`@playwright/test`) | 1.65.2 | E2E: log a workout offline, reload, verify persistence; install/offline checks | Use `context.setOffline(true)` after first load; run against `vite preview` (the SW is only active in a production build). Use a mobile viewport (390x844) + `hasTouch`. |
| **@testing-library/react** 16.3.3, **@testing-library/user-event** 14.6.14, **@testing-library/jest-dom** 8.0.0 | as listed | Component tests | Standard. |
| **Biome** | 2.6.10 | Lint + format (single tool) | Chosen over ESLint because `typescript-eslint` does not yet allow TS 7. |
| **@capacitor/assets** / **bubblewrap** | n/a | See above | Not using Bubblewrap (see Alternatives). |

## Installation

```bash
# Scaffold (Vite 8 + React + TS)
npm create vite@latest training -- --template react-ts   # then bump to the versions below

# Core
npm install react@19.3.1 react-dom@19.3.1 dexie@4.4.7 dexie-react-hooks@4.4.0 \
  wouter@3.13.0 minisearch@7.2.0 zod@4.6.7 workbox-window@7.4.1 \
  @fontsource-variable/space-grotesk @fontsource-variable/inter

# Capacitor (Android only; do NOT add @capacitor/ios)
npm install @capacitor/core@9 @capacitor/android@9 @capacitor/app @capacitor/haptics \
  @capacitor/share @capacitor/filesystem @capacitor/status-bar @capacitor/splash-screen
npm install -D @capacitor/cli@9 @capacitor/assets
# Optional, add when the feature lands
npm install @capacitor/local-notifications @capacitor-community/keep-awake

# Dev
npm install -D vite@8 @vitejs/plugin-react@6 typescript@7 vite-plugin-pwa@2 \
  @vite-pwa/assets-generator@2 vitest@5 @vitest/browser-playwright@5 happy-dom \
  @playwright/test fake-indexeddb @testing-library/react @testing-library/user-event \
  @testing-library/jest-dom @types/react @types/react-dom @biomejs/biome

# One-time Android project
npx cap add android
```

---

## 2. Android packaging: Capacitor 9 (replacing the Jellybeam reference)

**Recommendation: Capacitor 9, Android only, assets bundled inside the APK, sideloaded from GitHub Releases.** Confidence: HIGH that this is the right tool; MEDIUM on 9.0.0 maturity.

Why Capacitor and not the alternatives:
- Assets ship **inside the APK** (served from the app's own origin), so offline works from the first launch with no hosting dependency and no service worker reliance.
- Real native bridge for the things a gym app actually needs: haptics, background-safe rest-timer notification, file export/share, keep-awake, back button.
- Standard Gradle project in `android/`, so the Jellybeam-style signing/versioning/R8 practices apply directly.
- The same `dist/` feeds both the PWA and the APK.

Capacitor 9 facts (official migration guide, fetched 2026-12-04): Node >= 24, Android Studio 2026.1.4+, AGP 9.4.1, Gradle 9.8.2, **minSdk 26** (Android 8+), compileSdk/targetSdk 37, R8 on by default for release, edge-to-edge enabled in `MainActivity`, System Bars `insetsHandling` now defaults to `'native'` (set `'css'` if you want `--safe-area-inset-*` variables injected), splash `launchFadeOutDuration` default 0.

Config to commit (`capacitor.config.ts`):
```ts
const config: CapacitorConfig = {
  appId: 'dev.<you>.training',          // permanent: it is the install identity
  appName: 'Training',
  webDir: 'dist',
  server: { androidScheme: 'https' },   // PIN THIS. Never change it after first install (changes the origin, orphans IndexedDB)
  backgroundColor: '#0E0F11',
};
```

Replicate Jellybeam's release flow:
1. `npm run build:android` = `vite build --mode capacitor` (SW disabled) then `npx cap sync android`.
2. `android/keystore.properties` (gitignored) holds signing values; the keystore file lives in 1Password. Wire `signingConfigs.release` to it with debug fallback, exactly as Jellybeam's `app/build.gradle.kts` does.
3. `versionName` / `versionCode` passed as Gradle properties (`-Ptraining.versionName=... -Ptraining.versionCode=...`) from a script that reads `package.json`.
4. `./gradlew assembleRelease` (R8 + shrink), upload APK to a GitHub Release (`gh release create`), install with `adb install` or the browser download.
5. Optional later: GitHub Actions workflow doing steps 1-4 with the keystore as an encrypted secret; optional in-app update check modeled on Jellybeam `docs/26-app-updates.md`.

Rules that prevent data loss (see PITFALLS.md):
- **Two separate data silos.** The installed PWA (Chrome origin) and the Capacitor app (`https://localhost` inside the app WebView) do not share IndexedDB. Export/Import is the bridge. Decide which one is "the" device copy.
- **Keep `android:allowBackup="true"`** (Capacitor template default). Jellybeam sets it to `false` because it holds no user data; we do hold user data, and Auto Backup may restore the WebView data dir on a new phone (best-effort, unverified for IndexedDB; **LOW confidence**, verify on a device in the packaging phase). Do not rely on it; keep manual export.
- Do not register the service worker inside Capacitor (`Capacitor.isNativePlatform()` guard or a build-mode flag). It adds nothing and can cause stale-asset confusion.

---

## 3. Local storage: Dexie (IndexedDB), not SQLite

**Recommendation: Dexie 4.4.7 + `dexie-react-hooks`.** Confidence: HIGH.

| Option | Verdict | Reason |
|--------|---------|--------|
| **Dexie (IndexedDB)** | **Use** | Same engine in browser, installed PWA and Android WebView. `liveQuery` gives reactive UI with zero glue and works across tabs/windows/workers. Declarative schema + `version().stores().upgrade()` migrations. Plenty fast for this volume. TypeScript tables via `EntityTable`. |
| `@sqlite.org/sqlite-wasm` 3.54.1 (OPFS) | Avoid | Official SQLite WASM is excellent, but the fastest OPFS VFS needs SharedArrayBuffer, i.e. COOP/COEP headers. A Capacitor WebView has no HTTP server to set them, and the PWA host would need them too. The `opfs-sahpool` variant avoids that but is single-connection and still needs a worker plus your own reactivity layer. All cost, no benefit at this scale. (Header requirement from general SQLite WASM docs: MEDIUM confidence.) |
| `wa-sqlite` 1.0.0 | Avoid | Last npm publish 2024-01. |
| `@capacitor-community/sqlite` 8.1.1 | Avoid | Native SQLite on Android, but the web side needs a separate `jeep-sqlite` WASM implementation, so two backends and two behaviors; no built-in reactive queries; peer is `core >=8` (not yet re-released for 9). Splits PWA vs Android data layer, which violates "one codebase". |
| `@electric-sql/pglite` 0.6.1 | Avoid | Postgres in WASM; large payload; unnecessary for one local user. |
| `idb` 8.0.4 | Avoid | Thin wrapper; no live queries. |

Schema sketch (informs the roadmap, not final): `exercises` (id, name, equipment, primaryMuscle, isCustom, aliases), `workouts` (templates: id, name, exerciseIds ordered), `sessions` (id, label, startedAt, endedAt, dayKey, templateId?, bodyweightKg?), `sets` (id, sessionId, exerciseId, order, kg, reps, rir, loggedAt, isWarmup?), `settings` (key/value: weekly target, bodyweight). Index `sets` on `[exerciseId+loggedAt]` and `sessionId`; index `sessions` on `dayKey` and `[label+startedAt]`. Stats (weekly volume, e1RM, hard sets, attendance) are computed in JS from indexed range reads and memoised via `useLiveQuery`; no pre-aggregation tables.

Durability plan:
1. Call `navigator.storage.persist()` on every startup until `true`; log the result in a Settings > Storage row ("Persistent: yes/no", `navigator.storage.estimate()` usage). Chromium decides on engagement, no prompt (MDN, MEDIUM-HIGH). Safari (if ever used on iOS) deletes script-writable data after 7 days without interaction unless installed to the Home Screen; irrelevant for the Android target, relevant if the PWA is used on iPhone.
2. Persist the in-progress workout (active session + unsaved wheel values) to Dexie on every set so a process kill or tab discard restores it.
3. Export/Import JSON (versioned, Zod-validated) is the only backup that is guaranteed. Nudge export from Settings with plain, factual text ("Last export: 12 days ago"), not motivational copy.
4. Never change Capacitor `androidScheme` or the PWA origin after real data exists.

---

## 4. Rotating wheel selectors (kg / reps / RIR)

**Recommendation: build a small custom component (~100-150 LOC) on CSS scroll-snap.** Confidence: MEDIUM-HIGH.

Why custom: exactly three wheels with fixed, tiny domains (kg step 2.5 up to ~500, reps 0-50, RIR 0-5 in 0.5 steps = 11 items), one hand, large targets, lime-accent hand styling from the prototype, prefilled from last time. Libraries add JS physics or opinionated markup you then override.

Implementation spec:
- Scroll container `overflow-y: auto; scroll-snap-type: y mandatory; overscroll-behavior: contain; touch-action: pan-y; scrollbar-width: none`, items fixed height (e.g. 44-48 px) with `scroll-snap-align: center; scroll-snap-stop: always`, top/bottom padding of `(containerH - itemH)/2`. Selection band and fade masks via pseudo-elements/`mask-image`. Native momentum and snapping come free; no JS physics.
- Value = `Math.round(scrollTop / itemH)`. Commit on **`scrollend`** (Baseline 2025: Chrome/Android 114, Firefox 109, Safari 26.2) with a ~100 ms debounced `scroll` fallback for older WebViews; guard with `'onscrollend' in window`. Android WebView support is inferred from Chromium, not confirmed (MEDIUM).
- Set initial position imperatively (`el.scrollTo({ top, behavior: 'instant' })`) from the prefilled value. Keep the wheel **uncontrolled while the user is scrolling**; only sync from props when idle, otherwise re-render fights the gesture.
- Haptic tick when the centered index changes: `navigator.vibrate(5)` on web, `Haptics.selectionChanged()` on Capacitor (`selectionStart` / `selectionChanged` / `selectionEnd`).
- Accessibility: `role="spinbutton"` with `aria-valuenow/min/max/valuetext` per wheel, arrow-key stepping, and tap on the centered value to type a number (for big jumps like 60 to 140 kg).
- Test in a real browser (Vitest browser mode with Playwright or Playwright e2e); happy-dom/jsdom cannot test snap geometry.

Libraries considered:
| Library | Version | Verdict |
|---------|---------|---------|
| `@ncdai/react-wheel-picker` | 1.2.3 (MIT, updated 2026-08-23, React 16-19) | Best off-the-shelf fallback if custom proves fiddly. Unstyled iOS-style, inertia, mouse drag. Could not read its docs (npm page blocked), so snapping mechanism and a11y are UNVERIFIED. |
| `react-mobile-picker` | 1.2.0 (MIT, 2025-08) | Works, older, multi-column. Fallback #2. |
| `react-ios-wheel-picker` | 2.0.0 | Tiny, low adoption. Skip. |
| Motion / react-spring / embla | n/a | Overkill for a snap list. Skip. |

---

## 5. Charts: hand-rolled SVG, no chart library

**Recommendation: write 4 small SVG components; add zero charting dependencies.** Confidence: HIGH.

Needed: weekly volume bars (with average line), sparklines, e1RM line trend, 12-week calendar heatmap. The prototype's charts are inline SVG and the look is fully custom (lime on dark, tabular numerals), so a library would be restyled away anyway. Each component is 30-80 LOC: compute min/max, map to a `viewBox`, render `<rect>`/`<polyline>`/`<path>`. Memoise on data. `d3-scale` 4.0.3 / `d3-shape` 3.2.1 are acceptable optional helpers for scales and smoothed line paths if desired; they are tree-shakeable and tiny, but not required.

| Library | Verdict |
|---------|---------|
| Recharts / Chart.js / Nivo / Victory | Avoid: 50-200+ KB for four simple shapes, theming fights, canvas text rendering varies. |
| uPlot 1.6.32 | Excellent for dense time series (canvas, ~40 KB) but last published 2025-03 and unnecessary for at most a few hundred points. |
| visx | Overkill; still D3 under the hood. |

Make touch targets generous (tap a bar to show value in a fixed readout rather than hover tooltips) and expose `role="img"` + `aria-label` summaries.

---

## 6. Exercise search/autocomplete

**Recommendation: MiniSearch 7.2.0 over the bundled dataset plus custom exercises, with an app-level re-rank so previously done exercises come first.** Confidence: MEDIUM-HIGH.

Why MiniSearch: in-memory full-text index with **prefix + fuzzy + field boosts + AND combination**, `processTerm` hook for synonyms/abbreviations, `add`/`remove` for custom exercises at runtime, and serializable index (`toJSON`/`loadJSON`) if build-time indexing is ever wanted. ~900 docs index in milliseconds, so build at startup.

Config:
```ts
const index = new MiniSearch({
  fields: ['name', 'aliases', 'equipment', 'muscle'],
  storeFields: ['id', 'name', 'equipment', 'muscle'],
  processTerm: (t) => SYNONYMS[t.toLowerCase()] ?? t.toLowerCase(), // db->dumbbell, bb->barbell, kb->kettlebell, ez->e-z, ohp->overhead press
  searchOptions: { prefix: true, fuzzy: 0.2, boost: { name: 3, aliases: 2 }, combineWith: 'AND' },
});
```
Ranking pipeline: (1) search the user's **done-before** exercises (small second in-memory set, ordered by recency/frequency) and show them first with last kg x reps and "when"; (2) then dataset hits excluding duplicates; (3) "Create '<query>'" row as the last item for custom exercises. Show the typed query matched part bold; keep result list to ~8 rows.

| Library | Version | Verdict |
|---------|---------|---------|
| `fuse.js` | 7.5.0 (Apache-2.0) | Fine at 900 items but whole-string Bitap scoring ranks multi-word queries ("db bench") less predictably and has no prefix mode. Acceptable alternative. |
| `@leeoniya/ufuzzy` | 1.0.19 (MIT, 2025-08) | Tiny and great for out-of-order terms; you hand-roll ranking, synonyms and incremental add/remove. Good alternative if bundle size matters. |

---

## 7. Bundled exercise dataset

**Recommendation: `yuhonas/free-exercise-db` (Unlicense / public domain), pinned to a commit, transformed at build time.** Confidence: HIGH on license and fields (verified: `LICENSE.md` text, `schema.json`, downloaded `dist/exercises.json`).

| Source | License | Size / fields | Verdict |
|--------|---------|---------------|---------|
| **yuhonas/free-exercise-db** | **Unlicense** (public domain; GitHub reports `Unlicense`). Last push 2026-09-27 (`f00c92c7dc`). 2.2k stars. | **876 exercises**, `dist/exercises.json` 1.0 MB raw / 169 KB gzipped *with* instructions and image paths. Fields: `id`, `name`, `equipment` (nullable; e.g. barbell 170, dumbbell 123, other 122, "body only" 111, cable 81, machine 67, kettlebells 56; 77 null), `primaryMuscles[]` (17 values: quadriceps, shoulders, abdominals, chest, hamstrings, triceps, biceps, lats, middle back, calves, lower back, forearms, glutes, traps, adductors, neck, abductors), `secondaryMuscles[]`, `category` (strength 584, stretching 123, plyometrics 61, powerlifting 38, olympic weightlifting 35, strongman 21, cardio 14), `force`, `mechanic`, `level`, `instructions[]`, `images[]`. | **Use.** Strip instructions/images/secondaryMuscles and drop `stretching` + `cardio`: **739 exercises, ~90 KB raw / ~12 KB gzipped** with `{id, n, e, m, c, k}`. Every record has a primary muscle. Images' provenance is not stated separately; **do not bundle images** (not needed, saves ~tens of MB). Credit the upstream author in an About screen anyway. |
| wger | Code AGPL-3.0; exercise data is Creative Commons **per entry** (CC-BY-SA, version varies 3.0/4.0 across entries per project docs) | Larger, community-edited, multilingual API/dump | **Avoid for bundling.** Share-alike + per-entry attribution/versions add compliance work for a marginal name-list gain. (MEDIUM: official data-license page was blocked by bot protection; confirmed via README/search.) |
| ExerciseDB (exercisedb.dev and forks) | **Unverified**; search found conflicting claims (MIT forks, "attribution for commercial use", full data gated via contact) | ~700-1300 | **Avoid.** License not confirmed, do not bundle. (LOW) |

Dataset caveats to plan for:
- **Names are noisy** ("Barbell Bench Press - Medium Grip", "Bench Press - Powerlifting", "Hammer Grip Incline DB Bench Press"). Add a build-time normalization script with a small hand-curated override/alias file for the 50-100 lifts the user actually does (so "Bench Press" resolves to the canonical barbell bench), and keep `id` stable so history survives dataset updates.
- `equipment: "body only"` flags bodyweight-capable moves but is not sufficient for "bodyweight + added load" volume (pull-ups, dips, push-ups). Store a per-exercise `loadType` (`external` | `bodyweight` | `assisted`) in Dexie with sensible defaults derived from equipment and user-overridable.
- 17 muscle values are too granular for the weekly hard-sets view; map to ~9-10 display groups (chest, back, shoulders, biceps, triceps, quads, hamstrings, glutes, calves, core) in one lookup table.
- Seed into Dexie on first run (keep dataset as a read-only static module, not copied rows), so custom exercises and dataset exercises merge only at query time. Dataset version bump = ship a new JSON, never mutate user rows.

---

## 8. PWA tooling and testing

**vite-plugin-pwa 2.0.0 (Workbox `generateSW`)**, `registerType: 'prompt'` (not silent auto-update: never reload mid-set; show a plain "Update available" row in Settings and apply at next launch / on user tap). Precache the whole app shell plus the exercise JSON and fonts (all bundled, so `globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}']`). No runtime caching rules are needed because there are no network calls. `display: 'standalone'`, `orientation: 'portrait'`, `theme_color`/`background_color: '#0E0F11'`, 192/512 + maskable icons from `@vite-pwa/assets-generator`. The SW works only over HTTPS or `localhost`. Disable SW registration in the Capacitor build. Confidence: HIGH.

Testing split (Confidence: HIGH):
- **Vitest 5.1.2 unit**: e1RM (Epley with `reps + RIR`), volume (incl. bodyweight + added load), weekly bucketing, hard-sets (RIR <= 3), attendance streak/gap logic, search ranking, import validation, Dexie migrations (with `fake-indexeddb`). The stats math is the highest-value test surface.
- **Vitest browser mode (`@vitest/browser-playwright`)**: the wheel component only.
- **Playwright 1.65.2 e2e** against `vite preview`: first load online, `setOffline(true)`, reload, log a workout, reload, verify persistence; export then import into a clean context; Pixel-sized viewport + touch.
- Android: manual smoke on a real device/emulator per release (no Appium); Capacitor's `adb logcat` + Chrome `chrome://inspect` for WebView debugging.

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Capacitor 9 | **TWA via Bubblewrap** (`@bubblewrap/cli` 1.28.1) | If you want PWA and Android to **share storage** (a TWA runs in Chrome's profile, same origin) and don't mind a hosted origin + Digital Asset Links + offline depending on the SW. No native APIs for local notifications/file export without extra work. Choose it only if the shared-data property outweighs bundled-asset reliability. |
| Capacitor 9 | Capacitor 8.6.x | If 9.0.0's brand-new toolchain (AGP 9.4.1, Gradle 9.8.2, Android Studio 2026.1.4, Node 24) blocks you; 8 is the `latest-8` line. |
| Capacitor 9 | Tauri 2 mobile | Rust toolchain + weaker Android plugin ecosystem; no gain for a plain web UI. |
| Capacitor 9 | Kotlin/Compose + Rust (what Jellybeam really is) | Explicitly out of scope; two codebases. |
| React 19 | Svelte 5.60 (native `liveQuery` store support) / Preact 11 / Solid 2 | If you want a smaller bundle and prefer Svelte syntax. Nothing here is blocked by React; re-evaluating costs time for no user-visible benefit. |
| Dexie | SQLite (Capacitor SQLite / sqlite-wasm) | Only if analytics become multi-table SQL heavy (not at this volume) or you add sync. |
| Hand-rolled wheel | `@ncdai/react-wheel-picker` 1.2.3 | If the custom component eats more than ~1 day. |
| Hand-rolled SVG | uPlot / Chart.js | If you later add dense per-set time series with zoom/pan (not in scope). |
| MiniSearch | uFuzzy / Fuse.js | Bundle-size obsession (uFuzzy) or you already know Fuse. |
| Chakra UI v3 (themed with the design tokens) | Plain CSS Modules / Tailwind 4.3.5 | Chosen by the user (2026-12-04) over the original plain-CSS plan. Only revisit if Chakra blocks something (TS 7 types, React 19, bundle size); ask the user before switching. |
| Biome | ESLint 10 + typescript-eslint 8.74 | When typescript-eslint supports TS 7 (currently `<6.1.0`). |
| wouter (hash) | react-router 8.5.3 / TanStack Router 1.170 | If you need loaders/nested data routes; here it is three tabs. |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Trying to replicate Jellybeam's tech (Kotlin, Compose, Rust, UniFFI, Gradle-only app) | It is a native Android TV app, not a web wrapper; contradicts "one web codebase". | Capacitor 9, copying only its release hygiene. |
| Google Fonts / CDN assets | Breaks offline and first paint in the gym. | `@fontsource-variable/*` bundled. |
| `localStorage` for workout data | Synchronous, 5 MB, string-only, no queries. | Dexie. (OK for trivial UI prefs only.) |
| SQLite WASM / OPFS, PGlite | Header requirements, workers, own reactivity, no real gain here. | Dexie. |
| A service worker inside the Capacitor app | Redundant (assets are in the APK); stale-cache risk. | Guard registration with `Capacitor.isNativePlatform()`. |
| Silent SW auto-update (`registerType: 'autoUpdate'` with reload) | Can reload the page mid-workout. | `registerType: 'prompt'`, apply on user action/next launch. |
| Chart.js/Recharts/Nivo | Heavy and restyled anyway. | Hand-rolled SVG. |
| Other component libraries (MUI, Mantine, shadcn) or hand-written CSS classes/CSS modules alongside Chakra | Two styling systems; the UI is standardized on Chakra. | Chakra components, style props, recipes and theme tokens. Custom widgets (wheel picker, SVG charts) are built from Chakra primitives (`Box`, `chakra` factory) using theme tokens. |
| `setInterval` for the rest timer | Throttled/paused when backgrounded; drifts. | Store `endsAt` timestamp, derive remaining time with `requestAnimationFrame`/`setTimeout` on each visible tick, optional local notification at `endsAt`. |
| Changing `androidScheme` / app origin / `appId` after first install | New origin = new empty IndexedDB; new appId = different app. | Pin `androidScheme: 'https'` and `appId` now. |
| Bundling wger data or ExerciseDB | Share-alike/per-entry licensing; unverified license. | free-exercise-db (Unlicense). |
| iOS target (`@capacitor/ios`) | Not requested; Xcode 27 + iOS 16 baseline cost. | PWA covers iPhone if ever needed. |
| Reading "RPE" anywhere (types, labels, keys) | PROJECT.md: RIR only. | `rir` field, 0-5 step 0.5. |

## Stack Patterns by Variant

**If the user's phone is the only device (most likely):**
- Treat the Capacitor APK as the primary store; PWA is for desktop/dev/preview. Document that data moves via Export/Import.

**If the user also wants the PWA on the same phone and wants shared data:**
- Use TWA/Bubblewrap instead of Capacitor (shared Chrome origin storage), accept the hosted-origin + Digital Asset Links requirement and weaker native APIs.

**If Capacitor 9 toolchain setup blocks progress:**
- Drop to `@capacitor/*@8` (8.6.3); plugin 8.x peers (`core >=8`) already match keep-awake and file-picker.

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| `vite@8.4.1` | `@vitejs/plugin-react@6.3.1` (peer `vite ^8`) | plugin-react 6 requires Vite 8. |
| `vite@8.4.1` | `vite-plugin-pwa@2.0.0` (peer `vite ^3...^8`, node >=20.19, workbox ^7.4.1) | Needs `workbox-build`/`workbox-window` 7.4.1. |
| `vite@8.4.1` | `vitest@5.1.2` (peer `vite ^6.4 \|\| ^7 \|\| ^8`, node `^22.12 \|\| ^24 \|\| >=26`) | OK on Node 24. |
| `@capacitor/*@9` | Node >= 24, Android Studio 2026.1.4+, AGP 9.4.1, Gradle 9.8.2, minSdk 26 | Official plugins 9.x have `core >=9` peers. Community plugins (`keep-awake` 8.0.1, `file-picker` 8.1.1, `sqlite` 8.1.1) declare `core >=8`, so they install but are not yet validated against 9. |
| `typescript@7.0.2` | Biome (no TS API dependency) | `typescript-eslint@8.74.0` peer is `<6.1.0`: incompatible, do not install. |
| `react@19.3.1` | `dexie-react-hooks@4.4.0`, `@testing-library/react@16.3.3` | OK. |
| Capacitor `androidScheme: 'https'` | Origin `https://localhost` | Changing it orphans IndexedDB. |

## Sources

- https://github.com/packetinspector/jellybeam, repo tree, `README.md`, `app/build.gradle.kts`, `gradle/libs.versions.toml`, `gradle/wrapper/gradle-wrapper.properties`, `app/src/main/AndroidManifest.xml`, `core/rust-toolchain.toml`, `docs/06-build-container.md`, `docs/26-app-updates.md`, releases API (all read via GitHub API 2026-12-04) — HIGH
- npm registry (`npm view`, 2026-12-04): versions, peerDependencies, engines for vite, react, vitest, vite-plugin-pwa, dexie, @capacitor/*, minisearch, fuse.js, @leeoniya/ufuzzy, @playwright/test, typescript, typescript-eslint, @biomejs/biome, fontsource, etc. — HIGH
- https://capacitorjs.com/docs/next/updating/9-0 (Capacitor 9 requirements and breaking changes, fetched) and https://capacitorjs.com/docs/android (Android 8+/API 26+, WebView) — HIGH
- GitHub releases API for `ionic-team/capacitor` (9.0.0 GA 2026-11-30, not prerelease), `vite-pwa/vite-plugin-pwa` (v2.0.0 2026-10-03), `dexie/Dexie.js` (v4.4.7 2026-10-19) — HIGH
- https://dexie.org/docs/liveQuery() (liveQuery, useLiveQuery, cross-tab) — HIGH
- https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria (eviction, persist(), Safari 7-day cap) — HIGH; persisted-grant heuristics for installed PWA not stated there — MEDIUM
- `yuhonas/free-exercise-db`: `LICENSE.md` (Unlicense), `README.md`, `dist/exercises.json` downloaded and analysed (876 records, field/enum counts, sizes) — HIGH
- wger license: search results referencing wger README (data "Creative Commons, see individual entries", AGPL code) and 2.0 docs (CC-BY-SA 3.0) — MEDIUM
- ExerciseDB license: web search only, inconclusive — LOW
- scrollend support (MDN, caniuse, InfoQ via web search): Chrome/Edge 114, Firefox 109, Safari 26.2; Android WebView inferred — MEDIUM
- Capacitor Android origin/scheme data-loss behavior (Ionic forum/blog posts via web search) — MEDIUM
- @ncdai/react-wheel-picker details: npm metadata only (docs page not fetchable) — LOW-MEDIUM

---
*Stack research for: local-first gym logging PWA + Capacitor Android app*
*Researched: 2026-12-04*
