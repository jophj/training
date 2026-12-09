# Phase 4: Saved Workouts & History - Pattern Map

**Mapped:** 2026-12-05
**Files analyzed:** 48 new/modified
**Analogs found:** 46 / 48 (all analog paths are git-tracked `src/` files; `git ls-files src` checked)

Scope note: Phase 2 is merged on main (including 02-08..02-12 names: `sessionExercises.ts`, `ExerciseSearchSheet`, `ConfirmDialog`). Phase 3 is PLANNED, not executed. Every Phase 3 symbol below is marked "(Phase 3 planned)" with its signature from `03-0x-PLAN.md`. Re-verify those against merged code before Phase 4 execution.

## Name reconciliation (04-RESEARCH names vs merged code / Phase 3 plans)

| Research name | Status | Real location / signature |
|---|---|---|
| `finishSession(database, sessionId)` | merged | `src/app/commands/finishSession.ts:15-41`. Tables list at :19 is `[sessions, sessionExercises, sets]`; add `database.templates`. `FinishOutcome` at :4-8. Phase 3 does NOT edit this file (03-07 clears rest state in `SessionHeader.tsx`). |
| `startSession` + `newestWithKey` | merged | `src/app/commands/startSession.ts:44-98`; `newestWithKey` is a private function at :15-31 (extract to `src/db/labelRepo.ts`). |
| `addSessionExercise` / `swapSessionExercise` / `removeSessionExercise` | merged (A1 verified) | `src/app/commands/sessionExercises.ts:17`, `:72`, `:131`. Swap updates only `exerciseId`/`swappedFromExerciseId` (:106-109), so `slotId` is kept (diff sees "swapped"). Swap refuses cards with sets (:91, `has_sets`). Remove deletes card + sets, renumbers `order` 0..n-1 (:151-159). Add writes `slotId: null` (:43). |
| `ExerciseSearchSheet` modes | merged | `src/ui/session/ExerciseSearchSheet.tsx` (props: mode add/swap, `sessionExerciseIds`, `onSelect`, `onClose`). Read before extending with `workout`/`change` modes. |
| `lastTimeSets(db, exerciseId, excludeSessionId)` | merged | `src/db/prefillRepo.ts:13-44` (walks `[exerciseId+loggedAt]` newest first, finished sessions only). Do not edit. |
| `loadSessionView`, `SessionView`, `SessionCard`, `recentLabels` | merged | `src/db/sessionRepo.ts:3-15`, `:22-50`, `:58-71`. |
| `finishEndedAt`, `elapsedMinutes`, `lastActivityAt` | merged | `src/domain/session/lifecycle.ts:10,21,27`. |
| `cleanLabel`, `normalizeKey`, `LABEL_MAX` | merged | `src/domain/keys.ts:4,14,22`. |
| `newId` | merged | `src/domain/ids.ts:7` (monotonic ULID). |
| `isValid(input: LogSetInput)` (set value checks) | merged, private | `src/app/commands/logSet.ts:24-35` (`inRange`, `isValid`, `KINDS`). Move to `src/domain/session/sets.ts` and import in both. |
| `nextSetIndex`, `stickyKind` | merged | `src/domain/session/sets.ts:15,21`. |
| `kgIndex`, `repsIndex`, `rirIndex`, `formatKg`, `formatRir` | merged | `src/domain/units.ts:17,22,27,37,42`. |
| `BackupReason` union | merged | `src/app/backup/scheduler.ts:9-14`; add `'workout-change'`. |
| `dispatchBack`, `pushBackHandler`, `BackAction` | merged | `src/platform/backButton.ts:7,17,31`; bridge `installBackButton` :45-66; `BackButtonBridge` in `src/ui/App.tsx:24-43`. |
| `useBackClose` | merged | `src/ui/hooks/useBackClose.ts:9-17`. |
| `ConfirmDialog` | merged | `src/ui/components/ConfirmDialog.tsx:5-20` props, `:27` component. |
| `defaultExpandedId` | merged, private | `src/ui/screens/Session.tsx:~24-42` (fallback picks HIGHEST order via `reduce`); change to lowest order (Pitfall 12). |
| `BottomNav.isActive` / `OTHER_TAB_PATHS` | merged | `src/ui/components/BottomNav.tsx:25-33`. |
| `SetRow` / `SET_ROW_COLUMNS` / `SetGridHeader` | merged (Phase 3 modifies) | `src/ui/session/SetRow.tsx:11,14,33`. 03-06 adds a LAST column and changes `SetRow` props. Phase 4 history uses its own `HISTORY_SET_ROW_COLUMNS` (UI-SPEC), so only reuse the row styling. |
| `useNow` | merged | `src/ui/hooks/useNow.ts` (30 s interval). |
| `shellCopy.train.empty`, `shellCopy.workouts.empty` | merged, to remove | `src/ui/copy/shell.ts`; asserted in `src/ui/shell.test.tsx` (rewrite). |
| `isWorkingSet`, `effectiveLoadCentikg`, `volumeCentikg`, `wholeKg` | (Phase 3 planned) 03-01 | `src/domain/stats/volume.ts`: `isWorkingSet(set: Pick<SetEntry,'kind'>): boolean`; `volumeCentikg(sets: readonly SetEntry[], loadTypeOf: (exerciseId: string) => LoadType, bodyweightCentikg: number): number` |
| `findBaseline` / `Baseline` / `loadBodyweights` | (Phase 3 planned) 03-01 | `src/db/comparisonRepo.ts`: `findBaseline(database, labelKey, excludeSessionId): Promise<Baseline \| null>`, `Baseline = { session: Session; sets: SetEntry[]; exercises: Map<string, Exercise> }`; `loadBodyweights(database): Promise<Bodyweight[]>` |
| `bodyweightOnOrBefore`, `localDateIn` | (Phase 3 planned) 03-01 | `src/domain/stats/bodyweight.ts`: `bodyweightOnOrBefore(entries, sessionLocalDate, timeZone): { weightCentikg; known; measuredAt }` |
| `formatVolumeKg(kg)`, `formatSessionDate(localDate, now?)` | (Phase 3 planned) 03-01 | `src/ui/copy/volume.ts`. Resolves research A4: reuse for `Tue 1 Dec` and `7,850`; do not add duplicates. Needed when saved-row/history rows render. |
| `lastTimeFor(db, exerciseId, excludeSessionId)` | (Phase 3 planned) 03-04 | `src/db/comparisonRepo.ts`: `Promise<{ session: Session; sets: SetEntry[] } \| null>`. Phase 4 tests use it (or `lastTimeSets`) as the "edit shows in last time" oracle. |
| `readRestSeconds`/`settingsRepo`, `restService.clear()` | (Phase 3 planned) 03-02/03-03/03-07 | `appRestService.clear()` is called in `SessionHeader.confirmFinish/confirmDiscard` after outcome (03-07 task 3). Phase 4's new Finish sheet path must keep that call. |
| `SessionHeader` after Phase 3 | (Phase 3 planned) 03-02, 03-07 | Adds `Menu.CheckboxItem value="keepAwake"` plus separator before Discard (03-02), and `await appRestService.clear()` in finish/discard (03-07). Phase 4 edits the post-Phase-3 file: add "Reorder exercises" item and swap Finish dialog for FinishSheet when changes exist. |
| `SessionRuntime` | (Phase 3 planned) 03-02 | `src/ui/session/SessionRuntime.tsx`, mounted beside `ResumeGate` in `App.tsx`. Phase 4 adds routes in the same `App.tsx`; no direct use. |

