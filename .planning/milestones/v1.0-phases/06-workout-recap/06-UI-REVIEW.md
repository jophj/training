# Phase 06 — UI Review

**Audited:** 2026-12-09
**Baseline:** 06-UI-SPEC.md (approved 2026-12-09) plus Phase 4/5 contracts
**Screenshots:** captured (partial scope): History variant recap at 360x780 from the dev server at http://127.0.0.1:5180/training/. Desktop (1440) not captured. Just-finished variant (footer Done) and edit mode not captured.
**Interaction captures:** off (workflow.ui_interaction_capture is false). Edit mode, the just-finished footer, hover/focus and the Exercise history round trip are code-derived only.

Screenshots are in `/Users/jop/Documents/Projects/jophj/training/.planning/ui-reviews/06-20261209-185319/` (`recap-360.png`, `history-360.png`, `recap-360-full.png`). The full-page capture only shows the first viewport because the recap scrolls inside `main`.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | Strings match the contract and pass the tone rules, but the comparison link's accessible name replaces the visible deltas (contract said the visible line is the description) |
| 2. Visuals | 3/4 | Comparison date breaks across lines in the 360px capture (`vs Pull · Wed 2` / `Dec`) |
| 3. Color | 4/4 | Accent is used only on the just-finished footer Done; every delta and record tag is `fg` / `fg.muted` as specified |
| 4. Typography | 3/4 | Only 13/16/20 sizes and 400/600 weights are used, but tokens are mixed (raw `"13px"`, `fontWeight="normal"` vs `"400"`, `"semibold"`), and the inline error uses 16px where the contract says 13px Label |
| 5. Spacing | 4/4 | All spacing keys are on the 4px scale (`1`, `2`, `4`, `px="2"`, `minH="24px"` declared exception). No arbitrary values. The 360px capture shows even 16px card padding and 16px block gaps |
| 6. Experience Design | 3/4 | Loading, empty, error, first-session and no-baseline states are all handled. Deductions: deltas missing from the link's accessible name (WR-01, open), the error copy is not in the contract's Label style, and edit mode and the footer were not verified at runtime |

**Overall: 20/24**

---

## Top 3 Priority Fixes

1. **Comparison link hides its deltas from assistive tech** — TalkBack reads only `Open Pull session of Wed 2 Dec`, so the `+157 kg · 0 sets · +1 min` figures are never announced, unlike every other figure on the screen. The contract says the visible line is the description — Fix: remove `aria-label` from `ComparisonLink` in `src/ui/history/RecapComparisonLine.tsx:36`, and give the link the visible text as its name with `aria-describedby` pointing at a visually hidden `Open the {label} session of {date}` hint (or use a `VisuallyHidden` suffix inside the link).

2. **Comparison date wraps mid-date on a 360px screen** — the capture shows `+157 kg · 0 sets · +1 min vs Pull · Wed 2` with `Dec` on the next line. Reads as two unrelated tokens and breaks the contract rule that a date stays readable as one unit — Fix: join the date parts with non-breaking spaces in `formatSessionDate` for this line only (for example `Wed 2 Dec` inside `recapCopy.comparison.vs`), so the wrap happens before `vs`, not inside the date.

3. **Inline error and type tokens drift from the contract** — `src/ui/screens/SessionDetail.tsx:80` renders `Recap could not be loaded...` at `fontSize="16px"` as body text, while the contract puts inline errors in the 13px Label role. Across the recap, sizes are raw strings (`fontSize="13px"`, 16 uses, 20 uses) and weights mix `"400"`, `"normal"`, `"600"`, `"semibold"` for the same roles — Fix: use the Label role (`fontSize="13px"`, weight 400) for the error text and use one weight spelling (`"400"` / `"600"`) across `src/ui/history/Recap*.tsx` and `RecordTag.tsx`.

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)

Passes:
- Strings live in `src/ui/copy/recap.ts` and match the contract: `Done`, `Done editing`, `Edit session`, `Editing session.`, `Session recap.`, `First {label} session`, `Average RIR` with `was 1.8`, `Hard sets by muscle group`, `RIR ≤ 3`, `kg volume`, `kg top-set e1RM`, `First time`, `Best e1RM`, `Heaviest set`.
- The grep for exclamation marks, praise, `PR`, `New`, streak and badge terms in the recap copy and components finds nothing. The only hits are comments.
- Delta copy uses U+2212 minus and whole-kg, minute and set plurals as specified (`recap.ts` `formatSignedKg`, `formatSignedCount`).

