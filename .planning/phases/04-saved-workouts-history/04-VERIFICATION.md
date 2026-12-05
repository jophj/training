---
phase: 04-saved-workouts-history
verified: 2026-12-05T05:20:00Z
status: human_needed
score: 4/4 roadmap success criteria verified (all 9 requirement IDs satisfied in code; 0 failed; phone-only checks outstanding)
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
covered_digest: "v4:sha256:70af1020978b63af9e00071fc16f769be8f661121818cc746f2986bef9ff03f5"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Run the phone checklist in 04-MANUAL-TESTS.md on the OnePlus 7 Pro (sections 0 to 7): upgrade keeps data, Train at 360/390 px, Start from a saved workout, Reorder sheet, Finish sheet with per-change switches, workout editor ergonomics and discard guard"
    expected: "Each item behaves as written in its Expected text; every Result line is filled in. Nothing may delete data (import fixtures/export-v1-empty.json and then the 0.1 export only in section 7)."
    why_human: "Needs the real device: hardware Back, on-screen keyboard, display cutout and gesture bar, wheel momentum and haptics, TalkBack, device font at 360 to 412 px, cold start onto a deep link. A browser cannot show these."
  - test: "Hardware Back matrix (04-MANUAL-TESTS.md 4.1), including cold-start deep links to #/history/{id}, #/workouts/new and #/workouts/{id}"
    expected: "Back closes only the topmost layer and writes nothing; with nothing open it goes to the in-app parent; deep links land on History / Workouts and then minimise. This exercises the WR-04 in-app-depth rewrite (src/platform/inAppHistory.ts, src/ui/hooks/useTrackedHashLocation.ts) against the real Capacitor Back handler."
    why_human: "WR-04 was fixed after the review and is covered by jsdom/Chromium tests only; the Capacitor hardware Back path and a real cold-start deep link are device behaviour."
  - test: "History detail edits on the device (04-MANUAL-TESTS.md 5.1), TalkBack (6.1), insets (6.2), no praise wording (6.3), export then import with saved workouts (5.3)"
    expected: "Wheels in the Edit-set sheet feel like the Log sheet and store the value they came to rest on; announcements are spoken; headers and footers clear the cutout and gesture bar; only factual text appears; saved workouts and their order survive Export and Import."
    why_human: "Haptics, screen-reader speech, insets and the Android share and file-picker flow are not observable in a browser."
---

# Phase 4: Saved Workouts & History Verification Report

**Phase Goal:** User can train from simple single-day saved workouts, keep them matched to what they actually did, and browse and correct past sessions
**Verified:** 2026-12-05T05:20:00Z
**Status:** human_needed
**Re-verification:** No, initial verification (no earlier VERIFICATION.md existed)

Nothing here relies on the SUMMARY files. The code under `src/` was read, `npm run check` and `npm run build` were run, and the Phase 4 browser specs were run against a fresh production build.

## Goal Achievement

