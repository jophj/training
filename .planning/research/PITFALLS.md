# Pitfalls Research

**Domain:** Local-first, offline, mobile-first weight-training logger (web PWA plus Android wrapper from one codebase, no backend, single user)
**Researched:** 2026-12-04
**Confidence:** MEDIUM-HIGH overall. HIGH on the findings fetched from official docs (Capacitor storage, Capacitor local notifications, Chrome wake lock, Android 14 exact alarms). MEDIUM on Chromium storage and WebView behaviours taken from search summaries (Chrome `persist()` heuristics date from 2016; the TWA/Chrome shared-storage claim is not explicitly confirmed for IndexedDB). LOW-MEDIUM on items marked `[unverified]`, which come from general platform knowledge and must be checked in a spike.

Phase names below are provisional labels for the roadmapper to map onto its own phases:
**P1 Foundation** (data model, storage, backup/restore, schema versioning), **P2 Exercise catalog** (dataset, autocomplete, custom exercises), **P3 Live workout** (session flow, wheels, comparisons), **P4 Resilience** (rest timer, wake lock, process-death recovery), **P5 Templates and history**, **P6 Stats and attendance**, **P7 Packaging** (PWA hardening, Android wrapper, signing).

---

## Critical Pitfalls

### Pitfall 1: The "Jellybeam is the native-packaging reference" premise is wrong

**What goes wrong:**
PROJECT.md says to copy Jellybeam's native-packaging approach and asks research to confirm what it uses. Jellybeam (github.com/packetinspector/jellybeam) is a native Android TV client for Jellyfin. Its README says "Kotlin/Compose over a Rust core", built with a Docker image holding the Android SDK/NDK and cargo-ndk, with uniffi, media3 and ExoPlayer. It is not a Capacitor, TWA, Cordova or Tauri wrapper, and it contains no web-wrapper pattern to copy. If the roadmap schedules "port Jellybeam's packaging" it will either stall or silently turn into the out-of-scope "separate native Kotlin/Compose app".

**Why it happens:**
The note was written before anyone opened the repo. The only thing Jellybeam usefully demonstrates is a reproducible build script, GitHub-Releases APK distribution (`adb install`), and R8 release builds.

**How to avoid:**
- Correct PROJECT.md now: Jellybeam is a reference for release hygiene only (containerised/scripted build, APKs on GitHub Releases, minified release build), not for the packaging technology.
- Choose the wrapper explicitly in the stack decision. The default recommendation is **Capacitor**. It is the standard way to wrap one web codebase, and it provides the plugins the app needs (local notifications, keep-awake, filesystem/share for export, back-button and status-bar control). A Trusted Web Activity is the alternative; see Pitfall 2 for the storage trade-off.
- Record the decision in Key Decisions so the "Pending" row is resolved.

**Warning signs:**
A phase plan that mentions Kotlin, Compose, Rust or uniffi; any task titled "replicate Jellybeam build".

**Phase to address:** Before P1 (a stack decision, then a P1 or P7 spike). Confidence: HIGH (README fetched).

---

### Pitfall 2: PWA and Android app are two separate, non-syncing databases

**What goes wrong:**
The installed PWA (Chrome origin `https://<your-host>`) and the Capacitor app (WebView origin, default `https://localhost` on Android) are different storage origins. They share nothing. The user logs a Monday session in the PWA and a Wednesday session in the app, and now has two divergent histories. Every "last time" and "volume to beat" number is wrong in each. The same thing happens silently when the Capacitor `androidScheme` or `hostname` is changed later, or the `applicationId` changes (the new origin or new app starts with an empty IndexedDB, and it looks like total data loss). Capacitor changed its default Android scheme in an earlier major version, so this has bitten real projects `[unverified for exact version]`. Ionic forum reports of "all my storage data is gone, a new empty IndexedDB is created" after Cordova-to-Capacitor migration exist (MEDIUM).

A TWA would be different: a TWA shares cookies and stored data with the user's Chrome profile (Chromium blog, MEDIUM). Whether that includes IndexedDB for a TWA vs. a Chrome-installed PWA is not explicitly confirmed `[verify in spike]`. The trade-off is that TWAs have no scheduled local notifications, no keep-awake plugin and no file-save plugin.

**Why it happens:**
"One codebase" is read as "one dataset". It is one codebase, with N independent datasets, one per origin.

**How to avoid:**
- Declare one **device of record**. The user picks either the PWA or the Android app for logging. The other is a read-only or preview target. Write this down in PROJECT.md and the UI (the Settings screen states which storage this is).
- Use **UUID/ULID primary keys from day one**, never auto-increment, so that an import can merge idempotently (upsert by id, keep the newer `updatedAt`). This is cheap in P1 and impossible to retrofit once histories diverge.
- Pin the wrapper origin in `capacitor.config` (`server.androidScheme`, hostname) and `applicationId` at the start, and add a comment and a test that forbid changing them. If a change is ever needed, it is an export, change, import migration.
- Make export/import the supported way to move data between the two.
- Show the storage origin and a short build/version string in Settings so the user can tell which silo they are in.

**Warning signs:**
"Last session" is empty after an app update or reinstall; the user has opened both the PWA and the app; a PR that touches `capacitor.config` scheme/hostname/appId.

**Phase to address:** P1 (UUID keys, merge-capable import), P7 (pin origin, appId; document device of record). Spike a minimal Capacitor shell early so the origin is fixed before real data exists.

---

### Pitfall 3: Browser storage eviction and the false comfort of `navigator.storage.persist()`

**What goes wrong:**
IndexedDB is "best-effort" storage. The origin's data can be evicted under storage pressure, or wiped when the user clears site data. Capacitor's own docs state that "the OS will reclaim local storage from Web Views if a device is running low on space", that this applies to IndexedDB "at least on iOS", and that "on Android, the persisted storage API is available to mark IndexedDB as persisted" (HIGH, fetched). They recommend native Preferences (small data) or SQLite for durable data. Two further problems:
1. Chrome decides `persist()` silently, with no prompt, from heuristics (original list: bookmarked, high site engagement, home-screen install, push permission enabled; MEDIUM, 2016 source). An installed PWA usually qualifies, but the call can still return `false`.
2. Persistent storage was reported as not supported in Android WebView, because WebView has no site-engagement signal (2017 Chromium thread, MEDIUM, may be stale). So in the Capacitor shell `persist()` may be a no-op and cannot be relied on.

**Why it happens:**
Developers call `persist()` once, see `true` in desktop Chrome, and consider storage safe. A single user also has no support channel: the first sign of loss is an empty history.

**How to avoid:**
- Call `navigator.storage.persist()` after a user gesture (for example when the first workout is finished, not on page load; web.dev guidance), check `navigator.storage.persisted()`, and show the result in Settings.
- Treat **export as the real durability story**. Show "Last backup: N days ago / never" in Settings and on the Start screen when it is stale. This is plain status information, not a motivational nudge, and fits the no-gamification rule.
- On Android also write a rolling backup file outside the WebView store (Capacitor Filesystem to app documents/external storage, or the Share sheet to Drive) at the end of each session, keeping the last N. This protects against WebView data wipes, reinstalls and the signing-key problem in Pitfall 14. Decide whether to use SQLite via a Capacitor plugin as the primary store on Android; if not, document that the rolling file backup is the mitigation.
- Request the storage estimate (`navigator.storage.estimate()`) and surface `QuotaExceededError` as a visible failure, never a swallowed promise rejection.
- Test restore, not just export: a restore from a file into an empty browser profile is an acceptance test.

**Warning signs:**
`persisted()` returns `false` in Settings; no one has ever done an import into a clean profile; backup age is unbounded.

**Phase to address:** P1 (persist call, backup status, rolling backup design), P7 (Android file backup, WebView persist behaviour verification).

---

### Pitfall 4: Export is a Blob download that doesn't work in the Android WebView, and import/export versions drift

**What goes wrong:**
The standard web export (`<a download href=blobUrl>`) works in the PWA and typically does nothing, or fails silently, in a Capacitor WebView. The user taps Export, sees nothing, and believes they have a backup. `[unverified, but a widely reported Capacitor behaviour; confirm in the P7 spike]`. Separately, export files written by v1 of the app become unreadable by v3 (or a v3 export imported into v1 half-succeeds and corrupts data), and CSV exports are treated as backups though they are lossy.

