# Phase 05 — UI Review

**Audited:** 2026-12-09
**Baseline:** 05-UI-SPEC.md (approved 2026-12-05), with 05-CONTEXT.md decisions
**Screenshots:** not captured (no dev server answered on localhost:3000, 5173 or 8080; code-only audit)
**Interaction captures:** off (`workflow.ui_interaction_capture` is false). Interaction findings are code-derived.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | Stats and exercise-page copy follows the contract; no banned terms or exclamation marks; plural defects from the code review are fixed. Contract strings not checked in a rendered page. |
| 2. Visuals | 3/4 | Clear focal headline and single current-week accent bar; charts carry role=img names and hidden tables. Visual hierarchy and the 360px layout are not confirmed by render. |
| 3. Color | 4/4 | Accent confined to the contract's reserved items (current-week bar, trained calendar cells, focus rings, accent save buttons). No hex literals in the Stats UI. Deltas use `fg` only. |
| 4. Typography | 2/4 | `fontSize="14px"` appears at 7 sites (Stats.tsx:53, :61 and five card captions), outside the contract's 13/16/20/34 scale. |
| 5. Spacing | 3/4 | Tap targets match the contract (48px chips, caption buttons and steppers; 56px sheet footer). No arbitrary spacing values found. The contract's 360px overflow backstops (rows 413-416) are unverified. |
| 6. Experience Design | 3/4 | Loading, empty, error, not-found and sheet-error states are all covered. Scroll-restore race (WR-04) and history-Back heuristic (WR-01) are fixed. Sheet and focus behaviour rests on tests and the user's manual pass, not a rendered audit. |

**Overall: 18/24**

No pillar scored 1. No defect was found that breaks a user task, so there are no BLOCKER findings. All WARNING findings are listed below.

---

## Top 3 Priority Fixes

1. **Off-scale 14px caption text** — Seven Stats captions use a fifth font size, which breaks the contract's "no new size" rule and makes the caption line-height and weight differ from the 13px label role — **Fix:** change `fontSize="14px"` to `fontSize="13px"` (Label role, `fg.muted`) at `src/ui/stats/AvgRirCard.tsx:31`, `src/ui/stats/MuscleGroupCard.tsx:83`, `src/ui/stats/E1rmCard.tsx:129`, `src/ui/stats/WeeklyVolumeCard.tsx:124`, `src/ui/stats/ExerciseTrendCard.tsx:26`, and `src/ui/screens/Stats.tsx:53` and `:61`. The empty and error lines at Stats.tsx:53 and :61 are body text, so use `fontSize="16px"` there instead.

2. **Contract's 360px overflow checks never run** — Contract rows 413-416 (E1rmRow with `best: BW+12.5 × 10 · RIR 0.5` and `107.3`, the muscle Volume value block `12,345` with `−12%`, the calendar today outline, and long RIR chart names) are marked "backstop: verify" and have no test or capture. A code-only audit cannot confirm them — **Fix:** run the dev server and capture 360px and 1440px screenshots (the screenshot gate is in place under `.planning/ui-reviews/`), or add a browser-mode test at 360px that asserts no horizontal overflow on `E1rmRow`, the muscle value block and `TrainingCalendar`.

3. **Duplicated RIR axis ceiling** — `AXIS_TOP_TENTHS` in `src/ui/stats/AvgRirCard.tsx:12` and `RIR_TOP_TENTHS` in `src/ui/stats/charts/lineGeometry.ts:89` are the same constant. If one changes, the accessible "Above 3" list and the clipped dots drawn on the chart disagree — **Fix:** export `RIR_TOP_TENTHS` from `lineGeometry.ts` and import it in `AvgRirCard.tsx`. This is the code review's IN-02, not confirmed fixed.

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)

**Evidence for the score:**
- `src/ui/copy/stats.ts` and `src/ui/copy/exerciseHistory.ts` hold the strings. Contract strings match: `No stats yet.` (`src/ui/copy/shell.ts:17`), `Stats could not be calculated. Restart the app to retry.` (`stats.ts:59`), `No sessions in this range.` (`stats.ts:60`), `No sets within 10 effective reps in this range.` (`stats.ts:91`), `This exercise no longer exists.` and `Back to Stats` (`exerciseHistory.ts:39-40`), `Show more sessions` (`history.ts:75`), `Close without saving` (`history.ts:139`).
- Banned-term scan (`streak`, `milestone`, `achievement`, `PR`, `record`, `!`, praise words) across both copy files returned only the header comments. Nothing celebratory.
- Plural defects from code review WR-03 are fixed: `plural(n, 'week')`, `plural(n, 'day')` and `plural(d, 'day')` are used in `stats.ts:78`, `:135`, `:144`, and `exerciseHistory.ts:17` takes its count through the same helper.
- Code review WR-03 also listed `avgRir` and `e1rm` chart names. These are now on the same helper path.

