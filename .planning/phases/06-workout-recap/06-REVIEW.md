---
phase: 06-workout-recap
reviewed: 2026-12-09T00:00:00Z
depth: standard
files_reviewed: 54
files_reviewed_list:
  - e2e/exercise-history.spec.ts
  - e2e/history.spec.ts
  - e2e/phase4-data.ts
  - e2e/phase5-data.ts
  - e2e/recap.spec.ts
  - e2e/session.spec.ts
  - e2e/stats.spec.ts
  - e2e/workouts.spec.ts
  - src/db/comparisonRepo.test.ts
  - src/db/comparisonRepo.ts
  - src/db/recapRepo.test.ts
  - src/db/recapRepo.ts
  - src/domain/recap/exerciseAsOf.test.ts
  - src/domain/recap/exerciseAsOf.ts
  - src/domain/recap/muscleSession.test.ts
  - src/domain/recap/muscleSession.ts
  - src/domain/recap/order.test.ts
  - src/domain/recap/order.ts
  - src/domain/recap/sessionRecap.test.ts
  - src/domain/recap/sessionRecap.ts
  - src/domain/stats/avgRir.test.ts
  - src/domain/stats/avgRir.ts
  - src/platform/backButton.test.ts
  - src/platform/backButton.ts
  - src/platform/inAppHistory.test.ts
  - src/platform/inAppHistory.ts
  - src/ui/App.tsx
  - src/ui/copy/history.ts
  - src/ui/copy/recap.test.ts
  - src/ui/copy/recap.ts
  - src/ui/history/exerciseHistoryEntry.test.tsx
  - src/ui/history/Recap.tsx
  - src/ui/history/RecapComparisonLine.tsx
  - src/ui/history/RecapDoneFooter.tsx
  - src/ui/history/recapExercise.test.tsx
  - src/ui/history/RecapExerciseCard.tsx
  - src/ui/history/recapFinish.test.tsx
  - src/ui/history/recapMuscle.test.tsx
  - src/ui/history/RecapMuscleCard.tsx
  - src/ui/history/recapScreen.test.tsx
  - src/ui/history/RecapSetRow.tsx
  - src/ui/history/recapSummary.test.tsx
  - src/ui/history/RecapSummary.tsx
  - src/ui/history/RecordTag.tsx
  - src/ui/history/sessionDetail.test.tsx
  - src/ui/history/sessionStructure.test.tsx
  - src/ui/screens/SessionDetail.tsx
  - src/ui/session/finishSheet.test.tsx
  - src/ui/session/lifecycleFlow.test.tsx
  - src/ui/session/resumeFlow.test.tsx
  - src/ui/session/SessionHeader.tsx
  - src/ui/session/StaleSessionDialog.tsx
  - src/ui/stats/MuscleBarRow.tsx
  - src/ui/stats/MuscleGroupCard.tsx
findings:
  critical: 0
  warning: 2
  info: 4
  total: 6
  necessity: 1
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-09
**Depth:** standard
**Files Reviewed:** 54
**Status:** issues_found

## Summary

Reviewed the recap domain folds (`exerciseAsOf`, `sessionRecap`, `muscleSession`, `order`), the as-of baseline loader, `avgRir`, the Finish-to-recap navigation (`SessionHeader`, `StaleSessionDialog`, `inAppHistory`, `backButton`, `SessionDetail`), the recap UI components and the touched tests and e2e specs. `necessity-review.md` was read; one necessity finding is included.

The core logic holds up under tracing. I checked the following and found no defect:
- The strict-improvement tag rule.
- The ordering consistency between `startedBefore`, `findBaselineBefore` and `exerciseSessions`.
- The BigInt mean-of-means rounding in `avgRir`.
- The single-flight guards on Finish and Discard.
- The `history.state` marker lifecycle (set on replace, dropped on a plain push, restored on Back).
- The e2e fixture arithmetic in `recapNarrowBackup` (11,105 / 12,345 / +1,240, e1RM 87.3 / 179.3).

No Critical issues. The bodyweight-unknown "—" behaviour on the exercise card was not raised, as instructed; it is consistent across value, delta and accessible name and is not a bug.

## Warnings

### WR-01: Comparison link's `aria-label` hides the deltas from assistive technology

**File:** `src/ui/history/RecapComparisonLine.tsx:34-36`
**Issue:** The link sets `aria-label={recapCopy.comparison.linkLabel(label, date)}` ("Open the Push session of Tue 1 Dec"). An `aria-label` on an anchor replaces its content as the accessible name, so a screen-reader user never hears the actual comparison (`+430 kg · +2 sets · −3 min`). The visible text is not exposed anywhere else, because the summary card renders it only inside this link. 06-UI-SPEC line 163 says "the visible line is its description", but no `aria-describedby` is wired up. The set rows, figure cells and average-RIR row all expose their values in their group names, so this is the one summary figure with no accessible value.
**Fix:** Give the visible `Text` an id (via `useId`) and add `aria-describedby={id}` on the link, keeping the `aria-label` as the name. Alternatively, fold the deltas into the label string.
```tsx
const lineId = useId();
<ComparisonLink aria-label={...} aria-describedby={lineId} ...>
  <Text id={lineId} ...>
```