### Observable Truths (ROADMAP success criteria, the contract)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User creates a saved workout (name + ordered exercises, single day), renames it, adds, removes and reorders its exercises, deletes it. A finished session can be saved as a new saved workout. | VERIFIED | `src/app/commands/templates.ts`: `createTemplate` (l.31), `updateTemplate` (l.95, keeps stored slotIds, `updatedAt = max(now, old+1)`, `unchanged` without a write), `deleteTemplate` (l.171, leaves sessions alone), `saveSessionAsTemplate` (l.204, session order, zero-set cards kept, dedup, fresh slotIds, refuses an active session). Each runs one rw transaction with an explicit table list and logs only `error.name`. UI: `WorkoutEditor.tsx` calls `createTemplate`/`updateTemplate`/`deleteTemplate` (l.321/326/170); `SaveAsWorkoutSheet.tsx:91` calls `saveSessionAsTemplate`. Routes `/workouts/new` before `/workouts/:templateId` in `App.tsx:64-65`. `e2e/workouts.spec.ts` "create a workout ... " and "edit a workout, delete it with the confirmation" and `e2e/history.spec.ts` "delete a set ...; save the session as a workout" all pass. |
| 2 | Start screen lists saved workouts with exercise count, last date and last volume, plus a last-session summary (volume, sets, duration). Starting from a saved workout loads its exercises in saved order, and exercises can be reordered during the session. | VERIFIED | `Train.tsx` renders `ImproviseBlock`/`ActiveSessionCard`, then `SavedWorkoutList`, then `LastSessionCard`. `templateRepo.listSavedWorkouts` computes last date and volume on read from `findBaseline` + `sessionFigures` (nothing stored). `SavedWorkoutList.tsx` meta uses `metaLast`/`metaNever`, Start pill hidden while a session is active (`active === null ? onStart : null`). `startFromTemplate.ts` writes the session plus one card per slot with `order = index`, `slotId`, `sourceTemplateId`, `baseSlots` in one rw transaction (refuses a second active session). Reorder: `ReorderSheet.tsx:109` calls `reorderSessionExercises`, wired into the Session menu via `SessionHeader.tsx:206`. e2e `workouts.spec.ts` starts a workout, asserts saved order and moves the last exercise up through "Reorder exercises"; `history.spec.ts` asserts the Train last-session card and saved row figures. |
| 3 | Finishing a session started from a changed saved workout gives one toggle per change; all default to keeping the workout as it is; only the toggled changes are applied. | VERIFIED | `diff.ts` (`diffTemplate`, `offeredChanges`) produces keyed changes `removed:/swapped:/added:/reordered`. `FinishSheet`/`SessionHeader.tsx:73-77` pass only switched-on keys as `acceptedChangeKeys`; switches start empty (`accepted` set). `finishSession.ts` recomputes `offeredChanges` inside the transaction, intersects with the accepted keys, applies via `resolveTemplateChanges` and writes the template row only when something changed (`resolved.template !== template`); with no key the row is never touched. The template schema holds only `slotId` and `exerciseId`, so set values cannot be written to a workout. e2e `workouts.spec.ts` "an unswitched change is never applied: only the order is saved, the removed exercise stays" passes. Review fix WR-01 (swap resolution against the final slot set, `appliedCount` shown in the sheet) is present in `apply.ts:25-43,162-168` and tested (`apply.test.ts` exchange cases, `finishSession.test.ts:298`). |
| 4 | User browses past sessions (date, label, volume, sets, duration), opens one, edits or deletes its sets and exercises or the whole session. "Last time", prefill and the volume baseline reflect the change immediately. | VERIFIED | `Workouts.tsx` switches `SavedWorkoutList`/`HistoryList` on `/history`; `historyRepo.loadHistoryPage` returns finished sessions newest first with computed figures, 30 per page. `SessionDetail.tsx` is routed at `/history/:sessionId`. The seven commands in `historyEdit.ts` (`updateSet`, `addSetToPastSession`, `deleteSet`, `changeSessionExerciseExercise`, `deleteSessionExercise`, `renameSessionLabel`, `deleteSession`) refuse an active session, never touch `loggedAt` on edit, stamp added sets from the card's last set, renumber indexes/orders, recompute `endedAt`, and delete the session when its last set goes. They are called from `EditSetSheet`, `HistoryExerciseCard`, `RenameLabelSheet`, `SessionDetail`. Figures are computed on read; no row stores a figure. e2e `history.spec.ts` "import, browse, edit a set: the edit is next time's prefill" proves the edited kg becomes the next session's prefill; "delete a set and see the renumbering" passes. |

**Score:** 4/4 roadmap success criteria verified. Plan-level truths for 04-01..04-11 were checked against the code and tests and none failed (see the table below for the ones with an explicit behavioural check).

### Selected plan-level truths (behavioural evidence)