**Gaps that keep this at 3:**
- No rendered check that the strings appear where the contract places them (for example, `Unknown exercise` on a missing row and `Back to Stats` after a not-found navigation).
- `Show all ({n})` and `Show first 5` are built as template strings (`stats.ts:89-90`), so they are not verified against the contract's exact glyphs (`({n})` parentheses) in a rendered page.

### Pillar 2: Visuals (3/4)

**Evidence for the score:**
- Focal point is the weekly headline and current-week bar, as the contract requires. `WeeklyVolumeCard.tsx` and `charts/WeekBars.tsx` carry the headline, readout and chart in the order the contract specifies.
- Accessible names: `role="img"` on `ExerciseSessionCard.tsx:32`, `charts/Sparkline.tsx:28`, `charts/TrainingCalendar.tsx:40`, `charts/WeekBars.tsx:116`, `charts/TrendLine.tsx:99` and `:192`. The week selector is `role="slider"` (`WeekBars.tsx:177`).
- Visually hidden data tables are present for each chart, per contract.
- Icons: no new icon beyond `MinusIcon` and existing glyphs. No trophy, flame or badge imagery.

**Gaps that keep this at 3:**
- No screenshot was taken, so hierarchy, card rhythm and chart legibility are unverified. The phase's manual test (05-MANUAL-TESTS 1.1-2.2) was user-asserted, not observed by this audit.
- The 52-bar weekly chart at 360px is a stated backstop (contract Overflow row), not a verified layout.

### Pillar 3: Color (4/4)

**Evidence for the score:**
- Accent use in the Stats UI is limited to contract items:
  - Item 16, current-week bar: `charts/WeekBars.tsx:31` returns `accent.solid` only for the current index. Other bars use `fg` (selected) or `fg.subtle`.
  - Item 17, trained calendar cells and legend swatch: `charts/TrainingCalendar.tsx:20` and `AttendanceCard.tsx:128`.
  - Item 18, sheet save buttons: `StatsSettingSheets.tsx:250` (`colorPalette="accent"`).
  - Focus rings (item 6): `E1rmCard.tsx:62`, `ExerciseSessionCard.tsx:78`, `charts/WeekBars.tsx:189`.
- No hex literals and no `rgb(` in `src/ui/stats`, `Stats.tsx`, `ExerciseHistory.tsx` or `StatsSettingsSection.tsx`.
- Muscle bars use `bg.muted` track with `fg.muted` fill (`MuscleBarRow.tsx:44-45`), matching the contract's neutral rule.
- Deltas: rendered in `fg`, with no sign-based colour.
- Destructive: `danger.fg` is used only for the inline sheet error (`StatsSettingSheets.tsx:237`), as the contract allows.

**Note:** Colour is tokenised everywhere, so a theme change cannot silently break the 60/30/10 split. The 60/30/10 proportion is not measured by pixel count, because no screenshot exists.

### Pillar 4: Typography (2/4)

**Evidence for the score:**
- Contract declares four sizes: 13px label, 16px body, 20px heading, 34px display. The Stats UI also uses `fontSize="14px"` at 7 sites:
  - `src/ui/stats/AvgRirCard.tsx:31`
  - `src/ui/stats/MuscleGroupCard.tsx:83`
  - `src/ui/stats/E1rmCard.tsx:129`
  - `src/ui/stats/WeeklyVolumeCard.tsx:124`
  - `src/ui/stats/ExerciseTrendCard.tsx:26`
  - `src/ui/screens/Stats.tsx:53` (error line)
  - `src/ui/screens/Stats.tsx:61` (empty line)
- Contract: "Same 4 sizes and 2 weights ... No new size or weight on any Phase 5 surface." The 14px use is a fifth size on visible text, which breaks that rule.
- Counts from grep: `fontSize="13px"` 33 times, `16px` 30 times, `20px` 4 times, `34px` 4 times. Those four match the contract scale.
- Weights: `fontWeight="semibold"` (600) and `fontWeight="normal"` (400) only, as the contract requires.
- Space Grotesk is used for measured values via `fontFamily="heading"` (`MuscleBarRow.tsx:27`), per contract.

**Severity:** WARNING. The 14px sites are secondary captions, so reading is not broken. Fix recommended: see Top 3 Fix 1.

### Pillar 5: Spacing (3/4)

