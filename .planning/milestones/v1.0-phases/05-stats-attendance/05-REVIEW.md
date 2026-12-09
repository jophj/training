---
phase: 05-stats-attendance
reviewed: 2026-12-09T00:00:00Z
depth: standard
files_reviewed: 44
files_reviewed_list:
  - e2e/exercise-history.spec.ts
  - e2e/phase5-data.ts
  - e2e/stats.spec.ts
  - src/app/commands/statsSettings.test.ts
  - src/app/commands/statsSettings.ts
  - src/db/exerciseHistoryRepo.test.ts
  - src/db/exerciseHistoryRepo.ts
  - src/db/settingsRepo.test.ts
  - src/db/settingsRepo.ts
  - src/db/statsRepo.test.ts
  - src/db/statsRepo.ts
  - src/domain/stats/attendance.test.ts
  - src/domain/stats/avgRir.test.ts
  - src/domain/stats/avgRir.ts
  - src/domain/stats/e1rmLifts.test.ts
  - src/domain/stats/e1rmSeries.test.ts
  - src/domain/stats/exerciseHistory.test.ts
  - src/domain/stats/hardSets.test.ts
  - src/domain/stats/weeklyVolume.test.ts
  - src/domain/stats/weeks.test.ts
  - src/platform/backButton.test.ts
  - src/platform/backButton.ts
  - src/ui/App.tsx
  - src/ui/copy/exerciseHistory.ts
  - src/ui/copy/history.ts
  - src/ui/copy/settings.ts
  - src/ui/copy/shell.ts
  - src/ui/copy/stats.ts
  - src/ui/history/exerciseHistoryEntry.test.tsx
  - src/ui/screens/ExerciseHistory.tsx
  - src/ui/screens/SessionDetail.tsx
  - src/ui/screens/Stats.tsx
  - src/ui/stats/AttendanceCard.tsx
  - src/ui/stats/AvgRirCard.tsx
  - src/ui/stats/charts/lineGeometry.ts
  - src/ui/stats/charts/TrainingCalendar.tsx
  - src/ui/stats/charts/WeekBars.tsx
  - src/ui/stats/exerciseHistoryPage.test.tsx
  - src/ui/stats/ExerciseSessionCard.tsx
  - src/ui/stats/MuscleGroupCard.tsx
  - src/ui/stats/settingsCards.test.tsx
  - src/ui/stats/statsScreen.test.tsx
  - src/ui/stats/trendCards.test.tsx
  - src/ui/stats/WeeklyVolumeCard.tsx
findings:
  critical: 0
  warning: 2
  info: 9
  total: 11
  necessity: 2
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-12-09
**Depth:** standard
**Files Reviewed:** 44
**Status:** issues_found

## Summary

Incremental re-review of the Phase 5 stats and exercise-history files as they stand after the
Phase 06 and quick-task changes (single bodyweight setting, rest settings removed,
`Session.durationSeconds`, recap average RIR). Every listed file was read in full. As a
sanity check I ran `tsc --noEmit`, `biome check src e2e` and the vitest suites for the touched areas
(39 files, 639 tests): all clean and green.

No bugs, security problems or project-rule violations (motivational copy, non-kg units, RPE, hand-written CSS or CSS modules,
localStorage for workout data, CDN fonts) were found in the scoped files. The earlier WR-01..WR-04 and IN-01..IN-04 fixes hold up:
the shared RIR axis ceiling is now one constant (`AXIS_TOP_TENTHS` no longer exists), Back goes through `useLeave`,
and the scroll restore waits for the body. The seven `fontSize="14px"` captions are not reported.

What remains is (a) leftover generality from the bodyweight-as-one-value change, (b) one
inconsistent id-escaping pattern that only matters for imported data, and (c) minor test and
accessibility hygiene. Nothing blocks shipping.

## Warnings

### WR-01: Generality without instantiation: bodyweight is still plumbed as a dated entry list

**File:** `src/db/exerciseHistoryRepo.ts:11`, `src/db/statsRepo.ts:38`, `e2e/phase5-data.ts:423`
**Category:** necessity
**Issue:** Bodyweight is now one value in Settings. `loadBodyweights` returns
`bodyweightEntries(await loadBodyweightCentikg(database))` (`src/db/comparisonRepo.ts:91`), and
`bodyweightEntries` returns zero or one entry with a fixed `id: 'setting'` and `measuredAt: 0`
(`src/domain/stats/bodyweight.ts:36-44`). A list is therefore never longer than one element. Even so,
`StatsInput.bodyweights` and `ExerciseHistoryInput.bodyweights` stay `Bodyweight[]`, and every session
runs `bodyweightOnOrBefore` (`bodyweight.ts:50-66`): it copies and sorts the list, builds or looks up
an `Intl.DateTimeFormat` for the session's frozen time zone, and compares `localDateIn(0, tz)`
against the session date. With at most one entry the loop always lands on `sorted[0]`, so the
date, time-zone and formatter-cache machinery (including the try/catch for an invalid imported zone) decide nothing. The file's own header calls the single entry out
("still reads dates in the session's frozen zone"), and `bodyweight.test.ts` keeps testing
multi-entry resolution that production cannot produce. The premise that guards nothing is shown by
`bodyweightEntries` (at most one entry, `measuredAt` 0) and the three loader call sites.
**Fix:** Removal touches files outside this scope (`statsBase.ts`, `sessionRecap.ts`, `exerciseAsOf.ts`,
`figures.ts`, two comparison hooks), so it is a scope decision. If taken: carry
`bodyweightCentikg: number | null` in `StatsInput` and `ExerciseHistoryInput`; derive `known` from `!== null`;
delete `Bodyweight` entries, `bodyweightOnOrBefore`, `localDateIn` and the formatter map; and replace the multi-entry tests with a
null / non-null pair. Otherwise record the intent in an ADR so the next reader does not re-derive it.

