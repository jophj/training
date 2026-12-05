# Phase 5: Stats & Attendance - Pattern Map

**Mapped:** 2026-12-05
**Files analyzed:** 52 new/modified
**Analogs found:** 50 / 52 (every analog path is a git-tracked `src/` file; `git ls-files src` checked)

Scope: Phase 2 and Phase 3 waves 1-2 are merged on main and were READ for this map (line numbers below are from merged code). Phase 3 waves 3-5 are executing, Phase 4 is PLANNED. Symbols from Phase 4 PLAN files are marked "(Phase 4 planned)". Re-read them at execution.

## Name reconciliation (05-RESEARCH Dependency Register vs code)

The Dependency Register assumed "Phase 3 name unknown". Phase 3 is now partly merged and lives in `src/domain/stats/` (the SAME directory Phase 5 plans to create). Phase 5 adds files there; it must not redefine anything already exported.

| Research assumption | Reality | Action |
|---|---|---|
| Phase 3 volume fn "name unknown" | `volumeCentikg(sets: readonly SetEntry[], loadTypeOf: (exerciseId: string) => LoadType, bodyweightCentikg: number): number` at `src/domain/stats/volume.ts:24-37` (normal + drop, bodyweight-aware, integer centikg). `wholeKg(centi)` at :40-42 (half up). | Import directly. No `phase3Seam.ts` needed for volume; a seam is still optional for the conformance test. |
| Effective load fn | `effectiveLoadCentikg(loadType, weightCentikg, bodyweightCentikg)` at `volume.ts:15-21` | Import for Heaviest set and per-set e1RM load. |
| `isWorkingSet` | `isWorkingSet(set: Pick<SetEntry,'kind'>): boolean` = `kind !== 'warmup'` at `volume.ts:7-9`. It does NOT check `reps >= 1`. | NAME COLLISION. 05-RESEARCH Pitfall 5 / A10 proposes a second `isWorkingSet = kind !== 'warmup' && reps >= 1`. Do NOT define a second one with the same name. Reuse `volume.ts` `isWorkingSet` for volume (unchanged, CONTEXT says unchanged) and add a distinctly named `isCountableSet` (`isWorkingSet(s) && s.reps >= 1`) in `hardSets.ts` for hard sets and avg RIR. e1RM already guards `reps >= 1` inside `e1rmEligible`. |
| e1RM function | `e1rmEligible(set)` `src/domain/stats/e1rm.ts:11-13`; `e1rmTenths(loadCentikg, reps, rirHalves): number` (integer TENTHS of kg, half up, exact integer math) :19-23; `topE1rmTenths(sets, loadOf): number \| null` :29-40; `formatTenths(tenths): string` :43-45; `formatDeltaTenths(thisTenths, lastTenths): string` :51-55 (U+2212 minus, "0.0"). | See "e1RM rounding helper" below. |
| Pitfall 9 "rounding ties may disagree, Phase 3 may expose only a float" | RESOLVED. Phase 3 is integer: `Math.floor((loadCentikg * (60 + twice) + 300) / 600)`. There is no float path. | Phase 5 must call `e1rmTenths` and `formatTenths`/`formatDeltaTenths`. The conformance test (167-tie set) can be reduced to: stats path output === `e1rmTenths(...)` for the same inputs. |
| `rounding.ts` in research Code Examples exports `formatTenths(t)` | NAME COLLISION with `e1rm.ts:43` `formatTenths` (which has no sign handling, no U+2212). | In `src/domain/stats/rounding.ts` do NOT export `formatTenths`. Name any new averages helper `formatAvgTenths` (signed or not as needed). For e1RM values and deltas, import the e1rm.ts ones. |
| Top-set e1RM per session | There is no "top set" object (only a number). | Phase 5 `e1rmSeries.ts` must find the set (for "best: 82.5 x 8 · RIR 1") itself, using `e1rmEligible` + `e1rmTenths` + `effectiveLoadCentikg`; ties to the earlier set (A11). Compare tenths, never recompute with floats. |
| Bodyweight on or before session date | `bodyweightOnOrBefore(entries, sessionLocalDate, timeZone): { weightCentikg; known; measuredAt }` `src/domain/stats/bodyweight.ts:41-57`. Formatter is ALREADY cached per time zone (:7-24) and an invalid zone falls back to device zone. BUT it re-sorts `entries` on every call (:46). | Pitfall 10 is half-solved: do not add another formatter cache. Do pre-sort once and resolve per SESSION (not per set); call it once per session in the fold. `localDateIn(ms, tz)` :27-33 is exported. |
| `loadBodyweights(db)` | `src/db/comparisonRepo.ts:52-54` (`orderBy('measuredAt')`, already sorted). | Import in `statsRepo.ts` instead of re-querying. |
| `lastTimeFor` | `comparisonRepo.ts:68-94` (walks `[exerciseId+loggedAt]` `.reverse().filter(...)`) | Analog for the per-exercise loader; NOT reused (Phase 5 needs the whole history, and uses `between(...).toArray()`, no `.reverse()`, per research Pattern 8). |
| `formatVolumeKg(kg)` | `src/ui/copy/volume.ts:19-21` (`Intl.NumberFormat('en-GB')` -> `24,890`) | Reuse. Do not add another grouping helper. |
| `formatSessionDate(localDate, now?)` | `volume.ts:28-35`; format "Mon 30 Nov", year appended when year != `new Date(now).getFullYear()`. UTC-parts based, so zone-safe. Compares to the device year, not to Stats `today`. | Reuse for the exercise page session rows. For week labels ("14 Sep", "Week of 14 Sep") add a sibling `formatWeekDay(ymd)` in `src/ui/copy/stats.ts` built the same way (`Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})` on `Date.UTC`). Research Pitfall 13 `formatLocalDate` is therefore partly redundant: only write it for the no-weekday forms. |
| `formatLoad(loadType, weightCentikg)` -> `kg` / `BW` / `BW+10` | `volume.ts:41-44` | Reuse for "best: 82.5 x 8 · RIR 1" and Heaviest set. |
| `volumeCopy.card.summaryUniform/Mixed` | `volume.ts:73-77` (uses `×` U+00D7, `·`) | Copy style analog for `stats.ts`; do not reuse the strings. |
| `readSettings`-style helper | `src/db/settingsRepo.ts`: `readRestSeconds(value: unknown)` :36-42, `loadSessionSettings(db)` :44-53, `saveSetting(db, key, value)` :56-69 (key typed `SessionSettingKey`). | Pattern analog for the two new keys. `saveSetting` is typed to the session keys, so do NOT widen it; write the new commands separately (see below). |
| `requestBackup('settings-change')` | Exists. `BackupReason` at `src/app/backup/scheduler.ts:9-14` (Phase 4 adds `'workout-change'`; no conflict). Call shape: `void requestBackup('settings-change')` (`BodyweightSheet.tsx:81`, `SessionSettingsSection.tsx:22`). | Reuse. |
| `localDay(d)`, `localDaysBetween` | `src/domain/time.ts:45-47`, :56-59. `localDay` uses LOCAL getters on purpose (:41-43); the day-number technique is `Date.UTC(y, m, d)` :49-54. | `useToday` calls `localDay(new Date())`. The new `weeks.ts` must use only the UTC day-number technique (never `getDay`). |
| `useNow(intervalMs)` | `src/ui/hooks/useNow.ts:7-24` (interval + `visibilitychange`) | Structural analog for `useToday` (add midnight timeout and Capacitor appStateChange). |
| `useLiveQuery` + sentinel pattern | `src/ui/hooks/useExerciseComparison.ts:42-57` (`LOADING`/`QUERY_FAILED` consts, querier try/catch, third arg default) | Exact analog for the Stats and ExerciseHistory hooks (research Pitfall 6). |
| `shellCopy.stats.empty` | `src/ui/copy/shell.ts:19` is `'No data yet.'`; 05-UI-SPEC wants `'No stats yet.'` | Change it (Pitfall 14). Phase 4 plans 04-04 and 04-09 also edit `shell.ts`; Phase 5 runs after them and must edit the CURRENT file. |
| `SectionCard` | `src/ui/components/SectionCard.tsx:4-23`: props `heading?`, `children` only; renders `Card.Root as="section"` + `Card.Body p="4" gap="3"` + `Heading as="h2" fontSize="15px"`. No `aria-labelledby`. | Stats cards need `aria-labelledby`. Extend with optional `headingId?` that wires `id` on the Heading and `aria-labelledby` on `Card.Root` (default output unchanged), or render `Card.Root` directly. Note: `shell.test.tsx` counts `section` elements (see collision section). |
| `BottomNav` | `src/ui/components/BottomNav.tsx:15-33`: `TABS`, `OTHER_TAB_PATHS`, `isActive`. Stats tab is `path: '/stats'`. | Phase 5 needs NO BottomNav change (exercise route is outside TabLayout). Phase 4 plan 04-09 rewrites this to per-tab `paths`. |
| `TabLayout` scroller | `src/ui/components/TabLayout.tsx:9` `Stack as="main" ... overflowY="auto"` | Scroll restoration target (Pitfall 16). |
| `SegmentGroup` usage | `src/ui/session/LogSetSheet.tsx:360-379` (`SegmentGroup.Root/Indicator/Item/ItemText/ItemHiddenInput`) | Analog for the Hard sets / Volume segment control and range chips. |
| Drawer sheet usage | `src/ui/session/BodyweightSheet.tsx:32-52` (`Drawer.Root placement="bottom" size="full" lazyMount unmountOnExit`, `useBackClose(open, onClose)` at :28) | Analog for TargetSheet and ThresholdSheet. |
| Phase 4 `figures.ts` | (Phase 4 planned) `src/domain/history/figures.ts`: `sessionBodyweightCentikg(session, bodyweights)`, `volumeOf`, `durationMinutes`, `sessionFigures`. Does NOT exist yet. | Phase 5 must NOT import it (avoid a hard dependency on unmerged code, and `stats/volume.ts` is already the source of truth). Stats can optionally reuse `sessionBodyweightCentikg` later; not needed. |
| Phase 4 `labelRepo` | (Phase 4 planned) extracted `newestWithKey`. | Not needed by Phase 5. |
| History detail route and menu | (Phase 4 planned, 04-07) `src/ui/screens/SessionDetail.tsx`; `HistoryExerciseCard({ card, figures, onEditSet, onAddSet, menuExtras? })` in `src/ui/history/HistoryExerciseCard.tsx`; "Exercise menu" IconButton "whose items come from props". | Phase 5 passes the 'Exercise history' item through `menuExtras` (that prop exists exactly for this). Re-verify prop type at execution. |
| `HISTORY_SET_ROW_COLUMNS`, `HistorySetRow` | (Phase 4 planned, 04-07) `src/ui/history/HistorySetRow.tsx` | UI-SPEC reuses the constant; if Phase 4 is not merged at execution, fall back to `src/ui/session/SetRow.tsx` styling. |
| Back fallback | (Phase 4 planned, 04-07) `backFallback(path): string \| null`, `BackAction` gains `'replace-fallback'`, `installBackButton(getPath, replaceTo)`. | See Back matrix below. |

