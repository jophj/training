---
phase: 04-saved-workouts-history
verified: 2026-12-09T21:50:00Z
status: passed
score: 4/4 roadmap success criteria verified (all 9 requirement IDs satisfied; 0 failed; 1 warning, 3 info open)
covered_files:
  - ".planning/phases/04-saved-workouts-history/04-01-PLAN.md"
  - ".planning/phases/04-saved-workouts-history/04-01-SUMMARY.md"
  - ".planning/phases/04-saved-workouts-history/04-02-PLAN.md"
  - ".planning/phases/04-saved-workouts-history/04-02-SUMMARY.md"
  - ".planning/phases/04-saved-workouts-history/04-03-PLAN.md"
  - ".planning/phases/04-saved-workouts-history/04-03-SUMMARY.md"
  - ".planning/phases/04-saved-workouts-history/04-04-PLAN.md"
  - ".planning/phases/04-saved-workouts-history/04-04-SUMMARY.md"
  - ".planning/phases/04-saved-workouts-history/04-05-PLAN.md"
  - ".planning/phases/04-saved-workouts-history/04-05-SUMMARY.md"
  - ".planning/phases/04-saved-workouts-history/04-06-PLAN.md"
  - ".planning/phases/04-saved-workouts-history/04-06-SUMMARY.md"
  - ".planning/phases/04-saved-workouts-history/04-07-PLAN.md"
  - ".planning/phases/04-saved-workouts-history/04-07-SUMMARY.md"
  - ".planning/phases/04-saved-workouts-history/04-08-PLAN.md"
  - ".planning/phases/04-saved-workouts-history/04-08-SUMMARY.md"
  - ".planning/phases/04-saved-workouts-history/04-09-PLAN.md"
  - ".planning/phases/04-saved-workouts-history/04-09-SUMMARY.md"
  - ".planning/phases/04-saved-workouts-history/04-10-PLAN.md"
  - ".planning/phases/04-saved-workouts-history/04-10-SUMMARY.md"
  - ".planning/phases/04-saved-workouts-history/04-11-PLAN.md"
  - ".planning/phases/04-saved-workouts-history/04-11-SUMMARY.md"
  - "src/app/commands/finishSession.ts"
  - "src/app/commands/historyEdit.ts"
  - "src/app/commands/reorderSessionExercises.ts"
  - "src/app/commands/startFromTemplate.ts"
  - "src/app/commands/templates.ts"
  - "src/db/historyRepo.ts"
  - "src/db/templateRepo.ts"
  - "src/domain/history/figures.ts"
  - "src/domain/templates/apply.ts"
  - "src/domain/templates/diff.ts"
  - "src/ui/history/HistoryList.tsx"
  - "src/ui/screens/SessionDetail.tsx"
  - "src/ui/screens/Train.tsx"
  - "src/ui/screens/WorkoutEditor.tsx"
  - "src/ui/screens/Workouts.tsx"
  - "src/ui/session/FinishSheet.tsx"
  - "src/ui/session/ReorderSheet.tsx"
  - "src/ui/workouts/SavedWorkoutList.tsx"
covered_digest: "v4:sha256:ad0f71a01d5a525f62b17c635b12e9a867039cb86b7b0649d0af4c6cf4170097"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 4/4
  gaps_closed: []
  gaps_remaining: []
  regressions: []
  human_items_resolved: "All three human_verification items of the 2026-12-05 report are recorded as pass in 04-UAT.md (updated 2026-12-07). Caveat: 04-UAT.md marks them 'user-asserted (all remaining items assumed pass by user on 2026-12-07, not individually observed)'."
advisory:
  - finding: "WR-01 (04-REVIEW.md, disposition open): Finish can write a saved workout with zero exercises when the user switches on only removals"
    category: other
    reason: "Reproduced by reading apply.ts and finishSession.ts. Not a roadmap criterion failure, because the user explicitly switched the removal on, but it breaks the invariant every other write path enforces (no_exercises). Two-line fix named in the review."
    evidence_status: "code-read, no failing test exists"
---

# Phase 4: Saved Workouts & History Verification Report

**Phase Goal:** User can train from simple single-day saved workouts, keep them matched to what they actually did, and browse and correct past sessions
**Verified:** 2026-12-09T21:50:00Z
**Status:** passed
**Re-verification:** Yes. The 2026-12-05 report went stale because covered source files changed (Phase 6 recap work, quick tasks for workout import/export, duration stored at Finish, bodyweight setting, review fixes). No gaps were open then; the regeneration re-checked every roadmap criterion against the code as it is now.

