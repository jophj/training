# Project Research Summary

**Project:** Training (personal weight-training log)
**Domain:** Personal, single-user, local-first, offline-capable, mobile-first strength-training logger. One web codebase shipped as an installable PWA and as a sideloaded Android app.
**Researched:** 2026-12-04
**Confidence:** MEDIUM-HIGH overall (HIGH on versions, data model and architecture patterns; MEDIUM on Capacitor 9 maturity, Android WebView storage and notification behaviour, and competitor and stats conventions)

> **User decisions after research (2026-12-04):** Capacitor wrap of the single web codebase is confirmed. Jellybeam is used only as a release-hygiene reference (sideloaded signed APK on GitHub Releases, keystore outside the repo). The **Android app is the device of record**. The PWA/web build is secondary, and export/import bridges the two.

## Executive Summary

This is a personal, single-user strength-training logger whose core value is fast, one-handed set logging mid-workout, with immediate visibility of last time's numbers and the volume left to beat. Expert practice for this class of app is a normalized local database with reactive reads, derived stats computed from raw sets, and a thin platform layer. Competitors (Strong, Hevy, FitNotes, JEFIT) are mass-market and social. The defensible position is a "precise instrument": RIR-native effort data, a live same-label volume comparison, thumb wheels with prefill, and neutral non-gamified stats.

The recommended approach is one TypeScript/React codebase on Vite 8, with Dexie 4.4.7 (IndexedDB) as the single storage engine for both the PWA and the Android WebView, MiniSearch for offline exercise autocomplete, hand-rolled SVG charts and CSS scroll-snap wheels (no chart or picker libraries), vite-plugin-pwa for the browser build, and Capacitor 9 for the APK. Data is UUID/ULID-keyed, stores integer units, freezes `localDate` at session start, and never stores computed totals. The database is the active session: every set is committed on tap, so a process kill loses nothing. Stats, last-time, prefill and template diffs are pure functions over raw rows, testable without a browser.

Main risks are data integrity and platform behaviour. The highest-impact pitfalls: (a) two divergent storage silos between PWA and Android, solved by a device-of-record decision (Android), UUID keys, merge-capable import and a pinned `androidScheme`/`appId`; (b) browser eviction and WebView data loss, which make export/import the real durability story and require a restore-into-clean-profile test; (c) a wheel that logs a still-settling value, which needs a device spike before the live screen is built; (d) a rest timer that cannot alert in the background on the web, so the Android adapter must use a native local notification.

## Key Findings

