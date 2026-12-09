# Phase 3: Volume to Beat & Rest Timer - Pattern Map

**Mapped:** 2026-12-05
**Files analyzed:** 36 new/modified
**Analogs found:** 33 / 36 (all analog paths verified git-tracked via `git ls-files src android`)

All names below were reconciled against merged `main`. Every "plan-only" name from RESEARCH's Phase 2 Name Audit now exists; real locations are in "Name reconciliation".

## Name reconciliation (RESEARCH "plan-only" names vs merged code)

| Research name | Real location (merged) | Differences that matter |
|---|---|---|
| `lastTimeSets(db, exerciseId, excludeSessionId)` | `src/db/prefillRepo.ts:13-44` | Returns `SetEntry[]` ONLY (no session, no date), sorted by `index`, warm-ups included. Walks `[exerciseId+loggedAt]` newest first (`.reverse().toArray()`, lines 18-22), checks `sessions.get().status === 'finished'` per session. Phase 3 needs the date and the session: add a sibling `lastTimeFor` in the new `comparisonRepo.ts`, and keep `lastTimeSets` untouched (LogSetSheet.tsx:16,150 uses it for the prefill; both must agree on the source). |
| `SET_ROW_COLUMNS`, `SetRow`, `SetGridHeader` | `src/ui/session/SetRow.tsx:11`, `:14-30`, `:33-58` | Value is `'28px minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) auto'`, `columnGap="2"` (lines 16, 38). `SetRow` takes only `{ set }`. Normal sets show `CheckIcon color="accent.fg"` (49-50); non-normal show `sessionCopy.card.tags[set.kind]` (52-54). |
| `ExerciseCard` reserved slot | `src/ui/session/ExerciseCard.tsx:122` (comment) with the empty-state / grid block at 123-138 | Props: `{ card, expanded, onExpand, onSwap?, onRemove }` (23-30). Collapsed meta at 66-71 (`sessionCopy.card.collapsedMeta(card.sets.length)`). Remove is a `TrashIcon` `IconButton` (110-120), UI-SPEC moves it into an exercise menu. Sticky Log button 139-149 uses `insetBottom`. |
| `Session.tsx` reserved slot | `src/ui/screens/Session.tsx:185-186` (`<Box h="4" flexShrink="0" aria-hidden />`) | Root is `<Flex direction="column" h="100dvh">` (183); scroller is `<Stack as="main" flex="1" minH="0" overflowY="auto" ... pb={calc(insetBottom + 16px)}>` (187-195). Data: `useLiveQuery(() => loadActiveSessionView(db), [], LOADING)` (267). Rest bar goes after the `Stack` main, before `ExerciseSearchSheet` (239). |
| `logSet(database, input, now?)` | `src/app/commands/logSet.ts:43-88` | Returns `LogSetOutcome` with `{kind:'logged', set}`; `set.loggedAt = now()` (78). Rest start belongs in the caller after `outcome.kind === 'logged'` (LogSetSheet.tsx:279-283, next to `hapticLogged()`), NOT inside the logSet transaction. |
| `LogSetSheet.tsx` | `src/ui/session/LogSetSheet.tsx` (`onLogged(set: SetEntry)` prop, line 87; success branch 279-283) | Phase 3 hook point: after `hapticLogged(); onLogged(outcome.set);` call `restService.start(outcome.set, ...)`. |
| `finishSession(database, sessionId)` / `discardSession` | `src/app/commands/finishSession.ts:15-41`, `discardSession.ts:13-34` | Pure Dexie transactions. Callers are `SessionHeader.tsx:45-66` (`confirmFinish`, `confirmDiscard`). Clear the rest alert + keep-awake in these two UI functions (or a `restService.clear()` they call), not in the commands, to keep commands DB-only. |
| `SessionHeader.tsx` overflow Menu | `src/ui/session/SessionHeader.tsx:96-134` (`Menu.Root`/`Menu.Item value="discard"`) | Add the keep-screen-on `Menu.Item` here. Uses `useBackClose(menuOpen, ...)` (32). |
| `useNow(intervalMs=30_000)` | `src/ui/hooks/useNow.ts:7-24` | A 30 s `setInterval` plus `visibilitychange` re-tick. NOT suitable for the 1 s rest countdown; write `useRestTimer` with an aligned `setTimeout` (see its section). Copy only the visibilitychange pattern. |
| `ResumeGate` | `src/ui/session/ResumeGate.tsx:32-70` | Module-level `resumeChecked` flag, once per load, reads `loadActiveSessionView`. Put timer restore / keep-awake acquire / alert reschedule in the new `SessionRuntime` (mounted beside it), not inside ResumeGate. |
| `sessionRepo` | `src/db/sessionRepo.ts` (`SessionCard` 3-9, `SessionView` 11-15, `loadSessionView` 22-50, `loadActiveSessionView` 52-55) | As researched. |
| `haptics.ts` | `src/platform/haptics.ts:22` `registerPlugin<HapticsNative>('Haptics')`, `safely()` 37-43, `reportOnce()` 28-34 | `HapticsNative` declares only selection*/impact; a `vibrate({duration})` method must be added to the interface for the rest-end vibration (or the restAlerts web path calls `navigator.vibrate` directly). `hapticLogged()` is at 84-90. |
| `backButton.ts` | `src/platform/backButton.ts:17-24` `pushBackHandler`; `installBackButton` 45-66 uses dynamic `import('@capacitor/app')` | Sheets use `useBackClose` (wraps `pushBackHandler`). App `appStateChange` for resume must use the same dynamic-import-and-try/catch shape (lines 47-66). |
| `src/domain/time.ts` | `localDay(d)` 45-47 reads device-local parts; `localDaysBetween` 57-59; `formatDate` 22-24 | No time-zone-aware helper: add `localDateIn(ms, tz)` in `domain/stats/bodyweight.ts`. |
| `src/ui/copy/relative.ts` | exists (`relative.ts`, `relative.test.ts`) | Reuse for the "Mon 30 Nov" date only if it already formats weekday dates; otherwise add to `copy/volume.ts`. |
| Settings storage | `db.settings` table exists (`schema.ts:84-87`, `'key'` index) but NO repo and NO caller exists yet (`grep settings\.` in non-test src finds none) | `settingsRepo.ts` is genuinely new; mirror the meta access pattern (`db.meta.get('firstLaunchAt')`, Settings.tsx:44-45). |
| `requestBackup` | `src/app/backup/scheduler.ts:9-14` reasons include `'history-edit'` and `'settings-change'` | Call as `void requestBackup('settings-change')` (SessionHeader.tsx:53 form). |

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `src/domain/stats/load.ts` | utility (pure) | transform | `src/domain/session/prefill.ts` + `sets.ts` | role-match |
| `src/domain/stats/volume.ts` | utility (pure) | transform | `src/domain/session/lifecycle.ts` | role-match |
| `src/domain/stats/e1rm.ts` | utility (pure) | transform | RESEARCH Pattern 1 (no code analog) + `src/domain/units.ts` | partial |
| `src/domain/stats/bodyweight.ts` | utility (pure) | transform | `src/domain/time.ts` | role-match |
| `src/domain/stats/*.test.ts` | test | table | `src/domain/session/lifecycle.test.ts`, `units.test.ts` | exact |
| `src/domain/session/restTimer.ts` | utility (pure state) | transform | `src/domain/session/lifecycle.ts` | role-match |
| `src/db/schema.ts` (MetaKey union) | config | CRUD | itself, lines 89-98 | exact |
| `src/db/settingsRepo.ts` | repo | CRUD | `src/db/backupRepo.ts` | role-match |
| `src/db/comparisonRepo.ts` | repo | request-response (read) | `src/db/prefillRepo.ts` | exact |
| `src/app/commands/bodyweight.ts` | command | CRUD | `src/app/commands/createExercise.ts` | exact |
| `src/app/commands/setLoadType.ts` | command | CRUD | `src/app/commands/createExercise.ts` + `sessionExercises.ts` | role-match |
| `src/app/rest/restService.ts` | service | event-driven | `src/app/backup/scheduler.ts` | exact (deps-injected, debounced, fake ports) |
| `src/platform/restAlerts.ts` | platform port | event-driven | `src/platform/haptics.ts` + `backupFolder.ts` | exact |
| `src/platform/keepAwake.ts` | platform port | event-driven | `src/platform/haptics.ts` | exact |
| `src/ui/hooks/useRestTimer.ts` | hook | event-driven | `src/ui/hooks/useNow.ts` | role-match |
| `src/ui/hooks/useSessionComparison.ts` | hook | request-response (live) | `Session()` in `ui/screens/Session.tsx:266-272`, `Settings.tsx:39-45` | role-match |
| `src/ui/hooks/useKeepAwake.ts` | hook | event-driven | `src/ui/hooks/useBackClose.ts` | role-match |
| `src/ui/session/SessionVolumeCard.tsx`, `VolumeBar.tsx` | component | request-response | `ExerciseCard.tsx` (card styling) | role-match |
| `src/ui/session/ExerciseComparison.tsx` | component | transform | `ExerciseCard.tsx` | role-match |
| `src/ui/session/RestBar.tsx`, `RestOffer.tsx` | component | event-driven | `SessionHeader.tsx` (Flex/Button/Menu) | role-match |
| `src/ui/session/BodyweightSheet.tsx` | component (sheet) | CRUD | `src/ui/components/CreateExerciseSheet.tsx` / `ExerciseSearchSheet.tsx` | role-match |
| `src/ui/session/SessionRuntime.tsx` | provider/effect | event-driven | `src/ui/session/ResumeGate.tsx` | exact |
| `src/ui/settings/SessionSettingsSection.tsx`, `BodyweightSection.tsx` | component | CRUD | `src/ui/settings/BackupSection.tsx`, `DataSection.tsx` | exact |
| `src/ui/copy/{volume,rest,bodyweight}.ts` | config (copy) | static | `src/ui/copy/session.ts`, `logging.ts` | exact |
| `src/ui/session/SetRow.tsx` (MOD) | component | transform | itself | exact |
| `src/ui/session/ExerciseCard.tsx` (MOD) | component | transform | itself | exact |
| `src/ui/screens/Session.tsx` (MOD) | screen | request-response | itself | exact |
| `src/ui/screens/Settings.tsx` (MOD) | screen | request-response | itself | exact |
| `src/ui/session/LogSetSheet.tsx`, `SessionHeader.tsx` (MOD) | component | event-driven | themselves | exact |
| `src/ui/components/icons.tsx` (MOD, `NextSetIcon`) | component | static | `Glyph`-based icons in same file | exact |
| `android/app/src/main/AndroidManifest.xml` (MOD, final plan) | config | n/a | itself | exact |
| `android/app/src/main/res/raw/rest_silent.wav`, `drawable/ic_stat_rest.xml` (final plan) | resource | n/a | none | none |
| `android/app/proguard-rules.pro` (MOD if needed) | config | n/a | itself lines 1-15 | exact |
| `e2e/rest-timer.spec.ts` | test | e2e | `e2e/offline.spec.ts`, `e2e/wheel-flick.spec.ts` | role-match |