### WR-02: Session link is escaped with `encodeURIComponent` but read back unescaped

**File:** `src/ui/stats/ExerciseSessionCard.tsx:70` (reader: `src/ui/screens/SessionDetail.tsx:446-452`)
**Issue:** The exercise page links to a session with `/history/${encodeURIComponent(session.id)}`. wouter
decodes route params with `decodeURI`, which leaves `%3A`, `%2F`, `%23` and similar encoded
(`node_modules/wouter/src/paths.js:26-33`; `src/ui/stats/routes.ts:15-19` documents the same
behaviour for exercise ids and adds a second `decodeURIComponent`). `SessionDetail` passes
`sessionId` from `useParams` straight to `loadSessionRecap`, so an id containing a reserved character
(`:`, `/`, `%`, `#`, `?`) is encoded by this one link and arrives still encoded. The detail screen then
shows "This session no longer exists". App-generated ids are ULIDs (`src/domain/ids.ts`), so only imported
backups can trigger it, because the backup schema accepts any string as an id (`src/domain/backup/format.ts`).
The other three session links (`HistoryList.tsx:26`, `LastSessionCard.tsx:46`,
`RecapComparisonLine.tsx:35`) do not encode at all, so the app is inconsistent, and for an id with a `:`
this link is the only one that fails.
**Fix:** Give sessions the same pair of helpers exercises have and use them on both sides:
```ts
// src/ui/stats/routes.ts (or a history routes module)
export const sessionPath = (id: string) => `/history/${encodeURIComponent(id)}`;
export const sessionIdFromParam = exerciseIdFromParam; // same double decode, same null on a bad escape
```
Use `sessionPath` in all four link sites and `sessionIdFromParam(sessionId)` in `SessionDetail` (null shows `MissingSession`).

## Info

### IN-01: Per-session mean RIR formula is duplicated, and the shared helper is not the one the card uses

**File:** `src/domain/stats/avgRir.ts:43-50` and `:59-65`
**Issue:** `meanRirTenths` is documented as "the one per-session mean shared by the Stats card and the recap",
but `sessionMeans` (used by the card and the headline) recomputes `divRound(10 * sumHalves, 2 * count)` itself.
The two are equal today (a test asserts it), but a future rounding change has to be made in two places.
**Fix:** Extract `const tenthsOf = (sumHalves: number, count: number) => divRound(10 * sumHalves, 2 * count);`
and call it from both.

### IN-02: Keyed `saveSetting` API with a single key, and a duplicated default

**File:** `src/db/settingsRepo.ts:18`, `:21-23`, `:31-35`
**Category:** necessity
**Issue:** With the rest-time key gone, `SessionSettings` has one field, so `SessionSettingKey` is just
`'keepAwake'` and `saveSetting(database, key, value: boolean)` has one instantiation
(`SessionHeader.tsx:60` passes `'keepAwake'`; `SessionSettingsSection.tsx:17` forwards its `key`
argument). Separately, `readKeepAwake` hard-codes `true` instead of reading
`DEFAULT_SESSION_SETTINGS.keepAwake`. This rests on judgment, because a keyed writer is a reasonable seam if another
session setting is planned, so it is Info rather than Warning.
**Fix:** Either leave it and note that the keyed shape is deliberate, or collapse to `saveKeepAwake(database, value)` and
`return typeof value === 'boolean' ? value : DEFAULT_SESSION_SETTINGS.keepAwake`.

### IN-03: The exercise-history loader and the Stats loader disagree on which sessions are valid

**File:** `src/db/exerciseHistoryRepo.ts:43-46` (compare `src/db/statsRepo.ts:9-11`)
**Issue:** `loadStatsInput` drops finished sessions whose `localDate` is not a real calendar date, because
"an imported file can hold anything". The backup schema only checks the pattern `^\d{4}-\d{2}-\d{2}$`
(`src/domain/backup/format.ts:14`), so `2026-02-30` is accepted. `loadExerciseHistory` keeps such a
session. Its date then renders rolled over (`formatSessionDate` gives "Mon 2 Mar") and it is plotted at that
rolled-over day, while the same session is absent from Stats. Nothing crashes, but one imported row
appears in one view and not the other.
**Fix:** Reuse the predicate: `if (session === undefined || session.status !== 'finished' || !isValidYmd(session.localDate)) continue;`
(export `isFinishedAndDated` from a shared place, or add it next to `isValidYmd`).