Adapter recommendation (research A3): all Phase 4 figures go through one `src/domain/history/figures.ts` that imports `volumeCentikg`, `isWorkingSet`, `bodyweightOnOrBefore` and `findBaseline` from Phase 3 paths above, so a signature change touches one file.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `src/domain/templates/diff.ts` | utility (pure) | transform | `src/domain/session/lifecycle.ts` | role-match |
| `src/domain/templates/apply.ts` | utility (pure) | transform | `src/domain/session/prefill.ts` | role-match |
| `src/domain/templates/*.test.ts` | test | table | `src/domain/session/lifecycle.test.ts` | exact |
| `src/domain/history/invariants.ts` | utility (pure) | transform | `src/domain/session/sets.ts` | exact |
| `src/domain/history/figures.ts` | utility (adapter) | transform | `src/domain/session/lifecycle.ts` (+ Phase 3 volume.ts) | role-match |
| `src/domain/history/duration.ts` | utility | transform | `src/domain/session/lifecycle.ts:27-29` | exact |
| `src/domain/lists.ts` (`moveItem`) | utility | transform | `src/domain/session/sets.ts` | role-match |
| `src/app/commands/startFromTemplate.ts` | command | CRUD | `src/app/commands/startSession.ts` | exact |
| `src/app/commands/templates.ts` (create/update/delete/saveSessionAsTemplate) | command | CRUD | `src/app/commands/createExercise.ts` + `startSession.ts` | exact |
| `src/app/commands/reorderSessionExercises.ts` | command | CRUD | `src/app/commands/sessionExercises.ts:131-167` (remove renumber) | exact |
| `src/app/commands/historyEdit.ts` (7 commands) | command | CRUD | `src/app/commands/logSet.ts` + `sessionExercises.ts` | exact |
| `src/app/commands/finishSession.ts` (MOD) | command | CRUD | itself | exact |
| `src/app/commands/logSet.ts` (MOD, move `isValid`) | command | CRUD | itself | exact |
| `src/app/commands/*.test.ts` | test | fake-indexeddb | `src/app/commands/logSet.test.ts` | exact |
| `src/app/backup/scheduler.ts` (MOD, `'workout-change'`) | config | event-driven | itself :9-14 | exact |
| `src/db/labelRepo.ts` | repo | request-response | `startSession.ts:14-31` (extract) | exact |
| `src/db/templateRepo.ts` | repo | request-response (live read) | `src/db/sessionRepo.ts` | role-match |
| `src/db/historyRepo.ts` | repo | request-response (live read) | `src/db/sessionRepo.ts` | exact |
| `src/ui/App.tsx` (MOD, routes) | config | request-response | itself :45-70 | exact |
| `src/ui/components/BottomNav.tsx` (MOD) | component | request-response | itself :25-33 | exact |
| `src/platform/backButton.ts` (MOD, `backFallback`) | utility | event-driven | itself :31-39 | exact |
| `src/ui/screens/Train.tsx` (MOD) | screen | request-response | itself + Phase 3 hooks pattern | exact |
| `src/ui/screens/Workouts.tsx` (MOD) | screen | request-response | `src/ui/screens/Train.tsx` | role-match |
| `src/ui/screens/WorkoutEditor.tsx` | screen (full-screen) | CRUD | `src/ui/screens/Settings.tsx` (outside TabLayout) | role-match |
| `src/ui/screens/SessionDetail.tsx` | screen (full-screen) | CRUD | `src/ui/screens/Session.tsx` | exact |
| `src/ui/workouts/*` (list, row, editor row, segments) | component | request-response | `ActiveSessionCard` in `Train.tsx:52-74`, `ExerciseCard.tsx` | role-match |
| `src/ui/history/HistoryList, HistoryRow, LastSessionCard, SessionStats` | component | request-response | `Train.tsx:52-74` + `SectionCard` | role-match |
| `src/ui/history/HistoryExerciseCard.tsx` | component | request-response | `src/ui/session/ExerciseCard.tsx` + `SetRow.tsx` | exact |
| `src/ui/history/EditSetSheet.tsx` | component (sheet) | CRUD | `src/ui/session/LogSetSheet.tsx` | exact |
| `src/ui/history/RenameLabelSheet.tsx`, `SaveAsWorkoutSheet.tsx` | component (sheet) | CRUD | `src/ui/session/StartSheet.tsx` | exact |
| `src/ui/session/ReorderSheet.tsx` | component (sheet) | CRUD | `src/ui/session/ExerciseSearchSheet.tsx` | role-match |
| `src/ui/session/FinishSheet.tsx` | component (sheet) | CRUD | `src/ui/components/ConfirmDialog.tsx` | role-match |
| `src/ui/session/SessionHeader.tsx` (MOD) | component | event-driven | itself :25-164 | exact |
| `src/ui/screens/Session.tsx` (MOD, `defaultExpandedId`) | screen | request-response | itself | exact |
| `src/ui/session/ExerciseSearchSheet.tsx` (MOD, new modes) | component | request-response | itself | exact |
| `src/ui/copy/workouts.ts`, `history.ts` | config (copy) | static | `src/ui/copy/session.ts` | exact |
| `src/ui/copy/session.ts`, `shell.ts` (MOD) | config (copy) | static | themselves | exact |
| `src/ui/shell.test.tsx` (MOD) | test | component | itself | exact |
| `src/ui/**/*.test.tsx` (Train, editor, FinishSheet, SessionDetail) | test | component | `src/ui/session/lifecycleFlow.test.tsx`, `LogSetSheet.test.tsx` | exact |
| `e2e/workouts.spec.ts` | test | e2e | `e2e/session.spec.ts` | role-match |
| round-trip test (templates export/import) | test | batch | `src/app/commands/importBackup.test.ts` | role-match |