## Pattern Assignments

### `src/db/comparisonRepo.ts` (repo, read)

**Analog:** `src/db/prefillRepo.ts`

**Imports + index range** (prefillRepo.ts 1-2, 18-22):
```typescript
import Dexie from 'dexie';
import type { SetEntry, TrainingDb } from './schema';
// ...
const newestFirst = await database.sets
  .where('[exerciseId+loggedAt]')
  .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
  .reverse()
  .toArray();
```
**Per-session status memo and set load** (prefillRepo.ts 24-42): use the same `finished` Map and `where('sessionExerciseId').equals(entry.sessionExerciseId)` then `.sort((a, b) => a.index - b.index)`. `lastTimeFor` must return `{ session, sets }` using the identical walk so the LAST column equals the wheel prefill (CONTEXT Reversibility note).

**Baseline pick (same label)**: copy the range from `startSession.ts:14-18` (`.where('[labelKey+startedAt]').between([labelKey, Dexie.minKey], [labelKey, Dexie.maxKey])`) with `.reverse()`, skip `status !== 'finished'` and the active id, then skip sessions with no non-warm-up set. Tie order for equal `startedAt`: copy `exerciseRepo.ts:9-11` `newerThan` (startedAt then id). Bodyweight list: `db.bodyweights.orderBy('measuredAt').toArray()`.

