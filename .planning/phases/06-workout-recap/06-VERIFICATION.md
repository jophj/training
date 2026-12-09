---
phase: 06-workout-recap
verified: 2026-12-09T18:10:00Z
status: human_needed
score: 10/10 must-haves verified
covered_files:
  - ".planning/phases/06-workout-recap/06-01-PLAN.md"
  - ".planning/phases/06-workout-recap/06-01-SUMMARY.md"
  - ".planning/phases/06-workout-recap/06-02-PLAN.md"
  - ".planning/phases/06-workout-recap/06-02-SUMMARY.md"
  - ".planning/phases/06-workout-recap/06-03-PLAN.md"
  - ".planning/phases/06-workout-recap/06-03-SUMMARY.md"
  - ".planning/phases/06-workout-recap/06-04-PLAN.md"
  - ".planning/phases/06-workout-recap/06-04-SUMMARY.md"
  - ".planning/phases/06-workout-recap/06-05-PLAN.md"
  - ".planning/phases/06-workout-recap/06-05-SUMMARY.md"
  - ".planning/phases/06-workout-recap/06-06-PLAN.md"
  - ".planning/phases/06-workout-recap/06-06-SUMMARY.md"
  - ".planning/phases/06-workout-recap/06-07-PLAN.md"
  - ".planning/phases/06-workout-recap/06-07-SUMMARY.md"
  - ".planning/phases/06-workout-recap/06-08-PLAN.md"
  - ".planning/phases/06-workout-recap/06-08-SUMMARY.md"
  - ".planning/phases/06-workout-recap/06-09-PLAN.md"
  - ".planning/phases/06-workout-recap/06-09-SUMMARY.md"
  - "e2e/recap.spec.ts"
  - "src/db/comparisonRepo.ts"
  - "src/db/recapRepo.ts"
  - "src/domain/recap/exerciseAsOf.ts"
  - "src/domain/recap/muscleSession.ts"
  - "src/domain/recap/order.ts"
  - "src/domain/recap/sessionRecap.ts"
  - "src/platform/backButton.ts"
  - "src/platform/inAppHistory.ts"
  - "src/ui/copy/recap.ts"
  - "src/ui/history/Recap.tsx"
  - "src/ui/history/RecapComparisonLine.tsx"
  - "src/ui/history/RecapDoneFooter.tsx"
  - "src/ui/history/RecapExerciseCard.tsx"
  - "src/ui/history/RecapMuscleCard.tsx"
  - "src/ui/history/RecapSetRow.tsx"
  - "src/ui/history/RecapSummary.tsx"
  - "src/ui/history/RecordTag.tsx"
  - "src/ui/screens/SessionDetail.tsx"
  - "src/ui/session/SessionHeader.tsx"
  - "src/ui/session/StaleSessionDialog.tsx"
covered_digest: "v4:sha256:66a2ea171ef21c3d08d4b47c40af2d82e83cc8c1e3ffa0f5a02ea62449f236f0"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Hardware Back on the just-finished recap (06-MANUAL-TESTS 1.1 to 1.4)"
    expected: "Back on the just-finished recap opens Train (never History or /session); Back on a History recap returns to History; in edit mode Back leaves edit mode first, then follows the variant; with the Edit-set sheet, Session menu or an exercise card menu open, Back closes only that."
    why_human: "The hardware Back button and the Capacitor backButton listener cannot be driven in a browser or jsdom. Unit tests cover dispatchBack and the listener with a mocked App plugin only."
  - test: "Reload or cold start of the just-finished recap (06-MANUAL-TESTS 2.1)"
    expected: "Either the recap still shows with Done (history.state survived) or it opens as the History variant without Done. No spinner, blank screen or 'This session no longer exists.'"
    why_human: "Whether Android WebView preserves history.state across a process restart is device behaviour."
  - test: "TalkBack names (06-MANUAL-TESTS 3.1)"
    expected: "Comparison link, set rows (with record tag), figure cells, muscle rows, exercise link and Done are announced with their values. Note WR-01 below: the comparison link may read only 'Open the {label} session of {date}' without the deltas."
    why_human: "Assistive-technology output cannot be checked in this environment."
  - test: "Largest system font at 360 dp (06-MANUAL-TESTS 4.1)"
    expected: "Comparison line wraps with each delta whole, record tags wrap inside the card, five-digit figures fit, edit-mode header keeps Done and menu buttons on one line, nothing scrolls sideways."
    why_human: "Real font scaling on the device; the 360 px Playwright backstops use a browser viewport only."
  - test: "Tone of the recap (06-MANUAL-TESTS 5.1)"
    expected: "Plain figures, uncoloured deltas, neutral outlined record tags, no praise. Decision: are the tags neutral enough."
    why_human: "Subjective tone judgement; the copy guard only catches banned terms, exclamation marks and emoji."
