# Phase 2: Improvised Workout Logging - Research

**Researched:** 2026-12-04
**Domain:** Local-first PWA/Capacitor live-workout logging: exercise catalog and offline fuzzy search, scroll-snap wheel inputs, crash-safe per-set persistence, Android back button / safe areas / keyboard
**Confidence:** MEDIUM-HIGH (data model, search, persistence, back-button and inset code paths verified in the installed sources and by experiment; wheel feel, keyboard resize and haptic feel still need the physical-phone spike, as the roadmap already requires)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Logging a set**
- **D-01:** The kg / reps / RIR wheels live in a **bottom sheet** opened from the "Log set N" button on the expanded exercise card, as in the prototype's Log a set screen (`specs/design/log-a-set.html`). The sheet holds the exercise name and set number, the three wheels, the set-type control, and a large Log button with a summary of the values (e.g. "Log 82.5 × 7 · RIR 0.5") plus Cancel. Back closes the sheet without logging (PLAT-03).
- **D-02:** Set type is a **three-segment control (Normal / Warm-up / Drop) in the sheet, sticky per exercise**: the next set of the same exercise in this session starts with the type used on its previous set. The first set of an exercise in the session starts at Normal. (Prefill of kg/reps/RIR still follows LOG-02; only the type is sticky.)
- **D-03:** Defaults when an exercise has no previous set (never done, no earlier set in this session) are **chosen by equipment**: barbell 20 kg, dumbbell/kettlebell 10 kg, cable/machine 20 kg, bodyweight load type 0 kg added; reps 8, RIR 2. The mapping for the remaining dataset equipment values (e.g. e-z curl bar, bands, other, null) is Claude's discretion, kept in one pure lookup table with tests.
- **D-04:** The live screen uses an **accordion of exercise cards**: one expanded card (the exercise in progress) shows its logged sets this session (kg × reps · RIR, with a Warm-up/Drop tag) and the "Log set N" button; the others are collapsed to name + set count. Tapping a collapsed card expands it and collapses the previous one. A newly added exercise is expanded automatically. Phase 3 adds last-time columns, volume and e1RM to this same card, so the layout must leave room for them (see `specs/design/live-workout.html`).

### Claude's Discretion

The user discussed only "Logging a set". For the other areas, the following defaults apply; the planner may refine them within the requirements and must keep copy neutral (PLAT-04).

**Start flow & labels (SESS-01, SESS-02)**
- Train's "Improvise" action opens a start sheet: a label field with existing labels as tappable suggestions (most recently used first), then the exercise autocomplete. The session row is written when the user confirms the label and picks the first exercise, so no empty session is created by opening and cancelling the sheet. Labels stay derived from `sessions.label`/`labelKey` (no separate label table).
- While a session is active, Train shows the live workout (or a clear way back into it) instead of a second Improvise action. Renaming the active session's label from the live header is optional; include it only if cheap.

**Exercise search & custom exercises (EXER-01..03)**
- Dataset: strength categories of free-exercise-db at a pinned commit (drop stretching and cardio), stripped to id, name, equipment, primary muscle, category. Licence verified at that commit and THIRD_PARTY_NOTICES added before the file enters the repo (roadmap spike). Bundled as a static read-only module, seeded idempotently by `sourceId` with `datasetVersion`; user rows are never mutated by a dataset update.
- Names: a build-time normalisation step plus a small hand-curated alias/override file so common lifts read naturally (e.g. "Bench press" resolves to the barbell bench). Ids stay stable.
- Autocomplete follows the prototype's Swap screen: a "Done before" section (last top set and when) above an "Exercise database" section, prefix plus fuzzy matching (MiniSearch per the stack), a capped result list, and a "Create '<query>'" row when nothing matches well. Archived exercises are hidden.
- Custom exercise form: name (prefilled from the query), equipment and primary muscle as pick lists from the dataset's values, load type defaulting from equipment ("body only" → bodyweight, else external). Assisted stays in the schema but is not offered in the UI (EXER-05 is v2). Bodyweight volume itself is Phase 3 (EXER-04); Phase 2 only stores `loadType`.

**Session lifecycle & back button (SESS-10, SESS-12, PLAT-03)**
- Finish asks for one neutral confirmation. A session with zero logged sets at Finish is discarded instead of being saved as a finished session (it would be a zero-volume baseline for its label).
- A Discard action (behind a menu, with confirmation) deletes the active session and its sets in one transaction. This satisfies the Phase 1 import guard's "Finish or discard" copy (`src/ui/copy/data.ts`).
- Boot routes straight back into an active session. If the active session's last activity (last set, or start if no sets) is older than about 6 hours, offer Resume / Finish at last set / Discard instead of resuming silently (stale-session guard from research).
- Finishing a session calls `requestBackup('session-finished')` (reason already reserved in `src/app/backup/scheduler.ts`, Phase 1 D-03).
- Android back: closes an open sheet or dialog first; on the live screen's root it never ends or discards the session (it backgrounds the app or returns to the tab shell with the session still active, and reopening returns to it).