**Error handling:** the repo throws; callers `try/catch` (LogSetSheet.tsx:147-157 swallows and falls back). Use the same in hooks.

---

### `src/db/settingsRepo.ts` (repo, CRUD)

**Analog:** meta access in `src/ui/screens/Settings.tsx:44-45`:
```typescript
const firstLaunch = useLiveQuery(() => db.meta.get('firstLaunchAt'), []);
const firstLaunchAt = typeof firstLaunch?.value === 'number' ? firstLaunch.value : null;
```
Copy the `typeof` narrowing: settings rows are `SettingRow { key: string; value: unknown }` (schema.ts:84-87) and imports are untyped JSON (`format.ts:104`, F12), so `useSetting` validates and clamps (restSeconds integer 30..300 multiple of 15, else 120; keepAwake boolean else true). Writes: `db.settings.put({ key, value })` then `void requestBackup('settings-change')`.

---

### `src/db/schema.ts` (MetaKey union)

Extend lines 89-98 only (never `version(1)`):
```typescript
export type MetaKey =
  | 'firstLaunchAt'
  // ...
  | 'bundledDatasetVersion'
  | 'restTimer'
  | 'restOfferDismissed';
```

---

### `src/app/commands/bodyweight.ts` (command, CRUD) and `setLoadType.ts`