### IN-04: Visible button text is not part of the accessible name

**File:** `src/ui/stats/AttendanceCard.tsx:140-143`, `src/ui/stats/MuscleGroupCard.tsx:143-146`
**Issue:** The buttons show "Target: 3 / week" and "RIR ≤ 3" but carry `aria-label` values
("Change weekly session target, now 3 per week", "Change hard-set RIR threshold, now 3") that do not contain the
visible string. This fails WCAG 2.5.3 (Label in Name): a voice-control user saying "tap Target 3 per week" does not match. The e2e
specs assert on the current names, so a change needs coordinated test updates.
**Fix:** Start the accessible name with the visible text, e.g. `Target: 3 / week, change`, or drop the `aria-label` and use
`aria-describedby` for the longer hint.

### IN-05: A vertical scroll that starts on the weekly bars selects a week and leaves it selected

**File:** `src/ui/stats/charts/WeekBars.tsx:62-67`, `:77-80`
**Issue:** Pointer down selects a week immediately (by design, D-30). With `touch-action: pan-y` a
vertical drag then starts a native scroll and the browser fires `pointercancel`. `release` only clears
the press ref, so the week chosen by the first touch point stays selected and the readout changes. On a one-handed,
thumb-scrolled screen the chart is a big part of the card, so a scroll gesture can change the figure shown by accident.
**Fix:** In the `onPointerCancel` path, restore the selection that was in force at pointer down: store `previous` in the `Press`
record and call `onSelect(previous)` on cancel.

### IN-06: Header comment contradicts the copy it sits above

**File:** `src/ui/copy/exerciseHistory.ts:1-2` (labels at `:24-28`)
**Issue:** The file says "no record or personal-best wording", but the catalog has "Best sets", "Best e1RM" and
"Best session volume". These are factual labels, not motivational copy, so the project rule is met, but the comment now
misstates the contract and `exerciseHistoryPage.test.tsx:581` encodes a different one.
**Fix:** Reword the comment to "no praise or milestone wording; 'Best' labels are factual".

### IN-07: Test-only issues in the settings and card tests

**File:** `src/ui/stats/settingsCards.test.tsx:19-29`, `src/db/settingsRepo.test.ts:69-72`
**Issue:** (a) The `vi.mock('../../db/statsRepo', ...)` block, including its comment, appears twice
back to back; the second silently replaces the first. (b) `reports failed and logs only the error name when the write fails`
does not mock `console.warn` and asserts only the return value, so the "logs only the error name" half of the title is untested
and the run prints a warning.
**Fix:** Delete one `vi.mock` block. In the second test spy on `console.warn`, silence it, and assert the call contains the
error name (`InvalidStateError` or `DatabaseClosedError`) and nothing else, as `statsSettings.test.ts:94-107` does.

### IN-08: Fragile or redundant waits and patterns in the e2e fixtures and the exercise-page test

**File:** `e2e/stats.spec.ts:303`, `:331`, `:391`; `e2e/phase5-data.ts:108-112`; `src/ui/stats/exerciseHistoryPage.test.tsx:581`
**Issue:** (a) `page.waitForTimeout(400)` before tapping inside a sheet is a fixed sleep. Playwright's actionability checks
already wait for an element to stop moving, so the sleep is redundant, and on a slow runner it is still only a guess. The same
sleep sits in `phase3-data.ts:290` and other specs, so this is a project-wide habit. (b) `startOf` returns `+02:00` for
`date <= '2026-10-25'`, but the clocks went back at 03:00 that day, so 18:00 on 25 Oct is `+01:00`. No fixture session falls on
that date, so nothing fails today; it will if one is added. (c) The no-record-wording check
`/record|best|pr\b|new/i` would fail on any date text containing "Apr" (the `pr\b` match), and passes now only because the
fixture dates are in Nov and Dec.
**Fix:** (a) Drop the sleeps, or wait on the sheet's open state. (b) Use `date < '2026-10-25'`. (c) Anchor the words:
`/\b(record|pr|new)\b/i`.

### IN-09: Same regex written twice in `backButton.ts`

**File:** `src/platform/backButton.ts:43` and `:66`
**Issue:** `/^\/history\/[^/]+$/` is written inline in `backFallback` and again in `dispatchBack`. If the history route shape changes, one can be missed and the recap-to-Train rule would diverge from the History fallback.
**Fix:** Hoist `const HISTORY_DETAIL = /^\/history\/[^/]+$/;` and use it in both places.

---

_Reviewed: 2026-12-09_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
