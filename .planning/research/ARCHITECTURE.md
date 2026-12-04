# Architecture Research

**Domain:** Local-first, offline, single-user weight-training logger (web PWA plus Android wrapper, one codebase, no backend)
**Researched:** 2026-12-04
**Confidence:** MEDIUM-HIGH. The data model, derived-stats approach and layering are well-established patterns at this data scale (HIGH). The Android notification and WebView storage specifics are MEDIUM, because they rest on docs and forum reports and need a device spike (see Research Flags).

## Read This First: Two Findings That Change Assumptions

1. **Jellybeam is not a web wrapper.** The repository describes itself as a "Native Android TV client for Jellyfin. Kotlin/Compose over a Rust core" with a SQLite mirror, Media3/ExoPlayer, Gradle and cargo-ndk (README, fetched 2026-12-04). It does not use Capacitor, TWA or Cordova. PROJECT.md says to "copy its native-packaging approach" and also says "one web codebase, wrapped". The two statements conflict. This document assumes the binding constraint is **one web codebase**. It assumes **Capacitor** is the wrapper, behind a platform-adapter seam so the choice stays swappable (see "Platform ports"). STACK.md and the roadmap should record this as an explicit decision. Confidence: HIGH that Jellybeam is native. MEDIUM that Capacitor is the right wrapper, which is a STACK.md call.
2. **A PWA cannot alert you when a rest timer ends while backgrounded.** Notification Triggers (scheduled local notifications) never shipped. Chrome's docs list the origin trial as complete and the launch as not started. Web Push needs a server. A service-worker `setTimeout` dies when the worker is terminated. So: web = in-app alert only (sound, vibration and on-return catch-up). Android wrapper = a real scheduled local notification. The timer design below is built around this asymmetry.

## Standard Architecture

### System Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                         UI LAYER (screens)                            │
│  Train/Start  LiveWorkout  LogSetSheet  SwapSheet  Workouts          │
│  WorkoutEditor  History  SessionEdit  Stats  Settings  Backup        │
└───────┬──────────────────────┬──────────────────────────┬────────────┘
        │ read: live queries   │ write: commands          │ derive
        ▼                      ▼                          ▼
┌───────────────────┐  ┌──────────────────────┐  ┌──────────────────────────┐
│  QUERY LAYER      │  │  COMMAND / SERVICE   │  │  DOMAIN LAYER            │
│  (selectors)      │  │  LAYER (use-cases)   │  │  PURE FUNCTIONS, no I/O  │
│  loadLastTime     │  │  startSession        │  │  volume, e1RM (Epley),   │
│  loadStatsInput   │  │  logSet / editSet    │  │  lastTime, prefill,      │
│  autocomplete idx │  │  swap/add/remove ex. │  │  weekly/muscle/RIR       │
│  activeSession    │  │  finishSession       │  │  stats, attendance,      │
└─────────┬─────────┘  │  applyTemplateDiff   │  │  diffTemplate,           │
          │            │  export / import     │  │  bodyweightAt, week math │
          │            └──────────┬───────────┘  └──────────────────────────┘
          │                       │  ▲ called by both query and command layers
          ▼                       ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    STORAGE LAYER (repositories)                       │