**Analog:** `src/app/commands/createExercise.ts`

**Shape to copy** (createExercise.ts 6-10, 42-83): discriminated outcome type, `database` first param, validate before the transaction, one `database.transaction('rw', table, write)`, catch logging only `error.name`:
```typescript
export type CreateExerciseOutcome =
  | { kind: 'created'; exerciseId: string }
  | { kind: 'duplicate'; existingId: string }
  | { kind: 'invalid' }
  | { kind: 'failed' };
// ...
try {
  return await database.transaction('rw', database.exercises, write);
} catch (error) {
  // Only the error name is logged: never an exercise name.
  console.warn('Exercise could not be created:', error instanceof Error ? error.name : 'Error');
  return { kind: 'failed' };
}
```
`saveBodyweight`: outcomes `saved | invalid | failed`; same-local-day replace (find rows whose local day in the device zone equals today, delete, add `{ id: newId(), measuredAt: now(), weightCentikg }`); ids from `src/domain/ids.ts` `newId`. Range check 30-300 kg in centikg like `logSet.ts:24-35` `inRange`. `setLoadType(exerciseId, 'external'|'bodyweight')`: `database.exercises.update`; caller does `void requestBackup('history-edit')` (pattern SessionHeader.tsx:52-54).

---

### `src/app/rest/restService.ts` (service, event-driven)

**Analog:** `src/app/backup/scheduler.ts` (deps-injected factory with fake ports, tests in `scheduler.test.ts` and `fakePort.ts`)

**Pattern** (scheduler.ts 33-60): an interface of deps (`database`, ports, `now`, timer fns with real defaults via `globalThis.setTimeout`), a `createX(deps)` factory returning methods that "never throw", and a module-level app instance. Copy that shape:
```typescript
export interface BackupSchedulerDeps {
  database: TrainingDb;
  port: BackupFolderPort;
  now?: () => Date;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  debounceMs?: number;
}
```
So: `createRestService({ database, alerts, haptics, now })` plus `appRestService`. Timer row: `db.meta.put({ key: 'restTimer', value: { sessionId, setId, startedAt, endsAt } })`. `endsAt = set.loggedAt + restSeconds * 1000` (`logSet.ts:78` sets `loggedAt`). Parse the meta `value: unknown` defensively (MetaRow.value is `unknown`, schema.ts:101-104).

---

### `src/platform/restAlerts.ts` and `src/platform/keepAwake.ts` (ports)

**Analog:** `src/platform/haptics.ts` (adapter) and `src/platform/backupFolder.ts` (port interface + native method map)

**registerPlugin with local types, no npm import** (haptics.ts 1, 14-22):
```typescript
import { Capacitor, registerPlugin } from '@capacitor/core';

interface HapticsNative {
  selectionStart(): Promise<void>;
  // ...
}
const native = registerPlugin<HapticsNative>('Haptics');
```
**Swallow every rejection** (haptics.ts 27-43): copy `reportOnce` and `safely` verbatim (log error name once, never the message). For `restAlerts` the native calls return values (`checkPermissions`, `checkExactNotificationSetting`), so write an async `safely<T>(call, fallback)` that returns the fallback on `UNIMPLEMENTED`.

