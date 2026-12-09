# Phase 2: Improvised Workout Logging - Pattern Map

**Mapped:** 2026-12-04
**Files analyzed:** 36 (new/modified, from 02-RESEARCH.md "Recommended Project Structure" and 02-UI-SPEC.md)
**Analogs found:** 27 / 36 (all analogs are git-tracked under `src/`, `scripts/`, `fixtures/`)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `src/app/commands/startSession.ts`, `logSet.ts`, `finishSession.ts`, `discardSession.ts`, `sessionExercises.ts`, `createExercise.ts`, `seedExercises.ts` | command | CRUD (one Dexie rw tx) | `src/app/commands/importBackup.ts` (+ `ensureFirstLaunch` in `src/db/boot.ts:30-42`) | role-match |
| `src/app/commands/*.test.ts` | test | CRUD | `src/app/commands/importBackup.test.ts` | exact |
| `src/db/sessionRepo.ts` | repo/query | request-response (live query) | `src/db/backupRepo.ts` | role-match |
| `src/domain/keys.ts`, `units.ts`, `exercises/defaults.ts`, `exercises/search.ts`, `session/prefill.ts`, `session/sets.ts`, `session/lifecycle.ts` (+tests) | utility (pure) | transform | `src/domain/backup/names.ts`, `src/domain/time.ts` (+ `names.test.ts`, `time.test.ts`) | role-match |
| `src/domain/exercises/bundled.generated.ts`, `scripts/build-exercise-dataset.mjs`, `scripts/exercise-overrides.json` | generated data / script | batch | `scripts/extract-design.mjs` | partial |
| `THIRD_PARTY_NOTICES.md` | docs | none | none | none |
| `src/db/schema.ts` (only if `version(2)` needed) | model | CRUD | itself (`createDb`, lines with `version(1)`) | exact |
| `src/platform/backButton.ts`, `haptics.ts` | platform port | event-driven | `src/platform/storage.ts`, `src/platform/fileExport.ts` (+ `fileExport.test.ts`) | role-match |
| `src/ui/copy/session.ts`, `copy/exercises.ts` | copy module | none | `src/ui/copy/data.ts` | exact |
| `src/ui/theme/insets.ts`; `system.ts` edits | config | none | `src/ui/theme/system.ts` | exact |
| `src/ui/components/Wheel.tsx`, `LogSetSheet.tsx`, `ExerciseSearch.tsx`, `CreateExerciseSheet.tsx`, `ConfirmDialog.tsx`, `StaleSessionDialog.tsx`, `icons.tsx`, `session/ExerciseCard.tsx`, `SetRow.tsx`, `StartSheet.tsx` | component | request-response / event-driven | `src/ui/components/SectionCard.tsx`, `src/ui/settings/ImportFlow.tsx` (dialog/state flow) | role-match |
| `src/ui/screens/Session.tsx` (new), `Train.tsx` (edit) | screen | CRUD (live query) | `src/ui/screens/Train.tsx`, `src/ui/screens/Settings.tsx` | exact |
| `src/ui/App.tsx` (edit: route), `BootGate.tsx` / `db/boot.ts` (resume hook), `TabLayout.tsx`/`BottomNav.tsx` (insets) | config/route | request-response | themselves | exact |
| `src/ui/**/*.test.tsx` | test | request-response | `src/ui/settings/ImportFlow.test.tsx`, `src/ui/BootGate.test.tsx` | exact |

## Pattern Assignments

### Commands (`src/app/commands/*.ts`) - command, CRUD

**Analog:** `src/app/commands/importBackup.ts`, `src/db/boot.ts:30-42`

**Imports + signature** (importBackup.ts:1-27): database is the first arg, `now` injectable via deps.
```typescript
import type { TrainingDb } from '../../db/schema';
export interface ImportDeps { ...; now?: () => number; }
export async function importBackup(database: TrainingDb, backup: BackupV1, deps: ImportDeps): Promise<ImportOutcome> {
  const now = deps.now ?? Date.now;
```

**Outcome-union error handling** (importBackup.ts:9-11, 56-62): no throws to UI; return `{ ok:false, reason }`, log `console.warn` with no payloads.
```typescript
export type ImportOutcome =
  | { ok: true; sessions: number }
  | { ok: false; reason: 'active_session' | 'snapshot_failed' | 'write_failed' };
  try { await replaceAllData(...); } catch {
    console.warn('Import stopped: the replace transaction failed and was rolled back.');
    return { ok: false, reason: 'write_failed' };
  }
```

**Single rw transaction + idempotent write** (boot.ts:30-42):
```typescript
return database.transaction('rw', database.meta, async () => {
  const existing = await database.meta.get('firstLaunchAt');
  if (existing && typeof existing.value === 'number') return existing.value;
  await database.meta.put({ key: 'firstLaunchAt', value: now });
  return now;
});
```
Use this for `seedExercises` (idempotent by `sourceId`; bundled ids `bundled:<sourceId>`), and list every touched table in `transaction('rw', ...)` (e.g. `discardSession`: sessions, sessionExercises, sets).