## Pattern Assignments

### Commands (all of `startFromTemplate.ts`, `templates.ts`, `reorderSessionExercises.ts`, `historyEdit.ts`)

**Analog:** `src/app/commands/startSession.ts` (start/create), `src/app/commands/sessionExercises.ts` (patch/renumber), `src/app/commands/logSet.ts` (validate + transaction)

**Shape to copy** (startSession.ts:54-97): explicit table list, one `rw` transaction, checks before writes, `{ kind }` union, name-only logging:
```typescript
const tables = [database.sessions, database.sessionExercises, database.exercises];
try {
  return await database.transaction('rw', tables, async (): Promise<StartOutcome> => {
    const active = await database.sessions.where('status').equals('active').first();
    if (active) {
      return { kind: 'already_active', sessionId: active.id };
    }
    ...
  });
} catch (error) {
  // Only the error name is logged: never a label, an exercise name or a value.
  console.warn('Session could not be started:', error instanceof Error ? error.name : 'Error');
  return { kind: 'failed' };
}
```
**`startFromTemplate` session write** (copy startSession.ts:68-82 verbatim for the session row; set `sourceTemplateId: template.id`, `baseSlots` copy, `baseTemplateUpdatedAt: template.updatedAt`). Cards via `sessionExercises.bulkAdd` with `order: i, slotId: s.slotId, swappedFromExerciseId: null`. Table list must include `database.templates`. Casing adoption: call the extracted `newestWithKey(database, labelKey)` (`labelRepo.ts`) inside the transaction.