**Native gate** (haptics.ts 57): `if (Capacitor.isNativePlatform()) { ... } else { web path }`. For keepAwake additionally use `Capacitor.isPluginAvailable('KeepAwake')` (F10) before the call and fall back to `navigator.wakeLock`.

**Port interface style** (backupFolder.ts 11-26): a documented `export interface RestAlertsPort { ... }` exported alongside `export const restAlerts: RestAlertsPort` so tests inject fakes. Plugin names to register: `'LocalNotifications'`, `'KeepAwake'`. Reuse spike calls from `spikes/device-spike/www/spike.js` for method names/options (schedule with `allowWhileIdle`, `checkExactNotificationSetting`, `changeExactNotificationSetting`).

**Web in-app vibration:** reuse `navigator.vibrate` guard from haptics.ts 45-53 (extract or add an exported `hapticRestEnd()` in haptics.ts rather than duplicating).

**Resume:** `App.addListener('appStateChange', ...)` via the dynamic-import shape of `backButton.ts` 45-66.

---

### `src/ui/session/SessionRuntime.tsx` (provider/effect)

**Analog:** `src/ui/session/ResumeGate.tsx` (renders nothing, once-per-load effect, error-name-only catch, `loadActiveSessionView(db)`):
```typescript
useEffect(() => {
  if (resumeChecked) return;
  resumeChecked = true;
  void loadActiveSessionView(db).then((view) => { ... })
    .catch((error: unknown) => {
      console.warn('Resume check failed:', error instanceof Error ? error.name : 'Error');
    });
}, []);
```
Differences: SessionRuntime must NOT be once-only (keep-awake and reschedule rerun on every resume and session change); it reacts to the active session through `useLiveQuery(() => getActiveSession(db), ...)` (sessionRepo.ts:17-19). Mount next to `ResumeGate` in `src/ui/App.tsx`. Guard test reset with an exported helper like `resetResumeGateForTests` (ResumeGate.tsx:14).

---

### `src/ui/hooks/useRestTimer.ts` (hook)

**Analog:** `src/ui/hooks/useNow.ts` for visibilitychange handling (lines 11-20):
```typescript
const onVisible = () => {
  if (document.visibilityState === 'visible') tick();
};
document.addEventListener('visibilitychange', onVisible);
return () => { ...; document.removeEventListener('visibilitychange', onVisible); };
```
Replace the `setInterval` with a self-rescheduling `setTimeout` aligned to `endsAt` (RESEARCH "Aligned repaint hook (sketch)", `03-RESEARCH.md` ~742-754; pure delay math in `domain/session/restTimer.ts`). Source data: `useLiveQuery(() => db.meta.get('restTimer'), [])` (Settings.tsx:44 form). Never a decrementing counter.

---

### `src/ui/hooks/useSessionComparison.ts` (hook)

**Analog:** `Session()` at `Session.tsx:266-272` (`useLiveQuery(fn, [], DEFAULT)` and a LOADING sentinel) and `Settings.tsx:39-45` (`?? 0` defaults). Split into separate live queries (baseline, per-card last time, bodyweights) as RESEARCH Pitfall 11 requires; key the dep array on `session.labelKey` and the card exercise ids so the baseline follows a label change.

---

### `src/ui/session/SetRow.tsx` (MOD)

Change `SET_ROW_COLUMNS` (line 11) per UI-SPEC (six columns) and `columnGap` at 16 and 38; add LAST column to `SetGridHeader` (header text from `sessionCopy.card.columns`, lines 18-21; add `last` there). `SetRow` currently takes `{ set }` only, so extend props with optional `last?: SetEntry` and pending-row variants. Keep the existing `Text fontFamily="heading" fontSize="16px" fontWeight="semibold"` row style (35-44). Check cell uses `CheckIcon color="accent.fg"` (49-50); the tag branch (52-54) becomes the `W`/`D` marker per UI-SPEC.

### `src/ui/session/ExerciseCard.tsx` (MOD)