**IDs / time:** `newId()` from `src/domain/ids.ts` (monotonic ULID); `localDay(d)` from `src/domain/time.ts:45` for `Session.localDate`; timezone via `Intl.DateTimeFormat().resolvedOptions().timeZone` (importBackup.ts:46). Rows use shapes in `src/db/schema.ts` (`Session`, `SessionExercise`, `SetEntry`: `weightCentikg`, `rirHalves`, `kind`).

**Side effects stay out of commands:** `requestBackup('session-finished')` is called from the UI after the command resolves, like `ImportFlow.tsx` imports `requestBackup` from `../../app/backup/scheduler` and passes it as `afterImport`.

**Guard pattern for stale/active checks:** `database.sessions.where('status').equals('active').count()` (importBackup.ts:29).

### Command tests

**Analog:** `src/app/commands/importBackup.test.ts:1-60` - fresh DB per test, cleanup in afterEach.
```typescript
const opened: TrainingDb[] = [];
function freshDb(): TrainingDb {
  const database = createDb(`import-test-${crypto.randomUUID()}`);
  opened.push(database);
  return database;
}
beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(async () => {
  vi.restoreAllMocks();
  for (const database of opened.splice(0)) { database.close(); await database.delete(); }
});
const FIXED_NOW = new Date(2026, 11, 4, 18, 42, 5).getTime();
function exercise(id: string): Exercise { return { id, name: ..., nameKey: ..., equipment: null, primaryMuscle: 'back', loadType: 'external', source: 'custom', sourceId: null, datasetVersion: null, archivedAt: null }; }
```
Reuse `exercise()` factory shape for session tests. Fixtures live in `fixtures/*.json` (read with `process.cwd()` under happy-dom).

### `src/db/sessionRepo.ts` (queries)

**Analog:** `src/db/backupRepo.ts` (read helpers taking `database: TrainingDb`). Live-query consumers use `useLiveQuery` from `dexie-react-hooks` (returns `undefined` first; handle loading). Indexes available: `sessions.status`, `[labelKey+startedAt]`, `sets.[exerciseId+loggedAt]`, `sessionExercises.sessionId`. `archivedAt` is unindexed, filter in memory (schema.ts comment).

### Pure domain (`keys.ts`, `units.ts`, `defaults.ts`, `prefill.ts`, `sets.ts`, `lifecycle.ts`, `search.ts`)

**Analog:** `src/domain/backup/names.ts`, `src/domain/time.ts` - small exported pure functions with doc comments, no I/O, colocated `*.test.ts`.
```typescript
import { localDay, localStamp } from '../time';
/** Rolling daily backup: "training-backup-2026-12-04.json". */
export function backupName(d: Date): string { return `training-backup-${localDay(d)}.json`; }
```
Names must be pure and take `now` as a parameter (e.g. `isStale(lastActivityAt, now)` with exported `STALE_SESSION_MS`). `defaults.ts` is one lookup table plus tests (D-03).

### Platform ports (`backButton.ts`, `haptics.ts`)

**Analog:** `src/platform/storage.ts:1-17`, `src/platform/fileExport.ts`. Never throw, feature-detect, return null/no-op when absent; Capacitor imports lazy; web fallback.
```typescript
export async function requestPersistence(): Promise<boolean | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return null;
    return await navigator.storage.persist();
  } catch { return null; }
}
```
Haptics: `navigator.vibrate?.(5)` web, `Haptics.selectionChanged()` native. Test with a mock like `fileExport.test.ts`.

### Copy modules (`src/ui/copy/session.ts`, `exercises.ts`)

**Analog:** `src/ui/copy/data.ts` - `export const xCopy = {...} as const;` with functions for parameterized strings.
```typescript
export const dataCopy = {
  heading: 'Backup',
  export: { button: 'Export data', done: (fileName: string) => `Exported ${fileName}.`, ... },
```
Rules: auto-scanned by `src/ui/copy/copy.test.ts`; banned terms in `rules.ts` (streak, badge, great, nice, congrat, unlock, ...). No literal JSX text (Biome `noJsxLiterals`) and no string-literal `aria-label` - icon names come from copy. Existing guard string `dataCopy.import.activeSession` needs no change.

### Components (sheets, cards, wheel, dialogs)

**Analog (surface):** `src/ui/components/SectionCard.tsx` - Chakra only, theme tokens (`bg.panel`, `borderRadius="2xl"`), typed props interface, function component, no CSS classes.
```typescript
import { Card, Heading } from '@chakra-ui/react';
export interface SectionCardProps { heading?: string; children: ReactNode; }
export function SectionCard({ heading, children }: SectionCardProps) {
  return (<Card.Root as="section" bg="bg.panel" borderRadius="2xl" borderWidth="0"> <Card.Body p="4" gap="3">...
```
`ExerciseCard` reuses `SectionCard`. `Wheel` is built from `chakra.div` (UI-SPEC). Tests need Wheel in vitest browser mode (happy-dom has no layout).