│  Dexie (IndexedDB): exercises templates sessions sessionExercises     │
│  sets bodyweights settings meta     + schema versions / upgraders     │
└──────────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────────┐
│                       PLATFORM PORTS (adapters)                       │
│  RestAlerts   FileExport/Import   Haptics   KeepAwake   PersistStore  │
│  web adapter (in-app only)  |  Capacitor adapter (native)             │
└──────────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────────┐
│  STATIC ASSETS: bundled exercise dataset (JSON, versioned),           │
│  service worker precache (app shell + dataset)                        │
└──────────────────────────────────────────────────────────────────────┘
```

Direction of dependency: UI → (query | command) → (domain + storage). **Domain depends on nothing**: it takes plain arrays and returns plain values. Storage never imports domain. Commands orchestrate "read rows, call domain, write rows" inside one DB transaction.

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| Storage layer | Schema, versioned migrations, CRUD repositories, transactions, bundled-dataset seeding | Dexie 4 over IndexedDB (same code in the browser and the Capacitor WebView) |
| Domain layer | All calculation and rules. Volume, e1RM, last-time, prefill, stats, attendance, template diff, export migration | Pure TypeScript functions, unit-tested with fixtures, no `Date.now()` or DB access (clock injected) |
| Query layer | Turns repositories plus domain into the exact view-model a screen needs; reactive | `useLiveQuery`-style hooks wrapping `loadX()` async functions; `loadX()` stays testable on its own |
| Command layer | Use-cases that mutate. Each is one transaction | `startSession`, `logSet`, `finishSession`, `applyTemplateChanges`, `importBackup`... |
| Active-session store | Does not exist as a separate store. The DB **is** the active session state | Screens subscribe to live queries on the `active` session |
| Ephemeral UI state | Open sheet, wheel position before commit, text in autocomplete | Component state (or a tiny Zustand store). Never the source of truth for data |
| Rest-timer service | Timestamp-based countdown plus alert scheduling via `RestAlerts` port | One module, persisted `{startedAt, durationMs}` |
| Exercise search index | In-memory ranked autocomplete (used-before above bundled) | Built at boot from the `exercises` table plus a usage map; rebuilt on change |
| Platform ports | Hide web-vs-Capacitor differences | TS interfaces plus two adapters, selected once at boot via `Capacitor.isNativePlatform()` |
| Export/Import | Versioned JSON backup (round-trip), CSV export (lossy, one-way) | Domain `serialize`/`migrate`/`validate` plus the FileExport port |

## Recommended Project Structure

```
src/
├── domain/                  # PURE. No imports from db/, ui/, platform/. 100% unit-tested.
│   ├── types.ts             # Exercise, Template, Session, SessionExercise, SetEntry, ...
│   ├── volume.ts            # setVolume, sessionVolume, effectiveLoad (bodyweight)
│   ├── e1rm.ts              # epleyRir(kg, reps, rir)
│   ├── lastTime.ts          # pickLastTime, prefillSet
│   ├── stats/               # weeklyVolume, hardSets, avgRir, e1rmSeries, attendance
│   ├── time.ts              # localDate(ts, tz), weekKey(date, weekStartsOn)
│   ├── templateDiff.ts      # diffTemplate, applyTemplateChanges
│   ├── backup/              # schema (zod/valibot), migrations v1->vN, serialize, toCsv
│   └── bodyweight.ts        # bodyweightAt(entries, ts)
├── db/
│   ├── schema.ts            # Dexie class, version blocks, upgraders
│   ├── repos/               # sessions.ts sets.ts templates.ts exercises.ts bodyweight.ts settings.ts
│   ├── seed.ts              # bundled dataset -> exercises table (idempotent, by stable id)
│   └── tx.ts                # helper to run a command in one rw transaction
├── app/
│   ├── commands/            # startSession, logSet, ... (call repos + domain inside tx)
│   ├── queries/             # loadActiveSession, loadLastTime, loadStatsInput, searchExercises
│   └── restTimer.ts         # timestamp countdown + RestAlerts orchestration
├── platform/
│   ├── ports.ts             # RestAlerts, FileExport, Haptics, KeepAwake, PersistStorage
│   ├── web.ts               # adapters for the browser/PWA
│   └── capacitor.ts         # adapters for the Android wrapper
├── ui/
│   ├── screens/             # Train, LiveWorkout, Workouts, WorkoutEditor, History, SessionEdit, Stats, Settings
│   ├── components/          # WheelPicker, VolumeBar, SetRow, ExerciseCard, ExerciseAutocomplete
│   └── theme/               # tokens from specs/app.html (dark theme, lime accent)
├── assets/exercises.v1.json # bundled open-licensed dataset
└── main.tsx                 # boot: open db -> migrate -> seed -> request persist -> pick adapters -> render
```

### Structure Rationale

- **`domain/` has zero imports from anywhere else.** Every number the user sees (volume bar, e1RM, hard sets) is a bug magnet. Pure functions with a fixture-driven test suite are the cheapest way to get them right, and they let phases be verified without a UI.
- **`commands/` vs `queries/`.** Mutations are explicit and transactional (the durability requirement lives here). Reads are reactive. This keeps "write each set immediately" a property of one function (`logSet`) and not of every component.
- **`platform/` ports.** Rest alerts, file export and keep-awake are the only places web and Android genuinely differ. Isolating them means the other 95% of the app is platform-agnostic and testable in a plain browser.
- Framework note: the prototype is a single bundled HTML file and PROJECT.md does not fix a UI framework. The examples assume TypeScript, and the hooks assume React. The layering is framework-neutral. STACK.md owns the framework choice.

## Data Model

### Decision: normalized tables in IndexedDB via Dexie, not documents, not SQLite

**Normalized, with four levels (session → sessionExercise → set).** Reasons:
- Sets are written one at a time, mid-workout. A set is a tiny row. Writing it must not rewrite a whole session document (larger write, more corruption exposure, harder to make atomic with a concurrent edit).
- History editing ("fix mistakes") targets one set or one session exercise.
- Stats need "all sets for exercise X" and "all sets in date range", which are index scans over a flat table.

**Dexie/IndexedDB over SQLite.** Volume is tiny: roughly 5 sessions/week × ~20 sets ≈ 5k sets/year, so ~25–50k rows after 5–10 years. IndexedDB with a few indexes plus in-memory aggregation is far faster than needed. SQLite would add a cost for one-codebase delivery. It needs `@capacitor-community/sqlite` natively and `sqlite-wasm`/OPFS or `jeep-sqlite` in the browser, which is two engines, two bug surfaces and a WASM payload. Dexie runs identically in both. Revisit only if the app grows ad-hoc analytics needs (it won't, per scope). Confidence: HIGH.

**Identifiers:** client-generated string IDs (ULID or nanoid; ULID sorts by creation time). Never auto-increment integers. This makes merge-import idempotent and avoids ID collisions on restore. Bundled exercises get stable human IDs (`bundled:barbell-bench-press`), customs get `custom:<ulid>`.

**Time:** every instant is epoch-ms UTC (`startedAt`, `endedAt`, `loggedAt`). Each session also stores a frozen `localDate` (`'2026-12-04'`), set at start. Weekly buckets and attendance use `localDate`, not a recomputation from the current timezone. This stays correct across travel, DST and export/import between devices. Week start is a setting (`weekStartsOn`, default Monday).

### Entities

```ts
// ---- Exercises ----
interface Exercise {
  id: string;                    // 'bundled:<slug>' | 'custom:<ulid>'
  name: string;
  nameKey: string;               // normalized lowercase/diacritic-stripped, for search + dedupe
  equipment: string | null;
  primaryMuscle: MuscleGroup;    // closed enum; stats group by this
  loadType: 'external' | 'bodyweight';   // bodyweight => volume = (bodyweight + kg) * reps
  source: 'bundled' | 'custom';
  archivedAt: number | null;     // NEVER hard-delete: history references exerciseId
  datasetVersion?: number;       // bundled rows only
}

// ---- Templates ("Workouts") ----
interface Template {
  id: string;
  name: string;                  // also the default session label
  label: string;                 // default = name. This is the comparison key for "same session"
  slots: TemplateSlot[];         // ordered; array position IS the order
  createdAt: number;
  updatedAt: number;             // used as a revision check by the finish-time diff
}
interface TemplateSlot { slotId: string; exerciseId: string; }  // slotId is stable across edits/swaps

// ---- Sessions ----
interface Session {
  id: string;
  label: string;                 // display text, as typed
  labelKey: string;              // normalized, indexed
  status: 'active' | 'finished';
  startedAt: number;
  endedAt: number | null;
  localDate: string;             // frozen at start
  sourceTemplateId: string | null;
  baseSlots: TemplateSlot[] | null;  // SNAPSHOT of the template at start (diff baseline). Null if improvised.
  baseTemplateUpdatedAt: number | null;
  note?: string;
}
interface SessionExercise {
  id: string;
  sessionId: string;
  exerciseId: string;
  order: number;                 // fractional-friendly (or re-number on reorder)
  slotId: string | null;         // link to baseSlots entry; null = added during the session
  swappedFromExerciseId: string | null;  // set when swapped in place (session-only)
}