Insert `<ExerciseComparison />` at the slot comment, line 122 (between the name row ending at 121 and the grid block at 123). Collapsed meta (69-71): extend `sessionCopy.card.collapsedMeta` call to show `{done}/{last}` and the last-time summary. Replace the Remove `IconButton` (110-120) with an exercise menu using the `Menu` composition from `SessionHeader.tsx:96-134` (`Menu.Root/Trigger asChild/Positioner/Content/Item`, `useBackClose` for the open state). Props `ExerciseCardProps` (23-30) gain the comparison data and bodyweight toggle callbacks; callers are only `Session.tsx:206-212`.

### `src/ui/screens/Session.tsx` (MOD)

Replace lines 185-186 (reserved `Box h="4"`) with `<SessionVolumeCard />` (non-scrolling, `flexShrink="0"`, inside the `Flex direction="column"` at 183). Add `<RestBar />` after the `main` Stack (closes at 238) and before `ExerciseSearchSheet` (239); it sits outside the scroller and uses `insetBottom` (imported at 18; usage `calc(${insetBottom} + 16px)` at 193). The sticky Log button in ExerciseCard (145) is positioned `bottom: calc(insetBottom + 16px)`; the rest bar needs its own height accounted for in that offset (UI-SPEC).

### `src/ui/session/LogSetSheet.tsx` and `SessionHeader.tsx` (MOD)

LogSetSheet success branch (279-283): add the rest start right after `hapticLogged(); onLogged(outcome.set);`. SessionHeader `confirmFinish` (45-56) and `confirmDiscard` (58-66): call the rest service clear (cancel alert, remove delivered notification, delete `meta.restTimer`) and keep-awake release before `navigate('/', { replace: true })`, only on `finished`/`discarded` outcomes (not on `failed`). Add the keep-awake `Menu.Item` next to `value="discard"` (116-130; copy `minH="12" px="4" fontSize="16px" fontWeight="semibold" cursor="pointer"`, and `onSelect`).

---

### `src/ui/settings/SessionSettingsSection.tsx`, `BodyweightSection.tsx`

**Analog:** `src/ui/settings/BackupSection.tsx` / `DataSection.tsx`, rendered from `Settings.tsx:117-119` as siblings of the inline `SectionCard`s. Row primitives: `SectionCard heading={...}` and `DataList.Root orientation="horizontal"` with `SettingsRow` (Settings.tsx:88-93, `SettingsRow.tsx:13-21`; pass `''` for unknown values, never a dash). Insert the two sections in `Settings.tsx` before `<DataSection />` (117). Confirm-delete uses `ConfirmDialog` (`ConfirmDialog.tsx:5-20` props: `open,title,body,cancelLabel,confirmLabel,tone,onConfirm,onCancel,error`).

### `src/ui/copy/{volume,rest,bodyweight}.ts`

**Analog:** `src/ui/copy/session.ts` — plain exported object of strings/functions with a header comment (lines 1-2) and a local helper such as `setCountText`; no `!`, emoji or banned terms (`rules.ts` `BANNED_TERMS`: streak, badge, great, nice, milestone ... `rules.ts:6-27`). Copy tests walk the folder (`copy.test.ts`), so new modules are checked automatically. Notification title/body and channel name live here too.

### `src/ui/components/icons.tsx` (MOD)
Add `NextSetIcon` with the existing `Glyph` wrapper (look at `MoreIcon`/`TrashIcon` definitions in the same file; path `M14 6l-6 6 6 6`).

### Android final plan (`AndroidManifest.xml`, `proguard-rules.pro`)

**Analog:** the manifest `<!-- Permissions -->` block at the end of `android/app/src/main/AndroidManifest.xml` (currently only `INTERNET`):
```xml
    <!-- Permissions -->

    <uses-permission android:name="android.permission.INTERNET" />
```
Add `USE_EXACT_ALARM` and `SCHEDULE_EXACT_ALARM` with `android:maxSdkVersion="32"` there (F1). `android:allowBackup="true"` and `launchMode="singleTask"` stay (guarded by tests). R8 rules: existing block in `proguard-rules.pro` (`-keep class com.jophj.training.BackupFolderPlugin { *; }`, `-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }`) already keeps annotated plugin classes; verify in the minified release build (Pitfall 13). Only custom-Java precedent: `android/app/src/main/java/com/jophj/training/BackupFolderPlugin.java`.