**Renumber after delete** (sessionExercises.ts:151-159), reuse for `deleteSessionExercise` and set renumber; `reorderSessionExercises` writes `order = i` the same way:
```typescript
const rest = await database.sessionExercises.where('sessionId').equals(existing.sessionId).sortBy('order');
for (const [position, card] of rest.entries()) {
  if (card.order !== position) {
    await database.sessionExercises.update(card.id, { order: position });
  }
}
```
**Active-only guard** (sessionExercises.ts:85-87) is the template for the history guard, inverted: history commands return `{ kind: 'session_active' }` when `session?.status === 'active'`.

**Validation** (logSet.ts:24-35, to be moved to `src/domain/session/sets.ts` as `isValidSetValues`):
```typescript
const KINDS: readonly SetKind[] = ['normal', 'warmup', 'drop'];
function inRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}
// weightCentikg 0..50000, reps 1..50, rirHalves 0..10, kind in KINDS
```
**Template name/label cleaning:** `cleanLabel` (keys.ts:22) for both name and label (NFKC, trim, collapse, 40 cut); `normalizeKey` (keys.ts:14) for `labelKey`. Ids: `newId()` for template id and every new slotId.

**Duplicate-id guard** (logSet.ts, `if (await database.sets.get(input.id)) return { kind: 'duplicate' }`) is the pattern for `addSetToPastSession` (client-minted id).

**History invariants:** `endedAt` recompute = `finishEndedAt(remainingSets)` (lifecycle.ts:21); added-set `loggedAt` = highest-index set on the card's `loggedAt`, else `session.startedAt`; index = `nextSetIndex(cardSets)` (sets.ts:15). Delete-last-set deletes cards + session using the pattern in `finishSession.ts:28-32`:
```typescript
await database.sessionExercises.where('sessionId').equals(sessionId).delete();
await database.sessions.delete(sessionId);
```
(also delete sets: `database.sets.where('sessionId').equals(sessionId).delete()`).

**Change exercise on past card:** `sessionExercises.update` + `sets.where('sessionExerciseId').equals(cardId).modify({ exerciseId })` (modify verified on Dexie 4.4.7). Use the `already_in_session` lookup from sessionExercises.ts:94-101.

**Backup:** commands never call `requestBackup` (it writes `meta`, outside tx scope). The UI calls `void requestBackup('history-edit' | 'workout-change')` after a resolved outcome, as in `SessionHeader.tsx:52-54`.

---

### `src/app/commands/finishSession.ts` (MOD)