### Recommended Stack
- TypeScript 7.0.2 (type-check only) and Biome 2.6.10 for lint/format. Do not use typescript-eslint (8.74 peers `typescript <6.1.0`).
- React 19.3.1, Vite 8.4.1, @vitejs/plugin-react 6.3.1.
- Dexie 4.4.7 + dexie-react-hooks 4.4.0: IndexedDB with liveQuery and versioned upgrades. Avoid SQLite/OPFS (COOP/COEP headers), @capacitor-community/sqlite (two backends), localStorage for data.
- vite-plugin-pwa 2.0.0 + workbox-window 7.4.1: precache shell and dataset; `registerType: 'prompt'`; disable the SW in the Capacitor build.
- Capacitor 9.0.0 (GA 2026-11-30): Node ≥ 24, Android Studio 2026.1.4+, AGP 9.4.1, Gradle 9.8.2, minSdk 26, targetSdk 37. Pin `server.androidScheme: 'https'` and `appId` at first commit. Fallback: @capacitor/*@8.
- Plugins: local-notifications (rest alert), haptics, share + filesystem (export), app (back button), status-bar, splash-screen. keep-awake is optional; verify it supports Capacitor 9.
- Supporting: MiniSearch 7.2.0 (prefix, fuzzy, field boosts, synonyms db/bb/ohp), wouter 3.13.0 with hash routing, Zod 4.6.7 for import validation, self-hosted fonts (Space Grotesk, Inter; no Google Fonts).
- Testing: Vitest 5.1.2 with fake-indexeddb; @vitest/browser-playwright for the wheel; Playwright 1.65.2 for offline and kill/reload e2e.
- Charts: hand-rolled SVG. Wheels: custom scroll-snap (~100–150 LOC); @ncdai/react-wheel-picker 1.2.3 is the fallback (a11y unverified).
- Dataset: yuhonas/free-exercise-db (Unlicense), pinned at commit f00c92c7dc. Strip images, instructions, secondary muscles; drop stretching and cardio: ~739 records, ~12 KB gzipped. Do not bundle wger (per-entry CC-BY-SA) or ExerciseDB (unverified licence).

### Expected Features
**Table stakes (v1):** session persistence and resume with a stale-session guard (6–12 h); improvised start with a normalised session label; start from a single-day saved workout; kg/reps/RIR wheels with prefill from the same set last time; tap-to-type fallback; set types normal/warm-up/drop (failure = RIR 0); per-exercise last time (aligned by set index) with volume and top-set e1RM vs last time; autocomplete with done-before first; swap (only at 0 sets, otherwise add), remove, add, reorder; auto-started timestamp-based rest timer; wake lock; exercise library with custom exercises (archive, never delete) and loadType (external, bodyweight, assisted); persistent exercise notes; saved workouts with update-at-finish diff (default keep as is) and save-as-workout; history list/detail/edit/delete and add past session; date-resolved bodyweight log; stats (weekly volume 4w/12w/6m/1y with change vs average; e1RM Epley RIR-adjusted with best and trend; hard sets per muscle per week, RIR ≤ 3 as a setting; average RIR trend; attendance: sessions/week, weeks at target "9 of 12", longest gap incl. open gap, 12-week calendar, current week vs target); JSON export/import (versioned, replace in one transaction), CSV export only; persistent-storage status and "last backup" line.

**Differentiators (v1 if capacity allows):** live same-label volume bar ("1,430 to go"); RIR as a 0.5-step first-class measure; per-exercise history/records screen; repeat last session of label.

**Defer:** plate calculator; indirect-set toggle; "off week"; per-exercise rest default; per-side flag; wheel-step override UI; duration/distance; supersets; Brzycki selector; progression hint; CSV import; cloud sync; lb units; RPE.

### Architecture Approach
Layered and framework-neutral: UI → (queries | commands) → (domain + storage). The domain imports nothing. The database is the session: startSession writes immediately, logSet is one transaction (sets.add plus the rest-timer record), and boot routes back into an active session. Major components: (1) pure domain (volume, e1RM, last-time, prefill, stats, attendance, template diff, backup migrations, bodyweightAt, week math on localDate); (2) Dexie storage (repos, schema v1 and upgrade blocks, idempotent seed by stable id, persist(), versionchange/blocked handlers); (3) command layer, one transaction each; (4) query layer, reactive useLiveQuery wrappers over testable loaders; (5) rest-timer service persisting {startedAt, durationMs}, with display derived from the clock; (6) platform ports (RestAlerts, FileExport, Haptics, KeepAwake, PersistStorage) with web and Capacitor adapters chosen at boot.

Proposed Dexie v1: exercises 'id, nameKey, primaryMuscle, source, archivedAt'; templates 'id, updatedAt'; sessions 'id, status, startedAt, localDate, [labelKey+startedAt], sourceTemplateId'; sessionExercises 'id, sessionId, exerciseId'; sets 'id, sessionId, sessionExerciseId, [exerciseId+loggedAt]' (exerciseId denormalized for range queries); bodyweights 'id, measuredAt'; settings 'key'; meta 'key'.

**Phase 1 schema decisions (costly to retrofit):** ULID keys; integer minor units (weightCentikg, rirHalves); frozen `localDate` + timezone; `labelKey`; `baseSlots` snapshot; set `kind`; `rirSource`; `loadType` incl. assisted; `archivedAt`; bundled `sourceId`/`datasetVersion`; export `formatVersion`; pinned `androidScheme` and `appId`.

### Critical Pitfalls
1. Jellybeam premise wrong. Corrected in PROJECT.md; Capacitor decision recorded; Jellybeam is a release-hygiene reference only.
2. Two storage silos and origin/appId changes. Device of record = Android; UUID keys and merge import in P1; pin androidScheme/appId with a guard test; show origin and build version in Settings.
3. Eviction and false comfort of persist(). Call after a gesture; show persisted(); JSON export is the real backup; rolling backup file on Android; restore-into-clean-profile as an acceptance test.
4. Live session in memory. Per-set transactions; visibilitychange re-check; prompt-on-update; kill-and-relaunch test; duration to the last set's loggedAt, not the Finish tap.
5. Wheel reads a settling value. Read the index from live scrollTop at log time; disable Log while mid-scroll; uncontrolled during touch; flick-then-tap test on real touch hardware. Spike before the live screen.
6. Rest timer as a counter; no background alerts on the web. Store endsAt; derive remaining; web is in-app only; Android uses local notifications with allowWhileIdle, a contextual permission request, an exact-alarm check and cancel on early log.
7. Floats and unset RIR. Integer minor units decided in P1; unconfirmed RIR excluded from stats, not guessed.
8. Misleading volume comparisons. Label entity with labelKey; bodyweight resolved per session; "N of M exercises shared"; derive-on-read baselines.
9. Dataset licence and names. Text-only free-exercise-db at a pinned commit; THIRD_PARTY_NOTICES; local stable IDs with sourceId; committed curation script and alias file.
10. Timezone and week boundaries; partial weeks. Freeze localDate; calendar-date arithmetic; dense weeks with zeros; exclude the partial week from the average; fake-clock suite (DST, midnight, ISO week 53, travel).
11. Gamification creep. Copy guardrail (no "!", no emoji, no praise, no "streak") enforced by lint in P1; all UI strings in one file.

Also: IndexedDB upgrade hangs (handle blocked and versionchange; never edit shipped versions); Android signing (keystore in 1Password before the first install; a signature mismatch forces uninstall, which deletes app data); back button closing mid-workout; safe-area and keyboard overlap; minWebViewVersion for scroll-snap-stop and dvh; Blob-download export failing in the WebView (use Filesystem plus Share).

## Implications for Roadmap

### Phase 0: Decision gate (before code)
Delivers: corrected PROJECT.md (Jellybeam, Capacitor, device of record — done); answers to the open decisions; dataset commit pinned and licence verified; THIRD_PARTY_NOTICES started.

### Phase 1: Foundation
Delivers: pure domain functions (integer units, e1RM policy, localDate week math, bodyweightAt, prefillSet, pickLastTime) with table-driven tests; Dexie v1 with upgrade-block structure and fixture harness; persist() after gesture with status shown; versionchange/blocked handlers; export/import JSON with formatVersion, Zod validation, round-trip test, too-new rejection, size limits; copy lint; Vite/React/PWA skeleton; minimal Capacitor shell pinning androidScheme and appId.

### Phase 2: Exercise catalog
Delivers: reproducible curation script (strength filter, name normalisation, dedupe, ~10–14 muscle groups, alias file); seed by stable id; MiniSearch with done-before ranking; custom exercises (dedupe on nameKey, muscle required); archive not delete.

### Phase 3: Live workout spine
Delivers: startSession, logSet, editSet, swap/add/remove/reorder, finishSession, boot resume, stale-session guard, last-time recipe, same-label baseline, live volume bar (no-baseline and exact-equality cases). Wheel spike first on a physical device, then the live screen. RESEARCH FLAG: yes.

### Phase 4: Resilience
Delivers: timestamp rest timer (endsAt, visibility recompute, cold-start correctness); web RestAlerts; wake-lock module; SW prompt-on-update that never reloads mid-session.

### Phase 5: Templates and history
Delivers: saved workouts CRUD (single-day), start-from-template, save-as-workout, update-at-finish diff by slotId, History list/detail/edit/delete, add past session, single-transaction cascades.

### Phase 6: Stats and attendance
Delivers: loadStatsInput and computeStats (dense weeks; partial week excluded from average; e1RM per policy; hard sets with threshold setting; avg RIR with contributing counts; attendance with open gap and 12-week calendar); four SVG components with role="img" and aria summaries. Fake-clock fixtures are mandatory gates.

### Phase 7: PWA hardening and offline proof
Delivers: precache shell, dataset and fonts; airplane-mode cold start on a phone; Playwright offline e2e; Settings storage panel (persisted(), estimate, last backup, origin, build).

### Phase 8: Android packaging
Delivers: Capacitor 9 project; CapacitorRestAlerts (local notifications, allowWhileIdle, contextual POST_NOTIFICATIONS, exact-alarm check, cancel on early log); FileExport via Filesystem + Share; back-button handler; haptics; keep-awake; safe-area and keyboard handling; minWebViewVersion raised; release signing from keystore.properties (keystore in 1Password), injected versions, R8, explicit allowBackup, WebView debugging off in release; build:android script; GitHub Release upload; install-over-update verified; rolling file backup. RESEARCH FLAG: yes. Since Android is the device of record, spike early (with the Phase 1 origin pin): IndexedDB isolation, persist() in WebView, Blob vs Filesystem export, notification path.

### Phase ordering rationale
- Domain → storage → commands → UI is the dependency chain. Write-time decisions are pinned in P1 because each retrofit is a data migration.
- Export/import moves to P1, because the round-trip format is required before real data is trusted.
- Wheel spike before the live screen: highest UX risk, silent data corruption.
- Capacitor shell early, full packaging later: origin and appId fixed before real data; notification and file adapters after features are proven.
- Stats last: needs data; pure functions are written in P1 regardless.

### Research flags
- Needs research or spike: Phase 3 (wheel on real touch hardware); Phase 8 (Capacitor 9 vs 8; WebView persist(), wakeLock, Filesystem/Share on device; keep-awake compatibility with Capacitor 9).
- Standard patterns: Phase 1, 2 (licence check only), 5, 6 (policy is a user decision), 7.

## Confidence Assessment

| Area | Confidence | Notes |
|---|---|---|
| Stack | HIGH (versions), MEDIUM (Capacitor 9 maturity) | Versions verified 2026-12-04. Capacitor 9.0.0 is four days old; 8.6.x is the fallback. Jellybeam finding HIGH (repo read). |
| Features | MEDIUM | Competitor behaviour from vendor and comparison pages, partly unverified. Stats formulas HIGH; thresholds MEDIUM. RIR-adjusted Epley not peer-reviewed (LOW). |
| Architecture | MEDIUM-HIGH | Data model and durability patterns HIGH at this scale. Android notification and WebView storage specifics MEDIUM. |
| Pitfalls | MEDIUM-HIGH | HIGH on Capacitor storage docs, notification docs, Chrome wake-lock docs, Android 14 exact alarms. MEDIUM on Chromium persist() heuristics and WebView behaviour. |

**Overall:** MEDIUM-HIGH. The largest uncertainty is Android platform behaviour, deliberately deferred to device spikes.

**Gaps to address:** Warm-up, RIR confirmation, e1RM eligibility, baseline definition, attendance definition, exact-alarm strategy (each has a default; confirm during requirements). persist() in the WebView (verify in spike). Wheel touch and scrollend on Android WebView (verify in the P3 spike). Capacitor 9 plugin compatibility. Dataset commit licence (verify before any file enters the repo). Hard-set threshold (expose as setting).

## Sources

Primary (HIGH): Jellybeam repository (README, build.gradle.kts, libs.versions.toml, rust-toolchain.toml, docs, releases; read via the GitHub API 2026-12-04); npm registry 2026-12-04; Capacitor 9 migration guide; Capacitor storage guide; Dexie liveQuery and design docs; Chrome Wake Lock docs and MDN; Android 14 exact-alarm changes; MDN storage quotas and eviction; yuhonas/free-exercise-db LICENSE.md and dist/exercises.json (876 records, analysed); PROJECT.md and specs/notes/training-app.md.

Secondary (MEDIUM): Capacitor Local Notifications docs; Chrome Notification Triggers page; web.dev persistent storage; Chromium Durable storage intent thread (2016); Chromium TWA documentation; Ionic and Capacitor forum threads; Hevy and Strong comparison pages; Stronger by Science and PubMed 36135029 (RIR validity); wger README and docs.

Tertiary (LOW, validate): ExerciseDB licence; @ncdai/react-wheel-picker docs; 2026 arXiv 1RM preprint and 2025 fractional-set meta-analysis (secondary summaries); Hevy and Strong CSV layouts; Capacitor 8 vs 9 community guidance.

---
*Research completed: 2026-12-04*
*Ready for roadmap: yes, after the open decisions are confirmed or defaulted*