**Why it happens:**
Export is built and tested only in desktop Chrome. Format versioning is skipped because "it's just JSON dump of the stores".

**How to avoid:**
- Export format: a single JSON document with `format: "training-export"`, `schemaVersion`, `appVersion`, `exportedAt`, `entities` for each store. Treat **JSON as the only backup format**. CSV is for analysis and explicitly labelled as non-restorable.
- Import pipeline: parse, validate against a schema (Zod/Valibot), migrate forward from the stated `schemaVersion` using the same migration functions as IndexedDB upgrades, then write in one transaction. Refuse files with a newer `schemaVersion` than the app understands, with a clear message.
- Show a dry-run summary ("42 sessions, 1,203 sets, 15 custom exercises; replaces existing / merges") before committing. Make the choice between **replace** and **merge** explicit.
- On Android use the Capacitor Filesystem plus Share plugins (or the system file picker) for export; test on a real device that the file lands somewhere the user can find.
- Keep a **round-trip test** in CI: seed, export, wipe, import, deep-equal. Add fixture exports from every released schema version.

**Warning signs:**
Export never exercised on a physical Android device; no `schemaVersion` field; import code that reads the file with `JSON.parse` and `put`s straight into stores.

**Phase to address:** P1 (format, import pipeline, round-trip test), P7 (Android file-save path).

---

### Pitfall 5: In-progress workout lives in memory, so process death or a page reload loses it

**What goes wrong:**
Android aggressively kills backgrounded WebViews and Chrome tabs. A user locks the phone between sets, comes back 3 minutes later, and the page reloads at the Start screen with the half-logged session gone. Other variants: an auto-reloading service worker update (`skipWaiting` plus `clients.claim` plus reload) fires mid-set; the forgotten session from yesterday is still "active", so the duration shows 14 hours and the "last session" baseline becomes garbage.

**Why it happens:**
The live session is modelled as component or store state, with persistence only on "Finish". React/Vue state survives a tab sleep only if the process survives.

**How to avoid:**
- Persist **each set at the moment of logging**, in its own IndexedDB write, with `sessionId`, `loggedAt`, a stable id and ordering. The `sessions` row has `status: 'active' | 'finished'`. Persist session-level state (label, exercise order, swaps/removals, template origin) on each change, not at Finish.
- Boot logic: on start, query for an active session and route straight into it. No `localStorage` or `sessionStorage` for session state (a second source of truth, and gets out of sync).
- Make the commit durable before reporting success: await the IndexedDB transaction's `complete` (not just the request `success`). Chrome's default IDB transaction durability is "relaxed"; `durability: 'strict'` is available on transactions, and is worth using for set writes if the chosen wrapper exposes it `[unverified; check wrapper]`.
- Compute session duration from `startedAt` to the **last logged set's `loggedAt`** (or an explicit end time the user can edit), not from the time the Finish button is pressed. On boot, if the active session's last activity is older than a threshold (for example 3 hours), offer **Finish at last set** or **Discard** instead of silently resuming.
- Service worker: use prompt-on-update ("update available", applied when no session is active or at the next cold start). Never auto-reload during an active session.
- Automated test: log 3 sets, kill the page (Playwright context close, or `adb shell am force-stop`), relaunch, assert the session and all sets are present.

**Warning signs:**
Any code path where Finish is the first IndexedDB write for a session; a Redux/Pinia store that is hydrated from nothing; duration displays above 4 hours.

**Phase to address:** P3 (session model), P4 (kill/restore test, SW update policy).

---

### Pitfall 6: Rest timer implemented as a counting `setInterval` (drifts, freezes, never alerts in the background)

**What goes wrong:**
`setInterval(() => seconds--, 1000)` pauses or throttles when the tab is hidden or the screen locks, so a 90 s rest becomes ~3 min of wall time. When the user returns it shows a wrong value, or never alerts. In a **PWA**, there is no backend and so no push; the Notification Triggers API (scheduled local notifications from a web page) never shipped, so a backgrounded PWA **cannot** reliably alert at timer expiry `[verify]`. In the **Android WebView**, `Notification` from JS needs the native permission wiring and is not a substitute for the native scheduler.

**Why it happens:**
The timer is built as a UI widget instead of as data. The "alert while locked" requirement is assumed solvable by web code.

**How to avoid:**
- Store `restEndsAt = Date.now() + durationMs` (epoch ms) in the DB or app state when a set is logged, and **derive** the remaining time on each render tick (`requestAnimationFrame` or a 250 ms interval) from `restEndsAt - Date.now()`. A tick that was throttled still displays the right time.
- Re-derive immediately on `visibilitychange` and Capacitor `appStateChange`.
- **PWA:** accept the limitation in the requirements. Alerts (vibration via `navigator.vibrate`, a short beep) work only while the page is visible. Pair this with the wake lock (Pitfall 7) so the screen stays on during a session. State this explicitly in the roadmap so nobody promises background alerts on web.
- **Android (Capacitor Local Notifications), HIGH confidence from official docs:**
  - Android 13+ needs `checkPermissions()` / `requestPermissions()` for notifications; request it contextually (first rest timer), not on launch, and handle denial gracefully (the in-app timer still works).
  - Exact timing on Android 12+ needs `SCHEDULE_EXACT_ALARM` in the manifest. Since Android 14 it is not pre-granted for most newly installed apps targeting 13+, and Google's `USE_EXACT_ALARM` is meant for calendar and alarm-clock apps. Without it the plugin schedules **inexact** alarms (can be minutes late). For a sideloaded personal APK declare both; for a Play release expect policy review `[verify]`. Check on app launch and fall back to in-app alerts.
  - Set `allowWhileIdle: true` for Doze. Create a notification channel with high importance and sound or vibration (Android 8+ channels default to quiet if mis-configured `[unverified]`).
  - **Cancel** the pending notification when the user logs the next set early, edits the timer, or opens the app in foreground; otherwise stale "rest over" alerts fire during the next set.
- Test the matrix: screen locked, app backgrounded 2 min, Doze after 30 min stationary, battery saver on, notification permission denied, exact-alarm permission denied.

**Warning signs:**
Timer state held in a `useState` counter; no `restEndsAt`; "works on my desk" testing only; the notification is scheduled but never cancelled.

**Phase to address:** P4 (timer model, PWA foreground alerts), P7 (Android notification permission, channel, exact-alarm handling and real-device matrix).

---

### Pitfall 7: Screen wake lock handled once and forgotten

**What goes wrong:**
The Screen Wake Lock is released automatically when the tab is minimised or the user switches away (Chrome docs, HIGH). If acquired once at session start, it is gone after the first app-switch or lock. Other failures: the request rejects with `NotAllowedError` under battery saver or when the document isn't visible; the lock is held after the session ends and drains the battery; availability inside the Android WebView is not guaranteed `[verify in spike]`.

**Why it happens:**
The API looks like a "set it and forget it" toggle; the sentinel's `release` event is ignored.

**How to avoid:**
- Wrap acquisition in a small module: `acquire()` on session start/resume, re-acquire on `visibilitychange` when visible and the session is active, listen for the sentinel's `release` event, catch and ignore `NotAllowedError`, and release at Finish/Discard.
- Make it a setting (default on during an active session; the user may prefer the OS timeout).
- On Capacitor, if `navigator.wakeLock` is missing or unreliable in the shipped WebView, use a keep-awake plugin (for example `@capacitor-community/keep-awake`) behind the same module interface `[verify plugin currency for the chosen Capacitor major]`.
- Hold the lock only for active sessions, not when the app is just open on the Stats page.

**Warning signs:**
The screen sleeps after the second set; the battery drain complaint after a session left open.

**Phase to address:** P4.

---

### Pitfall 8: Wheel pickers built on scroll-snap that read the wrong value