| Truth (plan) | Status | Evidence |
|--------------|--------|----------|
| History invariants: delete only set deletes session; delete card whose sets are all the session's deletes the session; zero-set card never deletes it (04-03) | VERIFIED | `historyEdit.ts:234-237, 322-327`; `historyEdit.test.ts:303, 398` assert `session_deleted`. |
| Finish never applies an unswitched change; stale sheet cannot apply a wrong change (04-02) | VERIFIED | `finishSession.ts:62-82` recomputes offered and intersects with keys; e2e spec 7 passes. |
| `startFromTemplate` single active-session guard, saved order, duplicate exercise skipped, missing exercise still gets a card (04-05) | VERIFIED | `startFromTemplate.ts:32-79`; 10 unit tests in `startFromTemplate.test.ts`. |
| Export/import round trip of workouts and `sourceTemplateId`/`baseSlots`/`slotId` (04-05) | VERIFIED | `e2e/export-import.spec.ts` passes; Phase 4 backup fixture is imported in `history.spec.ts`. |
| 360 px backstops: SessionStats, Edit-set footer, Finish sheet row, history row (04-02/04/07/09/11) | VERIFIED in Chromium at 360 px | `e2e/history.spec.ts:263` "360 px: stats, last-session card, history row, Edit-set footer and Finish sheet fit" passes. The same widths on the real device are in the human list. |
| Back from full-screen routes uses in-app depth with parent fallback (review fix WR-04) | VERIFIED in jsdom/Chromium | `src/platform/inAppHistory.ts`, `useTrackedHashLocation.ts` wired in `App.tsx:57`; unit tests plus deep-link component tests pass. Real hardware Back is human item 2. |
| Start from a saved row with `already_active` resumes rather than showing a failure (review fix WR-03) | VERIFIED | `SavedWorkoutList.tsx:107-111`. |
| Editor shows a failure line when the picked exercise cannot be read (review fix WR-02) | VERIFIED | Fix commit 5f1c89d and `editWorkout.test.tsx`; full suite passes. |

### Prohibitions (must_haves.prohibitions, all `judgment` tier)

These are LLM-judge verdicts, not authoritative.

| Prohibition | Verdict | Evidence |
|-------------|---------|----------|
| No success toast, praise, record wording or exclamation mark after a save (04-01) | Holds (judgment) | No `!` terminated strings in `ui/copy/workouts.ts` or `ui/copy/history.ts`; copy tests pass (55 tests). Flagged for the human read in 04-MANUAL-TESTS.md 6.3: `unverified-prohibition, human review recommended`. |
| A saved workout is never a precondition for training; Improvise stays first (04-01) | Holds (judgment) | `Train.tsx` renders the Improvise block first and works with zero workouts (empty line is rendered by `SavedWorkoutList`). |
| Nothing unswitched is written at Finish; the template row is not written with no switch (04-02) | Holds | `finishSession.ts:54, 80`; e2e spec 7. |
| No set values written into a saved workout (04-02) | Holds | `TemplateSlot` has only `slotId` and `exerciseId`. |
| No computed figure stored on a row (04-03) | Holds | `figures.ts` is read-time only; `historyRepo.ts` and `templateRepo.ts` compute in queries. |
| A past-session set is never stamped with the current time; `loggedAt` is never changed on edit (04-03) | Holds | `historyEdit.ts:144-157` (patch only touches weight, reps, RIR, kind) and `:205` (`pastSetStamp`). |

### Required Artifacts

All artifacts named in the plan frontmatters exist, are substantive and are wired. Examples:

| Artifact | Status | Details |
|----------|--------|---------|
| `src/app/commands/templates.ts` | VERIFIED | 254 lines, four commands, imported by `WorkoutEditor.tsx` and `SaveAsWorkoutSheet.tsx`. |
| `src/app/commands/historyEdit.ts` | VERIFIED | 402 lines, seven commands, each used by a UI caller. |
| `src/domain/templates/diff.ts`, `apply.ts` | VERIFIED | Used by `finishSession.ts` and `SessionHeader`/`FinishSheet`. |
| `src/ui/session/FinishSheet.tsx`, `ReorderSheet.tsx` | VERIFIED | Rendered from `SessionHeader.tsx:206-208`. |
| `src/ui/screens/WorkoutEditor.tsx`, `SessionDetail.tsx` | VERIFIED | Routed in `App.tsx:64-66`. |
| `src/ui/history/HistoryList.tsx`, `LastSessionCard.tsx`, `SessionStats.tsx` | VERIFIED | Rendered by `Workouts.tsx` and `Train.tsx`. |
| `src/db/templateRepo.ts`, `historyRepo.ts`, `labelRepo.ts` | VERIFIED | Read models used inside live queries. |
| `e2e/workouts.spec.ts`, `e2e/history.spec.ts`, `.planning/phases/04-saved-workouts-history/04-MANUAL-TESTS.md` | VERIFIED | Present, run, and the checklist has setup/steps/expected/result lines for every phone-only item. |

### Key Link Verification