---

# Phase 6: Workout Recap Verification Report

**Phase Goal:** When the user finishes a workout they see a recap of that session, and opening a past session from History shows the same recap
**Verified:** 2026-12-09T18:10:00Z
**Status:** human_needed
**Re-verification:** No, initial verification

## Goal Achievement

The goal is achieved in the code. Finish, the stale-session "Finish at last set" and the History/Train-card entry points all land on one route (`#/history/:sessionId`), one screen (`SessionDetail`), one loader (`loadSessionRecap`) and one component (`Recap`). Nothing in the SUMMARYs was taken on trust; each truth below was traced in source and the full unit suite was re-run.

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC-1: Finishing a workout opens a recap of that session instead of dropping back to Start | VERIFIED | `SessionHeader.tsx:85-89` calls `openFinishedRecap(view.session.id, navigate)` on `outcome.kind === 'finished'` before clearing the rest timer; `inAppHistory.ts:openFinishedRecap` does `navigate('/history/{id}', { replace: true, state: { trainingRecapFrom: 'finish' } })`. `trackedNavigate` (`useTrackedHashLocation.ts`) forwards `state` to wouter's hash navigate. `recapFinish.test.tsx` "opens the recap of the finished session without a Train flash, and Done lands on Train" passes. e2e `recap.spec.ts:55` covers the same flow in a browser (not re-run by me, see Spot-Checks). |
| 2 | SC-1 (stale-session variant): "Finish at last set" opens the same just-finished recap | VERIFIED | `StaleSessionDialog.tsx:66-71` uses the same `openFinishedRecap` helper; Resume, Discard and failed finish untouched. Covered by `resumeFlow.test.tsx` / `lifecycleFlow.test.tsx` (in the 135 passing files). |
| 3 | SC-2: Selecting a session in History shows the same recap component, built from the same data | VERIFIED | `HistoryList.tsx:26` and `LastSessionCard.tsx:46` link to `/history/{id}`; `App.tsx:69` routes it to `SessionDetail`, which renders `<Recap detail recap />` from the single `useLiveQuery(loadSessionRecap)`. The only difference between the two variants is the `recapAfterFinish()` flag (Done footer, Back target). `recapScreen.test.tsx` and `recapFinish.test.tsx:308` (History variant has no footer) pass. |
| 4 | SC-3: The recap is neutral and technical (no motivational copy) | VERIFIED | All strings live in `src/ui/copy/recap.ts` (no `!`, "PR", "New", praise, streak). `copy.test.ts` globs `./*.ts` in `src/ui/copy`, so `recap.ts` is under the copy guard, and `src/ui/copy` ran green inside `npm test`. `RecordTag.tsx` is muted outlined text, no fill/colour. Deltas use `fg` for every sign. Subjective tone is routed to human check 5.1. |
| 5 | Session comparison is "as of that session" (D-06): newest earlier finished same-label session with a working set; first/none states | VERIFIED | `comparisonRepo.ts:findBaselineBefore` bounds by `[labelKey+startedAt]`, filters `status === 'finished'`, `id !== session.id`, `startedBefore`, and skips warm-up-only sessions via `firstWithWorkingSet`. `sessionRecap.ts:compare` returns `none` for an unlabeled session, `first` without a baseline, deltas from rounded values. Table tests in `sessionRecap.test.ts` and `comparisonRepo.test.ts` pass. |
| 6 | Exercise figures and baselines are as of the session (D-07) and share `exerciseFigures` with the live card/Stats | VERIFIED | `exerciseAsOf.ts` filters history with `startedBefore`, calls `exerciseFigures` for both current and baseline, any label, warm-up-only included. `recapRepo.ts` loads per-exercise history live on each read; nothing is persisted. `exerciseAsOf.test.ts` (389 lines) and `recapExercise.test.tsx` pass. |
| 7 | Record tags (Best e1RM, Heaviest set) are as of the session with the strict-improvement rule (D-08) | VERIFIED | `exerciseAsOf.ts:improves` is strict lexicographic; no earlier best or no earlier session gives no tag; warm-ups excluded via `isCountableSet`; only earlier views are considered. See WR-02 for an import-only edge case. |
| 8 | Hard sets per muscle group: only trained groups, Phase 5 order, `hardSetMaxRirHalves` setting | VERIFIED | `muscleSession.ts:sessionMuscleRows` uses `isHardSet`, `GROUP_ORDER` + `other` last, only groups with a countable set; `RecapMuscleCard` reuses `MuscleBarRow` from Stats. `muscleSession.test.ts`, `recapMuscle.test.tsx` pass. |
| 9 | Done / back arrow / Android Back go to Train from the just-finished recap; History variant returns where it came from; edit mode Back returns to recap first (D-10, D-13, D-14) | VERIFIED (logic); device check pending | `dispatchBack` returns `replace-train` when `recapAfterFinish` and path matches `/history/:id` and no handler is registered; `App.tsx:41-44` passes `recapAfterFinish` into `installBackButton`; `SessionDetail.tsx` wires `useBackClose(editing, leaveEditMode)` before sheets (LIFO), header arrow `editing ? leaveEditMode : justFinished ? toTrain : leave`. `backButton.test.ts` and `recapFinish.test.tsx` cover each branch with a mocked Capacitor App. Hardware behaviour itself is a human item. |
| 10 | Discard / zero-set Finish keep today's behaviour (no recap) and edit mode retains Phase 4 editing, with edits showing in the recap at once (D-10, D-15) | VERIFIED | `SessionHeader.tsx` only routes `finished` to the recap; `discarded`/`failed` branches unchanged. `SessionDetail` keeps the Phase 4 `HistoryExerciseCard`/`EditSetSheet` body behind `editing`; both modes read the one `loadSessionRecap` live query. `recapScreen.test.tsx` "shows an edit made in edit mode in the recap at once" passes; e2e `recap.spec.ts:82` edits a set and checks recap volume 2,480 to 2,500. |