// ---- Sets ----
interface SetEntry {
  id: string;
  sessionId: string;             // denormalized from sessionExercise for range loads
  sessionExerciseId: string;
  index: number;                 // 0-based position within the exercise
  kg: number;                    // external load, or ADDED load for bodyweight exercises (>=0)
  reps: number;                  // integer >= 1
  rir: number;                   // 0..5 in 0.5 steps. Required in v1 (wheel always has a value)
  loggedAt: number;              // epoch ms; also anchors the rest timer
}

// ---- Bodyweight, settings, meta ----
interface BodyweightEntry { id: string; measuredAt: number; kg: number; }
interface SettingsRow { key: string; value: unknown; }   // weeklyTarget, restSeconds, weekStartsOn, ...
interface MetaRow { key: string; value: unknown; }       // schemaInfo, datasetVersion, restTimer, lastExportAt
```

### Key modelling decisions

| Decision | Choice | Why |
|----------|--------|-----|
| Bodyweight flag | On `Exercise.loadType`, not per set | A pull-up is always a bodyweight exercise. `SetEntry.kg` then means "added load". Keeps the set row uniform and the wheel's meaning obvious per exercise |
| Which bodyweight applies | Resolved at calculation time by `bodyweightAt(entries, session.startedAt)`: latest entry at or before the session, else the earliest after, else `null` | A later bodyweight entry must not retroactively rewrite old volume, and editing an old entry should fix it. If `null`, treat as added-load only and show a "no bodyweight entered" hint (flag in UI) |
| Swap | Mutate `sessionExercise.exerciseId` in place and record `swappedFromExerciseId`; **only offered while the exercise has 0 logged sets** | Avoids mixing sets for two different movements under one row. If sets exist, the UI offers "Add exercise" instead (see Open Questions) |
| Remove exercise | Delete the `sessionExercise` (and its sets after a confirm if any exist) | The diff reads absence of a `slotId` as "removed", so no tombstone is needed |
| Exercise delete | `archivedAt`, never hard-delete (customs) | History keeps resolving names; autocomplete filters archived out |
| Bundled exercise rows | Copied into the `exercises` table at first run and on dataset-version bump, upserted by stable id, never deleted | Foreign keys from history are always satisfiable. One uniform table for autocomplete. Dataset updates cannot orphan history |
| Template baseline | Snapshot `baseSlots` and `baseTemplateUpdatedAt` onto the session at start | The template may be edited or deleted later; the diff needs the baseline the session actually started from |
| Label is the comparison key | `labelKey` (normalized) on the session, indexed. A template's default label is its name | PROJECT.md: "same session = same label". Using the label (not `sourceTemplateId`) for both the volume bar and the Start-screen "last volume" keeps one rule |
| Mutable entities | Carry `updatedAt` | Cheap now, needed if merge-import or sync is ever added |
| Warm-up sets | Not modeled in v1 | Not in requirements. See Open Questions: they would pollute volume and hard-set stats |

### Dexie schema (v1)

```ts
db.version(1).stores({
  exercises:        'id, nameKey, primaryMuscle, source',
  templates:        'id, updatedAt',
  sessions:         'id, status, startedAt, localDate, [labelKey+startedAt], sourceTemplateId',
  sessionExercises: 'id, sessionId, exerciseId',
  sets:             'id, sessionId, sessionExerciseId',
  bodyweights:      'id, measuredAt',
  settings:         'key',
  meta:             'key',
});
```

Index rationale (each answers a named query):

| Index | Query it serves |
|-------|-----------------|
| `sessions.status` | "Is there an active session?" at every app launch |
| `sessions.[labelKey+startedAt]` | "Last finished session with this label" via a reverse range scan |
| `sessions.startedAt` / `localDate` | Date-range loads for Stats and History pagination |
| `sessionExercises.exerciseId` | "Every time I did exercise X" (last time, e1RM history, autocomplete usage) |
| `sessionExercises.sessionId`, `sets.sessionId` | Load one session in full, or a batch via `anyOf(sessionIds)` |
| `sets.sessionExerciseId` | Sets for one exercise card |
| `exercises.nameKey` | Dedupe on custom-create, prefix search fallback |

Deliberately NOT indexed: `sets.loggedAt`, per-set `kg`/`reps`. Nothing queries them directly at this scale, and every extra index slows the hot write path (`logSet`) for no gain.

### Schema versioning and migrations

Two independent version numbers. Conflating them is a classic mistake.

1. **DB schema version** (Dexie integer). Each change adds `db.version(n+1).stores({...}).upgrade(tx => ...)`. Dexie runs upgrades in one versionchange transaction, so a failed upgrade aborts atomically. Keep a block for every version that has an `upgrade()`. Plain index additions need no data work. Confidence: MEDIUM. Search sources disagreed on whether older blocks without upgraders may be deleted. Keeping them is always safe.
2. **Backup format version** (`formatVersion` in the export file). It is owned by `domain/backup/migrations`. It is *logical* (field meanings), not tied to Dexie integers, so a backup from v1 can be imported into v7 by chaining pure `migrate_1_to_2 … migrate_6_to_7` functions.

Operational rules:
- Handle `db.on('versionchange', () => { db.close(); location.reload(); })`. Otherwise a new service-worker release leaves an old tab holding the DB open and the upgrade hangs ("blocked").
- Serve app code and DB schema in lockstep (the app shell is precached, so an old SW with a newer DB would throw `VersionError`). Make the SW update flow prompt a reload rather than silently skipping waiting, mid-workout.
- Seed/dataset updates are a separate `meta.datasetVersion` check on boot, idempotent upserts, not a Dexie schema version.
- Before any destructive upgrader, the upgrader should be unit-tested against a fixture DB built at the previous version (Dexie plus `fake-indexeddb`).

## Computing Derived Values

### Decision: compute on the fly from raw rows. No stored aggregates in v1.

Why:
- Scale: worst realistic case is ~50k sets. Loading a date range of sessions, their sessionExercises and sets (`anyOf`), then folding in memory is single-digit to low-tens of milliseconds. A 1-year Stats range is ~250 sessions and ~6k sets.
- **History editing is a hard requirement.** Any stored total (per-session volume, weekly volume, per-lift best) becomes stale on every edit or delete and needs cache-invalidation logic. That is the highest-risk code in a tracker, and it buys nothing at this scale.
- Pure domain functions are trivially correct against raw data and simple to test.

Escape hatch if profiling ever shows jank (Stats on an old phone): (1) memoize per range in the query layer keyed by a `dataRevision` counter that every command bumps, or (2) move the fold to a Web Worker, before (3) ever introducing a derived table. A derived `sessionSummaries` table, if needed, would be rebuilt by one `deriveSummary(sessionId)` called inside every set/session mutation transaction and in import. Not before it is measured.

### Query recipes

**"Last time" for exercise E, excluding current session S** (shown on each exercise card, and used for wheel prefill):
```
sessionExercises.where('exerciseId').equals(E)           // hundreds of rows at most
  → join sessions in memory (id lookup via bulkGet)
  → keep status === 'finished' and sessionId !== S
  → sort by session.startedAt desc
  → for the first one with >= 1 set: load its sets (sessions can have an exercise twice; merge by order)
  → domain.pickLastTime(...) returns { sessionDate, sets[], volume, topSetE1rm }