**Analog:** itself (`finishSession.ts:15-41`). Add `options?: { acceptedChangeKeys?: readonly string[]; now?: () => number }`; add `database.templates` to line 19 tables; inside the transaction after `sessions.update(... 'finished' ...)` (:33) run `templates.get` -> `offeredChanges` -> `applyTemplateChanges` -> `templates.put(next)` only if `next !== template` (code shape is in 04-RESEARCH "Finish transaction with accepted keys"). Extend `FinishOutcome` finished member with optional `appliedChanges?: number`; the discard branch (:28-32) stays unchanged and ignores keys. Existing tests asserting the exact outcome object: `src/app/commands/finishSession.test.ts`, `src/ui/session/lifecycleFlow.test.tsx` (check `toEqual`). Phase 3 planned (03-07) adds `await appRestService.clear()` to the CALLER, not here.

---

### `src/domain/templates/diff.ts`, `apply.ts` (pure)

**Analog:** `src/domain/session/lifecycle.ts` (small typed pure functions over `Pick<>` row types, no DB, `now` injected)
```typescript
type Logged = Pick<SetEntry, 'loggedAt'>;
export function finishEndedAt(sets: readonly Logged[]): number | null { ... }
```
Algorithm and `Change`/`DiffCard` types: 04-RESEARCH Pattern 2 (prototype `diff-proto.mjs` is in the scratchpad, 14 assertions pass; scratchpad may be cleared, so re-derive from Pattern 2 if missing). `TemplateSlot`/`Template` types: `src/db/schema.ts:23-35`.

**Test analog:** `src/domain/session/lifecycle.test.ts` (describe/it/expect tables).

---

### `src/domain/history/invariants.ts`, `duration.ts`, `figures.ts`; `src/domain/lists.ts`

**Analog:** `src/domain/session/sets.ts` (`nextSetIndex`, `stickyKind`, pure functions over `SetEntry[]`) and `lifecycle.ts:27-29` (`elapsedMinutes`; history uses nearest-minute rounding per UI-SPEC, so write a separate `formatDuration`, do not change `elapsedMinutes`). `figures.ts` imports Phase 3 `volumeCentikg`/`isWorkingSet`/`bodyweightOnOrBefore` (Phase 3 planned, see reconciliation).

---

### `src/db/labelRepo.ts`

**Analog:** `startSession.ts:14-31` (move verbatim, export it; update `startSession.ts` import):
```typescript
export async function newestWithKey(database: TrainingDb, labelKey: string): Promise<Session | undefined> {
  const matches = await database.sessions
    .where('[labelKey+startedAt]')
    .between([labelKey, Dexie.minKey], [labelKey, Dexie.maxKey])
    .toArray();
  ...tie rule: startedAt, then id
}
```
`renameSessionLabel` must exclude the session itself from the candidate set (Open Question 5).

---

### `src/db/templateRepo.ts`, `src/db/historyRepo.ts` (read models)

**Analog:** `src/db/sessionRepo.ts:22-50` (`loadSessionView`: get, sorted indexed read, bulkGet exercises into a Map, group sets by card). Copy that structure; `loadHistoryPage` uses `sessions.orderBy('startedAt').reverse().filter(s => s.status === 'finished').limit(limit + 1)` then one `sets.where('sessionId').anyOf(ids)`. Saved row figures call Phase 3 `findBaseline(db, template.labelKey, '')` (Phase 3 planned) then `volumeCentikg`. Sort templates in memory by `createdAt`, then `id` (templates index is `'id, updatedAt'`, schema.ts:139). Detail view: reuse `loadSessionView` and `SessionView` directly (sessionRepo.ts:11-15).

**Live query + sentinel + error sentinel** (Train.tsx:79, Session.tsx:`useLiveQuery(() => loadActiveSessionView(db), [], LOADING)`): 
```typescript
const LOADING = 'loading' as const;
const active = useLiveQuery(() => loadActiveSessionView(db), [], LOADING);
```
New: wrap the querier in try/catch returning an `'error'` sentinel (dexie-react-hooks rethrows query errors and there is no ErrorBoundary). Phase 3 `useSessionComparison` (03-01 task 3) uses the same try/catch sentinel, copy that form.

---

### `src/ui/App.tsx` (MOD routes)