**Score:** 10/10 truths verified (0 present, behavior-unverified). The hardware Back and device rendering items remain for human verification as the config `workflow.human_verify_mode = end-of-phase` requires.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/ui/screens/SessionDetail.tsx` | Recap by default, edit-mode toggle, Done footer | VERIFIED | 469 lines; real logic, wired in `App.tsx:69`, data from `loadSessionRecap` |
| `src/db/recapRepo.ts` | Single loader | VERIFIED | 54 lines; wraps `loadSessionDetail`, `findBaselineBefore`, `loadExerciseHistory`; no writes |
| `src/domain/recap/{sessionRecap,exerciseAsOf,muscleSession,order}.ts` | Pure folds | VERIFIED | Each has a table test file |
| `src/ui/history/Recap*.tsx`, `RecordTag.tsx` | Recap UI | VERIFIED | All imported by `Recap.tsx` / `SessionDetail.tsx`; no stubs |
| `src/platform/inAppHistory.ts`, `backButton.ts` | Just-finished marker and Back matrix | VERIFIED | Wired through `SessionHeader`, `StaleSessionDialog`, `App.tsx`, `SessionDetail` |
| `src/ui/copy/recap.ts` | Copy catalog under copy guard | VERIFIED | Guard globs `./*.ts` |
| `e2e/recap.spec.ts`, `06-MANUAL-TESTS.md` | Browser proof and phone checklist | VERIFIED (exists) | Checklist is `status: pending`, all items unticked |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `SessionHeader.confirmFinish` | `#/history/:id` | `openFinishedRecap` (replace + state marker) | WIRED | Marker travels through `trackedNavigate` into `history.state` |
| `StaleSessionDialog` | `#/history/:id` | `openFinishedRecap` | WIRED | Same helper |
| `HistoryList` row / `LastSessionCard` | `SessionDetail` | `href /history/{id}`, `App.tsx:69` | WIRED | |
| `SessionDetail` | `loadSessionRecap` | `useLiveQuery` | WIRED | Error and loading states handled |
| `App.tsx` | `dispatchBack` | `installBackButton(getPath, replaceTo, recapAfterFinish)` | WIRED | Flag read at press time |
| `RecapExerciseCard` | `#/exercises/:id` | `exerciseHistoryPath` | WIRED | |
| Recap comparison line | baseline recap | `href /history/{baselineId}` | WIRED | |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `Recap` / `RecapSummary` | `recap.figures`, `comparison`, `meanRirTenths` | `loadSessionRecap` reading sessions, sets, exercises, settings, bodyweights from Dexie | Yes | FLOWING |
| `RecapExerciseCard` | `exercise.asOf` (figures, baseline, tags) | `loadExerciseHistory` per distinct exercise, folded by `exerciseAsOf` | Yes | FLOWING |
| `RecapMuscleCard` | `sessionMuscleRows(...)` | Cards + `hardSetMaxRirHalves` from `loadStatsSettings` | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full unit suite (incl. copy guard, recap folds, Finish/Back flows) | `npm test` | 135 files / 1931 tests passed | PASS |
| Typecheck | `npx tsc --noEmit` | exit 0 | PASS |
| Lint/format | `npx biome check .` | 388 files, no fixes | PASS |
| Recap and History e2e specs | `E2E_PORT=4174 playwright test e2e/recap.spec.ts e2e/history.spec.ts` | 6 failed to launch: installed Chromium is build 1228 but the repo's Playwright wants 1255 (`browserType.launch: Executable doesn't exist`) | SKIP (environment, not a code failure) |

The e2e result (37/37 on the 06-09 gate) rests on the orchestrator's report and the 06-09 SUMMARY; I read `e2e/recap.spec.ts` and it asserts the Finish to Done and History to Edit flows, but I could not execute it here. No source files were modified; the failed run left only gitignored `test-results/`.

### Probe Execution

No probes declared or implied by this phase. Skipped.

### Requirements Coverage

ROADMAP lists `Requirements: TBD` for Phase 6 and REQUIREMENTS.md contains no Phase 6 mapping or "recap" entry, so there are no orphaned requirements. All twelve IDs the plans declare exist in REQUIREMENTS.md, each checked `[x]` and mapped to an earlier phase; this phase extends them to the recap rather than introducing them.

| Requirement | Source Plan(s) | Description | Status | Evidence |
|-------------|----------------|-------------|--------|----------|
| HIST-02 | 06-01, 06-02, 06-06 | Open a past session and edit/delete it; stats reflect edits | SATISFIED | Edit mode behind "Edit session", edits visible in recap at once (truth 10) |
| HIST-03 | 06-07 | Per-exercise history | SATISFIED | Exercise card links to `#/exercises/:id`; record tags reuse `exerciseBests` |
| LOG-04 | 06-04 | Exercise volume and top-set e1RM against last time | SATISFIED | `exerciseAsOf` baseline using `exerciseFigures` |
| EXER-04 | 06-08 | Bodyweight exercises and bodyweight volume | SATISFIED | `bodyweightUnknown` / `bodyweightMissing` note on recap |
| PLAT-03 | 06-02, 06-09 | Android Back behaviour | SATISFIED in code; device check pending | `dispatchBack` matrix, tests; human checks 1.1 to 1.4 |
| PLAT-04 | 06-01, 06-09 | No motivational copy | SATISFIED | Copy guard covers `recap.ts` |
| SESS-05 | 06-03 | Volume comparison against last same-label session | SATISFIED | Comparison line, `findBaselineBefore` parity with `findBaseline` |
| SESS-12 | 06-06 | Finish a session; duration to last set | SATISFIED | Finish flow opens recap showing duration figure |
| STAT-02 | 06-04, 06-07 | e1RM (Epley, reps + RIR) | SATISFIED | e1RM figures and Best e1RM tag reuse Phase 5 functions |
| STAT-03 | 06-05 | Hard sets per muscle group | SATISFIED | `sessionMuscleRows` |
| STAT-04 | 06-05 | Configurable hard-set threshold | SATISFIED | Recap reads `hardSetMaxRirHalves` |
| STAT-06 | 06-08 | Average RIR per session | SATISFIED | `meanRirTenths` row with baseline's value |

### Anti-Patterns Found

None blocking. A grep for TBD/FIXME/XXX/TODO/HACK/PLACEHOLDER across the phase's non-test source files returned nothing. No stubbed handlers or hollow props in the recap components.

Open code-review findings (all dispositions still `open` in `06-REVIEW-DISPOSITION.md`; none critical). I confirmed WR-01 and WR-02 against the source:

| File | Line | Finding | Severity | Impact |
|------|------|---------|----------|--------|
| `src/ui/history/RecapComparisonLine.tsx` | 34-36 | WR-01: the link's `aria-label` replaces its content, so screen readers do not hear the deltas | Warning | Accessibility gap on one figure; the plan truth only specified the name 'Open the {label} session of {date}', so no must-have fails |
| `src/domain/recap/exerciseAsOf.ts` | 119-123 (via `e1rmSeries.ts:49`) | WR-02: Best-e1RM tag drops earlier sessions whose imported `localDate` is not a real date, while the "heaviest" tag keeps them | Warning | Only affects imported data with impossible dates |
| `src/ui/copy/recap.ts` | 23-27, 41-48 | IN-01: null branches in comparison copy never run | Info | |
| `src/domain/recap/order.ts` and three other comparators | - | IN-02: ordering comparator written four times | Info | Currently consistent |
| `src/db/recapRepo.ts` | 20-25 | IN-03: doc comment inaccurate about transactions | Info | |
| `e2e/recap.spec.ts` | 102 | IN-04: fixed `waitForTimeout(400)` | Info | Possible flake |

### Human Verification Required

These need the Android phone and are listed in full in `06-MANUAL-TESTS.md` (status `pending`, every item unticked). `workflow.human_verify_mode` is `end-of-phase`, so they route to UAT instead of blocking.

1. **Hardware Back in every recap state (items 1.1 to 1.4).** Expected: just-finished recap goes to Train, History recap goes back to History, edit mode leaves edit mode first, an open sheet or menu closes alone. Why human: the native Back button cannot be exercised here.
2. **Reload or cold start of the just-finished recap (item 2.1).** Expected: Done kept or History variant, no blank or "no longer exists" screen. Why human: WebView history.state persistence.
3. **TalkBack names (item 3.1).** Expected: values, deltas and tags announced; see WR-01 for the comparison link. Why human: assistive technology.
4. **Largest system font at 360 dp (item 4.1).** Expected: no clipping or sideways scroll. Why human: device font scaling.
5. **Tone (item 5.1).** Expected: nothing celebrates; user confirms the record tags are neutral enough. Why human: judgement.

### Gaps Summary

No gaps. Every roadmap success criterion and the plan-level truths are implemented, wired, fed by real data and covered by passing tests. The phase is `human_needed` rather than `passed` because the device-only checklist has not been run, and because two open review warnings (WR-01 accessibility, WR-02 imported-date edge case) have not been triaged. Neither warning invalidates a must-have. I did not re-run Playwright (the local Chromium build does not match the repo's Playwright version), so the browser proof relies on the 06-09 gate result plus my read of the spec.

---

_Verified: 2026-12-09T18:10:00Z_
_Verifier: Claude (gsd-verifier)_
