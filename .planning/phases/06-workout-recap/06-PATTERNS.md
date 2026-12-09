# Phase 6: Workout Recap - Pattern Map

**Mapped:** 2026-12-09
**Files analyzed:** 21 (13 new, 8 modified; plus test files)
**Analogs found:** 21 / 21 (all analogs are git-tracked `src/` files)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/domain/recap/order.ts` (new) | utility | transform | `newerThan` in `src/db/comparisonRepo.ts:15` | exact (inverse) |
| `src/domain/recap/exerciseAsOf.ts` (new) | utility | transform | `src/domain/stats/exerciseHistory.ts` (`exerciseSessions`, `exerciseBests`) | exact |
| `src/domain/recap/muscleSession.ts` (new) | utility | transform | `src/domain/stats/hardSets.ts` + `muscleGroups.ts` | role-match |
| `src/domain/recap/sessionRecap.ts` (new) | utility | transform | `src/domain/history/figures.ts` + `src/domain/stats/exerciseComparison.ts` | role-match |
| `src/domain/stats/avgRir.ts` (mod: export `meanRirTenths`) | utility | transform | itself, `sessionMeans` lines 24-49 | exact |
| `src/domain/recap/*.test.ts` (new) | test | table tests | `src/domain/stats/exerciseHistory.test.ts`, `avgRir.test.ts` | exact |
| `src/db/comparisonRepo.ts` (mod: `findBaselineBefore`) | repo | request-response (read) | `findBaseline` same file lines 27-53 | exact |
| `src/db/recapRepo.ts` (new) | repo | request-response (read, one tx) | `loadSessionDetail` (`src/db/historyRepo.ts:109`) + `loadExerciseHistory` (`exerciseHistoryRepo.ts:20`) | exact |
| `src/db/recapRepo.test.ts`, `comparisonRepo.test.ts` (new/mod) | test | repo (fake-indexeddb) | `src/db/comparisonRepo.test.ts` | exact |
| `src/ui/copy/recap.ts` (new) | config (copy catalog) | static strings | `src/ui/copy/history.ts` | exact |
| `src/ui/history/Recap.tsx`, `RecapSummary.tsx`, `RecapComparisonLine.tsx` (new) | component | read-only render | `src/ui/history/SessionStats.tsx`, `SessionDetail.tsx` `DetailBody` | role-match |
| `src/ui/history/RecapMuscleCard.tsx` (new) + `src/ui/stats/MuscleBarRow.tsx` (new, extracted) | component | read-only render | `src/ui/stats/MuscleGroupCard.tsx:157-193` + `StatCard.tsx` | exact |
| `src/ui/stats/MuscleGroupCard.tsx` (mod: use `MuscleBarRow`) | component | read-only render | itself | exact |
| `src/ui/history/RecapExerciseCard.tsx`, `RecapSetRow.tsx`, `RecordTag.tsx` (new) | component | read-only render | `src/ui/history/HistorySetRow.tsx`, `HistoryExerciseCard.tsx` | exact / role-match |
| `src/ui/history/RecapDoneFooter.tsx` (new) | component | event-driven (navigate) | footer/`MissingSession` button in `SessionDetail.tsx:40-55` | partial |
| `src/ui/screens/SessionDetail.tsx` (mod: `editing`, loader, variants) | screen | request-response + live query | itself | exact |
| `src/ui/session/SessionHeader.tsx` (mod: `confirmFinish`) | component | event-driven | itself lines 71-92 | exact |
| `src/platform/inAppHistory.ts` (mod: `RECAP_FROM_KEY`, `recapAfterFinish`) | utility | state read | `inAppDepth` / `stateForNavigation` same file | exact |
| `src/platform/backButton.ts` (mod: `'replace-train'`) | utility | event-driven | itself lines 9, 47-56, 72-82 | exact |
| `src/ui/App.tsx` `BackButtonBridge` (mod) | component | event-driven | itself lines 29-51 | exact |
| `src/ui/*.test.tsx`, `src/platform/backButton.test.ts`, e2e specs (mod) | test | component / e2e | `src/ui/history/sessionDetail.test.tsx`, `backButton.test.ts` | exact |

## Pattern Assignments

### `src/domain/recap/order.ts` (utility, transform)

**Analog:** `src/db/comparisonRepo.ts` lines 15-17. Write the inverse; keep both on the same ordering so D-06/D-07/D-08 cannot disagree.
```typescript
function newerThan(a: Session, b: Session): boolean {
  return a.startedAt > b.startedAt || (a.startedAt === b.startedAt && a.id > b.id);
}
```
New: `startedBefore(a, b)` = `a.startedAt < b.startedAt || (equal && a.id < b.id)` (RESEARCH Code Example 2).

---

### `src/domain/recap/exerciseAsOf.ts` (utility, transform)

**Analog:** `src/domain/stats/exerciseHistory.ts`

**Imports pattern** (lines 1-6):
```typescript
import type { ExerciseHistoryInput } from '../../db/exerciseHistoryRepo';
import type { LoadType, Session, SetEntry } from '../../db/schema';
import { bodyweightOnOrBefore } from './bodyweight';
import { compareChronological, type E1rmPoint, e1rmSeries } from './e1rmSeries';
import { isCountableSet } from './statsBase';
import { effectiveLoadCentikg, volumeCentikg } from './volume';
```
(from `src/domain/recap/` use `../stats/...` paths.)

**Core pattern:** filter `input.history` with `startedBefore(h.session, session)`, then call `exerciseSessions({ sessions: earlier, bodyweights }, loadType)` (lines 29-48, newest first, current load type) for the baseline (`views[0]`, warm-ups count, parity with `lastTimeFor`).

**Best e1RM tie rule** (`e1rmSeries.ts:17-29`, strict `>`, lower index wins) reused via `sessionTopSet`:
```typescript
if (!e1rmEligible(set)) continue;
const loadCentikg = loadOf(set);
const tenths = e1rmTenths(loadCentikg, set.reps, set.rirHalves);
if (top === null || tenths > top.tenths) top = { set, tenths, loadCentikg };
```

**Heaviest comparison** (`exerciseHistory.ts:105-115`), copy for both the earlier-best and the current session's heaviest set; tag only on strict improvement over a non-null earlier best (A1, A2):
```typescript
for (const set of view.sets) {
  if (!isCountableSet(set)) continue;
  const loadCentikg = effectiveLoadCentikg(loadType, set.weightCentikg, view.bodyweightCentikg);
  if (
    heaviest === null ||
    loadCentikg > heaviest.loadCentikg ||
    (loadCentikg === heaviest.loadCentikg && set.reps > heaviest.set.reps)
  ) {
    heaviest = { view, set, loadCentikg };
  }
}
```
Put the strictness in ONE predicate. Warm-ups never tagged (`isCountableSet` / `e1rmEligible` already exclude them).

---

### `src/domain/recap/muscleSession.ts` (utility, transform)

**Analog:** `src/domain/stats/hardSets.ts` lines 8-20 and `muscleGroups.ts` lines 40-60.
```typescript
export function isHardSet(set: Pick<SetEntry, 'kind' | 'reps' | 'rirHalves'>, maxRirHalves: number): boolean {
  return isCountableSet(set) && set.rirHalves <= maxRirHalves;
}
// muscleGroups.ts: GROUP_ORDER (10 groups, 'other' never listed), groupOf(primaryMuscle): MuscleGroup
```
Core: group the session's cards by `groupOf(card.exercise.primaryMuscle)`; a group is "trained" when it has a countable set; value = count of `isHardSet`; rows = `GROUP_ORDER` filtered, then `'other'` last only if present. Percent = value / max in session (0 when all zero). Do not create a second muscle table.

---

### `src/domain/recap/sessionRecap.ts` (utility, transform)

**Analog:** `src/domain/history/figures.ts` (`sessionFigures`, `workingSetCount`, `durationMinutes`, `sessionBodyweightCentikg`) and `src/domain/stats/exerciseComparison.ts` lines 21-34:
```typescript
export function exerciseFigures(sets: readonly SetEntry[], loadType: LoadType, bodyweightCentikg: number): ExerciseFigures {
  return {
    volumeCentikg: volumeCentikg(sets, () => loadType, bodyweightCentikg),
    topE1rmTenths: topE1rmTenths(sets, (entry) => effectiveLoadCentikg(loadType, entry.weightCentikg, bodyweightCentikg)),
    workingCount: sets.filter(isWorkingSet).length,
  };
}
```
Delta rules (D-05): `wholeKg(cur) - wholeKg(base)` on rounded values, U+2212, `formatDeltaTenths(this, last)` for e1RM (`e1rm.ts:51-55`):
```typescript
export function formatDeltaTenths(thisTenths: number, lastTenths: number): string {
  const diff = thisTenths - lastTenths;
  if (diff === 0) return '0.0';
  return `${diff > 0 ? '+' : '−'}${(Math.abs(diff) / 10).toFixed(1)}`;
}
```
Baseline session valued with its own bodyweight and current loadType, as `useSessionComparison` does (`src/ui/hooks/useSessionComparison.ts`, Pitfall 5b). Zero figure on a bodyweight exercise with unknown bodyweight -> '—' (reuse `unknownIfZero` rule in `src/ui/session/ExerciseComparison.tsx`).

### `src/domain/stats/avgRir.ts` (mod)
Extract lines 31-43 into an exported `meanRirTenths(sets)` and make `sessionMeans` call it (single rounding rule):
```typescript
if (!isCountableSet(entry)) continue; sumHalves += entry.rirHalves; count += 1;
tenths: divRound(10 * sumHalves, 2 * count),
```
Null when count is 0 (hidden for warm-up-only).

---

### `src/db/comparisonRepo.ts` (mod: add `findBaselineBefore`)

**Analog:** `findBaseline`, lines 27-53 (same file). Extract the `for (const session of newestFirst)` loop (lines 41-52) into a private `firstWithWorkingSet(database, newestFirst)` used by both; do not change `findBaseline`'s signature (existing `comparisonRepo.test.ts` guards it).
```typescript
const candidates = await database.sessions
  .where('[labelKey+startedAt]')
  .between([labelKey, Dexie.minKey], [labelKey, Dexie.maxKey])
  .toArray();
const newestFirst = candidates
  .filter((entry) => entry.status === 'finished' && entry.id !== excludeSessionId)
  .sort((a, b) => (newerThan(a, b) ? -1 : newerThan(b, a) ? 1 : 0));
for (const session of newestFirst) {
  const sets = await database.sets.where('sessionId').equals(session.id).toArray();
  if (!sets.some(isWorkingSet)) continue;
  ...
  return { session, sets, exercises };
}
```
New variant: `.between([labelKey, Dexie.minKey], [session.labelKey, session.startedAt], true, true)` then `.filter(... startedBefore(c, session))`; `labelKey === ''` returns null.

---

### `src/db/recapRepo.ts` (repo, read in one transaction)

**Analog 1:** `loadSessionDetail` (`src/db/historyRepo.ts:109-139`): returns `null` for a missing session, builds figures with `loadBodyweights`, `loadTypeLookup`, `sessionBodyweightCentikg`.
**Analog 2:** `loadExerciseHistory` (`src/db/exerciseHistoryRepo.ts:20-54`):
```typescript
return database.transaction('r', [database.sets, database.sessions, database.exercises, database.settings], async () => { ... });
```
Skeleton in RESEARCH Code Example 1 (wrap `loadSessionDetail`, call `findBaselineBefore`, `loadStatsSettings`, `loadBodyweights`, then `loadExerciseHistory` per distinct exercise with sets, sequential awaits, no `Promise.all`). Outer tx table list must include `templates` and `settings` (`loadSessionDetail` reads templates). Return `{ detail, recap: null }` for non-finished.

---

### `src/ui/copy/recap.ts` (copy catalog)

**Analog:** `src/ui/copy/history.ts` (header comment lines 4-6: neutral, no praise, no exclamation marks; update its "no record wording" comment). Functions must tolerate the guard's probe args `0, 1, 2, 'x'`. The guard (`src/ui/copy/copy.test.ts`) auto-walks `./*.ts`. Strings from UI-SPEC Copywriting Contract: `Best e1RM`, `Heaviest set`, `First time`, `First {label} session`, `vs {date}`, `Average RIR`, `was`, etc. Reuse `sessionCopy.displayLabel`, `historyCopy.detail.*`, `volumeCopy.session.bodyweightMissing`, `statsCopy`, `muscleGroupLabel`. TSX must not use literal `aria-label`/`title`/JSX text children.

---

### `src/ui/history/Recap*.tsx` (components, read-only)

**Analog:** `src/ui/history/SessionStats.tsx` (reuse unchanged as the top of `RecapSummary`):
```typescript
export function SessionStats({ figures }: { figures: SessionFigures }) { ... }
```
Imports pattern (`SessionStats.tsx:1-5`): `import { Grid, Heading, Stack, Text } from '@chakra-ui/react';`, copy from `../copy/...`, `wholeKg` from `../../domain/stats/volume`.
Link rows: `chakra(RouterLink)` pattern (BottomNav / Phase 4); exercise path via `exerciseHistoryPath` (`src/ui/stats/routes.ts:5`: `` `/exercises/${encodeURIComponent(exerciseId)}` ``). Card shell: `StatCard` (`src/ui/stats/StatCard.tsx`, `Card.Root as="section" aria-labelledby bg="bg.panel" borderRadius="2xl" borderWidth="0"` + `Card.Body p="4" gap="4"`). The summary card has no title row (use `Card.Root` directly like StatCard).

### `src/ui/stats/MuscleBarRow.tsx` (extract) and `RecapMuscleCard.tsx`

**Analog:** `src/ui/stats/MuscleGroupCard.tsx` lines 157-193; extract the row so both cards share it:
```tsx
<Stack key={row.group} role="group" aria-label={name} gap="1">
  <HStack justify="space-between" align="baseline" gap="2">
    <Text fontSize="16px" color="fg">{label}</Text>
    <Text fontFamily="heading" fontSize="16px" fontWeight="semibold" color="fg">{row.valueText}</Text>
  </HStack>
  <Box aria-hidden="true" h="2" borderRadius="full" bg="bg.muted" overflow="hidden">
    <Box h="full" borderRadius="full" bg="fg.muted" style={{ width: `${percent}%` }} />
  </Box>
</Stack>
```
Recap variant drops the delta text (no delta column). `percent = largest > 0 && value !== null ? (value / largest) * 100 : 0` (line 164). Keep `MuscleGroupCard` output identical (existing stats tests guard it).

### `src/ui/history/RecapSetRow.tsx`, `RecapExerciseCard.tsx`, `RecordTag.tsx`

**Analog:** `src/ui/history/HistorySetRow.tsx` (non-interactive version of lines 49-93; reuse `HISTORY_SET_ROW_COLUMNS` line 12 and `HistorySetGridHeader` lines 15-35):
```typescript
const load = formatLoad(loadType, set.weightCentikg);
const rir = formatRir(set.rirHalves);
const marker = set.kind === 'normal' ? null : sessionCopy.card.markers[set.kind];
// accessible name: aria-label={historyCopy.detail.setRowLabel(number, load, set.reps, rir, set.kind)}
// children aria-hidden; SET cell: number (fg.muted 16px) + marker (13px, 600, fg.muted)
```
Render a `Grid` with `role="group"` (not `chakra.button`), `minH="40px"`, and a second row spanning `gridColumn="2 / -1"` for tags. Extend the accessible name with `, best e1RM` / `, heaviest set` (add a new copy function in `recap.ts`; do not alter `setRowLabel`). Card pattern from `HistoryExerciseCard.tsx` (read it for the figure/menu layout before implementing).

### `src/ui/screens/SessionDetail.tsx` (mod)

**Analog:** itself. Keep the sentinels and live-query pattern (lines 36-37, 324-353):
```typescript
const detail = useLiveQuery(async () => { try { return await loadSessionDetail(db, sessionId ?? ''); } catch { return FAILED; } }, [sessionId], LOADING);
if (detail === LOADING) return null;
if (detail === FAILED) { ... role="alert" ... }
if (detail === null) return <MissingSession />;
if (detail.view.session.status === 'active') return <Redirect to="/session" replace />;
```
Swap `loadSessionDetail` for `loadSessionRecap`; `DetailBody` keeps header, menu, sheets, delete flow (lines 62-317), gains `const [editing, setEditing] = useState(false)` and `useBackClose(editing, () => setEditing(false))` next to existing `useBackClose(menuOpen, ...)` (line 78). Edit branch = existing `<Stack as="main">` body (lines 225-275) unchanged; recap branch = `<Recap/>`. Menu: add `Edit session` item before `rename-label` (copy lines 173-186 shape). Header back (`onClick={leave}`, line 130) must, in edit mode, call `setEditing(false)`; in the just-finished variant call `navigate('/', { replace: true })` instead of `useLeave`. `navigate('/history', { replace: true })` at lines 105, 258, 287 becomes variant-aware (Train for just-finished, A8). Read the flag once at mount (`useState(() => recapAfterFinish())`).

### `src/ui/session/SessionHeader.tsx` (mod `confirmFinish`, lines 71-92)

Current:
```typescript
if (outcome.kind === 'finished') { void requestBackup('session-finished'); }
if (outcome.kind === 'finished' || outcome.kind === 'discarded') { await appRestService.clear(); }
navigate('/', { replace: true });
```
Change: for `finished`, `navigate(`/history/${view.session.id}`, { replace: true, state: { [RECAP_FROM_KEY]: 'finish' } })` BEFORE `await appRestService.clear()` (Pitfall 2), then return. `discarded`/`failed` and `confirmDiscard` (lines 94-105) unchanged. `navigate` here is wouter's `useLocation` navigate, which flows through `useTrackedHashLocation`.

### `src/platform/inAppHistory.ts` (mod)

**Analog:** `inAppDepth()` lines 14-19; same unknown-narrowing shape:
```typescript
const state: unknown = window.history.state;
if (typeof state !== 'object' || state === null) return 0;
const depth = (state as Record<string, unknown>)[DEPTH_KEY];
```
Add `export const RECAP_FROM_KEY = 'trainingRecapFrom';` and `recapAfterFinish(): boolean` with strict `=== 'finish'`. `stateForNavigation(replace, extra)` (lines 25-28) already spreads `extra` into state, so no change there.

### `src/platform/backButton.ts` (mod)

**Analog:** itself. Edits: union line 9 add `'replace-train'`; `dispatchBack` (lines 47-56) add optional `recapAfterFinish?: boolean` and, after the `/session` check, `if (ctx.recapAfterFinish === true && /^\/history\/[^/]+$/.test(ctx.path)) return 'replace-train';`; `installBackButton` (lines 63-91) gets an optional third getter `getRecapAfterFinish = () => false` and a new branch `else if (action === 'replace-train') replaceTo('/')` beside the `replace-fallback` branch (lines 79-82). Update the doc comment (lines 1-8). `BackButtonBridge` (`App.tsx:29-51`) passes `recapAfterFinish` as the third arg.

---

## Shared Patterns

### Live query with failure sentinel
**Source:** `src/ui/screens/SessionDetail.tsx:324-338`. Apply to the new loader call. Never let `useLiveQuery` rethrow (no error boundary).

### Back-handler stack
**Source:** `src/ui/hooks/useBackClose.ts`
```typescript
export function useBackClose(open: boolean, onClose: () => void): void {
  const latest = useRef(onClose);
  latest.current = onClose;
  useEffect(() => { if (!open) return; return pushBackHandler(() => latest.current()); }, [open]);
}
```
Apply to edit mode. LIFO order closes sheets before edit mode before the route rule.

### Hash navigation with state
**Source:** `src/ui/hooks/useTrackedHashLocation.ts:6-14` (`trackedNavigate` spreads `options.state` through `stateForNavigation`). Use `navigate(to, { replace: true, state })`. Never use `?from=` (leaks into `location.search`, Pitfall 1).

### Copy guard and Biome
**Source:** `src/ui/copy/copy.test.ts`, `rules.ts`. All user-visible strings in `src/ui/copy/recap.ts`; no `!`, emoji, praise terms; no JSX text literals; no literal `aria-label`.

### Delta formatting (D-05)
**Source:** `formatDeltaTenths` in `src/domain/stats/e1rm.ts:51-55`; whole kg via `wholeKg` (`src/domain/stats/volume.ts`), U+2212 minus, '—' for uncomputable, deltas in `fg` for every sign.

### Chakra only
Style props, tokens `bg.panel`, `bg.muted`, `border`, `fg`, `fg.muted`, `fg.subtle`, `accent`; fonts via `fontFamily="heading"` for numbers; no CSS classes.

### Test setups
- Repo tests: `src/db/comparisonRepo.test.ts:1-20` (`createDb(\`name-${n}-${Math.random()}\`)`, `afterEach` delete).
- Component tests: `src/ui/history/sessionDetail.test.tsx:1-20` (`// @vitest-environment happy-dom`, `bootDatabase`, `App`, `render` from `../test/render`, `vi.mock('../../app/backup/scheduler')`, `dispatchBack` import).
- Back matrix: `src/platform/backButton.test.ts:1-20` (mocks `@capacitor/core`, `@capacitor/app`).

## Existing tests that must change (Pitfall 6)
`src/ui/history/sessionDetail.test.tsx`, `exerciseHistoryEntry.test.tsx`, `sessionStructure.test.tsx` (add an "Edit session" step before set/card-menu actions); Finish-lands-on-Train assertions in `lifecycleFlow.test.tsx:133`, `finishSheet.test.tsx:178,198,375` now expect `#/history/<id>`; e2e: `history.spec.ts`, `exercise-history.spec.ts`, `stats.spec.ts`, `session.spec.ts`, `workouts.spec.ts`, helper `phase5-data.ts` `finishSession` (tap Done). Then run `npm run screenshots` (project convention).

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `src/ui/history/RecapDoneFooter.tsx` | component | event-driven | No existing bottom-pinned non-scrolling footer in a full-screen route; build from the `Flex direction="column" h="100dvh"` frame of `SessionDetail.tsx:119` plus `MissingSession` button (lines 45-52) and `pb={\`calc(${insetBottom} + 16px)\`}`. Use RESEARCH/UI-SPEC. |
| `RecordTag` outlined chip | component | render | No outlined text chip exists; compose from `Box`/`Text` per UI-SPEC (1px `border.emphasized`, radius 8, `minH="24px"`). |

## Metadata

**Analog search scope:** `src/db`, `src/domain/stats`, `src/domain/history`, `src/platform`, `src/ui/{screens,history,stats,session,hooks,copy}`
**Files read:** ~20; analog tracked-source check: all named analogs are under `src/` (git-tracked; `src/db/comparisonRepo.ts`, `src/ui/screens/SessionDetail.tsx`, `src/ui/history/sessionDetail.test.tsx` verified with `git ls-files`)
**Pattern extraction date:** 2026-12-09