| From | To | Status | Details |
|------|----|--------|---------|
| `App.tsx` | `WorkoutEditor` | WIRED | `/workouts/new` precedes `/workouts/:templateId`. |
| `Train.tsx` | `SavedWorkoutList`, `LastSessionCard` | WIRED | Rendered after the Improvise/active block. |
| `SavedWorkoutList` | `listSavedWorkouts`, `startFromTemplate` | WIRED | `useLiveQuery` with error sentinel; Start navigates to `/session` on `started` or `already_active`. |
| `SessionHeader` | `FinishSheet`, `finishSession({acceptedChangeKeys})` | WIRED | `SessionHeader.tsx:73-77, 208`. |
| `finishSession` | `resolveTemplateChanges` | WIRED | `finishSession.ts:73`. |
| `SessionHeader` | `ReorderSheet` -> `reorderSessionExercises` | WIRED | `SessionHeader.tsx:206`, `ReorderSheet.tsx:109`. |
| `historyEdit` commands | `isValidSetValues`, `newestWithKey`, figures adapter | WIRED | Imports at `historyEdit.ts:1-12`; `figures.ts` reuses Phase 3 volume. |
| `BottomNav` | `/history` marks Workouts current | WIRED | `BottomNav.tsx:28` (`paths: ['/workouts', '/history']`). |
| Phase 4 edits | backup scheduler | WIRED | `requestBackup('history-edit' / 'workout-change')` at each write site; Finish uses `session-finished`. |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| Saved row meta (date, volume) | `row.last` | `findBaseline` + `sessionFigures` over the live Dexie tables | Yes | FLOWING |
| Last-session card / History rows | `HistorySummary.figures` | `summarizeSessions` over `sets`, `exercises`, bodyweights | Yes | FLOWING |
| Detail card figures | `cardFigures`, `figures` | `loadSessionDetail` | Yes | FLOWING |
| Prefill after edit | `lastTimeSets` | Dexie `sets` rows edited by `updateSet` | Yes (e2e proves it) | FLOWING |

### Behavioral Spot-Checks and Test Runs

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Lint, types, unit and component tests | `npm run check` (biome, `tsc --noEmit`, `vitest run`) | Biome clean (318 files); 108 test files, 1568 passed, 1 skipped; exit 0 | PASS |
| Copy rules (no praise) | `npx vitest run src/ui/copy` | 2 files, 55 tests passed | PASS |
| Production build | `npm run build` (re-run after e2e so `dist/` has no harness flag) | success, service worker generated | PASS |
| Phase 4 e2e | `E2E_PORT=4177 npm run test:e2e -- e2e/workouts.spec.ts e2e/history.spec.ts e2e/session.spec.ts e2e/export-import.spec.ts` | 8 passed (workouts x3, history x3, session offline, export-import) | PASS |

The e2e run used port 4177 only (checked free first). Ports 4173/42417, 4174 and 4410 were not touched. The other e2e specs (offline, rest-timer, volume, wheel-flick) were not run; they belong to earlier phases.

### Probe Execution

Step 7c: SKIPPED. No `scripts/*/tests/probe-*.sh` file exists and no Phase 4 plan declares a probe.

### Requirements Coverage

Every ID in the Phase 4 PLAN frontmatters is accounted for in REQUIREMENTS.md (marked `[x]`, traceability table "Phase 4, Complete"). The union of plan `requirements:` fields equals the nine IDs in the ROADMAP. No orphaned Phase 4 requirement exists (HIST-03 is mapped to Phase 5 and is not claimed here).