### WR-02: Best-e1RM tag ignores earlier sessions whose `localDate` is not a real calendar date

**File:** `src/domain/recap/exerciseAsOf.ts:119-123` (cause: `src/domain/stats/e1rmSeries.ts:49`)
**Issue:** `earlierE1rm` comes from `exerciseTrend(earlierViews).best`, which goes through `e1rmSeries`. That function drops every session where `isValidYmd(session.localDate)` is false. Backup import only validates `localDate` with `/^\d{4}-\d{2}-\d{2}$/` (`src/domain/backup/format.ts:14`), so `2026-13-45` is accepted. `exerciseBests` (the "heaviest" tag) and the baseline selection (`startedBefore`) do not filter on date validity. For an exercise with such an earlier session:
- A later set can be tagged "Best e1RM" even though an earlier (undated) session had a higher e1RM.
- If every earlier session has a bad date, `earlierE1rm` is undefined and no e1RM tag is ever given, while the "heaviest" tag still works.

The two record tags then disagree about which sessions count as "earlier". It only affects imported data with impossible dates, but the tag is documented as "strictly beats the earlier best".
**Fix:** Compute the earlier e1RM best directly over `earlierViews`, without the calendar-date filter. The tag only needs a maximum, not a time axis.
```ts
let earlierE1rm: number | undefined;
for (const view of earlierViews) {
  const t = sessionTopSet(view.sets, (s) =>
    effectiveLoadCentikg(loadType, s.weightCentikg, view.bodyweightCentikg))?.tenths;
  if (t !== undefined && (earlierE1rm === undefined || t > earlierE1rm)) earlierE1rm = t;
}
```

## Info

### IN-01: Generality without instantiation: null branches in the comparison-line copy can never run

**File:** `src/ui/copy/recap.ts:23-27, 41-48`
**Category:** necessity
**Issue:** `recapCopy.comparison.volume`, `.sets` and `.minutes` and `formatSignedCount` accept `number | null` and render "—" for null. The only caller (`RecapComparisonLine.tsx:48-52`) passes `volumeDiffKg`, `setsDiff` and `minutesDiff`, which are typed `number` in `RecapComparison` (`sessionRecap.ts:36-38`) and are always computed from integers (`sessionRecap.ts:93-95`). Nothing in the repo produces a null delta for the summary line. (The exercise card's use of `formatSignedKg(null)` is real and not part of this finding.) This rests on the UI-SPEC sentence about uncomputable deltas, so whether the requirement is phantom is a judgment call, hence Info.
**Fix:** Narrow the parameters to `number` and drop the null branches, or keep them deliberately and note in the comment that the spec reserves them.

### IN-02: Session ordering comparator is written four times, against the "one ordering" claim

**File:** `src/domain/recap/order.ts:3-14`, `src/db/comparisonRepo.ts:16-18`, `src/db/exerciseRepo.ts:8`, `src/domain/stats/exerciseHistory.ts:22-25`
**Issue:** The `startedBefore` doc says it is "the one ordering for every as-of rule of the recap". `findBaseline` still uses its own `newerThan`, `exerciseRepo` has a second `newerThan`, and `exerciseHistory.newerFirst` is a third. All four currently agree (`startedAt`, then `id`), but the invariant is held by convention and a future edit to one will silently desync the live card, the recap baseline and the exercise history.
**Fix:** Express `newerThan(a, b)` as `startedBefore(b, a)` and reuse it in `exerciseRepo` and `exerciseHistory`, or soften the doc comment.

### IN-03: `loadSessionRecap` comment contradicts what it calls

**File:** `src/db/recapRepo.ts:20-25`
**Issue:** The doc says the reads "run outside an explicit Dexie transaction" because an explicit read transaction "fails with PrematureCommitError when the query re-runs". It then calls `loadExerciseHistory` per exercise, and that function opens an explicit `database.transaction('r', ...)` (`src/db/exerciseHistoryRepo.ts:23-26`). The e2e edit-then-recap flow shows it works, so this is a misleading comment, not a runtime fault. It would mislead anyone who later relies on the stated rule.
**Fix:** Reword to say that each exercise's read is its own short transaction containing only Dexie awaits, and that the loader as a whole is not atomic.

### IN-04: Fixed sleep in the new recap e2e

**File:** `e2e/recap.spec.ts:102`
**Issue:** `page.waitForTimeout(400)` waits for the Edit-set sheet to settle. It is copied from the existing specs, but the very next line is `expect.poll(...).toBe(80)`, which already waits. The fixed sleep adds time and can still be too short on a slow CI runner.
**Fix:** Drop the sleep and rely on the `expect.poll` and the sheet-visible assertion, or reuse the `sheetAtRest` helper that `history.spec.ts` uses.

---

_Reviewed: 2026-12-09_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