Findings:
- **WARNING** `src/ui/history/RecapComparisonLine.tsx:36`: `aria-label={recapCopy.comparison.linkLabel(label, date)}` replaces the link's text. The 06-UI-SPEC copy table says the visible line is the link's description. Result: the three deltas are not in the accessible name. This is the same finding as code review WR-01 (still `open` in `06-REVIEW-DISPOSITION.md`).
- **INFO**: `recapCopy.error` reads well and matches the contract text exactly, but it is placed in `role="alert"` body text, which is the only copy not in its contract style (see Typography).

### Pillar 2: Visuals (3/4)

Passes:
- Clear focal point in the captured History recap: the three `SessionStats` figures (`6,363` / `13` / `35`) at Heading 20 sit at the top of the summary card, with the comparison line below, as specified.
- Record tag `Heaviest set` renders as a neutral outlined chip on its own line under set 1, not coloured and not filled.
- Muscle card bars (Back 5 full, Shoulders 2, Biceps 3) are scaled to the largest group and read as data, not decoration.
- Back arrow and `Session menu` are 48px icon buttons with clear hierarchy in the header.

Findings:
- **WARNING** Comparison line date split (see Top Fix 2). Screenshot `recap-360.png`: `… vs Pull · Wed 2` / `Dec`. The contract allows the `vs` part to wrap, not the date.
- **INFO** The edit-mode header (Done + menu + title ellipsis at 360px) and the just-finished footer were not captured, so the contract's 360px backstop for the edit-mode header is unverified visually (only the e2e backstop covers it).

### Pillar 3: Color (4/4)

Evidence from source, `src/ui/history/Recap*.tsx`, `RecordTag.tsx`, `SessionDetail.tsx`:
- `colorPalette="accent"` appears once (`RecapDoneFooter.tsx`, solid, 56px). That is accent item 19 and nothing else in the recap.
- `colorPalette="gray"` appears twice (header edit-mode Done and one other gray control), matching the contract.
- Delta color is `fg` (`RecapComparisonLine.tsx` `Delta` component, `RecapExerciseCard` figure deltas), never by sign.
- `color="danger.fg"` appears once, for the `Delete session` menu item only, as in Phase 4.
- No raw hex or `rgb(` values in any recap file.
- Muscle bar track `bg.muted`, fill `fg.muted`, as specified. Screenshot confirms: the bars are grey on near-black, no hue.

No finding. The 60/30/10 split holds: `bg` / `bg.panel` dominate, accent is confined to one footer button.

### Pillar 4: Typography (3/4)

Measured:
- Sizes in recap files: `13px` (16 uses), `16px` (17 uses), `20px` (4 uses). Only three of the four sizes used, as contracted. Display 34 not used.
- Weights: `400` (1), `normal` (1), `600` (1), `semibold` (19). Only 400 and 600 render, so the rendered scale complies.

Findings:
- **WARNING** `src/ui/screens/SessionDetail.tsx:80`: the recap error uses `fontSize="16px"` (Body). The contract's Typography table puts inline errors in the 13px Label role.
- **WARNING** Token drift: the same role is written two ways (`fontWeight="normal"` in `RecapComparisonLine.tsx` vs `fontWeight="400"` in `RecordTag.tsx`; `semibold` in most files vs `"600"` in others). Visually identical, but it makes a future size or weight change easy to miss. Raw px strings instead of a shared text-style token also mean the 13px Label role is repeated 16 times.
- **INFO** Space Grotesk on measured values is set in source (`fontFamily="heading"` on figures, per contract). Not verified by eye in the capture: the screenshot does not confirm the typeface, so treat this as code-derived.

### Pillar 5: Spacing (4/4)

Evidence from source (spacing props in the recap files): `gap` 0 / 1 / 2 / 4, `p` / `px` / `py` / `pt` / `pb` 0 / 1 / 2 / 4, `columnGap="2"`, `minH="24px"` (record tag, declared in the contract as the one exception) and `minH` 40/48 for rows and links as contracted. No arbitrary bracket values (`[12px]`, `[1.5rem]`) in any recap file.

Screenshot check (360px): 16px side padding on the screen (`px="4"`), 16px card padding (`p="4"`), 16px gaps between the summary card, muscle card and Exercises heading, 8px gaps inside cards. No misalignment visible.

No finding. The spacing matches the declared scale.

### Pillar 6: Experience Design (3/4)