**Analog:** itself, `App.tsx:50-62`:
```tsx
<Switch>
  <Route path="/settings" component={Settings} />
  <Route path="/session" component={Session} />
  <Route>
    <TabLayout>
      <Switch>
        <Route path="/workouts" component={Workouts} />
        <Route path="/stats" component={Stats} />
        <Route component={Train} />
```
Add before the TabLayout fallback: `/workouts/new`, `/workouts/:templateId`, `/history/:sessionId` (in this order, `new` first: wouter's `/workouts/:id` matches `/workouts/new`). Add `/history` next to `/workouts` inside the TabLayout switch (Workouts screen renders the History segment). Phase 3 (03-02) also edits `App.tsx` (mounts `SessionRuntime` beside `<ResumeGate />`): apply Phase 4 after it. Params via wouter `useRoute`/`useParams`.

### `src/ui/components/BottomNav.tsx` (MOD)

**Analog:** itself. Replace the single `path` match (`isActive`, :25-33) with a per-tab `paths` list so `/history` activates Workouts:
```typescript
const OTHER_TAB_PATHS = TABS.filter((tab) => tab.path !== '/').map((tab) => tab.path);
function isActive(tab: Tab, location: string): boolean {
  if (tab.path === '/') return !OTHER_TAB_PATHS.includes(location);
  return location === tab.path;
}
```
`href` must stay `tab.path`. Add a shell test for `#/history` -> Workouts `aria-current`.

### `src/platform/backButton.ts` (MOD)

**Analog:** itself :31-39 (`dispatchBack`). Add pure `backFallback(path): string | null` (prefix table: `/workouts/*` -> `/workouts`, `/history/*` -> `/history`) and `'replace-fallback'` in `BackAction` (:7); handle it in the bridge via `navigate(to, { replace: true })` in `App.tsx` `BackButtonBridge` (:24-43) (the bridge currently only receives `getPath`; thread a `navigate` callback). Update `backButton.test.ts`. The dirty-editor guard must use `useBackClose(dirty && !discardOpen, () => setDiscardOpen(true))` because `dispatchBack` pops the handler before calling it (:32-34).

---

### `src/ui/session/SessionHeader.tsx` (MOD)

**Analog:** itself. Hook points:
- Finish: `confirmFinish` at :45-56 passes `{ acceptedChangeKeys: [...accepted] }`; navigation + `requestBackup('session-finished')` unchanged.
- Dialog swap at :136-150: when `offeredChanges(...)` non-empty and sets > 0, render `FinishSheet` instead of the Finish `ConfirmDialog` (keep `ConfirmDialog` for discard :151-161 and for no-change finish).
- Overflow menu: add `Menu.Item value="reorder"` copying the item at :116-130 (`minH="12" px="4" fontSize="16px" fontWeight="semibold" cursor="pointer"`, `onSelect={() => { setMenuOpen(false); ... }}`), placed before Discard. After Phase 3 the menu also has a keep-awake `CheckboxItem` (03-02).
- Back: `useBackClose(menuOpen, ...)` (:32) pattern for every new sheet.
Offered changes need the cards' `hasSets`; `view.cards` (SessionView) already has sets (SessionHeader.tsx:34).

### `src/ui/session/FinishSheet.tsx`

**Analog:** `src/ui/components/ConfirmDialog.tsx:27-141`: copy the single-flight confirm (`running` ref + `busy` state, :39-63), `useBackClose(open, onCancel)` (:51), Chakra `Dialog`/Portal structure (:66-140), error line `<Text role="alert" fontSize="14px" color="danger.fg">` (:94-96), `h="14"` buttons (:114-133). Replace body with per-change `Switch` rows (all off) keyed by `change.key`; hold state as `Set<string>` in SessionHeader (survives close/reopen). Chakra `Switch` is not used elsewhere yet; UI-SPEC enumerates its API.

### `src/ui/session/ReorderSheet.tsx`

**Analog:** `src/ui/session/ExerciseSearchSheet.tsx` (bottom sheet wired to Back, `onClose`); rows from `view.cards`; Move up/down via `moveItem` then `reorderSessionExercises(db, sessionId, orderedIds)` derived from the latest live `view`; disable buttons while a write is in flight.

### `src/ui/screens/Session.tsx` (MOD)

**Analog:** itself, `defaultExpandedId` (Session.tsx ~24-42): change the `fallback` reduce from highest `order` to lowest `order` (`card.sessionExercise.order < best.sessionExercise.order`). Phase 3 (03-01/03-03) also edits `Session.tsx` (volume card slot, rest bar); do Phase 4's one-line change on the post-Phase-3 file.

---

### `src/ui/screens/SessionDetail.tsx`, `src/ui/history/HistoryExerciseCard.tsx`

**Analog:** `src/ui/screens/Session.tsx` bottom component (:`Session()`):
```tsx
export function Session() {
  const view = useLiveQuery(() => loadActiveSessionView(db), [], LOADING);
  if (view === LOADING) return null;
  if (view === null) return <Redirect to="/" replace />;
  return <SessionBody view={view} />;
}
```
Copy with `loadSessionView(db, sessionId)`; missing -> neutral "no longer exists" screen (UI-SPEC); an `active` status session -> `<Redirect to="/session" replace />`. Cards from `ExerciseCard.tsx` (name row, menu via `Menu` composition from SessionHeader.tsx:96-134). Set rows: copy the grid styling of `SetRow.tsx:33-57` as a history variant with its own columns constant and a button wrapper (tap opens EditSetSheet). Delete confirmations: `ConfirmDialog tone="danger"` as in `Session.tsx` remove dialog (`sessionCopy.dialogs.remove`, `Session.tsx` ~264-274).

### `src/ui/history/EditSetSheet.tsx`

**Analog:** `src/ui/session/LogSetSheet.tsx` (Wheel + kind SegmentGroup, `useBackClose`, `kgIndex/repsIndex/rirIndex` init at units.ts:17-27). Differences: Save calls `updateSet` with ONLY fields whose wheel index changed from the initial index (Pitfall 8: off-grid imported values are never silently rounded), no rest-timer start (Phase 3 03-xx adds `restService.start` to LogSetSheet success branch ~:279-283; do NOT copy that), Delete set button, never touches timestamps.

### `src/ui/history/RenameLabelSheet.tsx`, `SaveAsWorkoutSheet.tsx`

**Analog:** `src/ui/session/StartSheet.tsx` (label field with `recentLabels` chips from `sessionRepo.ts:58-71`, `cleanLabel`, `LABEL_MAX`, `useBackClose`).

### `src/ui/screens/Train.tsx` (MOD), `src/ui/screens/Workouts.tsx` (MOD)

**Analog:** `Train.tsx` itself. Keep `ImproviseBlock` (:19-49) and `ActiveSessionCard` (:52-74); replace the Phase 1 `sessionCount` empty card (:81, 118-124) with Saved workouts section and Last session card. Existing pattern:
```tsx
const active = useLiveQuery(() => loadActiveSessionView(db), [], LOADING);
{active === null ? <ImproviseBlock /> : null}
{active !== null && active !== LOADING ? <ActiveSessionCard view={active} /> : null}
```
Start pill calls `startFromTemplate(db, template.id)` then `navigate('/session')` (as `ActiveSessionCard` does `navigate('/session')`); hide pills while `active` is a session. `shell.test.tsx` asserts one `section` in Train's main and one empty line per tab: rewrite it. `Workouts.tsx` (17 lines, `ScreenHeader` + `SectionCard`) becomes the Saved/History segment host.

### `src/ui/screens/WorkoutEditor.tsx`

**Analog:** `src/ui/screens/Settings.tsx` (full-screen, outside TabLayout, `ScreenHeader`, `SectionCard`). Draft model in 04-RESEARCH Pattern 9. Add-exercise via `ExerciseSearchSheet` with a new `workout` mode (mark `In workout` via `sessionExerciseIds`, a second pick highlights the row instead).

### `src/ui/copy/workouts.ts`, `history.ts`

**Analog:** `src/ui/copy/session.ts` (plain exported object of strings/functions, header comment). The copy guard auto-scans every `src/ui/copy/*.ts` via `import.meta.glob('./*.ts')` (`copy.test.ts:125-127`); no `!`, emoji, banned terms (`rules.ts:6-27`); JSX attribute literals are rejected (`copy.test.ts:254-272`), so each `aria-label` comes from copy. Phase 3 adds `copy/volume.ts` (`formatSessionDate`, `formatVolumeKg`): import, do not duplicate.

---

### Tests

- Command tests: `src/app/commands/logSet.test.ts:1-30` (per-file `opened: TrainingDb[]` deleted in `afterEach`, `createDb`, `exercise(id)` and `session(id, status)` fixtures, fake-indexeddb global). Add `template(id)` fixture.
- Component tests: `// @vitest-environment happy-dom` + `render` from `src/ui/test/render.tsx`; examples `src/ui/session/lifecycleFlow.test.tsx`, `startFlow.test.tsx`, `sessionEdit.test.tsx`, `LogSetSheet.test.tsx`.
- Round trip: `src/app/commands/importBackup.test.ts` + `fixtures/export-v1-sample.json`; use `exportData` (`src/app/commands/exportData.ts`) then import into a fresh db.
- e2e: `e2e/session.spec.ts` (log through wheels helper), `playwright.config.ts` port from `E2E_PORT` (use `E2E_PORT=4174`); seed other flows by importing a fixture JSON (Phase 3's 03-10 plan adds `e2e/phase3-data.ts` `importBackupFile`; reuse if merged).

## Shared Patterns

### Commands: one transaction, outcome union, name-only logging
**Source:** `src/app/commands/startSession.ts:54-97`, `finishSession.ts:20-40`, `sessionExercises.ts:131-167`
**Apply to:** every new command. Explicit table list (a table not listed throws `NotFoundError`, so `templates` must be listed wherever touched); no non-Dexie `await` inside (`TransactionInactiveError`); refusals return before any write.

### Live reads with sentinel
**Source:** `src/ui/screens/Session.tsx` (`LOADING = 'loading' as const`, `useLiveQuery(..., [], LOADING)`), `Train.tsx:79`
**Apply to:** Train, Workouts, History, SessionDetail, editor. Add an error sentinel inside the querier.

### Back handling for any sheet/menu/dialog
**Source:** `src/ui/hooks/useBackClose.ts:9-17`, used at `SessionHeader.tsx:32`, `ConfirmDialog.tsx:51`
**Apply to:** EditSetSheet, ReorderSheet, FinishSheet, Rename/SaveAs sheets, editor discard dialog, card menus.

### Backup triggers
**Source:** `SessionHeader.tsx:52-54` `void requestBackup('session-finished')`; `scheduler.ts:9-14`
**Apply to:** history commands `'history-edit'`; template commands `'workout-change'` (new union member); Finish keeps `'session-finished'`. Always after the outcome resolves, in the UI.

### Danger confirmations
**Source:** `ConfirmDialog.tsx` with `tone="danger"`, used `SessionHeader.tsx:151-161` and `Session.tsx` remove dialog
**Apply to:** delete set (with count when it deletes the session), delete exercise, delete session, delete workout, discard editor changes.

### Copy guard
**Source:** `src/ui/copy/rules.ts`, `copy.test.ts`. **Apply to:** all new strings; factual, no praise.

### Insets / tokens
**Source:** `src/ui/theme/insets.ts` (`insetTop`, `insetBottom`; `SessionHeader.tsx:69`). **Apply to:** full-screen editor/detail headers and sticky action bars.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `src/domain/templates/diff.ts` algorithm core | utility | transform | No existing structural diff; use 04-RESEARCH Pattern 2 (prototype-validated) |
| `FinishSheet` per-change Chakra `Switch` rows | component | CRUD | No `Switch` usage in repo; follow 04-UI-SPEC |
| Segmented control (Saved/History) | component | request-response | Set-type `SegmentGroup` in `LogSetSheet.tsx` is the nearest, but read it before copying; routes are wouter links |

## Metadata

**Analog search scope:** `src/app`, `src/db`, `src/domain`, `src/platform`, `src/ui`, `e2e`, Phase 3 `03-0*-PLAN.md` (interfaces and `files_modified`)
**Files read:** ~18 merged files (finishSession, startSession, sessionExercises, logSet header, sessionRepo, lifecycle, App, BottomNav, backButton, useBackClose, SessionHeader, ConfirmDialog, Train, Workouts, SetRow, Session.tsx excerpts, scheduler header, time.ts header), 04-CONTEXT, 04-RESEARCH, 03-PATTERNS, Phase 3 plan interface blocks
**Unverified this run:** bodies of `LogSetSheet.tsx`, `StartSheet.tsx`, `ExerciseSearchSheet.tsx`, `Settings.tsx` (referenced by role and prior Phase 3 PATTERNS citations; read before executing). Phase 3 symbols are plan-only.
**Pattern extraction date:** 2026-12-05