```
Computed **once per exercise per session** (when the exercise enters the session, held in the live-workout view-model), not per render and not per set logged. Current-session writes cannot change it, since it excludes S.

**"Last session with same label" volume** (the bar's marker):
```
sessions.where('[labelKey+startedAt]')
  .between([labelKey, Dexie.minKey], [labelKey, Dexie.maxKey]).reverse()
  → first row with status 'finished', id !== current, and >= 1 set
  → load its sets → domain.sessionVolume(sets, exercisesById, bodyweightAt(...))
```
Run once at session start (and again if the label is edited). Current volume is a live fold over the active session's sets, which is the only value recomputed per set. Bar fill = `current / last`, remaining = `max(0, last - current)`.

**Start screen** per template: exercise count (`slots.length`), last date and last volume via the same label query. One query per template, parallelized. At 5–15 templates this is trivial.

**Stats** (single `loadStatsInput(range)` → pure `computeStats(input, now, tz, settings)`):

| Stat | Inputs | Notes |
|------|--------|-------|
| Weekly volume + change vs average | finished sessions in range, their sets, exercises (loadType), bodyweights | Bucket by `weekKey(localDate)`. "Change vs average" = this week vs mean of the other weeks in the selected range, excluding the in-progress week from the average or flagging it as partial |
| e1RM per lift | all sets for exercise (full history) | `e1rm = load × (1 + (reps + rir) / 30)`, with `load` = effective load (bodyweight + added for bodyweight lifts). Per session take the max across sets. Series = trend, best = max over time, change = latest vs previous or vs window start |
| Hard sets per muscle per week | sets with `rir <= 3`, grouped by `exercise.primaryMuscle` × `weekKey` | Reads the muscle live from `exercises`, so correcting a custom exercise's muscle fixes history |
| Avg RIR per session | per-session mean of `rir` | Series over time |
| Attendance | finished sessions' `localDate`s, `settings.weeklyTarget`, `weekStartsOn` | Sessions/week, weeks-at-target, longest gap (max days between consecutive distinct training dates, plus the open gap to today), 12-week calendar as a set of dates, current week vs target |

Edge rules to pin in the domain tests: e1RM needs a floor/cap policy for very high `reps + rir` (Epley degrades above ~10–12; decide whether to show it or mark low-confidence); `reps=1, rir=0` yields `1.033 × load`, so decide whether Epley at 1 rep returns the load itself; sessions with 0 sets are excluded from every stat and from "last time"; the in-progress session is excluded from stats (or included only in the current-week attendance count, decide once).

### Live view-model assembly (Live workout screen)

```
useLiveQuery: active session + sessionExercises (ordered) + sets   ← reactive, from DB
useMemo/once:  lastTimeByExerciseId, lastSessionVolumeForLabel     ← static for the session
domain:        currentVolume = sessionVolume(sets...)  ← cheap, recomputed on set change
```
Data flows one way: DB → live query → view-model → screen. A `logSet` command writes to the DB and the live query re-emits. No second copy of session state in a client store, so no divergence after a crash.

### Wheel prefill (pure function)

`prefillSet(index, currentExerciseSets, lastTime, defaults)` priority, following PROJECT.md ("prefilled from the same set last time or sensible defaults"): (1) last time's set at the same index, (2) last time's final set, (3) the previous set in this session, (4) per-exercise-type defaults (e.g. barbell 20 kg × 8 × RIR 2; bodyweight 0 kg added × 8 × RIR 2). Open question: whether (3) should outrank (1) for later sets. It is one function, so cheap to change.

## In-Progress Session Durability

Goal: app killed, phone locked, tab discarded or battery dies mid-workout and no logged set is lost.

**Architecture: the database is the session.** There is no in-memory "draft session" to flush.

1. `startSession` writes the `Session` row with `status: 'active'` and its `sessionExercises` immediately (one transaction). A session exists in the DB from second zero.
2. `logSet` is its own transaction: `sets.add(...)`. The UI shows the set as logged after the transaction resolves (it will, in a few ms). It does not batch, debounce or "save on blur". Swap/add/remove/reorder are likewise each an immediate transaction.
3. On every launch (and on `visibilitychange` to visible), `boot` queries `sessions.where('status').equals('active')`. If one exists, route straight to Live Workout. No restore logic is needed, because the screen is a pure function of the DB.
4. At most one active session. Enforce in `startSession`: if one exists, resume or finish it first. Start inside a transaction that re-checks.
5. `finishSession` sets `status: 'finished'`, `endedAt`, in one transaction. A session with zero sets is offered for discard.
6. Stale-session guard: if the active session's last activity (last set `loggedAt`, else `startedAt`) is > ~6–12 h old at launch, prompt "Finish at last set time / Resume / Discard". Set `endedAt` to the last set time, not the tap time, so duration is not inflated. This is the common failure of trackers: the user forgets to tap Finish and the duration reads 19 hours.
7. Browser durability caveat: since Chrome 83 IndexedDB readwrite defaults to "relaxed" durability. A committed transaction survives a process kill or OS-initiated app death (the normal case here); only a power loss or OS crash within seconds of a write could lose it. That is acceptable for this app. If desired, `logSet` can use `{durability: 'strict'}` on its raw IDB transaction; confirm Dexie exposes it. Confidence: MEDIUM.
8. Request `navigator.storage.persist()` at boot. For an installed PWA in Chrome, persistence is granted by heuristics (installation counts) with no prompt. The Android WebView case is historically **not** granted, but WebView app data is private to the app and not subject to browser-style eviction. It is lost only on "clear data" or uninstall. This is the strongest argument for the periodic backup nudge (below). Confidence: MEDIUM. Verify on a device.

What is intentionally not persisted: the uncommitted wheel position. It is prefilled again on reopen, so the cost is one flick.

## Rest Timer

**Rule: timestamps are the truth; intervals are only for repainting.**

```ts
// persisted in meta.restTimer; written when a set is logged (inside logSet's transaction)
interface RestTimer { startedAt: number; durationMs: number; state: 'running' | 'dismissed'; }