State coverage (checked in code and against the contract's Considerations table):
- Loading: renders nothing until the first live-query answer. No spinner and no skeleton, as specified (`SessionDetail.tsx`).
- Error: `RecapFailed` renders the header plus `role="alert"` body, with a working back arrow.
- Empty (no sets): `No sets logged.` path present; summary card still renders.
- First session with label, unlabeled session, first time on an exercise, no baseline: all branches present in `RecapComparisonLine` and `RecapExerciseCard` (`First {label} session`, `First time`).
- Destructive actions: `Delete session` keeps its Phase 4 confirmation. Recap itself is read-only.
- Android Back matrix and focus handling after mode switch: implemented (`useBackClose`, `focusedMode` ref, `requestAnimationFrame` focus move).
- Done footer is only in the just-finished variant, with the single accent control.

Findings:
- **WARNING** Link accessible name hides deltas (WR-01, see Pillar 1). This is the main deduction: a screen-reader user cannot hear the comparison result, which is the core value of the recap.
- **WARNING** Error copy styling does not match the contract (see Pillar 4). Minor, but it is the one state the user has to read to recover.
- **INFO** The phone checklist (`06-MANUAL-TESTS.md`) and the human UAT (`06-UAT.md`, 5/5 pass) cover hardware Back, reload, TalkBack, 360 dp largest font and tone. Those results are accepted as evidence for those items. They do not cover the deltas-in-name issue, because the UAT recorded it as an expected limitation (WR-01 note).
- **INFO** Code review WR-02 (best-e1RM tag ignores earlier sessions with a non-calendar `localDate`) is a data-correctness finding, not a visual one. It is outside this audit's scope and is listed here so it is not lost.
- No registry (shadcn) in use, so no registry safety audit.

---

## Contract Deviations (summary)

| # | Contract item | Implemented | Severity |
|---|---------------|-------------|----------|
| 1 | Comparison line: visible line is the link's description | `aria-label` replaces the visible deltas (`RecapComparisonLine.tsx:36`) | WARNING |
| 2 | Date stays whole; only `vs` wraps | `Wed 2` / `Dec` split observed at 360px | WARNING |
| 3 | Inline errors in 13px Label | Error at 16px Body (`SessionDetail.tsx:80`) | WARNING |
| 4 | One weight and size vocabulary (400/600, 13/16/20) | Rendered values comply; source spelling mixed | INFO |
| 5 | 360px backstop: edit-mode header with 40-char label | Not captured; covered only by the e2e backstop | INFO (unverified) |

No BLOCKER findings. No pillar scored 1, and no defect breaks a user task.

---

## Files Audited

- `/Users/jop/Documents/Projects/jophj/training/.planning/phases/06-workout-recap/06-UI-SPEC.md`
- `/Users/jop/Documents/Projects/jophj/training/.planning/phases/06-workout-recap/06-CONTEXT.md`
- `/Users/jop/Documents/Projects/jophj/training/.planning/phases/06-workout-recap/06-REVIEW.md`
- `/Users/jop/Documents/Projects/jophj/training/.planning/phases/06-workout-recap/06-REVIEW-DISPOSITION.md`
- `/Users/jop/Documents/Projects/jophj/training/.planning/phases/06-workout-recap/06-UAT.md`
- `/Users/jop/Documents/Projects/jophj/training/.planning/phases/06-workout-recap/06-0[1-9]-SUMMARY.md`
- `/Users/jop/Documents/Projects/jophj/training/src/ui/history/Recap.tsx`
- `/Users/jop/Documents/Projects/jophj/training/src/ui/history/RecapComparisonLine.tsx`
- `/Users/jop/Documents/Projects/jophj/training/src/ui/history/RecapDoneFooter.tsx`
- `/Users/jop/Documents/Projects/jophj/training/src/ui/history/RecapExerciseCard.tsx`
- `/Users/jop/Documents/Projects/jophj/training/src/ui/history/RecapMuscleCard.tsx`
- `/Users/jop/Documents/Projects/jophj/training/src/ui/history/RecapSetRow.tsx`
- `/Users/jop/Documents/Projects/jophj/training/src/ui/history/RecapSummary.tsx`
- `/Users/jop/Documents/Projects/jophj/training/src/ui/history/RecordTag.tsx`
- `/Users/jop/Documents/Projects/jophj/training/src/ui/copy/recap.ts`
- `/Users/jop/Documents/Projects/jophj/training/src/ui/screens/SessionDetail.tsx`
- `/Users/jop/Documents/Projects/jophj/training/src/ui/stats/MuscleBarRow.tsx`
- Screenshots: `/Users/jop/Documents/Projects/jophj/training/.planning/ui-reviews/06-20261209-185319/recap-360.png`, `recap-360-full.png`, `history-360.png`