Nothing here relies on the SUMMARY files. The code under `src/` was read again, the Phase 4 unit suites were re-run, and the orchestrator's full-suite run (135 files, 1931 tests, passing), 04-SECURITY.md (`status: verified`, `threats_open: 0`) and 04-UI-REVIEW.md (18/24, no blockers) were taken as context.

## Goal Achievement

### Observable Truths (ROADMAP success criteria, the contract)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User creates a saved workout (name + ordered exercises, single day), renames it, adds, removes and reorders its exercises, deletes it. A finished session can be saved as a new saved workout. | VERIFIED | `src/app/commands/templates.ts`: `createTemplate`, `updateTemplate`, `deleteTemplate`, `saveSessionAsTemplate`, each refusing an empty exercise list with `no_exercises`. UI: `WorkoutEditor.tsx` calls create/update/delete; `SaveAsWorkoutSheet` calls `saveSessionAsTemplate`. Routes `/workouts/new` before `/workouts/:templateId` (`App.tsx:67-68`). `templates.test.ts` and `templatesRoundTrip.test.ts` pass (re-run). |
| 2 | Start screen lists saved workouts with exercise count, last date and last volume, plus a last-session summary. Starting from a saved workout loads its exercises in saved order; exercises can be reordered during the session. | VERIFIED | `Train.tsx:136-137` renders `SavedWorkoutList` then `LastSessionCard`. `SavedWorkoutList.tsx` calls `listSavedWorkouts` (`templateRepo.ts`, figures computed on read) and `startFromTemplate` (l.117). `startFromTemplate.ts` writes session plus cards with `order`, `slotId`, `sourceTemplateId`, `baseSlots` in one transaction. Reorder: `SessionHeader.tsx:231` mounts `ReorderSheet`, which calls `reorderSessionExercises`. `startFromTemplate.test.ts` and `reorderSessionExercises.test.ts` pass (re-run). |
| 3 | Finishing a session started from a changed saved workout gives one toggle per change, all defaulting to keep; only toggled changes are applied. | VERIFIED | `diff.ts` `diffTemplate`/`offeredChanges` produce keyed changes; `SessionHeader.tsx:76-80` passes only the switched-on keys to `finishSession`; `finishSession.ts:62-90` recomputes `offeredChanges` inside the transaction, intersects with the accepted keys and writes the template row only when `resolved.template !== template`. Template slots hold only `slotId` and `exerciseId`, so set values cannot reach a workout. `diff.test.ts`, `apply.test.ts`, `finishSession.test.ts` pass (re-run). One edge case is a warning, see WR-01 below. |
| 4 | User browses past sessions (date, label, volume, sets, duration), opens one, edits or deletes its sets and exercises or the whole session. "Last time", prefill and the volume baseline reflect the change immediately. | VERIFIED | `Workouts.tsx` switches `SavedWorkoutList` / `HistoryList` (`HistoryList` from `historyRepo.loadHistoryPage`). `/history/:sessionId` routes to `SessionDetail` (`App.tsx:69`). Since the first verification, Phase 6 made the detail a recap with an explicit "Edit session" mode; the Edit-set sheet, add set, delete set/exercise/session and rename paths are still reached from it (`SessionDetail.tsx`, mode `edit`/`add` targets), so the criterion holds in the current UI. The seven commands in `historyEdit.ts` are unchanged in contract and covered by `historyEdit.test.ts` (re-run, pass), including the edit-then-prefill and delete-session invariants. Figures are computed on read (`figures.ts`). |

**Score:** 4/4 roadmap success criteria verified. No behaviour-dependent truth is left without a passing behavioural test (the transitions, namely the finish-time template write, history renumbering, `loggedAt` preservation and session deletion on last set, are covered by the named unit suites above); `behavior_unverified: 0`.

### Prohibitions (must_haves.prohibitions, all `judgment` tier)

LLM-judge verdicts, not authoritative.