const remainingMs = (t: RestTimer, now = Date.now()) =>
  Math.max(0, t.startedAt + t.durationMs - now);
```

- Start: `logSet` writes `restTimer = {startedAt: set.loggedAt, durationMs: settings.restSeconds*1000, state:'running'}`, then asks the `RestAlerts` port to schedule an alert at `startedAt + durationMs` (after cancelling any previous one).
- Display: a `setInterval(250–500ms)` (or rAF) only triggers a re-render that recomputes `remainingMs` from the clock. When the page is throttled, backgrounded or frozen, nothing is lost. On `visibilitychange` → visible, recompute immediately. A counter that increments a number each tick (the usual bug) drifts or freezes once the OS throttles timers.
- Survives kill/relaunch: since the state is `startedAt` and `durationMs` in the DB, a cold start shows the correct remaining time (or "done" if past).
- Skip / +30 s / new set / finish session: update or clear the record and call `RestAlerts.cancel()` / reschedule.

**`RestAlerts` port** (the only platform-specific part):

| | Web / PWA | Android wrapper (Capacitor) |
|--|-----------|------------------------------|
| Foreground end-of-rest | Web Audio beep plus `navigator.vibrate` (Android Chrome only; no-op on iOS). Unlock the `AudioContext` on the first set-log tap, which is a user gesture | Same, plus native haptics |
| Backgrounded or screen locked | **Cannot alert.** There is no scheduled-local-notification API on the web (Notification Triggers: origin trial complete, launch not started; Web Push needs a server). Show the correct remaining time on return. Optional `Screen Wake Lock` during an active session (released when hidden by spec) keeps the screen on during rests, at a battery cost, as a setting | `@capacitor/local-notifications` `schedule({ at: endsAt, allowWhileIdle: true })`, cancel/reschedule as above |
| Permissions | None | Android 13+ `POST_NOTIFICATIONS` runtime permission, requested lazily at first timer start (explain why, once) |
| Exactness | n/a | Exact delivery on Android 12+ needs `SCHEDULE_EXACT_ALARM` (user-revocable special access), or `USE_EXACT_ALARM` (auto-granted on 33+, Play-restricted to alarm/calendar apps; fine for a sideloaded personal APK). If exact is denied, the plugin falls back to an inexact alarm that can slip by minutes under Doze, which defeats a 90 s rest. Check `checkExactNotificationSetting()` at boot and surface a settings deep-link |

Recommendation: ship the web adapter first (in-app alerts, correct after backgrounding), design the port from day one, and add the Capacitor adapter in the Android phase. Treat "alert fires within a few seconds with the screen off" as an on-device acceptance test (it cannot be verified in a browser). A foreground-service countdown notification is the heavy fallback if local notifications prove unreliable. It needs native code and is out of scope for v1. Confidence: MEDIUM. Sources are Capacitor docs and forum reports; no rest-timer-specific confirmation was found.

## Template Update at Finish (Diffing)

**Baseline:** the session's `baseSlots` snapshot (taken at start). **Current:** the session's `sessionExercises`. Linkage via `slotId` makes the diff exact, with no fuzzy name matching.

Change types:

| Change | Detected as |
|--------|-------------|
| Removed | A baseSlot whose `slotId` has no sessionExercise |
| Swapped | A sessionExercise with `slotId` set and `exerciseId !== baseSlot.exerciseId` (also carries `swappedFromExerciseId`) |
| Added | A sessionExercise with `slotId === null`. Position is recorded relative to the surviving neighbours |
| Reordered | The relative order of surviving slots differs from base |

```ts
type TemplateChange =
  | { kind: 'removed'; slotId: string; exerciseId: string }
  | { kind: 'swapped'; slotId: string; from: string; to: string }
  | { kind: 'added'; exerciseId: string; afterSlotId: string | null }
  | { kind: 'reordered'; order: string[] };   // slotIds in new order