### `e2e/rest-timer.spec.ts`
**Analog:** `e2e/offline.spec.ts`, `e2e/wheel-flick.spec.ts`; config `playwright.config.ts:6` (`const port = process.env.E2E_PORT ?? '4173'`); run with `E2E_PORT=4174`. `@vitest/browser-playwright` is NOT installed, so 360px layout checks are Playwright specs.

### Tests (unit/component)
- Domain tables: `src/domain/session/lifecycle.test.ts` style (vitest `describe/it/expect`).
- DB/command tests: `src/app/commands/logSet.test.ts` lines 1-30 (a per-file `opened: TrainingDb[]` array deleted in `afterEach`, `createDb`, fixture helpers `exercise(id)` and `session(id, status)`); fake-indexeddb is global.
- Component tests: `// @vitest-environment happy-dom` plus `render` from `src/ui/test/render.tsx` (wraps `AppProvider`); examples `LogSetSheet.test.tsx`, `lifecycleFlow.test.tsx`.
- Service tests with fake ports: `src/app/backup/fakePort.ts` + `scheduler.test.ts`.
- Fixtures from CONTEXT: last 80x8 RIR2, 80x8 RIR1, 80x7 RIR0.5, 77.5x6 RIR0 -> 106.7; this time 82.5x8 RIR1 -> 107.3, delta +0.6.

## Shared Patterns

### Commands: one transaction, outcome union, name-only logging
**Source:** `src/app/commands/logSet.ts:43-88`, `finishSession.ts:15-41`, `discardSession.ts:13-34`
**Apply to:** `bodyweight.ts`, `setLoadType.ts`
```typescript
try {
  return await database.transaction('rw', tables, async (): Promise<Outcome> => { ... });
} catch (error) {
  // Only the error name is logged: never a label, an exercise name or a value.
  console.warn('Session could not be finished:', error instanceof Error ? error.name : 'Error');
  return { kind: 'failed' };
}
```

### Native plugin access without npm import, rejections swallowed
**Source:** `src/platform/haptics.ts:22-43`
**Apply to:** `restAlerts.ts`, `keepAwake.ts`

### Live UI reads
**Source:** `Session.tsx:20, 267-271`: `const LOADING = 'loading' as const; useLiveQuery(() => ..., [], LOADING)`; computed figures never stored.
**Apply to:** all hooks.

### Back-button for any new sheet/menu
**Source:** `SessionHeader.tsx:32` `useBackClose(menuOpen, () => setMenuOpen(false))`; `src/platform/backButton.ts:17-24`
**Apply to:** `BodyweightSheet`, `RestOffer` if modal, exercise menu.

### Backup triggers
**Source:** `SessionHeader.tsx:52-54` `void requestBackup('session-finished')`
**Apply to:** settings and bodyweight writes (`'settings-change'`), load type (`'history-edit'`). Logging a set triggers nothing.

### Copy guard
**Source:** `src/ui/copy/rules.ts`, `copy.test.ts` (walks `src/ui/copy`). **Apply to:** every string, including native notification text.

### Insets
**Source:** `src/ui/theme/insets.ts` (`insetTop`, `insetBottom`; usage `Session.tsx:193`, `SessionHeader.tsx:69`). **Apply to:** RestBar positioning.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `src/domain/stats/e1rm.ts` | utility | transform | No existing stats math; use RESEARCH Pattern 1 (verified fixtures) |
| `android/.../res/raw/rest_silent.wav`, `drawable/ic_stat_rest.xml` | resource | n/a | No raw/notification resources exist; RESEARCH F4 |
| `src/db/settingsRepo.ts` read/write | repo | CRUD | `db.settings` has no accessor yet; mirror meta access |

## Metadata

**Analog search scope:** `src/app`, `src/db`, `src/domain`, `src/platform`, `src/ui`, `android/app`, `e2e`
**Files read:** ~20 (full reads of haptics, prefillRepo, logSet, finishSession, discardSession, sessionRepo, SetRow, ExerciseCard, useNow, Session, SessionHeader, ResumeGate, backButton, Settings, SettingsRow, time, createExercise)
**Pattern extraction date:** 2026-12-05