### e1RM rounding helper (Phase 5 MUST reuse Phase 3's)

Single source: `src/domain/stats/e1rm.ts`. Everything is integer TENTHS of kg.

```typescript
// src/domain/stats/e1rm.ts:11-13, 19-23, 43-55  (merged)
export function e1rmEligible(set: Pick<SetEntry, 'kind' | 'reps' | 'rirHalves'>): boolean {
  return set.kind !== 'warmup' && set.reps >= 1 && 2 * set.reps + set.rirHalves <= 20;
}
export function e1rmTenths(loadCentikg: number, reps: number, rirHalves: number): number {
  const twice = 2 * reps + rirHalves; // twice the effective reps
  if (twice === 2) return Math.floor((loadCentikg + 5) / 10);
  return Math.floor((loadCentikg * (60 + twice) + 300) / 600);
}
export function formatTenths(tenths: number): string { return (tenths / 10).toFixed(1); }
export function formatDeltaTenths(thisTenths: number, lastTenths: number): string {
  const diff = thisTenths - lastTenths;
  if (diff === 0) return '0.0';
  return `${diff > 0 ? '+' : '−'}${(Math.abs(diff) / 10).toFixed(1)}`;
}
```

Rules for Phase 5:
- Store and compare e1RM as tenths (number). "Latest", "first", "best", change = integer arithmetic on tenths; display only via `formatTenths` / `formatDeltaTenths`. The live card path uses the same functions (`ExerciseComparison` / `exerciseComparison.ts`), so agreement is by construction.
- `e1rmEligible` already enforces the 10-effective-rep cap and `reps >= 1`; do not re-implement.
- A conformance test is still cheap: for several sessions, assert `e1rmSeries` point tenths === `topE1rmTenths(sessionSets, loadOf)` (the exact function the live card uses).
- Check `src/domain/stats/exerciseComparison.ts` (merged, not read in this map) for how `exerciseFigures` derives the live "Top set e1RM"; copy its `loadOf` closure shape (`effectiveLoadCentikg(loadType, set.weightCentikg, bodyweight)`).

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `src/domain/stats/weeks.ts` | utility (pure) | transform | `src/domain/time.ts:49-59` (UTC day-number) + `src/domain/stats/volume.ts` (pure style) | role-match (research has verified body) |
| `src/domain/stats/range.ts` | utility (pure) | transform | `src/domain/session/lifecycle.ts` | role-match |
| `src/domain/stats/muscleGroups.ts` | utility (lookup) | transform | `src/domain/exercises/types.ts:20-38` | role-match |
| `src/domain/stats/rounding.ts` | utility (pure) | transform | `src/domain/stats/e1rm.ts:19-23, 43-55` | exact style |
| `src/domain/stats/settings.ts` (`readStatsSettings`) | utility | transform | `src/db/settingsRepo.ts:35-53` | exact |
| `src/domain/stats/weeklyVolume.ts` | utility (fold) | transform | `src/domain/stats/volume.ts:24-37` + `exerciseComparison.ts` | role-match |
| `src/domain/stats/hardSets.ts` | utility (fold) | transform | `src/domain/stats/volume.ts:24-37` | role-match |
| `src/domain/stats/avgRir.ts` | utility (fold) | transform | `src/domain/stats/volume.ts` | role-match |
| `src/domain/stats/e1rmSeries.ts` | utility (fold) | transform | `src/domain/stats/e1rm.ts:29-40` (`topE1rmTenths`) | exact |
| `src/domain/stats/attendance.ts` | utility (fold) | transform | `src/domain/time.ts:56-59` | role-match |
| `src/domain/stats/exerciseHistory.ts` | utility (fold) | transform | `src/domain/stats/exerciseComparison.ts` | role-match |
| `src/domain/stats/computeStats.ts` | utility (glue) | transform | `src/ui/hooks/useExerciseComparison.ts:61-89` (useMemo glue) | partial |
| `src/domain/stats/*.test.ts` (table tests, TZ matrix) | test | table | `src/domain/stats/e1rm.test.ts`, `src/domain/time.test.ts` | exact |
| `src/domain/stats/fixtures.ts` | test util | n/a | `src/db/comparisonRepo.test.ts:20-52` (`exercise()`, `session()` builders) and `e1rm.test.ts:5-18` (`set()`) | exact |
| `src/db/statsRepo.ts` (`loadStatsInput`, `loadExerciseHistory`) | repo | CRUD (read-only) | `src/db/comparisonRepo.ts:24-94` | exact |
| `src/db/statsRepo.test.ts` | test | fake-indexeddb | `src/db/comparisonRepo.test.ts` | exact |
| `src/app/commands/setWeeklySessionTarget.ts`, `setHardSetThreshold.ts` | command | CRUD | `src/db/settingsRepo.ts:56-69` + `src/app/commands/bodyweight.ts` | role-match |
| `src/ui/hooks/useToday.ts` | hook | event-driven | `src/ui/hooks/useNow.ts` | exact |
| `src/ui/hooks/useStats.ts` / `useExerciseHistory.ts` | hook | request-response (live query) | `src/ui/hooks/useExerciseComparison.ts` | exact |
| `src/ui/stats/viewState.ts` | store | event-driven | research Code Example (module `useSyncExternalStore`); no repo analog | none |
| `src/ui/stats/charts/{WeekBars,Sparkline,TrendLine,TrainingCalendar,geometry}.tsx/ts` | component | transform | `src/ui/session/VolumeBar.tsx` (Chakra marks from fractions of `barFractions`) | partial |
| `src/ui/stats/*Card.tsx`, `RangeChips.tsx`, `WeekSlider` | component | request-response | `src/ui/session/SessionVolumeCard.tsx`, `LogSetSheet.tsx:360-379` | role-match |
| `src/ui/stats/TargetSheet.tsx`, `ThresholdSheet.tsx` | component (sheet) | CRUD | `src/ui/session/BodyweightSheet.tsx` | exact |
| `src/ui/screens/Stats.tsx` (MOD, replace placeholder) | screen | request-response | itself + `src/ui/screens/Train.tsx` | exact |
| `src/ui/screens/ExerciseHistory.tsx` | screen (full-screen route) | request-response | `src/ui/screens/Settings.tsx:46-98` frame; (Phase 4 planned) `SessionDetail.tsx` | role-match |
| `src/ui/screens/Settings.tsx` (MOD) + `src/ui/settings/StatsSettingsSection.tsx` | screen section | CRUD | `src/ui/settings/SessionSettingsSection.tsx` | exact |
| `src/ui/App.tsx` (MOD, add route) | route | n/a | `src/ui/App.tsx:53-54` | exact |
| `src/platform/backButton.ts` (MOD) | platform | event-driven | itself (+ Phase 4 04-07 edits) | exact |
| `src/ui/copy/stats.ts`, `exerciseHistory.ts` | copy | n/a | `src/ui/copy/volume.ts`, `settings.ts` | exact |
| `src/ui/copy/shell.ts` (MOD) | copy | n/a | itself | exact |
| `src/ui/components/icons.tsx` (MOD, `MinusIcon`) | component | n/a | existing `PlusIcon` in same file | exact |
| `src/ui/shell.test.tsx` (MOD) | test | n/a | itself | exact |
| `src/ui/history/HistoryExerciseCard.tsx` call site in `SessionDetail.tsx` (MOD, menu item) | component | n/a | (Phase 4 planned) 04-07 `menuExtras` | planned |
| `e2e/*.spec.ts` (Playwright) | test | e2e | existing e2e files (not mapped here; see `playwright.config.ts`) | partial |