**What goes wrong:**
Three adjacent CSS scroll-snap wheels (kg, reps, RIR) are the core interaction. Common failures:
1. **Logging a stale value:** the user flicks the kg wheel and taps Log while it is still decelerating. The app reads the "last settled" state, not the visual centre, and logs a value one or two notches off. This is the single most damaging wheel bug because it silently corrupts data.
2. **Feedback loop and jitter:** `onScroll` writes state, which re-renders and calls `scrollTo` to "sync" the wheel, which fights the user's finger or the browser's snap animation.
3. **Momentum skips:** a hard flick travels 30 items; short ranges (reps 1-30) overshoot; no `scroll-snap-stop: always` means fast flings skip values, and mandatory snap on some Android WebViews settles inconsistently.
4. **Event soup:** `scrollend` is not available on all WebViews `[verify versions]`, so settle detection needs a debounce fallback; smooth programmatic `scrollTo` fires the same scroll events as a user drag, so you can't tell whether a change was intentional.
5. **Accidental changes:** a vertical page scroll that starts on a wheel changes its value; horizontal finger drift near the column edge hijacks the neighbouring wheel; wheels in a bottom sheet pass scroll chaining to the page (overscroll bounces the sheet).
6. **Prefill initialised before layout:** the wheel mounts, `scrollTop` is set before item heights are known, and it shows the wrong default (visible as a flash from 0 to 80 kg).
7. **Huge range, slow travel:** kg 0-300 in 2.5 steps is 121 items; reaching 140 kg from a default of 20 kg takes many flicks.
8. **Accessibility:** a scroll-snap list is invisible to screen readers and keyboards: no role, no value, no arrow keys.

**Why it happens:**
The wheel looks trivially like "a scrollable list", and testing is done with a mouse wheel in desktop DevTools, where none of the touch-momentum behaviour appears.