| Prohibition | Verdict | Evidence |
|-------------|---------|----------|
| No success toast, praise, record wording or exclamation mark after a save | Holds (judgment) | Copy tests in `src/ui/copy` are part of the passing full suite; the device read of "no praise wording" is recorded pass in 04-UAT.md (user-asserted). |
| A saved workout is never a precondition for training; Improvise stays first | Holds (judgment) | `Train.tsx` renders the Improvise block before `SavedWorkoutList` and works with zero workouts. |
| Nothing unswitched is written at Finish | Holds | `finishSession.ts:62` requires a non-empty key set; the row is put only when changed. |
| No set values written into a saved workout | Holds | `TemplateSlot` has only `slotId` and `exerciseId`. |
| No computed figure stored on a row | Holds | `figures.ts`, `historyRepo.ts`, `templateRepo.ts` compute in queries. |
| A past-session set is never stamped with the current time; `loggedAt` is unchanged on edit | Holds | `historyEdit.test.ts` passes. |

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `src/app/commands/templates.ts`, `startFromTemplate.ts`, `finishSession.ts`, `historyEdit.ts`, `reorderSessionExercises.ts` | VERIFIED | All exist, substantive, imported by UI callers. |
| `src/domain/templates/diff.ts`, `apply.ts`, `src/domain/history/figures.ts` | VERIFIED | Used by `finishSession.ts` / `FinishSheet` / repos. `applyTemplateChanges` (apply.ts:150) has no production caller (IN-02, info). |
| `src/db/templateRepo.ts`, `historyRepo.ts` | VERIFIED | Read models used inside live queries. |
| `src/ui/screens/Train.tsx`, `Workouts.tsx`, `WorkoutEditor.tsx`, `SessionDetail.tsx` | VERIFIED | Routed in `App.tsx:67-77`. |
| `src/ui/workouts/SavedWorkoutList.tsx`, `src/ui/history/HistoryList.tsx`, `src/ui/session/FinishSheet.tsx`, `ReorderSheet.tsx` | VERIFIED | Rendered by their parents (see links). |

### Key Link Verification

| From | To | Status | Details |
|------|----|--------|---------|
| `App.tsx` | `WorkoutEditor`, `SessionDetail` | WIRED | `App.tsx:67-69`. |
| `Train.tsx` | `SavedWorkoutList`, `LastSessionCard` | WIRED | `Train.tsx:136-137`. |
| `SavedWorkoutList` | `listSavedWorkouts`, `startFromTemplate` | WIRED | l.117, l.136. |
| `Workouts.tsx` | `HistoryList` / `SavedWorkoutList` | WIRED | l.18-21. |
| `SessionHeader` | `FinishSheet`, `finishSession({acceptedChangeKeys})`, `ReorderSheet` | WIRED | `SessionHeader.tsx:76-80, 231-234`. |
| `finishSession` | `offeredChanges`, `resolveTemplateChanges` | WIRED | `finishSession.ts:62-90`. |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| Saved row last date / volume | `row.last` | `findBaseline` + `sessionFigures` over live Dexie tables (`templateRepo.ts`) | Yes | FLOWING |
| History rows, last-session card | `HistorySummary.figures` | `historyRepo` queries over `sets` | Yes | FLOWING |
| Prefill after a history edit | `lastTimeSets` | Dexie `sets` rows written by `updateSet` | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Phase 4 domain and command suites | `npx vitest run src/domain/templates src/domain/history src/app/commands/{finishSession,historyEdit,startFromTemplate,templates,reorderSessionExercises}.test.ts` | 9 files, 175 tests passed | PASS |
| Whole repo | orchestrator's run (not re-run here) | 135 files, 1931 tests passed | PASS (reported) |
| Phase 4 Playwright specs | `E2E_PORT=4177 npm run test:e2e -- e2e/workouts.spec.ts e2e/history.spec.ts` | 6 failed: `browserType.launch: Executable doesn't exist` (Chromium for Playwright is not installed on this machine). Environment failure before any test body ran, not a code result. | SKIP (could not run) |

The e2e specs passed in the 2026-12-05 verification against the then-current code; their present status is unknown from this run. This does not change the verdict because the same behaviours are covered by the passing unit and component suites and by the user's recorded device run (04-UAT.md).

### Probe Execution

Step 7c: SKIPPED. No `scripts/*/tests/probe-*.sh` exists and no Phase 4 plan declares a probe.

### Requirements Coverage