## Pattern Assignments

### `src/domain/stats/weeks.ts`, `range.ts`, `rounding.ts`, `muscleGroups.ts`, `settings.ts` (pure utilities)

**Analog for style:** `src/domain/stats/volume.ts` (pure, no Dexie import, integers, doc-comment per function). Bodies are in 05-RESEARCH "Code Examples" (week algebra, statsToday, muscle groups, rounding, settings). Do not copy research blindly where it collides with merged names (see reconciliation).

**Imports pattern:** types from the schema only:
```typescript
// src/domain/stats/e1rm.ts:1
import type { SetEntry } from '../../db/schema';
```
`muscleGroups.ts` imports `MUSCLE_VALUES`, `type Muscle` from `../exercises/types` (research verified `types.ts:20-38`).

**Day-number technique to mirror** (`src/domain/time.ts:49-59`):
```typescript
function localDayNumber(ms: number): number {
  const d = new Date(ms);
  // Local calendar parts re-expressed as a UTC midnight: UTC has no DST ...
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}
export function localDaysBetween(thenMs: number, nowMs: number): number {
  return Math.round((localDayNumber(nowMs) - localDayNumber(thenMs)) / 86_400_000);
}
```
`weeks.ts` must contain NO `getDay`/`getDate`/`getFullYear` (those local getters are legitimate only in `time.ts`). Parse `YYYY-MM-DD` with a regex and `Date.UTC`, as in research.