**How to avoid:**
- Treat the wheel as an **index-based control**: value = `values[round(scrollTop / itemHeight)]`. Read the index from the live scroll position at the moment the user taps Log, never from a cached state. Alternatively, disable Log (or defer it by one animation frame past settle) while any wheel is mid-scroll.
- The wheel is **uncontrolled while a user gesture is in progress**: push external value changes only when idle (`pointerdown` sets a flag; `scrollend`/debounced timer clears it).
- CSS: `scroll-snap-type: y mandatory; scroll-snap-stop: always; overscroll-behavior: contain; touch-action: pan-y; scrollbar-width: none`, with item heights fixed in `px`/`rem` (not `%` or `dvh`), padding equal to half the viewport minus half an item so first and last values can reach the centre.
- Initialise position in `useLayoutEffect`/after measure, with no smooth behaviour on init (`scroll-behavior: auto`). Hide the wheel (visibility) until positioned.
- Use roles and keys: `role="spinbutton"` with `aria-valuenow/min/max/valuetext`, ArrowUp/ArrowDown and PageUp/PageDown, and visible `-`/`+` buttons or tap on the centre value to type via a numeric keypad (`inputmode="decimal"`). Provide this as the fallback for exact or unusual values and for long distances (for example 20 to 140 kg). Respect `prefers-reduced-motion`.
- Ergonomics: row height at least 48 px (Android's 48 dp touch-target guideline), selection band visibly marked, three columns each at least ~100 px wide at 390 px, with 8 px+ gutters. Prefer big, high-contrast tabular numerals (already in the prototype). Keep the Log button reachable by the thumb and large (at least 56 px); **put an Undo last set action on screen after every log** because sweaty or gloved fingers will misfire.
- Do not mark a prefilled value as "user-entered"; see Pitfall 11 for RIR defaults.
- Test with real touch input: Playwright with `hasTouch` and CDP touch emulation for flicks, plus a physical mid-range Android phone and an older WebView. Write a test that flicks and immediately taps Log, asserting the logged value equals the visually centred value.

**Warning signs:**
Occasional off-by-one weights in history; the wheel flickers on first render; the page scrolls when the user is trying to scroll a wheel; no keyboard path to change a value.

**Phase to address:** P3 (the single most important component; consider a dedicated spike and device test before building the rest of the live screen).

---

### Pitfall 9: Floating point and unit representation for kg (2.5 steps) and RIR (0.5 steps)

**What goes wrong:**
Storing kg as `number` and summing `weight * reps` yields `2.5 * 3 = 7.5` fine, but sums such as `0.1 + 0.2`-style errors appear when steps become 1.25 (micro-plates) or when the bodyweight is 82.3. Rendering `1429.9999999999998` as "1,430 to go" or "1,429.99" breaks the volume bar. Equality comparisons (`volume >= lastVolume`) flip at the boundary, so the bar says "1 kg to go" when you matched exactly. RIR as a float 0.5 is exactly representable, but `i * 0.5` loops and slider math introduce drift when the range or step are later configurable; CSV round-trips can turn `2.5` into `"2,5"` in some locales.

**Why it happens:**
Everything "looks" like a small decimal, so integers aren't considered.

**How to avoid:**
- Store **integer minor units**: weight as hundredths or quarter-kg integers (`weightCentikg: 8250`), RIR as half-steps (`rirHalves: 0..10`), reps as integer. Convert at the UI boundary only. This makes 1.25 and 0.5-kg bodyweight entries safe, allows a future change of step without migrating data, and makes equality exact.
- Volume as integer centikg-reps; format by integer division and `Intl.NumberFormat`. Compare in integers.
- e1RM is inherently approximate; compute in float, round once for display (1 decimal; compare after rounding so "change" doesn't show `+0.0`).
- Do not use `parseFloat` for import without a locale-neutral parser; export numbers with `.` decimal and no thousands separator, and put the unit in the column name (`weight_kg`).
- Unit tests: golden values for volume sums over 1,000 random sets compared against a `BigInt` or integer reference implementation.

**Warning signs:**
Display values with long decimals in a console log; a comparison that sometimes fails for equal-looking numbers; step constants like `0.5` appearing in domain code instead of `RIR_STEP_HALVES`.

**Phase to address:** P1 (data model; changing representation later forces a data migration).

---

### Pitfall 10: e1RM formula edge cases produce nonsense numbers and wrong "best set"

**What goes wrong:**
Epley is `w * (1 + r/30)` with effective reps `r = reps + RIR`. Edge cases that silently give odd results:
- **Reps = 1, RIR = 0:** Epley gives `w * 1.033`, so a true single at 100 kg reports an e1RM of 103.3 kg. Many implementations special-case `r = 1` to return `w`; pick one and test it. Decide whether this is intended.
- **High reps:** at 20-30 reps (and effective reps 25+) Epley overestimates badly (an e1RM above 150% of the working weight). Formulas are validated for roughly 1-10 reps (up to about 12-15 at the stretch). An isolation set of 25 reps may "beat" a heavy set of 5 on the e1RM trend and wreck the chart.
- **RIR estimates are unreliable at high RIR** (5 reps in reserve is guesswork), so effective reps overstate strength. The app caps RIR at 5; consider excluding or de-weighting sets at RIR above 3 from e1RM.
- **RIR 0.5** gives fractional effective reps; fine for the formula, but it must be consistent with how it's displayed.
- **Missing RIR** (older rows, or not recorded): treating missing as 0 understates; treating as null and then `reps + null` yields `NaN` in JS or silently drops sets.
- **Top set definition:** "top-set e1RM" must be the max e1RM across sets, not the heaviest set; define tie-breaking.
- **Bodyweight exercises:** e1RM on pull-ups uses total load = bodyweight + added; with assisted machines, added is negative; with bodyweight zero or unset, it's `0`. e1RM for dips or pull-ups with a big bodyweight component is not comparable to barbell lifts and shouldn't share a chart axis.
- **Warm-up sets:** if warm-ups are logged as normal sets, they inflate session volume, hard-set counts, average RIR, and may distort the "same set last time" prefill. The prototype has no warm-up flag. **This is a requirements gap**; see Gaps below.

**Why it happens:**
The formula is a one-liner, so edge cases are not considered until the chart looks wrong.

**How to avoid:**
- Centralise the formula in one pure module with exhaustive unit tests (table of `(w, reps, rir)` → expected). Document the policy decisions in the module header: `r=1` handling, max `effectiveReps` cap for e1RM eligibility (for example only sets with reps <= 12 contribute to the e1RM; others show "n/a" or are flagged), RIR ceiling for eligibility, null-RIR behaviour.
- Add a set `kind` (`working` default, `warmup`) in the schema in P1 even if the UI toggle comes later; excluding warm-ups from volume/e1RM/hard sets is then a query filter, not a migration.
- Bodyweight handling: see Pitfall 12. Keep e1RM keyed by exercise id, and let exercises declare `loadType: 'barbell' | 'dumbbell' | 'machine' | 'bodyweight' | 'assisted'`.
- Display "est." with the formula used in an info row (a technical-stats audience wants that).

**Warning signs:**
e1RM chart spikes after a high-rep back-off set; `NaN` or `Infinity` in a stats cell; a bodyweight exercise showing an e1RM of its added load only.

**Phase to address:** P1 (schema: set kind, nullable RIR, load type), P6 (formula policy, tests).

---

### Pitfall 11: Prefilled values logged without being touched, polluting RIR and e1RM data

**What goes wrong:**
The wheels prefill from the same set last time. The fastest workflow is tap Log without touching anything, so the RIR value is whatever last time's value was (or the "sensible default"). Over time the RIR trend, hard-set counts and RIR-adjusted e1RM are largely an echo of the defaults and the user's laziness, not measured effort. The stats section is "for technical analysis", so this quietly undermines its purpose.

**Why it happens:**
Speed of logging and data quality pull in opposite directions; a prefill is indistinguishable from a deliberate entry in the stored row.

**How to avoid:**
- Decide the RIR policy explicitly: either (a) RIR is **required to be touched** (the RIR wheel shows an un-set placeholder state and Log enabled only after touching or confirming), or (b) store `rirSource: 'prefill' | 'entered'` (or `rirTouched` boolean) so stats can filter or flag. Option (b) is cheap and non-intrusive; start with it.
- Prefill weight and reps from last time (low risk), but consider a neutral default for RIR rather than last time's.
- Make the stats show the count of sets contributing ("RIR avg over 38 of 52 sets").

**Warning signs:**
An average RIR that is nearly flat; most sets in a lift having identical RIR.

**Phase to address:** P1 (schema field), P3 (interaction decision).

---

### Pitfall 12: Volume comparisons that mislead

**What goes wrong:**
The core value is "volume left to match or beat". The baseline "last session with the same label" is fragile:
- **Different exercise sets:** last Push session had 6 exercises; today you did 4, or swapped bench for incline. Total volume comparisons then compare unlike things; the bar says you are 3,000 kg short when you simply did a shorter session.
- **Partial or aborted baselines:** the last "Legs" session was abandoned after 10 minutes, so the "volume to beat" is trivially low (or the reverse, an outlier mega-session).
- **Label drift:** "Push", "push", "Push day", "Push A" are four different baselines if the label is free text.
- **Bodyweight changes:** volume for bodyweight exercises uses `bodyweight + added`; if bodyweight is read from "current bodyweight" at render time, editing it rewrites all historical volumes and silently moves the baseline. Gaining 3 kg looks like extra training volume on pull-ups.
- **Edited/deleted history changes the baseline.** History editing is a required feature, so cached "last volume" values go stale.
- **Swap semantics:** a session-only swap should leave the session's exercises list for comparison purposes in a defined state: does swapped-in bench compare against the swapped-out exercise's last numbers, or against its own last time? "Last time" per exercise (by exercise id, regardless of label) vs. "same label" for the session total are two different baselines, and users conflate them.

**Why it happens:**
The comparison is designed from the happy path (same template, same exercises, every time), whereas the product explicitly supports improvised workouts.

**How to avoid:**
- Define the baselines in the spec and tests: (a) session bar baseline = most recent **finished** session with the same normalised label (and optionally with at least N working sets or X minutes, or the last N such sessions' median/max as a user setting); (b) per-exercise "last time" = most recent finished session containing that exercise id (any label); (c) per-exercise volume comparison always by exercise id.
- Show **comparable volume** alongside total: volume restricted to exercises present in both sessions, with a small "4 of 6 exercises shared" caption when sets differ. Do not hide the total; add the context.
- Labels are entities, not free strings: pick-or-create with case-insensitive, trimmed, whitespace-collapsed match key; rename updates all sessions.
- Snapshot **bodyweight into the session** (`bodyweightKgAtSession` or per-bodyweight-set) at creation; history is computed from the snapshot. A bodyweight log with dated entries and "closest earlier entry" lookup is the alternative. When bodyweight is missing for a bodyweight exercise, mark volume "incomplete" instead of using `0` silently.
- **Derive baselines on read** from sessions/sets; do not store "lastVolume" on templates or sessions. At this app's scale (hundreds of sessions, a few thousand sets per year) computing on read is trivially cheap and it stays correct after history edits.
- Define ties and the 100% marker precisely (integer compare), and what the bar does when there is no baseline (hide, don't show 0 to go).

**Warning signs:**
The bar reads wildly different from your intuition after a swap; a stats cell changes after editing bodyweight in Settings; two baselines for a visually identical label.

**Phase to address:** P1 (bodyweight snapshot, label entity), P3 (baseline logic, comparable volume), P5 (history edit invalidation tests).

---

### Pitfall 13: Exercise dataset licensing and messy names

**What goes wrong:**
Popular "free" exercise sources have very different terms:
- **free-exercise-db (yuhonas):** released under the Unlicense (public-domain dedication; README badge, MEDIUM-HIGH; confirm `LICENSE.md`). Safe for bundling the JSON. But the **images** have unclear provenance (a GitHub issue asks whether they are usable commercially, unanswered in my search), and 800+ entries include stretches, cardio and mobility that pollute strength autocomplete.
- **wger:** application code is AGPL-3.0-or-later; exercise data is Creative Commons **per entry** (the README says "see individual entries"; older mirrors cite CC-BY-SA 3.0). Bundling requires per-entry attribution and share-alike handling. Not "free to redistribute" in the simple sense.
- **ExerciseDB (API / RapidAPI):** terms give paid subscribers a revocable, non-transferable right, with data intended to be fetched live per request. Not bundleable, and not offline.
- **ExRx.net, MuscleWiki:** permission or paid-plan terms. Do not scrape or copy.
Beyond licence: names are inconsistent ("Barbell Bench Press", "Bench Press - Medium Grip", "Bench press"); duplicates differ only by equipment; muscle taxonomy (lats, middle back, quadriceps) is finer than the hard-sets-per-muscle-group view wants; and dataset updates can renumber entries.

**Why it happens:**
"It's on GitHub, so it's free." Dataset ids are used as foreign keys, so a dataset update breaks history.

**How to avoid:**
- Use **free-exercise-db text fields only** (name, equipment, primary muscles, category), no images, and keep a `THIRD_PARTY_NOTICES` file with source, commit hash, and licence text. Re-verify the licence file at the chosen commit before bundling; if any doubt remains, curate your own list seeded by hand (a strength-only list of 250 to 400 names takes a short session and avoids all risk).
- Do **not** use wger data unless you accept per-entry attribution and CC-BY-SA obligations; do not use ExerciseDB/ExRx/MuscleWiki.
- Build-time curation script (committed, reproducible): filter to strength categories, normalise names (title case, strip "- Medium Grip" style suffixes), dedupe by `(canonicalName, equipment)`, map muscles to a **fixed app taxonomy** (about 10-14 groups: chest, back, shoulders, biceps, triceps, quads, hamstrings, glutes, calves, core, forearms...), add aliases ("OHP", "RDL", "DB", "BB").
- On first run, **copy** the bundled exercises into the user's DB with a stable local UUID plus `sourceId` and `sourceVersion`. History references the local UUID only, never an array index or the dataset id. Dataset upgrades are additive merges keyed on `sourceId`; never delete an exercise that has history.
- Custom exercises require a muscle group (otherwise they vanish from hard-sets-per-muscle) and an equipment/load type; allow merge-duplicates and rename (rename must not break history).
- Autocomplete: tokenised prefix and substring match with alias support, diacritics and case-insensitive; rank (1) done before, by recency and frequency, (2) bundled; show last numbers. Run the match over an in-memory index built at startup (the whole list is under 1,000 names; a fuzzy lib such as uFuzzy/Fuse is fine). Test queries like "bench", "db press", "ohp", "squat" and assert top results.

**Warning signs:**
Two near-identical "Bench Press" entries in suggestions; a photo asset in the bundle with no recorded source; history rows keyed on dataset array index; stats grouped by 40 muscle strings.

**Phase to address:** P2 (licensing decision, curation script, taxonomy, stable ids, autocomplete ranking). The licensing decision gates P2 and should be made before any dataset file enters the repo.

---

### Pitfall 14: Android signing, application id and update path cause data loss or an un-updatable app

**What goes wrong:**
- Debug-signed APK installed first, then a release-signed one: Android refuses the update ("signature mismatch"), the user uninstalls to proceed, and **uninstalling deletes the WebView's IndexedDB** (private app data). Same for a lost keystore: no update is possible, ever, only a fresh install under a new key.
- Changing `applicationId` or the Capacitor origin (Pitfall 2) creates a different empty app.
- Play Console distribution adds Play App Signing and a developer-account fee and review; for a personal tool most people sideload APKs (as Jellybeam does via GitHub Releases).
- `android:allowBackup` defaults to true. Whether auto-backup to Google Drive restores WebView IndexedDB on a new device is not something to rely on `[unverified]`; make the behaviour explicit (set the attribute deliberately, and test or disable).
- Release builds with `WebView.setWebContentsDebuggingEnabled(true)` left on.

**Why it happens:**
Early dev loops use the auto-generated debug keystore; release signing is "a later problem".

**How to avoid:**
- Generate the release keystore in P7's first task, **before** the first installable build goes on the real phone. Store the keystore and its passwords in 1Password (as already used for secrets); never commit them; document the recovery.
- Use one signing config for every APK installed on the user's real phone, including nightly builds (a separate `applicationIdSuffix` for an experimental debug variant that installs side by side with its own storage is fine, and clearly labelled).
- **Before every install-over-update:** run the Export (and the rolling file backup from Pitfall 3).
- Scripted build (`./build.sh release`-style, as Jellybeam does) and attach the APK to a GitHub Release with the version name; show the version in Settings.
- Decide Play vs sideload explicitly; sideloading is the pragmatic default for a single user.

**Warning signs:**
"INSTALL_FAILED_UPDATE_INCOMPATIBLE" in adb output; the only keystore is in `~/.android/debug.keystore`; no documented release procedure.

**Phase to address:** P7 (first tasks), with the applicationId/origin pin from Pitfall 2.

---

### Pitfall 15: Schema migrations in IndexedDB break existing data

**What goes wrong:**
IndexedDB upgrades run in a `versionchange` transaction. Failure modes: an upgrade that throws leaves the DB un-openable (no data access at all); an old open tab or service-worker client holding a connection **blocks** the upgrade (`blocked` event) so the app hangs on a spinner; dev reorders or edits an already-shipped version's stores instead of adding a new version; a migration that transforms rows isn't tested against real data; the new JS bundle is served by a stale service worker against an already-upgraded database (older code with newer schema). The user is a single real user with real history; there is no staging.

**Why it happens:**
Early schema iteration is done by resetting the DB in dev, so migration paths are never exercised before real data exists.

**How to avoid:**
- Use a migration-aware wrapper (Dexie's versioned `stores()` / `upgrade()` is the usual choice); never edit a shipped version, only add a new one; keep every historical version declaration in the repo.
- Handle `versionchange` in the app (close the connection and reload/prompt) and `blocked` (tell the user to close other tabs) so an upgrade never hangs silently.
- **Automatic pre-migration snapshot:** before running an upgrade, if the DB is on an older version, write a JSON export to a rolling backup (Pitfall 3) where practical. At minimum, expose "Export" prominently when an update is available.
- Migration tests: a fixture DB per released schema version (generated from the export format), open with the current code, assert row counts and golden stats values (for example total volume for fixture sessions unchanged).
- Keep the export `schemaVersion` and the IndexedDB version in lockstep, sharing the same migration functions (Pitfall 4).
- Prefer additive changes (new optional fields, new stores) over destructive ones; do not store derived data that would need recomputation in migrations.
- Include a "storage version too new" guard: if the app code is older than the DB (for example a rolled-back build), show a clear read-only message, not corrupt reads.

**Warning signs:**
"Just clear site data" is a normal step in the dev loop; no fixtures directory; `blocked` or `versionchange` handlers are absent.

**Phase to address:** P1 (framework and fixture harness), every later phase that changes the schema (gate in the phase's definition of done).

---

### Pitfall 16: Timezone and week-boundary bugs in weekly stats and attendance

**What goes wrong:**
- Weeks are bucketed by re-deriving the date from a UTC timestamp using the **current** timezone: after travel or a timezone change, history moves between days/weeks.
- A Sunday 23:30 session that ends at 00:40 lands in next week's bucket, or splits.
- DST: adding `7 * 86400000` ms to step weeks is wrong across DST changes (a week is 167 or 169 hours); week keys repeat or skip.
- Week start differs (the ISO week starts Monday; JS `getDay()` starts Sunday; `Intl` week info varies by locale). Calendar columns and "this week" disagree.
- Empty weeks omitted from the grouped result, so the 12-week chart and "average weekly volume" ignore zero weeks, inflating the average and hiding the longest gap.
- **The current, partial week is compared to complete weeks** in "change against the average", showing a misleading drop on Tuesday.
- Weekly target changed from 3 to 4 retroactively rewrites "weeks at target" for all history.
- Two sessions on the same day: is attendance sessions or training days? A training-day calendar counts days.

**Why it happens:**
Dates are stored and manipulated as timestamps, and calendar logic is hand-rolled.

**How to avoid:**
- Store per session: `startedAt` (epoch ms, UTC), `tzOffsetMinutes` and `tz` (IANA) at the time, and a **derived and persisted `localDate` (`YYYY-MM-DD`)** computed at creation (and recomputed only if the user edits the date). All week, calendar and attendance logic runs on `localDate` strings.
- Week keys from date arithmetic on calendar dates (date-fns/Temporal on `YYYY-MM-DD`, never ms arithmetic). Week start = Monday as a setting with a single source of truth used by every chart and the calendar.
- Attribute a session to the **start** date even if it crosses midnight.
- Generate a **dense** list of weeks for the requested range (fill zeros) before computing averages, gaps and streaks of at-target weeks. Exclude the current partial week from the "average" and show it as "this week so far" against the target.
- Define attendance explicitly: sessions per week = count of finished sessions; training days = distinct `localDate`. Pick the primary metric and label both clearly.
- Store the weekly target with an `effectiveFrom` date (a small `targetHistory` list) or accept and document that changing it recalculates the history; make it a conscious choice.
- Tests with a fake clock: DST transition weeks (Europe, spring-forward and fall-back), midnight-crossing sessions, year boundary (ISO week 53, 1 Jan in week 52), travel (+10 h offset), empty periods.

**Warning signs:**
Stats differ between the calendar and the chart; a test that only runs in one TZ; `new Date(ts).getDay()` in stats code; week count = 11 or 13 in a "12 week" view.

**Phase to address:** P1 (`localDate`, tz fields in schema), P6 (dense weeks, partial-week rule, fake-clock tests).

---

### Pitfall 17: Android wrapper UX: back button, system bars, keyboard, WebView version

**What goes wrong:**
- **Back button / gesture:** the hardware or gesture Back closes the app (or exits mid-workout) because the SPA uses in-memory routing; or goes back through five wheel-sheet states. Android 13+ predictive back adds animation and gesture confusion. With an active session this can feel like losing data (it isn't, if Pitfall 5 is done, but it must feel safe).
- **Edge-to-edge (Android 15):** apps targeting SDK 35 get edge-to-edge enforced; Capacitor 7 relies on `android.adjustMarginsForEdgeToEdge` and community plugins, and Capacitor 8 moved to a built-in System Bars plugin and removed that option (search results, MEDIUM). `env(safe-area-inset-*)` returns 0 if `viewport-fit=cover` is missing or on older WebViews, so the bottom nav (Train/Workouts/Stats) collides with the gesture bar and the status bar overlaps the header (many Ionic forum threads, MEDIUM).
- **Keyboard overlap:** the swap-exercise autocomplete input is at the bottom of a sheet; the soft keyboard covers the results, or the layout resizes and the wheel sheet jumps. On some WebView versions the bottom inset is wrong while the IME is visible (Capgo reference, MEDIUM).
- **WebView version:** the Android System WebView is updated through Play and can be old on some devices; CSS features (`scroll-snap-stop`, `dvh`, `:has()`, `scrollend`) and APIs may be absent. Capacitor's default minimum WebView is Chrome 60 (docs), far below what the wheel needs.
- Capacitor 8 (announced 2025-12-08) raises build requirements (community guides say minSdk 24, SDK 36, Java 21, recent Android Studio); check the current official support policy before choosing the major `[verify]`.

**Why it happens:**
The wrapper is "just a WebView", and testing is done on a desktop browser or a single recent Pixel.

**How to avoid:**
- Use the router history for navigation (each screen a history entry; the live-workout screen is the root of the Train stack) and register Capacitor's `App` `backButton` listener: on an active session's root screen, **confirm "Leave? Your session is saved"** or send the app to background (`App.minimizeApp()`) instead of exiting; close sheets/pickers first. Test the Android gesture and the 3-button navigation.
- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">` (the last property is for keyboard behaviour in modern Chromium `[verify support in target WebView]`). Use `env(safe-area-inset-*)` with a fallback padding and test on a gesture-nav device and a 3-button device. Follow the safe-area plugin recommended for the chosen Capacitor major.
- Position the swap autocomplete at the **top** of the sheet (results below the input and above the keyboard), or scroll the focused input into view with `visualViewport` handling.
- Raise `android.minWebViewVersion` to the lowest version that supports the features used (scroll-snap-stop, `dvh`), and feature-detect with a visible, non-blocking fallback (for example fall back to `-`/`+` steppers if wheels misbehave).
- Pin the toolchain (Capacitor major, AGP, Gradle) in the repo, build in a container or script, and keep a small device matrix: one current phone, one older Android (API 26-30 with an older WebView), one emulator with a deliberately stale WebView.
- Disable text-size scaling surprises: test with the OS font scale at 130 to 150%, and with display-size changes; prototype uses fixed 390 px design width.

**Warning signs:**
Bottom nav under the gesture bar; status bar covering the title; tapping the input hides the suggestions; first Back press exits the app.

**Phase to address:** P7, with the live-screen layout constraints (top-anchored autocomplete, safe-area padding variables) established in P3.

---

### Pitfall 18: Scope creep into gamification and motivational features (explicitly forbidden)

**What goes wrong:**
The domain default is to add pep: streak flames, PR confetti, "Great job!" toasts, badges, motivational empty states, red/green shaming of weeks, "you crushed it" summaries, achievement emojis, haptic fanfare when the volume bar fills. The user has stated "I don't want motivational bullshit" and recorded it in memory: the app is tracking, prescriptive info and stats only. Gamification also creeps in through UI libraries and templates (default "Welcome back!" copy, empty-state illustrations) and through attendance features. A "current streak" counter is the most tempting borderline feature; "weeks at target" and "longest gap" (both in scope) are factual, while a celebratory streak is not.

**Why it happens:**
Fitness-app conventions, component library default strings, and the instinct that attendance trackers need "engagement".

**How to avoid:**
- Add a **copy and feature guardrail** to the UI phase's definition of done: no exclamation marks, no emoji, no congratulatory or second-person encouragement in any string; empty states state facts and the next action ("No sessions yet. Start a workout."). Bundle all UI strings in one file so they can be reviewed in a single diff, and add a lint or grep check (`!`, emoji ranges, words such as "great", "crush", "streak", "keep it up", "badge", "congrat").
- Volume bar reaching 100%: a neutral state change only (the marker is passed; the text may read "+120 over"), no animation or sound beyond the existing set-logged feedback.
- Present attendance as facts: counts, longest gap, target vs actual. Colour should encode state (met/not met) in neutral fashion, not praise or blame; avoid red "failure" framing for missed weeks.
- Keep a visible Out-of-Scope list in each plan, including adjacent temptations that are not in requirements: auto-progression suggestions, plate calculators, program builders, lb units, RPE, cloud sync, social/sharing, history import. Any such idea goes to a backlog, not a phase.
- Review prototype `specs/app.html` strings against the guardrail before they are copied into code.

**Warning signs:**
Any PR with an animation named "confetti"/"celebrate", the word "streak" in code, a new dependency for illustrations or a toast library with default success messages.

**Phase to address:** Every UI phase (P3, P5, P6), enforced by the checklist; include the copy lint in P1's tooling.

---

## Moderate Pitfalls

### Pitfall 19: Service worker caching traps (stale app, broken offline first load)

**What goes wrong:** The PWA installs but the first offline launch fails because the app shell or the exercise dataset isn't precached; or an old service worker serves an old bundle after a deploy; or a dev loop with a SW makes changes not appear.
**Prevention:** Use a build-integrated precache (Workbox/vite-plugin-pwa) including the dataset JSON; set an explicit update policy (see Pitfall 5); test with DevTools offline and airplane mode on the real device after a fresh install; version the cache and clean old caches; do not cache API calls because there are none. In the Capacitor app the assets are bundled in the APK, so the SW is unnecessary there (disable it to avoid two update systems).
**Phase:** P7 (and P1 tooling choice).

### Pitfall 20: Template mutation semantics (silent changes to saved workouts)

**What goes wrong:** A session started from a template is mutated in place (swap, remove, add) and the template changes; or the Finish "update the saved workout" prompt applies a diff incorrectly when the same exercise was swapped twice or reordered.
**Prevention:** Copy template exercises into the session at start (the session owns its list with `templateId` and `originalOrder`); at Finish compute a simple diff (added/removed/swapped/reordered) and show it before applying; applying is an explicit action; the default is "keep template as is". Never reference template rows from set rows.
**Phase:** P5.

### Pitfall 21: History edit and delete cascades

**What goes wrong:** Deleting a session leaves orphaned sets or leaves "last time" caches stale; editing a set's weight does not recompute the e1RM best or the attendance count; deleting an exercise with history breaks sessions that reference it.
**Prevention:** Single-transaction deletes across stores; soft-delete exercises (archived flag) when history exists; derive all stats on read (Pitfall 12); test that edit and delete change stats in expected ways (fixtures).
**Phase:** P5, regression in P6.

### Pitfall 22: Importing untrusted or oversized JSON; unsafe rendering

**What goes wrong:** An import file (or a custom exercise name) containing markup is injected with `innerHTML`; a huge file freezes the UI thread; keys such as `__proto__` pollute objects.
**Prevention:** Framework escaping only, no `dangerouslySetInnerHTML`/`v-html` for user text; schema validation with strict object types and size limits; parse in a worker if the file is large (still small at this scale: a year is under a few MB); `Object.create(null)` or `Map` for keyed lookups built from imported data.
**Phase:** P1.

### Pitfall 23: Derived-data denormalisation too early

**What goes wrong:** Weekly volume, "hard sets" or e1RM bests are stored as materialised aggregates "for speed" and then drift out of sync after history edits, imports and formula changes.
**Prevention:** At this scale (roughly 3 sessions/week x about 20 sets, i.e. about 3,000 sets/year, 15,000 over five years) compute on read with indexes (`[exerciseId+loggedAt]`, `localDate`), memoise per screen. Introduce a cache only after measuring a slow screen on a mid-range Android phone, and make it rebuildable.
**Phase:** P6.

### Pitfall 24: Reps/RIR wheel ranges and exotic inputs

**What goes wrong:** Reps wheel 1-30 misses 40-rep calf sets or a 0-rep failed attempt; kg range cap blocks a heavy deadlift or fails for assisted (negative) loads and for bodyweight exercises where added load is 0; users can't enter 1.25 kg microplates; RIR 0.5 vs 0 semantics are forgotten in tooltips (0 failure, 0.5 partial rep left, 1 one full rep) and mislabelled "RPE".
**Prevention:** Configurable ranges per exercise load type (bodyweight: added load from -80 to +100; barbell: 0 to 400); allow keypad entry as the escape hatch (Pitfall 8); put the RIR meaning in a persistent help line on the log sheet; never use the word RPE.
**Phase:** P3.

---

## Minor Pitfalls

### Pitfall 25: Misc gotchas

- **iOS Safari PWA** is not a target (Android user). Note that iOS has its own, stricter storage eviction for non-installed sites; document as unsupported rather than half-support it.
- **Audio/vibration unlock:** `AudioContext` stays suspended until a user gesture; `navigator.vibrate` needs prior user activation and is not available on iOS. Prime the AudioContext at the first Log tap.
- **Tabular numerals / font loading offline:** Space Grotesk and Inter must be self-hosted and precached; a Google Fonts `<link>` fails offline and the numbers shift width on swap.
- **Locale:** `toLocaleString` for thousands separators (the prototype shows "1,430") in the device locale may print "1.430"; pick a fixed format or `Intl` with a fixed locale for consistency with the prototype.
- **Number input:** avoid `<input type=number>` for kg on mobile (spinners, locale commas); use `inputmode="decimal"` with a parser.
- **Debug leftovers:** remote WebView debugging and verbose logging off in release builds.
- **Duplicate set submission:** double-tap on Log writes twice; disable for ~300 ms and de-dupe by client-generated id.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Float kg and RIR in the DB | No conversion code | Equality bugs; step changes need migration | Never; use integer minor units from P1 |
| Auto-increment ids | Simpler | No idempotent merge between PWA and app imports | Never; UUID/ULID from P1 |
| Persist live session on Finish only | Simple state | Lost workouts on process death | Never |
| Counting-down interval for rest timer | 5 lines of code | Drift, throttling, wrong alerts | Never; store `restEndsAt` |
| Free-text session labels | Fast to build | Fractured baselines | Only if normalised match key is used |
| Materialised stats aggregates | Fast charts | Stale after edits and imports | Only after measured slowness, rebuildable |
| Skipping fixture-based migration tests | Faster early phases | Real user data broken by an upgrade | Never once real data exists on the phone |
| Debug keystore for first sideload | Skip signing setup | Update requires uninstall = data loss | Never on the user's phone |
| Bundling dataset images | Nicer autocomplete | Licence and APK-size risk | Never without a documented licence |
| Global `Date` arithmetic for weeks | Quick | DST/TZ bugs | Never; operate on `localDate` strings |
| Skipping warm-up flag in schema | Less UI | Inflated volume/e1RM, schema migration later | Only the UI toggle may wait; the field must exist in P1 |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| IndexedDB wrapper (Dexie or similar) | Editing shipped versions; no `versionchange`/`blocked` handling | Additive versions, handlers, fixtures |
| `navigator.storage.persist()` | Calling on load; assuming `true` on WebView | Call after a gesture; show status; rely on backups |
| Capacitor Local Notifications | Not requesting POST_NOTIFICATIONS (Android 13+), no exact-alarm handling, no cancel | Contextual request, `allowWhileIdle`, fallback, cancel on early log |
| Capacitor Filesystem/Share | Using Blob `<a download>` | Native file write plus Share sheet; verify on device |
| Capacitor App plugin | Ignoring `backButton` | Handler with confirm/minimise and sheet-first closing |
| Screen Wake Lock | Acquire once | Re-acquire on visibility, release on finish |
| Exercise dataset (free-exercise-db) | Using dataset ids/array index as FKs; bundling images | Local UUIDs plus `sourceId`; text fields only; notices file |
| Service worker (vite-plugin-pwa/Workbox) | Auto-reload on update; dataset not precached | Prompt-on-update; precache dataset; disable in Capacitor build |
| Google Fonts | Runtime link | Self-host and precache |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Rendering all history on the Stats screen | Slow first paint | Query by range using indexes, aggregate by week in one pass | Not before ~50k sets, but low-end phones suffer earlier with chart libraries; measure |
| Re-running autocomplete over the dataset per keystroke without an index | Input lag on swap sheet | Build the search index once, debounce 50 ms | 1,000+ names on a slow phone |
| Wheel with all items as DOM nodes plus heavy per-item components | Janky flick | Plain text nodes, CSS only, or windowing for long ranges | Ranges over ~300 items |
| `onScroll` writing React state on every frame | Dropped frames | Read at settle; use refs | Always on mid-range devices |
| Full-store reads during live logging | Sluggish Log tap | Cache last-time lookups per active session at start | Thousands of sets |
| Chart library with SVG per point | Slow 1-year ranges | Aggregate to weekly points (52 max) | Never with weekly aggregation |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Rendering custom exercise names/labels or imported text as HTML | XSS inside the app origin (reads the whole DB) | Framework escaping only |
| Importing without schema validation | Corrupted DB, prototype pollution | Strict validation, size limits |
| Leaving WebView debugging enabled in release | Local data inspectable over USB | Disabled in release |
| Committing keystore or passwords | Loss of signing control | 1Password; `.gitignore`; CI secrets |
| `allowBackup` implicit | Unintended data copy to cloud backup or unexpected restores | Set explicitly and test |
| Exported backup files left in shared storage | Body-weight and training data readable by other apps (low risk) | Use app-private or user-chosen location |

Risk level is low overall (single user, no network). The data-integrity risks above matter far more than confidentiality.

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Log button reads a settling wheel | Wrong weights logged unnoticed | Read live index; undo last set |
| No undo after Log | Sweaty-finger errors permanent until history edit | One-tap undo/edit last set on the log screen |
| Requiring several taps per set | Slower than the app being replaced | Prefill; one tap to log when unchanged |
| Long wheel travel (20 to 140 kg) | Seconds lost per exercise | Tap-to-type; +/- steppers; prefill from last time |
| Swap autocomplete hidden by keyboard | Cannot pick an exercise | Top-anchored input; `visualViewport` handling |
| Rest timer silent when backgrounded in the PWA | Missed rests | Wake lock plus clear limitation; native notification on Android |
| Baseline silently changes after a swap | Distrust of the volume bar | Show "N of M exercises shared" context |
| Small taps on 3 narrow columns | Misses | 48 px+ rows, spaced columns, large Log button |
| Back closes app mid-workout | Fear of data loss | Intercept Back; confirm or minimise |
| Motivational copy | Violates stated requirement | Copy guardrail and lint |
| No visible backup status | Silent data risk | "Last backup" line in Settings and on Start when stale |

## "Looks Done But Isn't" Checklist

- [ ] **Offline:** often missing the exercise dataset and fonts in the precache. Verify by installing fresh, enabling airplane mode and cold-starting on the phone.
- [ ] **Export:** often only tested on desktop. Verify on the Android app that a file lands in a findable location, then import it into a clean install.
- [ ] **Import:** often missing version handling. Verify with fixture exports from every released schema version and with a too-new export.
- [ ] **Live session persistence:** verify kill app (`adb shell am force-stop`), reopen, and all logged sets and the session state are present and routed to.
- [ ] **Rest timer:** verify 90 s timer with the screen locked for 2 min (PWA: shows correct time on return; Android: notification arrives, once, and is cancelled if the next set is logged early).
- [ ] **Wake lock:** verify it persists across app switch and returns; released on Finish.
- [ ] **Wheels:** verify flick-then-tap-Log logs the visually centred value; keyboard/steppers path works; page doesn't scroll when touching a wheel.
- [ ] **Safe areas and keyboard:** verify on a gesture-nav and a 3-button-nav device, with keyboard open in the swap sheet.
- [ ] **Back button:** verify behaviour on every screen and on an active session.
- [ ] **Stats:** verify with a fake clock across DST and a midnight-crossing session; zero weeks included; partial week excluded from the average.
- [ ] **Volume bar:** verify exact-equality case, no-baseline case, swapped-exercise case, and bodyweight change case.
- [ ] **Bodyweight exercises:** verify assisted (negative added load), unset bodyweight, and that changing bodyweight doesn't rewrite history.
- [ ] **Release build:** verify it is signed with the permanent keystore and installs over the previous build without uninstalling.
- [ ] **Dataset:** verify `THIRD_PARTY_NOTICES` lists source, commit and licence; no images without recorded licence.
- [ ] **Copy:** verify the lint passes and a manual read of every empty state and toast.

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Storage wiped (eviction/clear data/uninstall) | HIGH if no backup; LOW with a recent export | Restore from the last JSON export or rolling backup file; otherwise the history is lost |
| Divergent PWA and app histories | MEDIUM | Export both; merge-import by UUID (needs UUID ids from P1); otherwise manual re-entry |
| Broken migration | MEDIUM-HIGH | Restore the pre-migration snapshot export into a fixed build; fix the migration, add the fixture |
| Wrong weights logged by wheel bug | LOW-MEDIUM | History edit (a requirement); no automatic detection, so a fix to the wheel plus user review |
| Lost release keystore | HIGH | Export, uninstall, install a new-key build, import (data preserved only via export); future updates use the new key |
| Floating point volumes in history | HIGH | A data migration to integer units; avoided by P1 decision |
| Week bucketing wrong after TZ change | MEDIUM | If `localDate` is persisted, recompute is trivial; otherwise back-fill from `startedAt` using best-guess tz |
| Dataset licence problem found later | MEDIUM | Replace the bundled list with a curated one; because ids are local UUIDs plus `sourceId`, history is retained |
| Stale baseline cache | LOW | Rebuild; prefer derive-on-read |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| 1. Jellybeam premise wrong | Pre-P1 stack decision | PROJECT.md updated; wrapper choice recorded |
| 2. Two storage silos | P1 (UUIDs, merge import), P7 (pin origin/appId) | Merge-import test; config guard test |
| 3. Eviction / persist | P1 (+P7) | `persisted()` shown; restore into clean profile passes |
| 4. Export/import versioning and Android file save | P1, P7 | Round-trip test; real-device export |
| 5. Live session persistence | P3, P4 | Kill-and-restore automated test |
| 6. Rest timer | P4, P7 | Locked-screen matrix; notification cancel test |
| 7. Wake lock | P4 | Acquire/release/reacquire test on device |
| 8. Wheel picker | P3 (spike first) | Flick-then-tap test; keyboard path; real touch devices |
| 9. Float/units | P1 | Integer-reference property test |
| 10. e1RM edges | P1 (schema), P6 (formula) | Table-driven tests incl. r=1, high reps, null RIR |
| 11. Prefilled RIR pollution | P1, P3 | `rirSource` stored; stats show contributing set counts |
| 12. Misleading volume comparisons | P1, P3, P5 | Scenario tests: swap, partial baseline, bodyweight change, edit history |
| 13. Dataset licence and names | P2 | Notices file; curation script; autocomplete ranking tests |
| 14. Signing / appId | P7 | Install-over-update succeeds; keystore in 1Password |
| 15. IndexedDB migrations | P1 (+ every schema change) | Fixture per version; blocked/versionchange handlers |
| 16. Timezone/week boundaries | P1 (`localDate`), P6 | Fake-clock suite (DST, midnight, travel, year edge) |
| 17. Android wrapper UX | P3 (layout rules), P7 | Device matrix incl. old WebView, gesture and 3-button nav |
| 18. Gamification creep | All UI phases | Copy lint; checklist in each plan |
| 19. Service worker | P7 | Fresh install, airplane mode cold start |
| 20. Template mutation | P5 | Diff-and-confirm tests |
| 21. History edit cascades | P5/P6 | Edit/delete changes stats consistently |
| 22. Import safety | P1 | Malformed and oversized file tests |
| 23. Premature aggregates | P6 | No stored aggregates without a measured need |
| 24. Wheel ranges | P3 | Assisted, 40-rep, 1.25 kg cases |

## Phase-Specific Research Flags

| Phase Topic | Likely Pitfall | Mitigation | Needs deeper research? |
|-------------|----------------|------------|------------------------|
| Stack and wrapper choice | Jellybeam is not a web wrapper (1); TWA vs Capacitor storage (2) | Decide and record; spike | **Yes**: a short Capacitor-vs-TWA spike confirming IndexedDB isolation, persist() in WebView, file save, and notification path |
| Data foundation | Units (9), UUIDs (2), localDate (16), set kind/RIR source (10, 11), migrations harness (15), export format (4) | Decide in P1; these are costly to retrofit | No (patterns standard), but needs decisions before coding |
| Exercise dataset | Licence (13) | Text-only, free-exercise-db at a pinned commit, verify LICENSE; or hand-curate | Light: verify the licence file at the chosen commit |
| Wheel picker | Stale-read, jitter, accessibility (8) | Spike on a real device before building the live screen | **Yes**: component-level prototype with real touch testing |
| Rest timer and notifications | Backgrounding, Android 13/14 permissions, exact alarms (6, 7) | `restEndsAt` model; native notifications on Android | **Yes**: confirm current Capacitor Local Notifications behaviour on the target Android version and Play vs sideload policy |
| Stats | Partial week, DST, e1RM policy (10, 16) | Dense weeks; fake-clock tests; documented formula policy | No |
| Android packaging | Signing, origin pin, back, safe area, keyboard, WebView version (2, 14, 17) | Early shell, device matrix | **Yes**: confirm the Capacitor major (7 vs 8), edge-to-edge handling and minimum WebView |

## Gaps to Address

- **Warm-up sets** are not in the requirements. Without a flag they inflate volume, hard sets and average RIR. Recommendation: add the schema field in P1 and decide the UI in P3.
- **Baseline definition** ("last session with same label") needs a product decision on partial or aborted baselines, minimum set count, and whether to compare against last, best or median (Pitfall 12).
- **e1RM eligibility policy** (rep cap, RIR ceiling, `r=1` rule) needs a decision from the user (Pitfall 10).
- **Device of record** (PWA vs Android) needs an explicit user decision (Pitfall 2).
- **Attendance definition** (sessions vs training days; weekly target history) needs a decision (Pitfall 16).
- Not verified in this research: whether Android WebView exposes `navigator.wakeLock` and `navigator.storage.persist()` in current versions; Blob-download behaviour in the Capacitor WebView; the IndexedDB sharing between TWA and Chrome PWA; the current Capacitor 7 vs 8 recommendation and minSdk; Chromium's current `persist()` heuristics (the 2016 list may be outdated). These belong in the stack spike.

## Sources

- Jellybeam README (github.com/packetinspector/jellybeam), fetched: native Android TV client, Kotlin/Compose over Rust core, Docker-based build, APKs via GitHub Releases. Confidence HIGH that it is not a web wrapper.
- Capacitor Data Storage guide (capacitorjs.com/docs/guides/storage), fetched: OS can reclaim WebView local storage; IndexedDB likewise at least on iOS; `persist()` available on Android; Preferences and SQLite recommended. HIGH.
- Capacitor Local Notifications API docs and Android 14 exact-alarm behaviour (capacitorjs.com/docs/apis/local-notifications; developer.android.com/about/versions/14/changes/schedule-exact-alarms), via search summaries: Android 13 permission, `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM`, inexact fallback, `allowWhileIdle`. HIGH-MEDIUM.
- Chrome Screen Wake Lock docs (developer.chrome.com/docs/capabilities/web-apis/wake-lock) and MDN: lock released on tab hidden; re-acquire on `visibilitychange`. HIGH.
- web.dev Persistent storage and the Chromium "Intent to Ship: Durable storage" thread: silent `persist()` heuristics (2016 list), guidance to call after a gesture; experiment thread says unsupported in Android WebView. MEDIUM (dated).
- Chromium blog / architecture doc on TWAs: TWA shares stored data and cookies with Chrome. MEDIUM; IndexedDB specifically unconfirmed.
- Capawesome, Capgo, DEV Community and Ionic forum threads on Capacitor 7/8 edge-to-edge, `env(safe-area-inset-*)` returning 0, Android 15 enforcement, Capacitor 8 requirements (announced 2025-12-08). MEDIUM (community sources).
- free-exercise-db (github.com/yuhonas/free-exercise-db): Unlicense; image provenance question in issues. MEDIUM-HIGH.
- wger project README: AGPL-3.0+ code, per-entry Creative Commons data. MEDIUM.
- ExerciseDB API terms of use (exercisedb.notion.site, via search): subscriber-only revocable right, live-fetch intent. MEDIUM.
- ExRx.net licensing and API FAQ, MuscleWiki API terms: permission/paid terms. MEDIUM.
- Project documents: `/Users/jop/Documents/Projects/jophj/training/.planning/PROJECT.md`, `/Users/jop/Documents/Projects/jophj/training/specs/notes/training-app.md`.
- Items tagged `[unverified]` or `[verify]` come from general platform knowledge, not fetched sources, and are LOW-MEDIUM confidence. They are listed so the stack spike can settle them.

---
*Pitfalls research for: local-first offline weight-training logger (PWA plus Android wrapper)*
*Researched: 2026-12-04*