diffTemplate(baseSlots, sessionExercises): TemplateChange[]                 // pure
applyTemplateChanges(template, changes, accepted: Set<number>): Template    // pure
```

Behaviour:
- If `diffTemplate` returns `[]`, no prompt appears.
- Otherwise show one sheet at Finish listing each change with a toggle (default on), plus "Update workout" and "Keep as is". The default action must never silently mutate (PROJECT.md: "Flexibility without silently mutating templates").
- **Staleness guard:** if `template.updatedAt !== session.baseTemplateUpdatedAt`, the template was edited since the session started. Because every change is addressed by stable `slotId`, application is still safe; slots that no longer exist are skipped. If the template was deleted, skip the prompt entirely.
- Skipped-but-not-removed exercises (present, 0 sets) are *unchanged*, not "removed". Only an explicit remove counts, so a short session never trims a template.
- A new exercise added to the template gets a fresh `slotId`. Applying changes happens in the same transaction as `finishSession` (or immediately after, with the user's selections), and bumps `template.updatedAt`.
- Improvised sessions (`sourceTemplateId === null`) never prompt. An optional "Save as workout" action is a cheap future differentiator since the session already contains an ordered exercise list.

## Exercise Dataset and Autocomplete

- Ship the dataset as a versioned static JSON asset (precached by the service worker, so it works offline from the first load). Seed into `exercises` on first boot and on `datasetVersion` bump. The licence must be open and attribution-compatible (STACK.md/FEATURES.md owns picking the dataset).
- Autocomplete is an **in-memory** search over `exercises` (≈ a thousand rows is nothing). Ranking: (1) exercises with prior usage, ordered by match quality then `lastPerformedAt`, each annotated with the last numbers and "when", (2) remaining bundled and custom exercises by match quality. Usage comes from one scan of `sessionExercises` into `Map<exerciseId, {count, lastSessionId}>`, kept fresh by a live query. "Last numbers" are loaded lazily only for the visible top few hits (reusing the last-time recipe), not for all matches.
- Custom exercise creation inline from the autocomplete ("Create 'xyz'") with a muscle and a bodyweight toggle. Dedupe on `nameKey`.

## Export / Import

**Format:** a single JSON document, full fidelity, designed for round-trip.

```jsonc
{
  "app": "training",
  "formatVersion": 1,                 // logical backup format, independent of Dexie version
  "exportedAt": 1764842000000,
  "datasetVersion": 1,                // bundled dataset the history was recorded against
  "settings": { "weeklyTarget": 4, "restSeconds": 120, "weekStartsOn": 1 },
  "exercises": [ /* CUSTOM exercises in full + archived flags; bundled referenced by id only */ ],
  "templates": [ ... ],
  "sessions": [ ... ],                // each with its sessionExercises[] and sets[] nested
  "bodyweights": [ ... ]
}
```

- **Nesting for sessions** (sessionExercises and sets nested under each session) makes the file human-readable and easy to diff. Import flattens it back into tables. IDs are preserved.
- **Bundled exercises are referenced by stable id, not embedded.** A backup then survives dataset updates. On import, an unknown bundled id (dataset shrank or renamed) is reported and mapped to a placeholder custom exercise rather than failing the whole import.
- **Import pipeline (all pure except the final write):** parse → read `formatVersion` → chain `migrate_n_to_n+1` to current → validate with a schema (zod/valibot) → show a preview ("142 sessions, 3 templates, 12 custom exercises, replacing current data") → write in one transaction. Reject files from a *newer* `formatVersion` with a clear message.
- **Modes:** Replace (default; clear then write, in one transaction so a failure leaves the old data) and Merge (upsert by id, last `updatedAt` wins; safe because ids are ULIDs). Merge is optional for v1. Replace is the backup-restore case.
- **Safety:** before a Replace import, auto-export the current data (offer to save it) or at minimum keep it in the same transaction so it rolls back on error. Importing an active session: block while a session is active.
- **CSV:** export-only, one row per set (`date, label, exercise, muscle, kg, reps, rir, loggedAt`) for spreadsheets. Lossy by design. Do not accept CSV on import: it has no template, ordering, or bodyweight information, and offering "import" implies a promise it cannot keep. (PROJECT.md says JSON/CSV; recommend JSON round-trip plus CSV export-only.)
- **Delivery by platform** (adapter `FileExport`): web = Blob plus `<a download>` (or File System Access where available); Android WebView = `<a download>` is unreliable, so use Capacitor Filesystem plus the Share sheet to write to cache and share/save the file. Import = `<input type="file">`, which works in both. Confidence: MEDIUM for the Android specifics.
- **Backup nudge:** store `meta.lastExportAt`; show a plain utility indicator in Settings ("Last backup: 34 days ago") and optionally on Start after N days. Local-only data in an Android WebView is lost on "clear data" or uninstall, so this is functional and not motivational copy.

## Architectural Patterns

### Pattern 1: Database as the single source of truth, reactive reads

**What:** UI never holds authoritative data. Commands write, live queries re-emit.
**When to use:** The active session, History, Workouts, Stats. Anything that must survive process death.
**Trade-offs:** Needs discipline (no "optimistic only" state). Gains crash safety and removes a whole class of sync bugs. Reactivity cost is negligible at this volume.

```ts
// command: durability is a property of this one function
export async function logSet(input: NewSet, deps: Deps) {
  return db.transaction('rw', db.sets, db.meta, async () => {
    const set = { id: ulid(), loggedAt: deps.now(), ...input };
    await db.sets.add(set);
    await db.meta.put({ key: 'restTimer', value: startTimer(set.loggedAt, deps.restSeconds) });
    return set;
  }).then(set => { deps.restAlerts.schedule(set.loggedAt + deps.restSeconds * 1000); return set; });
}
```

### Pattern 2: Functional core, imperative shell

**What:** `domain/` is pure (data in, data out, clock and timezone injected). Commands/queries are the shell that loads rows, calls domain, writes rows.
**When to use:** All stats, volume, prefill, diff, backup migration.
**Trade-offs:** A little mapping code. Pays for itself in testability: the entire stats screen is verifiable with fixtures and no browser.

```ts
export const epleyRir = (load: number, reps: number, rir: number) =>
  load * (1 + (reps + rir) / 30);
export const setVolume = (s: SetEntry, bw: number | null, ex: Exercise) =>
  ((ex.loadType === 'bodyweight' ? (bw ?? 0) : 0) + s.kg) * s.reps;