**Settings validation analog** (`src/db/settingsRepo.ts:35-42`):
```typescript
export function readRestSeconds(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return REST_SECONDS_DEFAULT;
  }
  ...
}
```
Phase 5: `readWeeklySessionTarget(value: unknown)` and `readHardSetMaxRirHalves(value: unknown)` accept only integers in 1..14 / 0..10 else the default (3 / 6), per CONTEXT (reject, do not clamp, on read; clamp on WRITE in the commands). Put them in `src/domain/stats/settings.ts` (pure) and have `statsRepo`/hooks read the two `settings` rows; or place them in `src/db/settingsRepo.ts` next to the rest keys. Pick one location and keep the loader `loadStatsSettings(db)` shaped like `loadSessionSettings` (:44-53, `Promise.all` of two `database.settings.get`).

**Test analog:** `src/domain/stats/e1rm.test.ts:1-30` (`describe` + `it.each` rows with a `set(patch)` builder). Time-zone matrix: `src/domain/time.test.ts` already sets `process.env.TZ` (research A2 notes it works under the default `forks` pool); copy its TZ setup, and add the sentinel offset assertion from research Wave 0.

---

### `src/domain/stats/e1rmSeries.ts` (fold, transform)

**Analog:** `src/domain/stats/e1rm.ts:29-40` (`topE1rmTenths` loop over `e1rmEligible` + `e1rmTenths`).
```typescript
export function topE1rmTenths(sets, loadOf) {
  let best: number | null = null;
  for (const entry of sets) {
    if (!e1rmEligible(entry)) continue;
    const tenths = e1rmTenths(loadOf(entry), entry.reps, entry.rirHalves);
    if (best === null || tenths > best) best = tenths;   // strict >: ties keep the earlier set
  }
  return best;
}
```
Phase 5 extends this shape to also keep the winning set (for `best: 82.5 x 8 · RIR 1`), keeping strict `>` so ties go to the earlier set in `(session.startedAt, set.index)` order. Per session: one point = max over that exercise's eligible sets of `e1rmTenths(effectiveLoadCentikg(loadType, set.weightCentikg, bwCentikg), reps, rirHalves)`. `loadType` comes from the exercise row read live (`Exercise.loadType`, `schema.ts:7`); bodyweight resolved ONCE per session via `bodyweightOnOrBefore(bodyweights, session.localDate, session.timezone)` (`bodyweight.ts:41`). Missing exercise row: treat as `'external'` (copy `useExerciseComparison.ts:59`: `card.exercise?.loadType ?? 'external'`).