Union of the `requirements:` fields in the 04-01..04-11 PLAN frontmatters equals the nine IDs in the ROADMAP; all are marked `[x]` in REQUIREMENTS.md and "Phase 4 / Complete" in its traceability table. No orphaned Phase 4 requirement (HIST-03 maps to Phase 5).

| Requirement | Source plans | Status | Evidence |
|-------------|--------------|--------|----------|
| SESS-03 | 04-05, 04-11 | SATISFIED | `startFromTemplate.ts`, `SavedWorkoutList.tsx` |
| SESS-04 | 04-01, 04-04, 04-05, 04-11 | SATISFIED | `SavedWorkoutList`, `templateRepo.listSavedWorkouts`, `LastSessionCard` on `Train.tsx` |
| SESS-09 | 04-06, 04-11 | SATISFIED | `ReorderSheet`, `reorderSessionExercises.ts` |
| SESS-13 | 04-02, 04-11 | SATISFIED | `diff.ts`, `apply.ts`, `finishSession.ts`, `FinishSheet` (edge case WR-01 noted) |
| TMPL-01 | 04-01, 04-11 | SATISFIED | `createTemplate`, `WorkoutEditor` |
| TMPL-02 | 04-01, 04-08, 04-11 | SATISFIED | `updateTemplate`, `deleteTemplate`, editor |
| TMPL-03 | 04-01, 04-10, 04-11 | SATISFIED | `saveSessionAsTemplate`, `SaveAsWorkoutSheet` |
| HIST-01 | 04-09, 04-11 | SATISFIED | `HistoryList`, `loadHistoryPage` |
| HIST-02 | 04-03, 04-07, 04-10, 04-11 | SATISFIED | `historyEdit.ts`, `SessionDetail` (Edit session mode), `EditSetSheet`, `HistoryExerciseCard` |

### Anti-Patterns Found

Debt-marker scan (`TBD`, `FIXME`, `XXX`) over every covered source file: no match.

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/domain/templates/apply.ts` (via `finishSession.ts:79-89`) | 53-148 | `resolveTemplateChanges` never checks that a slot survives; accepting only removals of every slot writes a template with `slots: []` | Warning (WR-01, review disposition open) | The saved workout is listed as 0 exercises, its Start pill returns `empty`, and `SavedWorkoutList` shows the generic "could not be started" line. Recoverable in the editor. Create, update, save-as and start all refuse this state, so Finish is the single path that writes it. No test covers it. |
| `src/ui/workouts/SavedWorkoutList.tsx` | 119 | Comment refers to the deleted `StartSheet` | Info (IN-01) | Documentation only. |
| `src/domain/templates/apply.ts` | 150-159 | `applyTemplateChanges` has no non-test caller | Info (IN-02) | Dead code. |
| `src/app/commands/startFromTemplate.ts`, `templates.ts` | 69, 151 | `baseTemplateUpdatedAt` is write-only; a comment names a comparison that does not exist | Info (IN-03) | No behaviour effect; part of the backup schema, so removal is a human decision. |

### Human Verification Required

None open. The three items from the previous report (phone checklist, hardware Back matrix and cold-start deep links, device history edits / TalkBack / insets / export-import) are recorded `pass` in 04-UAT.md. These results are marked user-asserted, not individually observed; the caller asked that they be treated as resolved, and they are, but they carry that provenance.

### Gaps Summary

No gaps. All four ROADMAP success criteria hold in the current code, all nine requirement IDs are covered and satisfied, the Phase 4 unit suites re-run green, and the orchestrator's full suite, security audit (0 open threats) and UI review (no blockers) agree.

One warning stays open and is worth a decision before the next milestone close: **WR-01**. It is not a goal failure, because the user has to switch on removals and leave the additions off, but it lets Finish create the one workout state that every other write path refuses. The fix is in `resolveTemplateChanges`: return `unchanged` when the resulting `slots` is empty (before the `sameSlots` check), with one test in `apply.test.ts` and one in `finishSession.test.ts` asserting `appliedChanges === 0` and the stored template untouched.

Tracking note (not a code gap): `.planning/ROADMAP.md` line 18 still shows `- [ ] **Phase 4: Saved Workouts & History**` although the detail section lists 11/11 plans executed and REQUIREMENTS.md marks all nine IDs Complete. The checkbox should be ticked when the orchestrator closes the phase.

---

_Verified: 2026-12-09T21:50:00Z_
_Verifier: Claude (gsd-verifier)_