| Requirement | Source plans | Description | Status | Evidence |
|-------------|--------------|-------------|--------|----------|
| SESS-03 | 04-05, 04-11 | Start from a saved workout, exercises in saved order | SATISFIED | `startFromTemplate.ts`; e2e workouts spec |
| SESS-04 | 04-01, 04-04, 04-05, 04-11 | Start screen: saved workouts (count, last date, last volume) and last-session summary | SATISFIED | `SavedWorkoutList`, `templateRepo.listSavedWorkouts`, `LastSessionCard`; e2e history spec |
| SESS-09 | 04-06, 04-11 | Reorder exercises in the current session | SATISFIED | `ReorderSheet`, `reorderSessionExercises.ts`; e2e |
| SESS-13 | 04-02, 04-11 | Per-change toggles at Finish, default keep | SATISFIED | `diff.ts`, `apply.ts`, `finishSession.ts`, `FinishSheet`; e2e |
| TMPL-01 | 04-01, 04-11 | Create a saved workout (single day) | SATISFIED | `createTemplate`, `WorkoutEditor`; e2e |
| TMPL-02 | 04-01, 04-08, 04-11 | Edit (rename, add, remove, reorder) and delete | SATISFIED | `updateTemplate`, `deleteTemplate`, `EditorExerciseRow`; e2e |
| TMPL-03 | 04-01, 04-10, 04-11 | Save a finished session as a workout | SATISFIED | `saveSessionAsTemplate`, `SaveAsWorkoutSheet`; e2e history spec |
| HIST-01 | 04-09, 04-11 | Browse past sessions (date, label, volume, sets, duration) | SATISFIED | `HistoryList`, `loadHistoryPage`; e2e |
| HIST-02 | 04-03, 04-07, 04-10, 04-11 | Open a past session, edit or delete sets and exercises or the session; stats and last time follow | SATISFIED | `historyEdit.ts`, `SessionDetail`, `EditSetSheet`, `HistoryExerciseCard`; e2e proves prefill follows an edit |

### Anti-Patterns Found

None blocking. The debt-marker scan (`TBD`, `FIXME`, `XXX`, `TODO`, `HACK`) over every Phase 4 source file found no match. No stub returns or hollow props were found in the traced paths.

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/app/commands/startFromTemplate.ts` | 68 | `baseTemplateUpdatedAt` written, exported and validated but never read (review IN-01) | Info | No behaviour effect; it is part of the strict backup schema, so removing it is a schema decision. Deliberately left open in 04-REVIEW-FIX.md. |
| `WorkoutEditor.tsx`, `RenameLabelSheet.tsx`, `EditSetSheet.tsx`, `SaveAsWorkoutSheet.tsx` and five comparator copies | various | Duplicated blocks (review IN-05) | Info | Maintenance drift risk only. Left open on request. |
| `src/ui/screens/ExerciseHistory.tsx` | n/a | Still uses the `window.history.length` heuristic (Phase 5 file) | Info | Out of Phase 4 scope; noted in 04-REVIEW-FIX.md. Can move to `useLeave()` later. |

### Deferred / Out of Scope

- Phase 2's 02-12 and Phase 3's 03-11 (native plugin installs) are pending human approval and are not Phase 4 gaps.
- HIST-03 (per-exercise history) is a Phase 5 requirement.

### Tracking inconsistency (not a code gap)

`.planning/ROADMAP.md` still shows `- [ ] **Phase 4: Saved Workouts & History**` in the top phase list, while the detail section lists 11/11 plans executed and REQUIREMENTS.md marks all nine IDs Complete. The checkbox should be ticked when the orchestrator closes the phase.

### Human Verification Required

The code and the browser-level behaviour are verified. These remain, all referencing `.planning/phases/04-saved-workouts-history/04-MANUAL-TESTS.md` (every item there is still unticked with an empty Result line):

1. **Phone checklist, sections 0 to 3 and 5 to 7.** Upgrade keeps data over the Phase 3 build, Train at 360/390 px, Start from a saved workout, Reorder sheet, Finish sheet switches, editor ergonomics and discard guard, history detail edits with real wheels and keyboard, history list at 360 px, export/import with saved workouts, TalkBack, insets, no praise wording, test-data clean-up. Why human: needs the OnePlus 7 Pro. Never uninstall the app; install over the existing one.
2. **Hardware Back matrix (4.1)** including cold-start deep links. Why human: the in-app-depth fix (WR-04) landed after review, and the Capacitor hardware Back path plus a real cold start cannot be driven from a browser.
3. **Logic changes fixed after review that the review-fix report itself marks "requires human verification"**: WR-01 (Finish sheet swap resolution; exercise it with an exchange of two exercises between two slots in checklist item 2.2) and WR-04 (navigation, item 4.1). Automated coverage for both passes, so these are device confirmations, not suspected failures.

### Gaps Summary

No gaps. All four ROADMAP success criteria hold in the code, all nine requirement IDs are covered by plans and satisfied, `npm run check` and `npm run build` pass, and the eight Phase 4 and adjacent browser specs pass against a fresh production build. The status is `human_needed` solely because the phone-only checklist has not been run, which the decision tree requires whenever human verification items exist.

---

_Verified: 2026-12-05T05:20:00Z_
_Verifier: Claude (gsd-verifier)_