**Logging details**
- After Log, the sheet closes and the card shows the new set with "Log set N+1" ready (Phase 3 starts the rest timer at this point).
- The Log button reads values from the wheels' live scroll positions at tap time, or is disabled while any wheel is moving (LOG-01, research Pitfall 8). The wheel spike on a physical Android phone comes before the live screen (roadmap).
- Wheel ranges (e.g. kg 0–300 or up to 500 as in the prototype, reps 1–50), haptic tick on value change (`@capacitor/haptics` on Android, `navigator.vibrate` on web), and accessibility (`role="spinbutton"`, arrow keys).
- Dumbbell weight convention: the wheel value is recorded as entered (the common convention is one dumbbell's weight) and volume uses it as recorded. The planner should state this explicitly in the plan so the user can confirm it.

### Deferred Ideas (OUT OF SCOPE)

None. The discussion stayed within phase scope. (Phase boundary from CONTEXT: not in this phase are last time's sets, volume and e1RM on the card (LOG-04), the session volume bar (SESS-05), rest timer and locked-screen alert (LOG-05/06), keep-awake (SESS-11), bodyweight entry and bodyweight volume (EXER-04) (all Phase 3); saved workouts, in-session reorder, history (Phase 4); tap-to-type on a wheel (LOG-07) and undo/edit of a logged set during the session (LOG-08) (v2).)
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| EXER-01 | Bundled open-licensed strength dataset, offline | Pinned free-exercise-db commit analysed: Unlicense verified, 739 strength-type rows, ~79 KB stripped (Dataset section); generated `.ts` module + seed-by-`bundled:<id>` |
| EXER-02 | Prefix + fuzzy autocomplete, done-before ranked above dataset | MiniSearch 7.2.0 configuration tested against the real dataset (Search section); done-before partition via `sessionExercises.exerciseId` + `[exerciseId+loggedAt]` |
| EXER-03 | Create custom exercise (name, equipment, muscle, load type) | `Exercise` row shape, nameKey dedupe, equipment/muscle pick lists taken from dataset values, loadType default rule |
| SESS-01 | Start improvised session by exercise name | `startSession` single-transaction command; start sheet flow |
| SESS-02 | Pick/type label, case/whitespace-insensitive compare | `labelKey` normaliser; adopt display casing of the most recent session with the same key; recent-labels query via `[labelKey+startedAt]` / `startedAt` |
| SESS-06 | Add exercise mid-session | `addSessionExercise` command, same autocomplete sheet |
| SESS-07 | Swap only while the exercise has no sets | `swapSessionExercise` guarded in the transaction; `swappedFromExerciseId` semantics |
| SESS-08 | Remove exercise | `removeSessionExercise` deletes its sets in one transaction, confirmation when sets exist |
| SESS-10 | Every set saved immediately; app kill loses nothing | One Dexie transaction per set, `chromeTransactionDurability: 'strict'`, idempotent set id, boot resume, adb force-stop UAT |
| SESS-12 | Finish; duration measured to last logged set | `endedAt = max(loggedAt)`; zero-set finish becomes discard |
| LOG-01 | Wheels kg 2.5 / reps 1 / RIR 0.5 (0-5); settling value never logged | Wheel design verified by a flick-then-tap experiment in Chrome 158 (Wheel section) plus mandatory phone spike |
| LOG-02 | Prefill: same set number last time, else previous in session, else defaults | Pure `prefillSet` function; last-time query rules; equipment default table |
| LOG-03 | Normal / warm-up / drop; failure is RIR 0 | `SetKind` already `'normal' \| 'warmup' \| 'drop'`; sticky kind derived from the previous set (no new field) |
| PLAT-03 | Back closes sheets first, never silently exits session; safe areas and keyboard | Capacitor 9 `App` back dispatch and `SystemBars` inset code read in the installed packages; BackStack design; shell safe-area gap found |
</phase_requirements>

## Summary

Phase 1 left everything Phase 2 needs at the storage level: the shipped Dexie `version(1)` schema already has `sessions`, `sessionExercises`, `sets` and `exercises` with the right indexes, so **no schema version bump is required** (and none should be added: every row type in the export format is a Zod `strictObject`, so a new field would force a `formatVersion` 2 plus an importer migration). Phase 2 is therefore mostly: pure domain functions with table-driven tests, one-transaction commands, a bundled/seeded exercise catalog with a MiniSearch index, a hand-built wheel component, and the Android integration (back button, safe areas, haptics) that Phase 1 explicitly deferred.

The three real risks are (1) the wheel (silent data corruption if it logs a settling value), (2) the exercise dataset pipeline (licence notice, name normalisation, stable ids, seeding without breaking existing tests/data), and (3) Android shell behaviour that is currently wrong or untested: with the installed Capacitor 9 App plugin and no JS listener, hardware Back does nothing at the history root (it never exits), the Phase 1 shell hard-codes `pt="14"` instead of using `env(safe-area-inset-*)`, and no Phase 1 code handles the keyboard. I read the installed Capacitor sources for the back and inset paths, ran a touch flick-then-tap experiment on Chrome 158, queried the connected phone (OnePlus 7 Pro, Android 17, WebView 157), and analysed the dataset at the pinned commit. The wheel result is encouraging (reading `round(scrollTop / pitch)` at tap time matched the final snapped value in 28/28 trials) but it was desktop Chrome with synthesized touch, so the roadmap's physical-phone spike remains the first task.

**Primary recommendation:** Build in this order: (1) wheel spike on the phone and dataset licence/NOTICES in parallel; (2) pure domain + commands + seed with tests; (3) platform ports (back stack, haptics, safe-area shell fixes); (4) screens (start sheet, search sheet, live screen, log sheet, finish/discard/stale guard); (5) e2e + adb force-stop UAT. Keep `version(1)` untouched, add no row fields, read wheel indexes from live `scrollTop` at tap time with a settle wait, and register a single Capacitor `backButton` listener backed by a handler stack.

## Architectural Responsibility Map

This app has no server tier; the tiers are the in-WebView UI, pure domain code, the IndexedDB storage layer, and the native Capacitor platform layer.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Wheel scroll-snap, settle detection, haptic tick | Browser / Client (UI component) | Native (haptics plugin) | Pure DOM scroll geometry; native only for vibration |
| Prefill, defaults, top set, sticky kind, label/name keys, stale-session rule | Domain (pure functions) | — | Table-driven tests, no I/O, reusable by Phase 3 |
| startSession / logSet / swap / add / remove / finish / discard | Storage layer commands (one Dexie transaction each) | — | Atomicity and crash safety live at the DB boundary (established Phase 1 pattern) |
| Exercise catalog seed + search index | Storage (seed) + Domain (index/ranking) | Client (render) | Seed is idempotent DB write; ranking is pure; index is in-memory |
| Live data in UI | Browser / Client (`useLiveQuery`) | Storage | Established pattern |
| Back button routing | Native (Capacitor App plugin) -> Client (handler stack) | — | Native only emits the event; JS decides sheet / route / minimise |
| Safe areas, keyboard resize | Native (SystemBars inset listener) + Client (CSS `env()`, `100dvh`) | — | Native pads the view for the IME; CSS consumes insets |
| Backup after finish | Client calls scheduler | Native (folder write, Phase 1) | `requestBackup('session-finished')` already exists |
| Dataset build + licence notice | Build tooling (node script) | Repo docs | Reproducible; output is a committed generated module |

## Standard Stack

### Core (already installed, use as is)

| Library | Version (package.json) | Purpose | Why Standard |
|---------|------------------------|---------|--------------|
| dexie / dexie-react-hooks | 4.4.7 / 4.4.0 | Storage, `useLiveQuery` | Phase 1 foundation; `useLiveQuery(querier, deps, defaultResult)` overload exists so the first render is not `undefined` [VERIFIED: node_modules/dexie-react-hooks/dist/useLiveQuery.d.ts:1-2] |
| @chakra-ui/react | 3.38.0 | `Drawer` (bottom sheet), `Dialog` (confirmations), `SegmentGroup` (set type), `Field`, `Input`, `Menu`, `Collapsible` | User-locked UI system; `Drawer`, `Dialog`, `SegmentGroup`, `Field`, `Input`, `Collapsible`, `Menu`, `Portal` all export from the installed package [VERIFIED: runtime import in repo] |
| @capacitor/app | 9.0.2 | `backButton` listener, `minimizeApp` | Already installed |
| wouter | 3.13.0 | Hash routing | Phase 1 router; add `/session` as a full-screen route outside `TabLayout` like `/settings` |
| ulid via `newId()` | 3.0.2 | Ids | `src/domain/ids.ts` |
| zod | 4.6.7 | (not needed for Phase 2 data; import path only) | — |

### New dependencies

| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| minisearch | 7.2.0 (MIT, published 2025-09-16) | Prefix + fuzzy exercise search | Stack decision in CLAUDE.md §6; behaviour tested here on the real dataset |
| @capacitor/haptics | 9.0.0 (MIT, peer `@capacitor/core >=9.0.0`) | Wheel tick on Android | Locked by CONTEXT; I read the 9.0.0 tarball's Android source (see Haptics) |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| MiniSearch | uFuzzy / Fuse.js | Already rejected in CLAUDE.md §6; MiniSearch tested and adequate |
| Chakra `Combobox` for autocomplete | hand-built `Input` + list | **Use the hand-built list.** Combobox owns filtering; we need custom ranking, two sections and a Create row |
| Hand-built wheel | `@ncdai/react-wheel-picker` | CLAUDE.md fallback only if the custom wheel eats more than ~1 day; spike decides |

**Installation:**
```bash
npm install minisearch@7.2.0 @capacitor/haptics@9.0.0
npx cap sync android   # commit the resulting android/capacitor.settings.gradle and android/app/capacitor.build.gradle changes
```

**Version verification:** `npm view minisearch version` returned `7.2.0`, license `MIT`, modified `2025-09-16`; `npm view @capacitor/haptics version` returned `9.0.0`, license `MIT`, peer `{ '@capacitor/core': '>=9.0.0' }`, modified `2026-11-30` [VERIFIED: npm registry, 2026-12-04].

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----|-------------|---------|-------------|
| minisearch | npm | latest release 2025-09-16 | ~6.65M/wk | github.com/lucaong/minisearch | OK | Approved |
| @capacitor/haptics | npm | 9.0.0 published 2026-11-30 (Capacitor 9 GA day) | ~2.29M/wk | github.com/ionic-team/capacitor-haptics | SUS (`too-new`) | Flagged, planner must add `checkpoint:human-verify` before install |

`gsd-tools query package-legitimacy check --ecosystem npm minisearch @capacitor/haptics` output: minisearch `OK`, `postinstall: null`; `@capacitor/haptics` `SUS`, reasons `["too-new"]`, `postinstall: null` [VERIFIED: seam run this session].

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** `@capacitor/haptics` `[WARNING: flagged as suspicious (too-new) — verify before using.]` The flag is purely the release date: it is the same first-party `@capacitor/*` family as the already-installed `@capacitor/app` 9.0.2 and `@capacitor/filesystem` 9.0.0, has no postinstall script, and I read its tarball (a single `VIBRATE` manifest permission and plain `Vibrator` calls). The checkpoint should be a quick user confirm, not a blocker. `minisearch` was named by project research and confirmed by official docs fetched this session and the seam (`OK`).

## Architecture Patterns

### System Architecture Diagram

```
 Cold start
   |
   v
 BootGate --> bootDatabase (open, firstLaunch, persist)          [src/db/boot.ts, unchanged]
   |           then seedBundledExercises (idempotent, non-fatal)  [NEW, separate function]
   v
 App router (hash)
   |-- /            Train tab ---- active session? --yes--> "Resume" card + auto-redirect once per load to /session
   |                    |                                           |
   |                    +-- Improvise --> StartSheet                |
   |                          label field + recent-label chips      |
   |                          ExerciseSearch (MiniSearch, in-mem)   |
   |                              | pick / "Create 'q'" -> CreateExerciseSheet
   |                              v
   |                          startSession(db) ---- 1 Dexie tx ----> sessions + sessionExercises
   v                                                                 |
 /session (full screen, no bottom nav)  <---- useLiveQuery ----------+
   Header (label, set count, Finish, menu: Discard)
   Accordion cards (one expanded)
      expanded: logged sets + "Log set N"  --> LogSetSheet (Drawer bottom)
                                                 3 Wheels (scroll-snap)   --haptic tick--> Haptics port
                                                 SegmentGroup kind (sticky)
                                                 Log --(await settle, read round(scrollTop/pitch))--> logSet(db) ---- 1 tx, strict durability ---> sets
      Add exercise / swap (no sets) / remove --> ExerciseSearch + commands
   Finish --> confirm --> finishSession(db): 0 sets => delete session; else endedAt = max(loggedAt)
                              |--> requestBackup('session-finished') (fire and forget)
   Stale (> 6 h since last activity) --> Resume / Finish at last set / Discard dialog

 Android Back (Capacitor App 'backButton' -> JS)
   BackStack top handler? --yes--> close it (sheet / dialog)
   else on /session  --> App.minimizeApp()      (never ends or discards)
   else canGoBack    --> history.back()  else minimizeApp()
```

### Recommended Project Structure

```
scripts/
  build-exercise-dataset.mjs     # pinned upstream file -> src/domain/exercises/bundled.generated.ts
  exercise-overrides.json        # hand-curated names/aliases/boost keyed by upstream id
THIRD_PARTY_NOTICES.md           # dataset (+ fonts, minisearch) notices
src/domain/
  keys.ts                        # normalizeKey / labelKey / nameKey (+tests)
  units.ts                       # kg/centikg, rir/halves, wheel value lists, formatKg (+tests)
  exercises/
    bundled.generated.ts         # typed readonly array, never hand-edited
    defaults.ts                  # equipment -> default kg lookup (+tests)
    search.ts                    # buildIndex, search, partition done-before (+tests with real dataset fixtures)
  session/
    prefill.ts                   # prefillSet(...) (+tests)
    sets.ts                      # topSet, nextSetIndex, stickyKind
    lifecycle.ts                 # lastActivityAt, isStale (STALE_SESSION_MS), finishEndedAt
src/app/commands/
  seedExercises.ts  createExercise.ts  startSession.ts  sessionExercises.ts (add/swap/remove)
  logSet.ts  finishSession.ts  discardSession.ts           # each takes (database, input, now?)
src/db/
  sessionRepo.ts                 # queries: activeSession, sessionView, recentLabels, lastTimeSets, doneBefore
src/platform/
  backButton.ts  haptics.ts                                # ports with Capacitor + web adapters (lazy imports)
src/ui/
  components/Wheel.tsx  LogSetSheet.tsx  ExerciseSearch.tsx  CreateExerciseSheet.tsx
  screens/Train.tsx (extend)  screens/Session.tsx  session/ExerciseCard.tsx  StartSheet.tsx  ...
  copy/session.ts  copy/exercises.ts                       # new copy modules (auto-scanned by the copy test)
```

### Pattern 1: Commands are single transactions that take the database (established)

**What:** Each state change is one `database.transaction('rw', tables..., async () => {...})` in `src/app/commands/*`, taking `database: TrainingDb` as first argument (see `importBackup(database, backup, deps)`, `exportData(database, now)`) [VERIFIED: src/app/commands/importBackup.ts:23-27, exportData.ts]. UI imports the `db` singleton and passes it in; tests build `createDb(randomName)` (pattern in `src/db/schema.test.ts`).

**When to use:** every Phase 2 mutation. Side effects that are not DB writes (`requestBackup`, haptics, navigation) stay in the UI/app layer, like `afterImport` does in `ImportFlow.tsx`.

**Row shapes to use verbatim** [VERIFIED: src/db/schema.ts:8, 38-76]:
```typescript
export type SetKind = 'normal' | 'warmup' | 'drop';
export interface Session {
  id: string; label: string; labelKey: string; status: 'active' | 'finished';
  startedAt: number; endedAt: number | null;
  /** YYYY-MM-DD in the device's local time, frozen when the session starts. */
  localDate: string;
  /** IANA time zone name, frozen when the session starts. */
  timezone: string;
  sourceTemplateId: string | null; baseSlots: TemplateSlot[] | null; baseTemplateUpdatedAt: number | null;
}
export interface SessionExercise {
  id: string; sessionId: string; exerciseId: string; order: number;
  slotId: string | null; swappedFromExerciseId: string | null;
}
export interface SetEntry {
  id: string; sessionId: string; sessionExerciseId: string; exerciseId: string; index: number;
  /** Centi-kg: 2.5 kg is stored as 250. */
  weightCentikg: number; reps: number;
  /** Half-steps of reps in reserve, 0..10 (RIR 0 to 5). */
  rirHalves: number; kind: SetKind; loggedAt: number;
}
```
Conventions confirmed from the Phase 1 fixture [VERIFIED: fixtures/export-v1-sample.json]: set `"index":0` is the first set (0-based, UI shows `index + 1`); bundled exercise ids look like `"bundled:Barbell_Curl"`; a session's `sessionExercises` `order` starts at 0. Improvised sessions use `"sourceTemplateId":null,"baseSlots":null,"baseTemplateUpdatedAt":null` and `"slotId":null`.

**logSet example (idempotent against double-tap):**
```typescript
// Source: pattern from src/app/commands/importBackup.ts; field names from src/db/schema.ts:63-76
export async function logSet(
  database: TrainingDb,
  input: { id: string; sessionExerciseId: string; weightCentikg: number; reps: number;
           rirHalves: number; kind: SetKind },
  now: () => number = Date.now,
): Promise<'logged' | 'duplicate' | 'not_active'> {
  return database.transaction('rw', database.sessions, database.sessionExercises, database.sets, async () => {
    const se = await database.sessionExercises.get(input.sessionExerciseId);
    const session = se ? await database.sessions.get(se.sessionId) : undefined;
    if (!se || session?.status !== 'active') return 'not_active';
    if (await database.sets.get(input.id)) return 'duplicate';   // id minted when the sheet opened
    const existing = await database.sets.where('sessionExerciseId').equals(se.id).toArray();
    const index = existing.reduce((max, s) => Math.max(max, s.index), -1) + 1;
    await database.sets.add({ ...input, sessionId: se.sessionId, exerciseId: se.exerciseId, index, loggedAt: now() });
    return 'logged';
  });
}
```
Mint `pendingSetId = newId()` when the sheet opens, so a double tap on Log hits the `duplicate` branch instead of writing twice (Pitfall 25 duplicate submission) [CITED: .planning/research/PITFALLS.md Pitfall 25].

### Pattern 2: Durable writes

Dexie 4.4.7 exposes a database-wide option `chromeTransactionDurability?: ChromeTransactionDurability` with `"default" | "strict" | "relaxed"` [VERIFIED: node_modules/dexie/dist/dexie.d.ts:1105,1121]. `createDb` currently calls `new Dexie(name)` with no options [VERIFIED: src/db/schema.ts:128]. Recommend `new Dexie(name, { chromeTransactionDurability: 'strict' })`. It is not a schema change (no version bump, no migration), and a per-set fsync is negligible at one write per set. Rationale and the relaxed-durability concern: [CITED: .planning/research/PITFALLS.md Pitfall 5]. A force-stop does not lose OS-buffered writes; strict mainly protects against an abrupt OS/power loss, which is cheap insurance for "restart the phone" (success criterion 4).

### Pattern 3: One handler stack behind one Capacitor listener (PLAT-03)

Verified behaviour of the installed `@capacitor/app` 9.0.2 Android code [VERIFIED: node_modules/@capacitor/app/android/src/main/java/com/capacitorjs/plugins/app/AppPlugin.java:68-84]:
```java
this.onBackPressedCallback = new OnBackPressedCallback(false) {
    @Override
    public void handleOnBackPressed() {
        if (!hasListeners(EVENT_BACK_BUTTON)) {
            if (bridge.getWebView().canGoBack()) {
                bridge.getWebView().goBack();
            }
        } else {
```
So with **no** JS listener, Back walks WebView history and, at the root, does nothing (the callback is enabled, so the app does not exit either) [VERIFIED: same file, `applyBackButtonHandlerState` enables the callback when `backButtonHandlerEnabled`]. With a JS listener, the plugin sends `{ canGoBack }` and JS owns the decision; `minimizeApp()` calls `getActivity().moveTaskToBack(true)` [VERIFIED: AppPlugin.java:137-141]. Docs: registering the listener disables the default behaviour [CITED: capacitorjs.com/docs/apis/app]. No JS listener exists in `src` today [VERIFIED: grep of src for `backButton` returned nothing].

```typescript
// src/platform/backButton.ts  (sketch)
type Handler = () => void;
const stack: Handler[] = [];
export function pushBackHandler(handler: Handler): () => void {
  stack.push(handler);
  return () => { const i = stack.lastIndexOf(handler); if (i >= 0) stack.splice(i, 1); };
}
export async function installBackButton(getRoute: () => string): Promise<void> {
  const { Capacitor } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) return;
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', ({ canGoBack }) => {
    const top = stack.at(-1);
    if (top) return top();                                  // sheet / dialog first
    if (getRoute() === '/session') return void App.minimizeApp();   // never ends the session
    if (canGoBack) return window.history.back();
    void App.minimizeApp();
  });
}
```
A `useBackClose(open, close)` hook registers while a sheet/dialog is open (cleanup on unmount makes it StrictMode safe). Nested sheets (Create exercise over Search) close top-first because it is a stack. Install once from `main.tsx` `onDatabaseReady`. Predictive-back gesture events are opt-in (`enableEdgeGestureHandler`, default `false`) and suppress the `backButton` handler when enabled [CITED: node_modules/@capacitor/app/README.md config table]; leave it off.

### Pattern 4: Safe areas and keyboard (PLAT-03)

Installed `SystemBars.java` (Capacitor 9.0.0) [VERIFIED: node_modules/@capacitor/android/capacitor/src/main/java/com/getcapacitor/plugin/SystemBars.java:42,58,196,206-208]:
```java
private static final int WEBVIEW_VERSION_WITH_SAFE_AREA_FIX = 140;
private String insetsHandling = INSETS_HANDLING_NATIVE;
boolean shouldPassthroughInsets = getWebViewMajorVersion() >= WEBVIEW_VERSION_WITH_SAFE_AREA_FIX && hasViewportCover;
...
// We need to correct for a possible shown IME
v.setPadding(0, 0, 0, keyboardVisible ? imeInsets.bottom : 0);
```
- WebView >= 140 with `viewport-fit=cover`: CSS `env(safe-area-inset-*)` carries the real bar/cutout insets and the native view is padded by the IME height while the keyboard shows, so `100dvh` layouts shrink above the keyboard. Below 140, native padding is applied and `env()` is `0`; both paths work with `env()` + fallback. `index.html` already has `viewport-fit=cover` [VERIFIED: index.html `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />`], `MainActivity` calls `EdgeToEdge.enable(this)` [VERIFIED: MainActivity.java], and the manifest sets no `windowSoftInputMode` [VERIFIED: AndroidManifest.xml read in full]. The phone's WebView is 157.0.8103.78 [VERIFIED: `adb shell dumpsys webviewupdate`], so the >=140 path applies on the device of record.
- **Gap found:** Phase 1 shell hard-codes `pt="14"` (BootGate, TabLayout, Settings) and `h="84px" pb="5"` for the bottom nav [VERIFIED: src/ui/components/TabLayout.tsx:8, BottomNav.tsx, `grep safe-area src` returned nothing]. Phase 2 must introduce one shared top/bottom inset value (e.g. Chakra spacing/CSS variables built on `env(safe-area-inset-top|bottom)` with a minimum) and use it in shell, session screen and sheets.
- Keyboard: the observable behaviour (list stays visible above the IME, input not covered) follows from the code path above but is **not yet observed**; verify on the phone. Defensive layout regardless (Pitfall 17): search input at the **top** of a full-height sheet, results scroll below it, no fixed-bottom controls in the search sheet [CITED: PITFALLS.md Pitfall 17].
- `@capacitor/keyboard` is not installed and is not needed; the SystemBars warning says to omit `Keyboard.resizeOnFullScreen` [VERIFIED: SystemBars.java:67-76].

### Pattern 5: The wheel (highest risk)

Design (all from CLAUDE.md §4 / Pitfall 8, plus the experiment below): index-based control; each wheel is a scroller with `scroll-snap-type: y mandatory`, items with `scroll-snap-align: center; scroll-snap-stop: always`, fixed integer pixel pitch, `overscroll-behavior: contain; touch-action: pan-y; scrollbar-width: none`, padding `(containerH - pitch)/2`. Items are plain presentational elements (`aria-hidden`), the scroller is the `role="spinbutton"` with `aria-valuenow/min/max/valuetext` and ArrowUp/ArrowDown (PageUp/PageDown ±10 steps). Biome 2.6.10 raised no lint diagnostic for `role="spinbutton"` with `tabIndex` and `aria-value*` on `div` or `chakra.div` [VERIFIED: `biome lint --stdin-file-path` run on both snippets this session]. Value lists: kg 0 to 500 step 2.5 (201 items, prototype `col('kg','kg',2.5,0,500)`), reps 1 to 50, RIR 0 to 5 step 0.5 (11 items) [VERIFIED: specs/design/log-a-set.html `col('kg', 'kg', 2.5, 0, 500), col('reps', 'reps', 1, 1, 50), col('rir', 'RIR', 0.5, 0, 5)`]. Store `weightCentikg = index * 250`, `rirHalves = index`. 201 plain DOM nodes need no virtualisation.

Rules that make it safe:
1. **Read at tap time, not from state.** `index = clamp(round(el.scrollTop / pitch), 0, max)`.
2. **Settle guard.** Track `moving` (set on `scroll`, cleared on `scrollend`, with a ~100 ms debounced `scroll` fallback when `'onscrollend' in window` is false). The Log handler does `await allSettled(timeoutMs ≈ 400)` then reads the indexes. Display the summary on the Log button from the settled indexes only.
3. **Uncontrolled while gesturing.** Push prefill into the wheel only on mount (`useLayoutEffect`, `scrollTop = index * pitch`, no smooth behaviour) and when idle; never write `scrollTop` from `onScroll`.
4. Neighbour tap: clicking an adjacent item calls `scrollTo({ top: idx * pitch, behavior: 'smooth' })` (prototype's "tap a value"). LOG-07 (typing) stays v2.
5. Clamp prefill to the list (imported or old data can be off-grid or above 500 kg) by snapping to the nearest index.
6. CSS hygiene: `user-select: none`, `-webkit-touch-callout: none`, `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation` on the Log/Cancel buttons.
7. Haptic tick only when the centred index changes, throttled (e.g. >= 30 ms apart); on native call `selectionStart()` once at gesture start, `selectionChanged()` per index change, `selectionEnd()` at `scrollend` — because the Android implementation vibrates in `selectionChanged()` **only after** `selectionStart()` [VERIFIED: @capacitor/haptics 9.0.0 tarball, android/.../Haptics.java: `public void selectionChanged() { if (this.selectionStarted) { performHaptics(new HapticsSelectionType()); } }`]. The plugin declares `<uses-permission android:name="android.permission.VIBRATE" />` itself [VERIFIED: same tarball AndroidManifest.xml]. Web fallback `navigator.vibrate(5)`.

**Experiment (flick-then-tap) [VERIFIED: ran in Chrome 158.0.8127.88, `isMobile` + `hasTouch`, CDP `Input.synthesizeScrollGesture` fling immediately followed by `Input.dispatchTouchEvent` tap on a Log button, 7 delays x 4 flick strengths, 201 items, pitch 56 px, `scroll-snap-stop: always`, `'onscrollend' in window` true]:** the tap's `click` always fired; the `scrollTop` at click time was often mid-snap (for example 556 where the final value was 560, or 708 vs 728), but `round(scrollTop/56)` at click time equalled `round(finalScrollTop/56)` in 28 of 28 trials and every final position was an exact multiple of 56. Conclusion: reading the index from the live `scrollTop` at tap time is a sound primary rule; the settle wait is a belt-and-braces guard for exact half-pitch positions. Limits: desktop Chrome with synthesized touch is not a finger on a WebView, so the physical-phone spike must repeat this (flick-then-tap, rapid flicks, 3 wheels at once, thumb drift into the neighbouring wheel).

**Spike procedure (first task, human-verify on the phone):** copy the `spikes/device-spike` pattern (own `appId` such as `com.jophj.training.spike`, debug-signed, `build.sh`) so the real app and its data are untouched [VERIFIED: spikes/device-spike/README.md states the spike "cannot replace or update `com.jophj.training`"]. Page contains three wheels using the exact CSS/logic above, on-screen counters for: value read at click vs final settled value, mismatches, whether `scrollend` fires, `devicePixelRatio`, and haptic feel (`selectionChanged` vs `impact({ style: Light })`). Exit criteria: 0 mismatches across ~50 flick-then-tap attempts; `scrollend` fires on WebView 157 (already >= the 114 baseline) [CITED: CLAUDE.md §4 for the 114 baseline]; a keyboard test field below the wheels confirms IME resize behaviour; record minimum WebView.

### Pattern 6: Exercise search

One MiniSearch index over all non-archived exercises (bundled + custom), built in memory on first open of the search sheet and rebuilt (about 2.4 ms for 739 docs measured) when a custom exercise is created. Results are partitioned into "Done before" (exercises that have sets, ordered by last logged time) and "Exercise database". Tested configuration [VERIFIED: ran minisearch 7.2.0 against the pinned dataset; build 2.4 ms; ~0.07 ms per search]:

```typescript
// Source: lucaong.github.io/minisearch (fields, prefix, fuzzy fn, combineWith, boostDocument, tokenize) + local experiment
const index = new MiniSearch({
  fields: ['name', 'alias'],
  storeFields: ['name'],
  tokenize: (s) => s.split(/[\s\-_/(),.]+/).filter(Boolean),
});
index.addAll(docs); // { id, name, alias, boost }
const hits = index.search(query, {
  prefix: true,
  fuzzy: (t) => (t.length >= 5 ? 0.4 : t.length === 4 ? 0.25 : false),
  combineWith: 'AND',
  boost: { name: 4, alias: 1 },
  boostDocument: (id) => boostById.get(id) ?? 1,
});
```
Observed on the dataset: `bench` -> curated "Barbell bench press" first (only with the boost; without it "Bench Dips" ranked first); `benhc press` (transposition) only matches with fuzzy 0.4 for 5+ char terms (0.25 returned nothing); `pullup`, `pull up`, `squat`, `curl`, `lat pulldown`, `incl` return sensible results. Findings that change the design:
- **Synonyms must be index-time, not `processTerm` expansion.** Returning an array from `processTerm` at query time AND-combined every variant (`db press` collapsed to one result). Put aliases (`bb`, `db`, `kb`, `ohp`, `rdl`, joined hyphen forms like `pullup`, curated names) in an `alias` field instead.
- Equipment alias tokens in a short field can outrank the name; keep `boost: { name: 4, alias: 1 }` and verify with fixture tests (`expected id in top 3`, not exact order).
- `combineWith` default is OR [CITED: lucaong.github.io/minisearch/classes/MiniSearch.MiniSearch.html]; use AND so extra words narrow results.
- **Create row rule:** show "Create '<query>'" at the bottom whenever the query is non-empty and no result's `nameKey` equals the query's `nameKey` (not only when there are zero hits, because fuzzy matching almost always returns something). This keeps EXER-03 reachable.
- Done-before data: distinct exercise ids via `sessionExercises.orderBy('exerciseId').uniqueKeys()` (index exists), then one `[exerciseId+loggedAt]` last-set lookup per candidate; shown as "last top set and when". Top set = highest weight among non-warm-up sets, ties by reps (do not re-implement e1RM here; that belongs to Phase 3/5). Cap results (e.g. 30 database rows, 8 done-before).

### Pattern 7: Seeding the bundled catalog

- Ids: `bundled:<upstream id>`, `source: 'bundled'`, `sourceId: <upstream id>`, `datasetVersion: <int>` [VERIFIED: src/domain/ids.ts:4 comment "bundled exercises use `bundled:<sourceId>` ids"; schema.ts:17-19]. `loadType` = `bodyweight` when upstream equipment is `body only`, else `external`.
- `exercises` indexes are `'id, nameKey, primaryMuscle, source'`; `sourceId` is **not** indexed [VERIFIED: schema.ts:134]. Seed by `bulkGet` on the known `bundled:` ids then `bulkAdd` the missing rows (no index needed). On a dataset-version bump update only `name`, `nameKey`, `equipment`, `primaryMuscle`, `datasetVersion`; preserve `archivedAt` and `loadType`; never delete.
- **Where to run it:** do **not** put it in `bootDatabase`. Existing tests call `bootDatabase(db, ...)` and `src/ui/App.test.tsx:51` asserts `expect(rowValue(settingsCopy.data.exercises)).toBe('0');` [VERIFIED: grep + file line]. Add a separate `seedBundledExercises(database)` called from the app boot path (a `bootApp` used as `BootGate`'s default `boot`, or `onDatabaseReady` awaited by the search sheet), catching errors (log the error name only, retry next boot). Skip fast when `meta` marker equals the dataset version **and** `count(source = 'bundled')` equals the dataset length (the marker alone is not enough: `meta` is device-local and is not cleared by an import [VERIFIED: schema.ts:99 "Device-local rows: never exported, never cleared by an import"], so an import that replaces `exercises` would leave a stale marker). Also call the seed from the `afterImport` hook in `ImportFlow.tsx`. This requires adding one `MetaKey` union member (type only, no schema change).
- Settings currently counts `db.exercises.count()` [VERIFIED: src/ui/screens/Settings.tsx:40]; with 739 seeded rows it would read 739. Change it to count `source = 'custom'` (indexed) and update `App.test.tsx`. Seeded rows also appear in every export (~150 KB), which is fine at this size.
- UI must tolerate a missing exercise row (an import file without bundled rows before reseeding): render a neutral placeholder rather than crash.

### Pattern 8: Session lifecycle rules

- `startSession`: inside one `rw` transaction refuse if any `status = 'active'` session exists (returns the existing id so the UI resumes it); `startedAt = now`, `localDate = localDay(new Date(startedAt))` and `timezone = Intl.DateTimeFormat().resolvedOptions().timeZone` (helpers in `src/domain/time.ts`, same expression used in `importBackup.ts`). Writes `sessions` + first `sessionExercises` (`order: 0`, `slotId: null`, `swappedFromExerciseId: null`).
- Label: store `label` trimmed with whitespace collapsed; `labelKey = normalizeKey(label)`. If a prior session has the same `labelKey`, **adopt its `label` casing** so "push" and " Push " display identically; the fixture shows `"label":"Pull","labelKey":"pull"` [VERIFIED: fixtures/export-v1-sample.json]. Recent labels: scan `sessions.orderBy('startedAt').reverse()` and dedupe by `labelKey` (tens of rows). Require a non-empty label; cap length (e.g. 40).
- `nameKey`/`labelKey` normaliser does not exist yet in `src` [VERIFIED: grep for `nameKey|labelKey` outside schema/format/serialize returned only serializers]. Define one `normalizeKey(s) = s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()` (case and whitespace per SESS-02; no diacritic stripping) and test it.
- `swapSessionExercise`: in the transaction, count `sets` for that `sessionExerciseId`; if > 0 return `has_sets` (UI hides Swap, offers Add). Otherwise set `exerciseId` and `swappedFromExerciseId = existing.swappedFromExerciseId ?? existing.exerciseId` (null again if swapped back to the original).
- `removeSessionExercise`: delete its `sets` and the row in one transaction, re-number remaining `order` contiguously; UI asks a neutral confirmation only when sets exist. `addSessionExercise`: `order = max + 1`; if the exercise is already in this session, expand its card instead of adding a duplicate (recommended, see Open Questions).
- `finishSession`: in one transaction read the session's sets; zero sets -> delete session and its `sessionExercises` and return `discarded`; otherwise `endedAt = max(loggedAt)`, `status = 'finished'`. The UI then calls `requestBackup('session-finished')` [VERIFIED: scheduler.ts:9-14 `| 'folder-chosen' | 'import' | 'session-finished' | 'history-edit' | 'settings-change'`]. `discardSession` deletes sets, sessionExercises, session in one transaction (satisfies the import guard copy `activeSession: 'Finish or discard the active session before importing.'` [VERIFIED: src/ui/copy/data.ts:28]).
- Stale guard: `STALE_SESSION_MS = 6 * 60 * 60 * 1000`; `lastActivityAt = max(set.loggedAt) ?? session.startedAt`; stale -> dialog Resume / Finish at last set / Discard. Redirect into `/session` once per page load (use `navigate('/session', { replace: true })` so Back does not return to a stale entry) `[ASSUMED: wouter 3 navigate options]`.
- Last-time lookup for prefill: from `[exerciseId+loggedAt]` read backwards, skipping sets whose `sessionId` is the active session, take the first set's `sessionExerciseId`, load all its sets, and use only sessions with `status = 'finished'`.

### Anti-Patterns to Avoid

- **Editing `database.version(1)` or adding a `version(2)` for convenience:** the shipped DB is on the phone with real data; `version(2)` also breaks `schema.test.ts` ("opens at version 1 with exactly the eight tables"). None of the needed queries require a new index (see Don't Hand-Roll).
- **Adding a field to any exported row** (for example `rirSource`, `isStaleResolved`): every row schema is `z.strictObject`, so exports containing it fail validation without a `formatVersion` bump [VERIFIED: src/domain/backup/format.ts:60 `const SetRow = z.strictObject({...})`]. PROJECT.md already decided RIR is recorded as entered with no prefilled flag [VERIFIED: .planning/PROJECT.md line 105].
- **Storing session state in `localStorage`/React state only:** the DB is the single source of truth (boot reads the active session).
- **Controlled wheels that write `scrollTop` from `onScroll`:** fights the gesture.
- **JSX text literals or attribute string literals:** Biome `noJsxLiterals` is `error` [VERIFIED: biome.json] and the copy test fails any TSX `aria-label|title|alt|placeholder|label` string literal [VERIFIED: src/ui/copy/copy.test.ts:254-272]. All strings go through `src/ui/copy/*.ts` modules.
- **Hand-written CSS classes:** Chakra components and style props only (stack decision); `Wheel` is built from `chakra` primitives.
- **Chakra `Combobox` for the autocomplete** (see Alternatives).
- **Removing the Capacitor App plugin's default without a fallback:** once a `backButton` listener exists, every route needs an explicit rule (the BackStack handler covers it).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Fuzzy + prefix matching | Own Levenshtein/trie | MiniSearch 7.2.0 | Tested here; build 2.4 ms for 739 docs |
| Reactive UI on DB changes | Manual subscriptions / Redux mirror | `useLiveQuery` with default result | Established; cross-tab safe |
| Atomic multi-row writes | Sequential awaits | One Dexie transaction per command | Crash/tab safety |
| Unique ids / ordering | `Date.now()` ids | `newId()` (monotonic ULID) | Same-ms ordering, already the convention |
| Local date for a session | UTC ISO slicing | `localDay(new Date(ms))` from `src/domain/time.ts` | Existing, documented timezone reasoning |
| Bottom sheet / dialog focus handling | Custom modal | Chakra `Drawer` (`placement="bottom"`) / `Dialog` | Controlled `open` + `onOpenChange`, focus trap, Escape; `closeOnInteractOutside`, `lazyMount`, `unmountOnExit` props documented [CITED: chakra-ui.com/docs/components/drawer] |
| Segment control for set type | Custom toggle | Chakra `SegmentGroup` | Installed |
| Android back handling | `popstate` hacks | Capacitor `App` `backButton` + handler stack | Verified native dispatch |
| Safe-area/IME handling | `visualViewport` hacks | `env(safe-area-inset-*)` + `100dvh` with the installed SystemBars behaviour | Native code already pads for the IME |
| Haptics | Raw `Vibrator` plugin code | `@capacitor/haptics` (+ `navigator.vibrate` on web) | First-party |
| Name/label keys | Ad-hoc `toLowerCase()` calls | One `normalizeKey` in `src/domain/keys.ts` | SESS-02 drift pitfall |
| Queries needing new indexes | `version(2)` | Existing indexes (listed below) | Avoids a migration on a phone with real data |

Index coverage with the shipped schema [VERIFIED: src/db/schema.ts:133-142]: `sessions: 'id, status, startedAt, localDate, [labelKey+startedAt], sourceTemplateId'`, `sessionExercises: 'id, sessionId, exerciseId'`, `sets: 'id, sessionId, sessionExerciseId, [exerciseId+loggedAt]'`, `exercises: 'id, nameKey, primaryMuscle, source'`. Active session = `status`; sets of a card = `sessionExerciseId`; last set of an exercise = `[exerciseId+loggedAt]`; distinct done-before = `sessionExercises.exerciseId`; recent labels = `startedAt`.

**Key insight:** every hard part of this phase is either a pure function that can be table-tested or a one-transaction command; the only places that cannot be unit-tested (wheel geometry, IME resize, back button) are exactly the ones to prove on the phone.

## Dataset Pipeline (EXER-01, roadmap spike)

**Licence verified at the pinned commit** [VERIFIED: downloaded `LICENSE.md` and `dist/exercises.json` from `raw.githubusercontent.com/yuhonas/free-exercise-db/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/` this session]:
- Commit `f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5`, committer date `2026-09-27T02:26:41Z`, message "Add GitHub stars badge to README"; it is the newest of the repo's commits at research time (next older `a859101d…`, 2026-08-30).
- `LICENSE.md` begins "This is free and unencumbered software released into the public domain." and ends "For more information, please refer to <https://unlicense.org>"; GitHub reports SPDX `Unlicense`. SHA-256: `LICENSE.md` `6b0382b16279f26ff69014300541967a356a666eb0b91b422f6862f6b7dad17e`; `dist/exercises.json` `5bb747e3fc658f095a60dcbf6d53c96627acdcc6ffb6fffde86f7e26995d40bf` (1 MB raw, 169,381 bytes gzipped, 876 records).
- The licence file covers the repository; the images' provenance is not separately stated, so **use text fields only, bundle no images** (already CLAUDE.md §7).
- Add `THIRD_PARTY_NOTICES.md` (repo root) with: name, URL, commit SHA, the full licence text, the sha256 of the source file used, and the transformations applied (category filter, field strip, name overrides). Optionally add the bundled fonts (Inter and Space Grotesk, OFL) and MiniSearch (MIT) entries. The Unlicense does not require attribution, but record it (CLAUDE.md suggests an About credit). Commit the notice **before** the generated dataset file.

**Dataset facts at that commit** [VERIFIED: analysed with a node script this session]:
- Fields per record: `name, force, level, mechanic, equipment, primaryMuscles, secondaryMuscles, instructions, category, images, id`. Ids are unique (e.g. `3_4_Sit-Up`, `Barbell_Deadlift`).
- Dropping `stretching` and `cardio` leaves **739** rows: categories strength 584, plyometrics 61, powerlifting 38, olympic weightlifting 35, strongman 21.
- Equipment values among the 739 (12, including null): barbell 170, dumbbell 123, other 95, "body only" 88, cable 81, machine 58, kettlebells 56, bands 20, "medicine ball" 17, null 14, "e-z curl bar" 9, "exercise ball" 8. (Note: CLAUDE.md's pre-filter counts differ; use these.)
- Primary muscle: all 739 have exactly one primary muscle except one with two (`shoulders|triceps`); take `primaryMuscles[0]`. Values: quadriceps, shoulders, abdominals, chest, triceps, hamstrings, biceps, lats, middle back, forearms, lower back, glutes, calves, traps, adductors, neck, abductors (17). Store the **raw dataset value** in `Exercise.primaryMuscle` (Phase 5 maps to display groups with a lookup table; custom exercises use the same 17-value pick list). The fixture's `"primaryMuscle":"back"` is a fixture value, not a convention.
- Stripped shape `{id, name, equipment, primaryMuscle, category}` for 739 rows is ~79 KB raw JSON (about 12 KB gzipped per CLAUDE.md §7).
- Names are noisy: 29 contain ` - ` (e.g. `Barbell Bench Press - Medium Grip`, `Bench Press - Powerlifting`, `Dips - Triceps Version`); no duplicate names after lowercasing. Useful curated targets (verified present): `Barbell_Bench_Press_-_Medium_Grip`, `Barbell_Deadlift`, `Romanian_Deadlift`, `Standing_Military_Press` / `Barbell_Shoulder_Press`, `Bent_Over_Barbell_Row`, `Wide-Grip_Lat_Pulldown`, `Pullups`, `Chin-Up`, `Dips_-_Triceps_Version`, `Triceps_Pushdown`, `Leg_Press`, `Barbell_Squat`, `Seated_Cable_Rows`.

**Pipeline:** `scripts/build-exercise-dataset.mjs` reads the pinned upstream `exercises.json` (path argument, verifies sha256, never downloads implicitly), filters categories, applies rule-based cleanup (strip the `- Medium Grip` suffix) and `scripts/exercise-overrides.json` (`{ [upstreamId]: { name?, aliases?, boost? } }` for the ~40-60 lifts the user actually does), computes joined hyphen aliases, and writes `src/domain/exercises/bundled.generated.ts` as a typed `readonly BundledExercise[]` (a `.ts` module avoids relying on `resolveJsonModule`, which `tsconfig.json` does not set `[ASSUMED]`). Add `!**/*.generated.ts` to `biome.json` `files.includes` so Biome does not reflow or lint it. Output must be deterministic (sorted by id) so reruns produce no diff, and a test asserts: ids unique, all ids prefixed consistently, no row without muscle, override ids exist upstream, no two display names collide, and the dataset `datasetVersion` constant matches. `datasetVersion` is an integer (per-row type `number | null`); note the export file's top-level `datasetVersion` is currently hard-coded `null` in `serialize.ts:153` and is typed `string | null` in `format.ts:102`, so leave it alone [VERIFIED: grep output this session].

## Defaults Table (D-03 remainder, Claude's discretion, proposed)

One pure lookup in `src/domain/exercises/defaults.ts`, with a test per dataset equipment value (so a new upstream value fails loudly):

| Equipment | Default kg | Source |
|-----------|-----------|--------|
| barbell | 20 | D-03 |
| dumbbell | 10 | D-03 |
| kettlebells | 10 | D-03 (kettlebell) |
| cable | 20 | D-03 |
| machine | 20 | D-03 |
| e-z curl bar | 20 | proposed `[ASSUMED]` |
| bands | 0 | proposed `[ASSUMED]` |
| medicine ball | 5 | proposed `[ASSUMED]` |
| exercise ball | 0 | proposed `[ASSUMED]` |
| other, null | 0 | proposed `[ASSUMED]` (no assumption about unknown equipment) |
| loadType `bodyweight` (any equipment) | 0 added | D-03 |

Reps default 8, RIR default 2 (`rirHalves = 4`), kind Normal [D-03, D-02].

## Prefill Rules (LOG-02)

`prefillSet({ lastTimeSets, sessionSets, setIndex, exercise })` pure function:
1. If `lastTimeSets` (last finished session containing the exercise) has a set with `index === setIndex`, use its kg/reps/RIR (any kind).
2. Else if this session already has a previous set for this exercise, use the latest one.
3. Else the equipment default.
Sticky type (D-02) is derived separately: the `kind` of the highest-`index` set of this `sessionExercise`, else `normal`. No new fields are needed.
Note the `index` counts all sets including warm-ups; see Open Questions for the warm-up-first edge case.

## Common Pitfalls

### Pitfall 1: Wheel logs a settling or stale value
**What goes wrong:** Flick then Log records a value one or two notches off. **Why:** state read instead of the live position, or tap during snap. **How to avoid:** Pattern 5 (read `round(scrollTop/pitch)` at tap, await settle, never control from `onScroll`). **Warning signs:** off-by-one weights in history; wheel flicker on open. A component test cannot cover this (happy-dom has no layout); cover with the phone spike and a Playwright CDP flick test.

### Pitfall 2: Seeding breaks existing tests and inflates counts
**What goes wrong:** Seeding inside `bootDatabase` makes `App.test.tsx:51` fail and Settings show 739 exercises. **How to avoid:** separate `seedBundledExercises`, Settings counts custom rows only (Pattern 7).

### Pitfall 3: Stale seed marker after import
**What goes wrong:** Import replaces `exercises` but `meta` (never cleared by import) says "seeded". **How to avoid:** skip only when marker and bundled row count both match; also seed in `afterImport`.

### Pitfall 4: A new row field silently breaks import/export
**What goes wrong:** Strict Zod rows reject unknown keys. **How to avoid:** derive instead of store (sticky kind, last activity, set numbers); any unavoidable field means `formatVersion` 2 plus migration, which this phase should not do.

### Pitfall 5: Back button surprises
**What goes wrong:** Without a listener Back does nothing at the root (never exits); with a naive `history.back()` listener it walks tab history off the live screen. **How to avoid:** the stack design in Pattern 3; test sheet-open, nested sheet, session root, Settings route, and gesture navigation versus 3-button navigation on the phone.

### Pitfall 6: Content under system bars or keyboard
**What goes wrong:** Phase 1's fixed `pt="14"` and `h="84px"` ignore insets; keyboard covers results. **How to avoid:** shared inset values from `env(safe-area-inset-*)`, top-anchored search input, verify on the phone with the keyboard open.

### Pitfall 7: Search ranking surprises
**What goes wrong:** "Bench Dips" above the barbell bench; synonym collapse under AND; `benhc` returns nothing. **How to avoid:** curated `boost`, index-time aliases, fuzzy 0.4 for 5+ char terms, fixture tests for `bench`, `db press`, `ohp`, `rdl`, `squat`, `pullup`, `incl`, `benhc press` (assert expected id within top 3).

### Pitfall 8: Double Log and duplicate sets
**How to avoid:** set id minted at sheet open; second add returns `duplicate`; disable Log while the write is in flight.

### Pitfall 9: Active-session invariants
**What goes wrong:** Two active sessions (two tabs); import while active; stale yesterday session distorting duration. **How to avoid:** `startSession` checks inside the transaction; the existing import guard counts `status = 'active'` [VERIFIED: importBackup.ts:30]; stale dialog at 6 h; duration always to the last logged set.

### Pitfall 10: Service-worker update mid-session (PWA)
Already handled by `registerType: 'prompt'` [VERIFIED: vite.config.ts]; do not add anything that reloads the page during an active session (Pitfall 5 in project research).

### Pitfall 11: Keeping the Phase 3 card layout open
Define the set-row grid template columns in one constant (SET, KG, REPS, RIR plus a tag) so Phase 3 inserts a LAST column without restructuring the card (prototype columns: SET / LAST / KG / REPS / RIR) [VERIFIED: specs/design/live-workout.html table header text]. Collapsed card = name + set count (prototype shows `0/3`; Phase 2 has no planned set target, show the logged count).

## Code Examples

### Wheel index read and settle guard
```typescript
// Source: scroll-snap approach from .claude/CLAUDE.md §4; behaviour verified by the local Chrome 158 experiment
export const indexFromScrollTop = (scrollTop: number, pitch: number, count: number) =>
  Math.min(count - 1, Math.max(0, Math.round(scrollTop / pitch)));

export function createSettleTracker(el: HTMLElement) {
  let moving = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const hasScrollEnd = 'onscrollend' in window;
  const end = () => { moving = false; waiters.splice(0).forEach((w) => w()); };
  const waiters: Array<() => void> = [];
  el.addEventListener('scroll', () => {
    moving = true;
    if (!hasScrollEnd) { clearTimeout(timer); timer = setTimeout(end, 100); }
  }, { passive: true });
  if (hasScrollEnd) el.addEventListener('scrollend', end);
  return {
    isMoving: () => moving,
    settled: (timeoutMs = 400) => moving
      ? new Promise<void>((resolve) => { waiters.push(resolve); setTimeout(resolve, timeoutMs); })
      : Promise.resolve(),
  };
}
```

### Wheel CSS (Chakra style props equivalent)
```typescript
// pitch 56 px, 5 rows visible => container 280 px, padding (280-56)/2 = 112 px
// overflowY 'auto'; scrollSnapType 'y mandatory'; overscrollBehavior 'contain'; touchAction 'pan-y';
// scrollbarWidth 'none'; item: height 56px; scrollSnapAlign 'center'; scrollSnapStop 'always'
```
The prototype's pitch is 54 px button + 3 px margins = 60 px with a 60 px selection band [VERIFIED: specs/design/log-a-set.html button `height: 54px; margin: 3px 0` and band `height: 60px`]; either pitch works, keep an integer CSS pixel value and 48 px or more for tap-target feel. Fixed pixel pitch (not rem) is deliberate; test the OS font scale at 130-150%.

### Dexie durability
```typescript
// src/db/schema.ts createDb (no version change)
const database = new Dexie(name, { chromeTransactionDurability: 'strict' }) as TrainingDb;
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Plugin-injected safe-area CSS | Capacitor 9 SystemBars `insetsHandling` default `native`; WebView >= 140 passes real `env()` insets | Capacitor 8/9 | Use `env(safe-area-inset-*)`; no extra plugin [VERIFIED: SystemBars.java] |
| Keyboard plugin resize modes | SystemBars pads the view for the IME and warns against `Keyboard.resizeOnFullScreen` | Capacitor 9 | No `@capacitor/keyboard` [VERIFIED: SystemBars.java:67-76] |
| `scroll` + timer settle detection only | `scrollend` (Baseline) with timer fallback | Chrome 114 | Feature-detect, keep fallback [CITED: CLAUDE.md §4] |
| Default `backButton` WebView history walk | JS listener decides | always | Needed for sheet-first and minimise |

**Deprecated/outdated:** `typescript-eslint` (not used; Biome), `@capacitor/keyboard` for this setup (not installed).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | wouter 3 `navigate(path, { replace: true })` is supported | Pattern 8 | Minor; use `useLocation` setter with replace or `history.replaceState` |
| A2 | `tsconfig.json` has no `resolveJsonModule`, so generate a `.ts` module | Dataset pipeline | None; a `.ts` module works either way |
| A3 | Proposed defaults for e-z curl bar 20, bands 0, medicine ball 5, exercise ball 0, other/null 0 | Defaults Table | Unusual first-time prefill; user can scroll; easy to edit table |
| A4 | Chakra `Drawer` has no swipe-to-dismiss gesture that conflicts with wheel scrolling | Standard Stack | Wheel drags could close the sheet; verify in the spike and `closeOnInteractOutside` |
| A5 | Keyboard resize and inset behaviour on the phone follows the SystemBars code path (not yet observed) | Pattern 4 | Layout overlap; fixable with layout changes, discovered in the spike |
| A6 | Raising `android.minWebViewVersion` (default 60) to about 114 is safe for the single phone (WebView 157) | Open Questions | None on this device; affects older devices only |
| A7 | `chromeTransactionDurability: 'strict'` costs negligible time per set write | Pattern 2 | Slow Log on a slow device; measure in the spike, fall back to default |
| A8 | The MiniSearch parameter set (fuzzy 0.4 / 0.25, boosts) is good enough for the user's real lifts | Pattern 6 | Poor ranking; tune with fixture tests after the override file is written |
| A9 | Which haptic call feels like a "tick" (`selectionChanged` vs `impact` Light) on the OnePlus 7 Pro | Pattern 5 | Cosmetic; decide in spike |
| A10 | Synthesized CDP touch in desktop Chrome reproduces finger flick behaviour closely enough for a Playwright regression test | Pattern 5 | Test passes while the phone fails; the phone spike is authoritative |

## Open Questions (RESOLVED)

1. **Warm-up first, then working sets: same-set-number prefill**
   - What we know: LOG-02 says prefill from "the same set number of that exercise last time"; `index` counts every set including warm-ups.
   - What's unclear: if last time set 1 was a 20 kg warm-up and this time the user starts at Normal, set 1 prefills 20 kg.
   - Recommendation: implement LOG-02 literally (match by index, any kind) and the sticky kind from D-02; the user can flick one wheel. Flag for user confirmation; do not add logic that deviates from the requirement.
   - RESOLVED: literal index match in 02-06; listed for user confirmation in 02-MANUAL-TESTS.md (02-11).
2. **Same exercise added twice in one session**
   - Recommendation: expanding the existing card instead of duplicating (keeps set numbers and "last time" coherent). Needs a one-line confirm.
   - RESOLVED: expand the existing card (02-04, 02-10); listed for user confirmation in 02-MANUAL-TESTS.md.
3. **Curated names and aliases**
   - The override file needs the user's real lifts. Recommendation: the plan seeds ~40 common lifts (list above), the user edits the JSON before shipping.
   - RESOLVED: 02-02 seeds about 40 curated lifts in scripts/exercise-overrides.json; the user reviews the list (02-MANUAL-TESTS.md).
4. **Reps range lower bound**
   - Prototype is 1 to 50; a failed attempt (0 reps) is not loggable, and `SetRow` allows 0. Keep 1 to 50 per the prototype and CONTEXT; revisit with LOG-07.
   - RESOLVED: reps wheel 1 to 50 (02-01 units); revisit with LOG-07.
5. **`android.minWebViewVersion`**
   - Raise to about 114 in `capacitor.config.ts`? It is in the identity-pinned config file but is not part of the identity (appId/scheme). Recommend yes, with a guard-test update if the existing config test enumerates keys.
   - RESOLVED (orchestrator, unattended run 2026-12-05): do NOT raise `android.minWebViewVersion`. The user's phone runs WebView 157 (see Environment Availability), well above 114, and the wheel falls back to a 100 ms debounced `scroll` settle where `scrollend` is missing (02-01). Leaving the identity-pinned config untouched avoids a guard-test change. Revisit if an older device must be supported.
6. **Dumbbell weight convention (required by CONTEXT)**
   - The plan must state explicitly: wheel value recorded as entered (one dumbbell), volume uses it as recorded. Ask the user to confirm in the plan.
   - RESOLVED: stated in 02-02 and 02-06; listed for user confirmation in 02-MANUAL-TESTS.md.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build, tests | yes | v24.21.0 | — |
| adb | on-phone verification, force-stop UAT | yes | 1.0.41 | — |
| Physical phone | wheel spike, keyboard, back, force-stop | yes (attached) | OnePlus 7 Pro GM1911, Android 17 / API 37, WebView `com.android.webview` 157.0.8103.78 | — |
| Chrome (desktop) | local wheel experiments | yes | 158.0.8127.88 | Playwright Chromium |
| Playwright browsers | e2e | no (`node_modules/playwright-core/.local-browsers` missing) | — | `npm run e2e:install` (downloads Chromium) |
| JDK 21 + Android SDK platform 37 | APK build for spike/release | not confirmed in this shell (`ANDROID_HOME` unset here; `java_home -v 21` printed a JDK 27 path) | — | Phase 1 builds succeeded on this machine per its summaries, so the user's shell presumably sets them `[ASSUMED]`; the build scripts fail fast with a clear message |
| `npx cap sync android` | adding haptics | yes (CLI 9.0.0 installed) | 9.0.0 | — |

**Missing dependencies with no fallback:** none.
**Missing dependencies with fallback:** Playwright Chromium (install step in Wave 0 if e2e is planned).

## Test Strategy Notes

(`workflow.nyquist_validation` is `false` in `.planning/config.json`, so the formal Validation Architecture table is omitted by instruction. Practical notes for the planner:)

- Existing infra: Vitest 5.1.2, default `environment: 'node'` with `fake-indexeddb/auto`; component files opt in with `// @vitest-environment happy-dom` and use `src/ui/test/render.tsx`; DB tests create `createDb(randomName)` and `delete()` in `afterEach` [VERIFIED: vite.config.ts test block, src/db/schema.test.ts]. Quick: `npx vitest run <file>`; full: `npm run check` (biome, tsc, vitest); the build also runs the copy test.
- Pure domain tests (table-driven): keys, units (wheel lists and conversions), defaults (one case per equipment value), prefill (all three branches), sticky kind, top set, stale rule, finish end time, search fixtures against the real generated dataset.
- Command tests on fake-indexeddb: start (refuses second active), logSet (index increments, duplicate id, not-active), swap (blocked once sets exist, `swappedFromExerciseId` chain), remove (cascades sets), finish (0 sets deletes; endedAt = last set), discard (all rows gone), seed (idempotent, preserves archivedAt, re-seeds after a replaced table).
- Component tests (happy-dom): set-type sticky behaviour, search sections and Create row, Log disabled while in flight, back-handler registration/cleanup, copy compliance. Wheel geometry cannot be tested here.
- E2E (Playwright, mobile viewport already configured): improvised session end to end using ArrowUp/ArrowDown on the spinbuttons for determinism, reload mid-session returns to `/session` with all sets, plus one CDP-fling-then-Log test. Phone UAT (end-of-phase human verify): `adb shell am force-stop com.jophj.training` then relaunch, phone restart, back button matrix, keyboard open on the search sheet, notch/gesture bar.
- Existing tests that will need edits: `src/ui/App.test.tsx` (Settings exercises count 0, Train empty state), `src/ui/shell.test.tsx`, `src/db/schema.test.ts` only if schema changed (it should not).

## Security Domain

`security_enforcement` is enabled (ASVS level 1, block on high).

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | Single-user local app, no accounts |
| V3 Session Management | no | "Session" here is a workout, not an auth session |
| V4 Access Control | no | No users or roles |
| V5 Input Validation | yes | Trim, collapse whitespace and length-cap labels and custom exercise names; numeric inputs only come from fixed wheel lists; custom equipment/muscle from fixed pick lists; React renders text (no `dangerouslySetInnerHTML`) |
| V6 Cryptography | no | Nothing encrypted or hashed in this phase (dataset sha256 check is integrity of a build input only) |
| V8 Data Protection | yes (light) | Data stays on device; console logs carry error names only (existing convention in `BootGate.tsx`); no analytics |
| V10 Malicious Code / V14 Config | yes (light) | Third-party dataset licence and notice; pinned commit and sha256; no new network calls (`INTERNET` permission already declared but unused by this phase) |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Oversized or hostile exercise/label strings | Denial of Service / Tampering | Length caps, trimmed, rendered as text; bounded list sizes in search results |
| Data loss on kill / double submit | Tampering (integrity) | One transaction per set, strict durability, idempotent set id |
| Dataset supply chain drift (upstream changes under the same URL) | Tampering | Pin by commit SHA + sha256 verified by the build script; notice file records both |
| Import while a session is active clobbering live data | Tampering | Existing guard in `importBackup` (counts active sessions), plus Discard now exists |
| Stale import/backup referencing exercises missing from the table | Tampering | Re-seed after import; UI tolerates missing rows |

## Sources

### Primary (HIGH confidence)
- Repo files read this session: `src/db/schema.ts`, `src/db/boot.ts`, `src/domain/ids.ts`, `src/domain/time.ts`, `src/domain/backup/format.ts`, `src/app/commands/importBackup.ts`, `exportData.ts`, `src/app/backup/scheduler.ts`, `src/ui/*` (BootGate, App, Train, TabLayout, BottomNav, copy modules, copy.test.ts, test render), `index.html`, `capacitor.config.ts`, `vite.config.ts`, `biome.json`, `tsconfig.json`, `android/app/src/main/AndroidManifest.xml`, `MainActivity.java`, `fixtures/export-v1-sample.json`, `spikes/device-spike/README.md`+`build.sh`, `specs/design/*`, `.planning/{REQUIREMENTS,STATE,PROJECT,ROADMAP}.md`, `.planning/research/{PITFALLS,SUMMARY}.md`
- `node_modules/@capacitor/android/.../SystemBars.java` (9.0.0), `node_modules/@capacitor/app/android/.../AppPlugin.java` and README (9.0.2): back dispatch, minimizeApp, insets, IME padding
- `node_modules/dexie/dist/dexie.d.ts` (4.4.7), `node_modules/dexie-react-hooks/dist/useLiveQuery.d.ts` (4.4.0)
- `@capacitor/haptics@9.0.0` tarball (`npm pack`, read Android `Haptics.java` and manifest)
- yuhonas/free-exercise-db at `f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5`: `LICENSE.md`, `dist/exercises.json` (downloaded, hashed, analysed); GitHub API commit and licence metadata
- Local experiments (this session): MiniSearch 7.2.0 queries and timings against the dataset; Chrome 158 flick-then-tap wheel trial (28 trials); `biome lint` on a spinbutton snippet; `adb shell dumpsys webviewupdate`
- `gsd-tools query package-legitimacy check` (minisearch OK, @capacitor/haptics SUS too-new); `npm view` for both

### Secondary (MEDIUM confidence)
- capacitorjs.com/docs/apis/system-bars, /docs/apis/app, /docs/apis/haptics (fetched; the haptics page does not describe Android permissions or web behaviour, covered instead by reading the package source)
- chakra-ui.com/docs/components/drawer (anatomy, placement, props; controlled example not included in the fetched content)
- lucaong.github.io/minisearch (search options; `SearchOptions` page not fetched, behaviour confirmed by experiment instead)

### Tertiary (LOW confidence)
- Behaviour of the keyboard/IME resize, haptic feel and WebView snap on the physical phone: inferred from code and desktop Chrome; to be settled by the spike

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. Everything but two small packages is already installed; both new packages checked.
- Architecture / data model: HIGH. Shipped schema, indexes, strict export format and conventions all read directly; no schema change needed.
- Search and dataset: HIGH for facts and licence, MEDIUM for ranking quality (needs the real override list and fixture tests).
- Wheel and Android UX: MEDIUM. Code paths and a desktop experiment are strong evidence; the phone spike is the gate.
- Pitfalls: HIGH for those verified in code (back default, shell insets, seed/test collision, strict rows), MEDIUM for the rest.

**Research date:** 2026-12-04
**Valid until:** 2026-12-18 for Capacitor-specific findings (9.0.0 is days old); 30 days for the rest.