```

### Pattern 3: Ports and adapters for the platform seam

**What:** `RestAlerts`, `FileExport`, `Haptics`, `KeepAwake`, `PersistStorage` as interfaces with web and Capacitor implementations chosen at boot.
**When to use:** The few capabilities that differ between PWA and the native wrapper.
**Trade-offs:** Slight indirection. Keeps `@capacitor/*` imports out of 95% of the code, keeps the web build lean, and makes the wrapper choice reversible.

### Pattern 4: Normalize at write, derive at read

**What:** Store raw facts (set, instant, frozen `localDate`, `labelKey`). Derive volume, weeks, e1RM, muscles at read.
**Trade-offs:** Recompute cost (trivial here) in exchange for edit-safety. The only stored denormalizations are `sets.sessionId` (range loading), `sessions.labelKey` and `sessions.localDate` (stable keys), all written once and not affected by normal edits, other than label or start-time edits in History, which must go through a single `updateSessionMeta` command that rewrites `labelKey` and `localDate`.

## Data Flow

### Key Data Flows

```
START      Train screen → startSession(label, templateId?) → [tx] session + sessionExercises (+baseSlots snapshot)
           → query: lastSessionVolume(labelKey), lastTime(E) per exercise  → Live view-model

LOG SET    wheel sheet (prefill via domain.prefillSet) → logSet → [tx] sets.add + meta.restTimer
           → RestAlerts.schedule(endsAt)  → live query re-emits → volume bar / set rows / timer repaint

RESUME     app launch → boot → active session? → route to Live Workout (view-model rebuilt from DB)

FINISH     finishSession → [tx] status=finished,endedAt → diffTemplate(baseSlots, sessionExercises)
           → (changes? sheet with toggles) → applyTemplateChanges → templates.put → summary view

STATS      Stats screen(range) → loadStatsInput(range) → domain.computeStats → charts
           (reactive; recomputed on data change while the screen is mounted)

EDIT HIST  History → SessionEdit → editSet/deleteSet/deleteSession/updateSessionMeta → [tx]
           → stats/last-time/volume-bar recompute automatically (nothing cached to invalidate)

BACKUP     Settings → exportAll → domain.serialize → FileExport port
           file → parse → migrate → validate → preview → importReplace [tx]
```

### State Management

```
IndexedDB ──liveQuery──▶ view-models ──▶ screens
    ▲                                        │
    └────────── commands (transactions) ◀────┘
Ephemeral UI state (sheets, wheel before commit, search text) stays local to components.
```

## Scaling Considerations

Single-user and local, so "scale" means data volume over the years on a phone, not users.

| Volume | Architecture Adjustments |
|--------|--------------------------|
| 1 year (~250 sessions, ~6k sets) | Everything on-the-fly on the main thread, indices as listed |
| 5–10 years (~50k sets) | Still fine: load-by-range plus in-memory folds. Paginate History (cursor on `startedAt` desc). Full-history e1RM scans per exercise remain cheap thanks to the `exerciseId` index |
| Pathological/imported (>200k sets) | Memoize by `dataRevision`; move the stats fold to a Web Worker; only then consider a derived `sessionSummaries` table |

### Scaling Priorities

1. **First bottleneck:** Stats screen computing a 1y range plus per-lift e1RM on a low-end phone. Fix: memoize per range, restrict e1RM scans to visible lifts, lazy-load charts.
2. **Second bottleneck:** Autocomplete recomputing "last numbers" for all matches. Fix: lazy per visible row (already designed that way).

## Anti-Patterns

### Anti-Pattern 1: Holding the active session in client state and "saving" it

**What people do:** Keep the workout in a store and persist on Finish, or on a debounce.
**Why it's wrong:** A killed tab or app loses the whole workout. Mid-workout app death is the stated failure case.
**Do this instead:** The DB is the session. Every set is committed on tap.

### Anti-Pattern 2: A rest timer that counts ticks

**What people do:** `setInterval(() => seconds--, 1000)`.
**Why it's wrong:** The OS throttles or freezes timers when backgrounded or locked. The countdown stalls or drifts, and it dies with the process.
**Do this instead:** Persist `startedAt` + `durationMs`, derive remaining from the clock, schedule the alert through the port.

### Anti-Pattern 3: Storing computed totals (session volume, weekly volume, best e1RM)

**What people do:** Write `session.totalVolume` at finish and read it later.
**Why it's wrong:** History is editable (explicit requirement). Totals go stale and invalidation bugs silently corrupt the numbers the app exists to show.
**Do this instead:** Derive on read. Add caching only when measured, keyed by a revision counter.

### Anti-Pattern 4: Hard-deleting exercises, or comparing sessions by `sourceTemplateId`

**What people do:** Delete a custom exercise row; compare "same session" by template id.
**Why it's wrong:** Deleting breaks every historical reference. Comparing by template makes improvised sessions incomparable, contradicting the label rule.
**Do this instead:** Archive exercises. Compare by `labelKey` for both improvised and template sessions.

### Anti-Pattern 5: Calling Capacitor or Dexie from components, or letting domain import the DB

**What people do:** Calculation inside React components, `Capacitor.*` scattered across screens.
**Why it's wrong:** Untestable stats, a web build that drags native code, and a wrapper that cannot be swapped.
**Do this instead:** Components call queries and commands. Domain stays pure. Platform access goes through ports only.

### Anti-Pattern 6: Deriving week and day from the current timezone at read time

**What people do:** Bucket by `new Date(startedAt)` in whatever zone the device is in now.
**Why it's wrong:** Travel or DST moves sessions between weeks. Attendance and weekly volume change retroactively.
**Do this instead:** Freeze `localDate` at session start. Bucket on it with a configurable `weekStartsOn`.

## Integration Points

### External Services

None at runtime (no backend). Build/ship-time and platform-only:

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Browser storage (IndexedDB) | Dexie 4 (4.4.7 at research time) | Request `navigator.storage.persist()`; handle `versionchange` |
| Service worker / Workbox | Precache app shell plus exercise dataset | Prompt-to-reload update flow so a mid-workout update never swaps code under a running session |
| Capacitor Android (9.0.0 at research time) | `@capacitor/local-notifications`, Filesystem, Share, Haptics | Optional Android-only; web build must not require them. Exact-alarm and POST_NOTIFICATIONS handling needed |
| Exercise dataset (open-licensed) | Static JSON bundled at build | Carry the licence/attribution file; version it |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| UI ↔ app (queries/commands) | Hooks for reads, async functions for writes | UI never touches Dexie directly |
| app ↔ domain | Plain function calls with plain data | Clock/timezone passed in |
| app ↔ db | Repositories inside explicit transactions | One command = one transaction |
| app ↔ platform | Port interfaces | Adapters chosen at boot |
| domain/backup ↔ db | Via `importBackup` and `exportAll` commands only | Backup format is decoupled from table layout |

## Suggested Build Order (dependencies)

1. **Domain core (types, volume, e1RM, time/week math, bodyweightAt)** has no dependencies. It is test-first and everything else leans on it. Includes `prefillSet` and `pickLastTime`.
2. **Storage layer: Dexie schema v1, repositories, transaction helper, seed of the bundled dataset, `persist()`, `versionchange` handling.** Needs types only. Include the fake-indexeddb test harness here.
3. **Commands plus queries for the active-session spine:** `startSession`, `logSet`, `editSet`, `add/swap/remove exercise`, `finishSession`, `loadActiveSession`, boot-time resume, stale-session guard. This is the Core Value path and the durability guarantee. It must be proven (kill and relaunch test) before UI polish.
4. **Exercise search/autocomplete** (index + custom exercise create). Required by improvised start and by swap/add.
5. **UI: Train/Start, Live Workout, Log-set wheel sheet, Swap sheet.** Wheel picker is its own component and the highest UX risk. Prototype it early against real prefill logic. Includes volume bar and per-exercise last-time (needs the queries from step 3 plus `lastTime`).
6. **Rest timer service plus web `RestAlerts` adapter.** Depends on `logSet` (step 3). The persisted-timestamp design should be in place before this phase ends so the Android adapter is a drop-in.
7. **Workouts (templates) CRUD and start-from-template; template diff at Finish.** Needs sessions' `baseSlots` snapshot (decide at step 3, because retrofitting the snapshot is a data migration). Diff is pure and can be built and tested earlier.
8. **History (browse/edit/delete sessions).** Needs the edit commands. Exercises the "no stored aggregates" decision.
9. **Stats.** Needs a meaningful amount of data and the domain stats functions. Pure functions can be built and tested as early as step 1, UI last. Attendance depends on `settings.weeklyTarget`.
10. **Export/import and backup nudge.** Format and `formatVersion` should be *decided* by step 2 (schema stable) but built after step 8 (so it covers every table). Do it before the user relies on the app for real data. Reordering it earlier is cheap insurance, because it protects against the WebView data-loss risk.
11. **PWA install and offline hardening, then Capacitor wrapper and Android adapters** (`CapacitorRestAlerts`, `FileExport`, haptics). The adapter seam from step 6 makes this additive. Real-device spike for notification timing and storage persistence should happen early in this phase.

Critical-path dependencies: domain → storage → active-session commands → live UI. The `baseSlots` snapshot (template diff) and `localDate`/`labelKey` (stats/volume bar) are *write-time* decisions. Retrofitting them means a data migration, so they must be in schema v1.

## Open Questions (design decisions to confirm with the user or in planning)

- **Warm-up sets:** not in requirements. If the user logs them, they inflate volume and hard sets. Cheapest future path: an optional `kind: 'warmup' | 'working'` on `SetEntry` (Dexie upgrade is trivial). Decide before the wheel sheet is finalized.
- **Swap after sets are logged:** the design only allows in-place swap at 0 sets, and otherwise offers "Add exercise". Confirm this matches the gym behaviour.
- **Same-day double sessions:** attendance counts sessions per week, the calendar marks days. Confirm whether the weekly target counts sessions or distinct training days.
- **Exact Android alert strategy:** `SCHEDULE_EXACT_ALARM` vs `USE_EXACT_ALARM` vs sideload-only decision depends on whether the Play Store is ever a target.
- **e1RM display policy** for high reps+RIR and the 1-rep convention.
- **Template slots with target sets:** v1 keeps slots as just exercises (no programmed targets, per Out of Scope).

## Sources

- Jellybeam repository README (fetched 2026-12-04): Kotlin/Compose over a Rust core, SQLite mirror, Media3. Confirms it is NOT a web wrapper. https://github.com/packetinspector/jellybeam (HIGH)
- Capacitor Local Notifications docs: `schedule({at})`, `allowWhileIdle`, `SCHEDULE_EXACT_ALARM`, `checkExactNotificationSetting()`, inexact fallback. https://capacitorjs.com/docs/v8/apis/local-notifications and https://capacitorjs.com/docs/next/apis/local-notifications (MEDIUM; docs plus forum reports for Doze behaviour: https://forum.ionicframework.com/t/android-ionic-local-notifications-are-not-delivered-on-time/238986)
- Chrome Notification Triggers API (origin trial complete, launch not started; Android fires regardless of Chrome running, desktop needs Chrome running). https://developer.chrome.com/docs/web-platform/notification-triggers (MEDIUM; removal status not independently confirmed, either way it is not a shipped cross-browser capability)
- Persistent storage and eviction: https://web.dev/articles/persistent-storage and https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria (MEDIUM; Android WebView `persist()` behaviour rests on dated Chromium threads)
- Dexie schema/versioning/compound index syntax: https://dexie.org/docs and https://dexie.org/docs/Tutorial/Design (MEDIUM; guidance on retaining old version blocks differed between sources; keeping upgrader blocks is safe)
- npm registry versions checked 2026-12-04: dexie 4.4.7, @capacitor/core 9.0.0, @capacitor/local-notifications 9.0.0, dexie-react-hooks 4.4.0.
- Data-volume estimates and the derived-vs-stored decision are first-principles from PROJECT.md usage (single user, ~5 sessions/week); stated as reasoning, not external sources (HIGH for the scale argument).

---
*Architecture research for: local-first single-user weight-training logger (PWA + Android wrapper)*
*Researched: 2026-12-04*