**Analog (state/flow with confirm):** `src/ui/settings/ImportFlow.tsx:1-30` - discriminated-union state, `useRef`, outcome mapped to copy lines.
```typescript
type State =
  | { kind: 'idle' }
  | { kind: 'confirm'; pending: Pending }
  | { kind: 'outcome'; outcome: ImportOutcome };
```
Use the same shape for Finish/Discard confirm and Stale dialogs; call `requestBackup('session-finished')` after `finishSession` resolves ok.

**Inline SVG icons (`icons.tsx`):** copy the gear in `src/ui/screens/Train.tsx` (24x24, `stroke="currentColor"`, strokeWidth 2, round caps/joins); accessible name from copy.

### Screens (`Session.tsx`, `Train.tsx`)

**Analog:** `src/ui/screens/Train.tsx` - `ScreenHeader` (`title`, `right`) + `SectionCard`, strings from copy module.
```typescript
<ScreenHeader title={shellCopy.train.title} right={<Link href="#/settings" aria-label={shellCopy.train.settingsLabel} display="inline-flex" boxSize="12" ...>} />
<SectionCard><Text fontSize="14px" color="fg.muted">{shellCopy.train.empty}</Text></SectionCard>
```
**Routing** (`src/ui/App.tsx:19-32`): Session is a full-screen route outside `TabLayout`, like Settings.
```typescript
<Router hook={useHashLocation}>
  <Route path="/settings" component={Settings} />   // add <Route path="/session" component={Session} />
  <Route> ... <Route path="/workouts" .../> <Route component={Train} /> ...
```
**Boot/resume:** `BootGate` (`src/ui/BootGate.tsx`) has `onReady` hook invoked once after DB ready; route to `/session` there (or via active-session live query in App), and apply stale guard. Replace hard-coded `pt="14"` (BootGate lines `px="5" pt="14" pb="5"`, TabLayout, Settings) with `insetTop`/`insetBottom` from new `src/ui/theme/insets.ts`.

### UI tests

**Analog:** `src/ui/settings/ImportFlow.test.tsx:1-30` - `// @vitest-environment happy-dom`, shared `render` from `src/ui/test/render.tsx` (wraps `AppProvider`), `vi.mock` of `../../app/backup/scheduler` (`requestBackup`), platform mocks, real `db` + `bootDatabase`, `cleanup` in afterEach, `fireEvent`/`waitFor`.
```typescript
const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));
```

### Scripts (`scripts/build-exercise-dataset.mjs`)

**Analog:** `scripts/extract-design.mjs` (only existing Node build-time script; plain `.mjs`). Weak match; use RESEARCH for the pinned-commit fetch, strip fields to `{id,n,e,m,c,k}`-style, drop stretching/cardio, apply `exercise-overrides.json`. Output is `src/domain/exercises/bundled.generated.ts` (typed, never hand-edited).

## Shared Patterns

### Transactions and DB access
**Source:** `src/app/commands/importBackup.ts`, `src/db/boot.ts`. Commands take `database` first, one `transaction('rw', ...tables)`, UI passes the `db` singleton, tests pass `createDb(randomName)`. Never edit `version(1)` in `src/db/schema.ts`; a change adds `version(2)`.

### Neutral copy
**Source:** `src/ui/copy/data.ts` + `rules.ts` + `copy.test.ts`. Apply to all UI files: every user-visible string and aria name from a copy module.

### Chakra-only styling
**Source:** `SectionCard.tsx`, `Train.tsx`. Style props and theme tokens, no CSS files/classes, `Drawer` for sheets, `Dialog` for confirms (UI-SPEC Component Inventory).

### Error handling
**Source:** `importBackup.ts` outcome unions; `BootGate.tsx` logs `error.name` only (`console.error(error instanceof Error ? error.name : 'UnknownError')`). Never log data payloads.

### Platform guards
**Source:** `src/platform/storage.ts`. Feature-detect, never throw, no-op on web.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `src/ui/components/Wheel.tsx` | component | event-driven (scroll-snap, `scrollend`) | No scroll/gesture components exist; follow CLAUDE.md section 4 and RESEARCH |
| `src/domain/exercises/search.ts` | utility | transform (MiniSearch) | No search code yet; follow RESEARCH/STACK |
| `src/platform/backButton.ts` | port | event-driven (Capacitor App listener) | No Capacitor event ports yet |
| `THIRD_PARTY_NOTICES.md` | docs | none | Not present |
| `Drawer`/`Dialog`/`Menu`/`SegmentGroup`/`NativeSelect` usage | components | request-response | No overlay usage in repo yet; follow UI-SPEC |
| `src/ui/theme/insets.ts` | config | none | New constants; add alongside `system.ts` |

## Metadata

**Analog search scope:** `git ls-files src scripts fixtures` (73 tracked files under src)
**Files read:** CONTEXT, importBackup.ts(+test head), boot.ts, schema.ts, BootGate.tsx, Train.tsx, SectionCard.tsx, ScreenHeader.tsx, data.ts, rules.ts, storage.ts, time.ts, names.ts, ImportFlow(.test).tsx, render.tsx, App.tsx (grep)
**Pattern extraction date:** 2026-12-04