---

### `src/domain/stats/weeklyVolume.ts`, `hardSets.ts`, `avgRir.ts` (folds)

**Analog:** `volumeCentikg` (`volume.ts:24-37`) for volume; reuse it per session and per group:
```typescript
volumeCentikg(sessionSets, (id) => loadTypeById.get(id) ?? 'external', bwCentikg)
```
Per-group volume: filter the session's sets by `groupOf(exercise?.primaryMuscle)` first, then call `volumeCentikg` on each group slice (do not re-implement the multiply). Whole-kg conversion only at the end with `wholeKg` (`volume.ts:40-42`), and the sum of whole-kg groups need not equal the whole-kg total (display only).
Hard sets: `isCountableSet(s) && s.rirHalves <= hardSetMaxRirHalves` (named distinct from `isWorkingSet`, see reconciliation).

---

### `src/db/statsRepo.ts` (repo, read-only)

**Analog:** `src/db/comparisonRepo.ts`.

**Imports pattern** (`comparisonRepo.ts:1-3`):
```typescript
import Dexie from 'dexie';
import { isWorkingSet } from '../domain/stats/volume';
import type { Bodyweight, Exercise, Session, SetEntry, TrainingDb } from './schema';
```
**Index-range pattern** (`comparisonRepo.ts:29-32, 76-79`):
```typescript
database.sessions.where('[labelKey+startedAt]').between([labelKey, Dexie.minKey], [labelKey, Dexie.maxKey]).toArray()
database.sets.where('[exerciseId+loggedAt]').between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
```
Per-exercise history: same `between` but `.toArray()` WITHOUT `.reverse()`/`.filter()` (plain range takes the `getAll` path; reverse in JS, research Pattern 8). Then `database.sessions.bulkGet(distinctIds)` (analog `comparisonRepo.ts:41` `database.exercises.bulkGet(exerciseIds)`), keep `status === 'finished'`.
**Bodyweights:** `import { loadBodyweights } from './comparisonRepo'` (:52-54).
**Doc convention:** "Throws on Dexie errors; callers catch." (`comparisonRepo.ts:23, 66`). The hook wraps in try/catch (below), not the repo.
**Set load:** one `where('sessionId').between(minId, maxId, true, true).toArray()` plus a `Set` filter (research Pitfall 2; the plan's 05-CONTEXT says `anyOf`, research overrides it: follow research). Wrap in `db.transaction('r', [db.sessions, db.sets, db.exercises, db.bodyweights], ...)` (research Loader sketch). `sets` index on `sessionId` exists in schema v1 (CONTEXT).
**Date validity:** filter sessions with `isValidYmd(localDate)` (research Pitfall 5).

**Test analog:** `src/db/comparisonRepo.test.ts:1-52`: per-test `createDb(\`name-${n}-${Math.random()}\`)`, `afterEach` deletes, `session(id, patch)`/`exercise(id)` builders. Keep fixtures to tens of sessions (research Pitfall 2).

---

### `src/ui/hooks/useStats.ts` and `useExerciseHistory.ts` (live-query hooks)

**Analog:** `src/ui/hooks/useExerciseComparison.ts:14-57, 59-89`.
```typescript
const LOADING = 'loading' as const;
const QUERY_FAILED = 'error' as const;

const answer = useLiveQuery(
  async (): Promise<Answer | typeof QUERY_FAILED> => {
    try { ... return { ... }; } catch { return QUERY_FAILED; }
  },
  [sessionId, exerciseId],
  LOADING,
);
const ready = answer === LOADING || answer === QUERY_FAILED ? null : answer;
return useMemo(() => {
  if (ready === null) return answer === QUERY_FAILED ? { kind: 'error' as const } : LOADING;
  ...
}, [answer, ready, ...]);
```
Phase 5 differences: (a) deps `[from]` for Stats (from `addWeeks(currentWeek, -(max(2N,12)-1))`), `[exerciseId]` for the page; (b) SECOND `useLiveQuery(() => loadStatsSettings(db), [])` for the two settings so a threshold change recomputes in `useMemo` without re-reading sets (research Pitfall 7); default for settings = `DEFAULT_*` like `SessionSettingsSection.tsx:21` (`?? DEFAULT_SESSION_SETTINGS`); (c) the third-arg default `LOADING` renders nothing (never flash "No stats yet." before the first result, UI-SPEC).

---

### `src/ui/hooks/useToday.ts`

**Analog:** `src/ui/hooks/useNow.ts:7-24`.
```typescript
const [now, setNow] = useState(() => Date.now());
useEffect(() => {
  const tick = () => setNow(Date.now());
  const interval = setInterval(tick, intervalMs);
  const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
  document.addEventListener('visibilitychange', onVisible);
  return () => { clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); };
}, [intervalMs]);
```
Phase 5: state is `localDay(new Date())` (`time.ts:45`), a `setTimeout` to next local midnight (recomputed on every fire, research Q7), `visibilitychange`, and a lazily imported `@capacitor/app` `appStateChange` listener behind `Capacitor.isNativePlatform()` mirroring `installBackButton` (`backButton.ts:45-66`: dynamic `import('@capacitor/core')`, `isNativePlatform()` guard, `App.addListener`, remover, error logged by name only). Test with `vi.setSystemTime`.

---

### `src/app/commands/setWeeklySessionTarget.ts`, `setHardSetThreshold.ts` (commands)

**Analogs:** `src/db/settingsRepo.ts:55-69` (single `put`, 'saved'|'failed', error name only) and `src/app/commands/bodyweight.ts` (outcome unions: `{ kind: 'saved'; id } | { kind: 'invalid' } | { kind: 'failed' }`, input range validation at :37-44 returning `invalid` before touching the DB).
```typescript
// settingsRepo.ts:56-69
export async function saveSetting(database, key, value): Promise<'saved' | 'failed'> {
  try { await database.settings.put({ key, value }); return 'saved'; }
  catch (error) {
    console.warn('Saving a setting failed:', error instanceof Error ? error.name : 'Error');
    return 'failed';
  }
}
```
Phase 5 commands: round/clamp to range (1..14 integer; 0..10 half-RIR integer), one `database.settings.put` (CONTEXT says "one Dexie transaction each"; a single `put` is one implicit transaction, matching `saveSetting`), return an outcome union. The CALLER requests the backup on 'saved', exactly as `SessionSettingsSection.tsx:21-24`:
```typescript
async function change(key, value) {
  const outcome = await saveSetting(db, key, value);
  if (outcome === 'saved') void requestBackup('settings-change');
}
```
(`BodyweightSheet.tsx:80-82` does the same inside the sheet.) CONTEXT/research say the command calls `requestBackup`; either place matches existing code. Prefer the existing convention (caller after 'saved') so command tests need no scheduler fake. Do not add a new `BackupReason`.

---

### `src/ui/stats/TargetSheet.tsx`, `ThresholdSheet.tsx` (bottom sheets with stepper)

**Analog:** `src/ui/session/BodyweightSheet.tsx` (whole file).
**Shell** (:32-52): `Drawer.Root open onOpenChange placement="bottom" size="full" lazyMount unmountOnExit` > `Portal` > `Drawer.Backdrop bg="blackAlpha.600"` > `Drawer.Positioner` > `Drawer.Content bg="bg.panel" h="auto" borderTopRadius="24px"`.
**Back:** `useBackClose(open, onClose)` (:28) from `../hooks/useBackClose` (`useBackClose.ts:9-17`). No matrix change needed.
**Form body** (:92-105): `Drawer.Body px="4" pt="5" pb={\`max(${insetBottom}, 24px)\`}`, `Drawer.Title asChild` > `Heading as="h2" fontFamily="heading" fontSize="20px"`.
**Single-flight save** (:65-90): `useRef(false)` + busy state, `try { outcome = await command(...) ; if 'saved' { void requestBackup('settings-change'); onClose(); return; } } finally {...}`; failed keeps the sheet open with `role="alert"` text (:138-142).
**Buttons** (:144-): `Drawer.CloseTrigger asChild position="static"` with an outline `Button h="14"`. Replace the `Input` with a −/+ pair (48px, `MinusIcon` added to `icons.tsx` next to `PlusIcon`; `+` icon already exists).
Both sheets are mounted by BOTH the card captions and the Settings rows (shared components, as the Bodyweight sheet is shared by Settings and the exercise card, per its doc :21-22).

---

### `src/ui/settings/StatsSettingsSection.tsx` (+ one line in `Settings.tsx`)

**Analog:** `src/ui/settings/SessionSettingsSection.tsx` (:1-60): `SectionCard heading={settingsCopy.session.heading}` > `DataList.Root orientation="horizontal"` > `SettingsRow label=...`, values from `useLiveQuery(() => load..(db), []) ?? DEFAULT`.
**Wiring:** `Settings.tsx:78-80`: add `<StatsSettingsSection />` after `<BodyweightSection />` (or right after `SessionSettingsSection`); copy goes in `settingsCopy` (`src/ui/copy/settings.ts`) as a new `stats` group, or in `stats.ts`. Settings is a full-screen route (`App.tsx:53`) so `useBackClose` sheets work the same.

---

### `src/ui/screens/Stats.tsx` (MOD) and `src/ui/stats/*Card.tsx`

**Analog (current file):** `src/ui/screens/Stats.tsx:1-17`: `<> <ScreenHeader title={shellCopy.stats.title} /> <SectionCard>...</SectionCard> </>` (rendered inside `TabLayout`'s `main`, so no outer `main`). Keep `ScreenHeader` and the exact empty line (`shellCopy.stats.empty`, changed to `'No stats yet.'`). Cards use `SectionCard` (extended with a labelledby id) so `main.querySelectorAll('section')` counts remain predictable (see shell.test collision).
**Segment control and chips:** `LogSetSheet.tsx:360-379`.
**Card-level reference:** `src/ui/session/SessionVolumeCard.tsx` / `VolumeBar.tsx` (bar from fractions) for the visual idiom of a horizontal bar (muscle rows scaled to the largest group).

---

### `src/ui/stats/charts/*` (SVG components)

No exact analog (the repo has no SVG charts). Partial analog for tokens/Chakra marks: `src/ui/components/BottomNav.tsx:69-80` (raw `<svg viewBox>` with `aria-hidden`) and `VolumeBar.tsx`. Follow research Pattern 5 (`chakra('rect')`, `fill="accent.solid"` resolving to a CSS variable, numeric `width`/`height` stay attributes, few distinct style sets) and Pattern 7 (data table as a SIBLING of the `role="img"` element, `VisuallyHidden`; accessible names from `src/ui/copy/stats.ts` functions, never literal `aria-label` in TSX, which `copy.test.ts` fails: Pitfall 12). Geometry in `geometry.ts` as pure functions with their own tests.

---

### `src/ui/screens/ExerciseHistory.tsx` (full-screen route)

**Frame analog:** `src/ui/screens/Settings.tsx:46-98` (outside TabLayout): `Stack as="main" gap="6" px="5" pt={insetTop} pb="5" minH="100dvh"` with a header `Flex` containing a back `Link` (`aria-label={settingsCopy.backLabel}`, `boxSize="12"`, chevron SVG) and a centered `Heading`. For this page use a back control consistent with UI-SPEC and (Phase 4 planned) `SessionDetail`'s header/BackIcon (04-01 adds `BackIcon` to `icons.tsx`; reuse if merged). Back target is NOT a fixed `href` like Settings' `#/`: the page opens from Stats or History detail; use history-back with a `backFallback` to `/stats` (below).
**Data:** `useExerciseHistory(exerciseId)` like `useExerciseComparison`. Session list "20 at a time with Show more": analog (Phase 4 planned) `historyCopy.list.showMore` 'Show more sessions' in 04-04 plan; use that string if merged, else own copy.
**Route param:** wouter `useRoute('/exercises/:exerciseId')` or `Route path` + `params` prop (component receives `params`).

---

### `src/ui/App.tsx` (MOD)

**Current routing** (`App.tsx:52-64`):
```tsx
<Switch>
  <Route path="/settings" component={Settings} />
  <Route path="/session" component={Session} />
  <Route>
    <TabLayout> <Switch>
      <Route path="/workouts" component={Workouts} />
      <Route path="/stats" component={Stats} />
      <Route component={Train} />
```
Add `<Route path="/exercises/:exerciseId" component={ExerciseHistory} />` in the top-level `Switch` next to `/settings` (before the catch-all). Phase 4 edits the SAME `Switch` (04-01: `/workouts/new`, `/workouts/:templateId`; 04-07: `/history/:sessionId`; 04-09: `/history` inside TabLayout). Re-read the file at execution and insert alongside; no ordering conflict (`/exercises/...` prefixes nothing else).

---

### `src/platform/backButton.ts` (MOD) and Back handling for the exercise route

**Merged today** (`backButton.ts:31-39`):
```typescript
export function dispatchBack(ctx: { path: string; canGoBack: boolean }): BackAction {
  const top = stack.pop();
  if (top) { top.close(); return 'closed'; }
  if (ctx.path === '/session') return 'minimize';
  return ctx.canGoBack ? 'history-back' : 'minimize';
}
```
**Phase 4 plan 04-07 (Task 2) rewrites this file:** adds `backFallback(path: string): string | null` ("prefix table only, no arbitrary paths"; '/history/abc' -> '/history', '/workouts/new' and '/workouts/abc' -> '/workouts', everything else null), adds `'replace-fallback'` to `BackAction`, the rule after the `/session` check (`canGoBack` false and `backFallback(path) !== null` -> `'replace-fallback'`), and changes `installBackButton(getPath)` to `installBackButton(getPath, replaceTo)`; `App.tsx` `BackButtonBridge` gets a `navigate` ref (`navigate(to, { replace: true })`). This is exactly the mechanism research Pitfall 15 needs, so Phase 5 does NOT invent a second one.
**Phase 5 edit (after Phase 4 is merged):** add ONE row to the `backFallback` prefix table: `'/exercises/<id>'` -> `'/stats'`, plus a row in `backButton.test.ts` (`backFallback('/exercises/abc') === '/stats'`; `dispatchBack({ path: '/exercises/abc', canGoBack: false })` -> `'replace-fallback'`; `canGoBack: true` -> `'history-back'`). Keep the "fixed prefix table, no arbitrary paths" threat mitigation (T-04-18 in 04-07).
**If Phase 5 executes before 04-07 is merged:** do not proceed on the old `dispatchBack`; the plan must declare a dependency on 04-07 (or implement the minimal `backFallback` itself and accept that 04-07 would then conflict). Recommended: `depends_on` Phase 4 wave 3 at the phase level (Phase 5 already depends on Phase 4 for HIST-03's History menu).
The two Stats sheets need nothing (`useBackClose`).

---

### Phase 4 plans that touch the same files (collision map)

| File | Phase 4 plan(s) | What Phase 4 does | Phase 5 consequence |
|---|---|---|---|
| `src/platform/backButton.ts`, `backButton.test.ts` | 04-07 (wave 3) only | `backFallback`, `'replace-fallback'`, `installBackButton(getPath, replaceTo)` | Phase 5 adds one prefix row + tests AFTER 04-07. Re-read the merged signature before editing. |
| `src/ui/App.tsx` | 04-01 (editor routes), 04-07 (`/history/:sessionId`, `BackButtonBridge` navigate ref), 04-09 (`/history` in TabLayout) | adds routes, bridge change | Phase 5 inserts `/exercises/:exerciseId` into the top-level `Switch`; no `BackButtonBridge` edit needed. |
| `src/ui/components/BottomNav.tsx` | 04-09 only | per-tab `paths` (workouts = ['/workouts','/history'], stats = ['/stats']) | Phase 5 does NOT edit it. `/exercises/*` is outside TabLayout so the nav is not rendered. Do not add `/exercises` to the stats `paths` list (it would be dead). |
| `src/ui/shell.test.tsx` | 04-01 (run only), 04-04 (Train case, drops Train from loop and one-section assertion), 04-09 (replaces Workouts case, drops Workouts from the loop; "Stats stays") | After both, the file keeps the Stats case at current lines 78-88 and a loop that includes ONLY Stats | Phase 5 MUST rewrite the Stats case and the (now Stats-only) loop: `await screen.findByText(shellCopy.stats.empty)`, take the `section` count after the result, and the eyebrow check stays. Current assertions: `shell.test.tsx:87` `expect(screen.getByText(shellCopy.stats.empty))` (sync) and :96 `getAllByText(empty)`, :97 `querySelectorAll('section')` has length 1. With the Phase 5 Stats screen rendering nothing until the live query answers, both must be async; with an empty db the single `SectionCard` stays (one section). |
| `src/ui/copy/shell.ts` | 04-04 (Train empty removed), 04-09 (workouts empty removed) | removes strings | Phase 5 changes `stats.empty` only: `'No data yet.'` -> `'No stats yet.'` (:19). |
| `src/ui/history/HistoryExerciseCard.tsx`, `SessionDetail.tsx` | 04-07 (creates; `menuExtras?` prop), 04-11? (check) | menu items come from props | Phase 5 supplies the 'Exercise history' item via `menuExtras` from `SessionDetail.tsx`, placed first (above Add set per research). |
| `src/ui/components/icons.tsx` | 04-01 (`BackIcon`, `PlusIcon` exists), possibly others | adds icons | Phase 5 adds `MinusIcon`; re-read before editing (alphabetical/append conflicts only). |
| `src/app/backup/scheduler.ts` | 04-0x (adds `'workout-change'`) | extends `BackupReason` | No Phase 5 change (`'settings-change'` already exists, :9-14). |
| `src/ui/copy/settings.ts` | none seen | | Phase 5 adds the Stats group. |

---

### `src/ui/copy/stats.ts`, `exerciseHistory.ts`

**Analog:** `src/ui/copy/volume.ts:46-81` (`export const volumeCopy = { group: { fnOrString } } as const`) and its helpers (:9-35). Style: functions take POSITIONAL primitives (copy guard calls each leaf function with `0, 1, 2, 'x'` for `fn.length` arguments and skips samples that throw, `copy.test.ts` per research Pitfall 12). Reuse `formatVolumeKg` and `formatSessionDate` from `volume.ts`, `formatTenths`/`formatDeltaTenths` from `e1rm.ts`. Unicode: use `—` / `×` escapes as `volume.ts` does for `—`/`×` (:72, :75). No `!`, emoji, "streak", "milestone", "PR", "record".

---

### Test patterns

- Domain: `src/domain/stats/e1rm.test.ts:1-30` (builder `set(patch)` + `it.each`).
- Repo: `src/db/comparisonRepo.test.ts:1-52`.
- Component: render through `src/ui/test/render.tsx:6-8` (`baseRender(ui, { wrapper: AppProvider })`), as the existing sheet and card tests do (`LogSetSheet.test.tsx`, `SessionVolumeCard.test.tsx`).
- Copy guard: automatic over `src/ui/copy/*.ts` (`copy.test.ts` globs `./*.ts`); new copy files are covered with no registration.

## Shared Patterns

### Live query with loading/error sentinels (all data hooks)
**Source:** `src/ui/hooks/useExerciseComparison.ts:14-57` (see above). **Apply to:** `useStats`, `useExerciseHistory`. Never throw from a querier.

### Settings keys: validate on read, clamp on write, backup after save
**Source:** `src/db/settingsRepo.ts:35-69`; `src/ui/settings/SessionSettingsSection.tsx:21-24`. **Apply to:** `weeklySessionTarget`, `hardSetMaxRirHalves`, both commands, both sheets, Settings section, Stats card captions.

### Bottom sheet with Back closing it
**Source:** `src/ui/session/BodyweightSheet.tsx:28-52` + `src/ui/hooks/useBackClose.ts:9-17`. **Apply to:** TargetSheet, ThresholdSheet.

### Integers until display; rounding in one place
**Source:** `volume.ts:3-4` header ("Integers in centikg until display: rounding happens only in `wholeKg`..."), `e1rm.ts:3-4`. **Apply to:** all Phase 5 folds (weekly volume in centikg, e1RM in tenths, RIR in half-RIR; averages computed with the integer helpers in `rounding.ts`; deltas from already-rounded values; U+2212 minus; never `-0`).

### Copy lives in `src/ui/copy/*`, positional args, no literal accessible names in TSX
**Source:** `src/ui/copy/volume.ts`, `src/ui/copy/copy.test.ts` guard (literal `aria-label`/`title`/`alt`/`placeholder`/`label` in non-test TSX fails the build). **Apply to:** every chart, slider, button, sheet.

### Error logging: error name only
**Source:** `settingsRepo.ts:66`, `backButton.ts:68-70`. **Apply to:** all commands and platform adapters.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `src/ui/stats/viewState.ts` | store | event-driven | No module-level `useSyncExternalStore` store exists; use research's Code Example. (Closest conceptual: `src/platform/backButton.ts:14-24` module-level stack with subscribe/remove.) |
| `src/ui/stats/charts/*` (SVG geometry and marks) | component | transform | No charts in the repo; follow research Patterns 5-7 and `VolumeBar.tsx` for Chakra-mark idiom only. |

## Metadata

**Analog search scope:** `src/domain/stats`, `src/db`, `src/app/commands`, `src/ui/hooks`, `src/ui/screens`, `src/ui/session`, `src/ui/settings`, `src/ui/components`, `src/ui/copy`, `src/platform`, plus Phase 4 PLAN files 04-01, 04-04, 04-07, 04-09 and `04-PATTERNS.md`.
**Files scanned:** ~160 tracked `src/` files listed, ~25 read.
**Not read (verify at execution):** `src/domain/stats/exerciseComparison.ts` (live "Top set e1RM" derivation), `src/ui/session/ExerciseComparison.tsx`, `SessionVolumeCard.tsx`, `VolumeBar.tsx`, `src/domain/exercises/types.ts` (muscle list taken from research), existing e2e specs.
**Pattern extraction date:** 2026-12-05