**Evidence for the score:**
- Tap targets match contract: `h="12"` (48px) on `RangeChips.tsx:38`, `MuscleGroupCard.tsx:113` and `:139`, `AttendanceCard.tsx:136`, `minH="12"` on the session header (`ExerciseSessionCard.tsx:76`) and the exercise page back row (`ExerciseHistory.tsx:98`). Sheet footer `h="14"` (56px) on `StatsSettingSheets.tsx:244`.
- Chart geometry declared in the contract is used: `TrainingCalendar.tsx:78` cell `h="20px"`, `WeekBars.tsx:109` and `:114` `h="120px"`.
- No arbitrary-value spacing (`[…px]` or `[…rem]`) found in the Stats UI.

**Gaps that keep this at 3:**
- Contract backstops (rows 413-416) are unverified. These are the places most likely to overflow at 360px: the e1RM name column (136px), the muscle Volume value block, the calendar today outline, and the long RIR chart name. No test or capture covers them.
- The contract's own checker flagged chart mark geometry off the 4px grid (D5, non-blocking). That is accepted in the contract and not counted against the score.

### Pillar 6: Experience Design (3/4)

**Evidence for the score:**
- State coverage in `src/ui/screens/Stats.tsx`:
  - Loading renders nothing until the first result (no spinner, no flash of `No stats yet.`).
  - Error replaces the cards and keeps the range chips (`Stats.tsx:48-55`).
  - Empty with no finished session shows one line and no chips (`Stats.tsx:58-63`).
- Scroll restore race (code review WR-04) is fixed: restore is gated on `bodyReady` (`Stats.tsx:84-92`).
- Back navigation (code review WR-01) is fixed: `src/ui/screens/ExerciseHistory.tsx` no longer uses the `window.history.length` heuristic.
- Sheets: `Close without saving` closes without writing. Errors render inline with `role="alert"` (`StatsSettingSheets.tsx:237`). `aria-live` present on the value region.
- Exercise page: not-found and error branches are in the contract copy.
- UAT (05-UAT.md): 8 of 8 items marked pass, but the file records them as "user-asserted (not individually observed)". They do not count as verified evidence in this audit.

**Gaps that keep this at 3:**
- Code review IN-01 (`trainedDays` computed but unused) and IN-04 (`clampWhole` passes NaN) are not verified as fixed in this pass. IN-02 (duplicate RIR axis constant) is also unverified (Top 3 Fix 3).
- No interaction capture, so sheet open/close, scrubbing and focus order are code-derived only.
- Registry audit: not applicable (no shadcn, `components.json` absent, UI-SPEC declares no third-party registry).

---

## Code review carry-over status

| Code review ID | Status in this audit |
|----------------|----------------------|
| WR-01 history Back heuristic | Fixed (verified) |
| WR-02 `weekBars` case collision | Fixed (verified: renamed to `weekBarsLayout.ts`, extensionless import) |
| WR-03 singular forms | Fixed (verified in `stats.ts` and `exerciseHistory.ts`) |
| WR-04 scroll restore race | Fixed (verified) |
| IN-01 unused `trainedDays` | Not verified |
| IN-02 duplicate RIR constant | Not verified, still duplicated (Top 3 Fix 3) |
| IN-03 avgRir empty copy | Fixed (verified: `AvgRirCard` uses its own `copy.empty`) |
| IN-04 NaN in `clampWhole` | Not verified (code not re-read in this pass) |

---

## Files Audited

- `.planning/phases/05-stats-attendance/05-UI-SPEC.md`
- `.planning/phases/05-stats-attendance/05-CONTEXT.md`
- `.planning/phases/05-stats-attendance/05-REVIEW.md`
- `.planning/phases/05-stats-attendance/05-REVIEW-FIX.md`
- `.planning/phases/05-stats-attendance/05-UAT.md`
- `src/ui/screens/Stats.tsx`
- `src/ui/screens/ExerciseHistory.tsx`
- `src/ui/stats/*.tsx` (AttendanceCard, AvgRirCard, BestSetsCard, E1rmCard, ExerciseSessionCard, ExerciseTrendCard, MuscleBarRow, MuscleGroupCard, RangeChips, StatCard, StatsSettingSheets, WeeklyVolumeCard)
- `src/ui/stats/charts/*.tsx` (Sparkline, TrainingCalendar, TrendLine, WeekBars), `lineGeometry.ts`, `weekBarsLayout.ts`
- `src/ui/settings/StatsSettingsSection.tsx`
- `src/ui/copy/stats.ts`, `src/ui/copy/exerciseHistory.ts`, `src/ui/copy/shell.ts`, `src/ui/copy/history.ts`
- Grep audits: hex literals, `fontSize`/`fontWeight`, accent usage, `role` attributes, `h`/`minH` tap sizing, banned copy terms
