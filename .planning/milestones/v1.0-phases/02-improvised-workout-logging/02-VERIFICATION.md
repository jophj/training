---
phase: 02-improvised-workout-logging
verified: 2026-12-09T19:40:00Z
status: passed
score: 5/5 must-haves verified
covered_files:
  - .planning/phases/02-improvised-workout-logging/02-01-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-01-SUMMARY.md
  - .planning/phases/02-improvised-workout-logging/02-02-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-02-SUMMARY.md
  - .planning/phases/02-improvised-workout-logging/02-03-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-03-SUMMARY.md
  - .planning/phases/02-improvised-workout-logging/02-04-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-04-SUMMARY.md
  - .planning/phases/02-improvised-workout-logging/02-05-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-05-SUMMARY.md
  - .planning/phases/02-improvised-workout-logging/02-06-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-06-SUMMARY.md
  - .planning/phases/02-improvised-workout-logging/02-07-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-07-SUMMARY.md
  - .planning/phases/02-improvised-workout-logging/02-08-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-08-SUMMARY.md
  - .planning/phases/02-improvised-workout-logging/02-09-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-09-SUMMARY.md
  - .planning/phases/02-improvised-workout-logging/02-10-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-10-SUMMARY.md
  - .planning/phases/02-improvised-workout-logging/02-11-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-11-SUMMARY.md
  - .planning/phases/02-improvised-workout-logging/02-12-PLAN.md
  - .planning/phases/02-improvised-workout-logging/02-12-SUMMARY.md
  - THIRD_PARTY_NOTICES.md
  - e2e/session.spec.ts
  - e2e/wheel-flick.spec.ts
  - src/app/commands/createExercise.ts
  - src/app/commands/finishSession.ts
  - src/app/commands/logSet.ts
  - src/app/commands/seedExercises.ts
  - src/app/commands/sessionExercises.ts
  - src/app/commands/startSession.ts
  - src/db/prefillRepo.ts
  - src/db/schema.ts
  - src/domain/exercises/bundled.generated.ts
  - src/domain/exercises/search.ts
  - src/domain/session/prefill.ts
  - src/domain/session/sets.ts
  - src/domain/units.ts
  - src/platform/backButton.ts
  - src/platform/haptics.ts
  - src/ui/components/CreateExerciseSheet.tsx
  - src/ui/components/Wheel.tsx
  - src/ui/screens/Session.tsx
  - src/ui/session/LogSetSheet.tsx
  - src/ui/session/ResumeGate.tsx
covered_digest: "v4:sha256:0bdbd044180e78a7274043d7acdef20207aa992c1525c455ffca90751c57880f"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 3/5
  gaps_closed:
    - "SC2 and SC5 device-only behavior: 02-UAT.md complete 10/10 (user-asserted, 2026-12-07)"
    - "Plan 02-12 (native haptics) is no longer pending: @capacitor/haptics 9.0.0 pinned and in the Android project"
  gaps_remaining: []
  regressions: []
coincidental_reliance_items: []
---

# Phase 2: Improvised Workout Logging Verification Report

**Phase Goal:** User can run a complete improvised workout on the phone: pick a session label, find or create exercises offline, log every set with thumb wheels and finish, without losing a set if the app is killed
**Verified:** 2026-12-09T19:40:00Z
**Status:** passed
**Re-verification:** Yes. The previous report was `human_needed` 3/5, with two device-only truths awaiting a phone. 02-UAT.md is now complete.

This report was written against HEAD b6d8448, which already contains phases 3 to 6, so the phase 2 code was read as it stands today.

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Session starts from a label (existing labels suggested, "push" and " Push " the same) and exercises found by typed name. Offline autocomplete matches by prefix and fuzzily, lists done-before exercises (last numbers, when) above dataset results, and offers Create (name, equipment, primary muscle, load type) when nothing matches | VERIFIED | `src/domain/keys.ts` `normalizeKey` trims, collapses whitespace and lowercases. `startSession.ts:51-53` computes `labelKey` and adopts the newest earlier casing. `SessionLabelSheet.tsx:82` reads `recentLabels(db)` for suggestions. `search.ts` uses MiniSearch with `prefix: true`, `fuzzy` from 4 characters and `combineWith: 'AND'`. `partitionResults` puts done-before rows (limit 8) ahead of database rows (limit 30), and `shouldOfferCreate` gates Create. `CreateExerciseSheet.tsx` has name, equipment, primary muscle and load type fields and calls `createExercise`. The catalogue is a bundled static module of 739 exercises (`bundled.generated.ts`) pinned to free-exercise-db commit f00c92c with checksums in `THIRD_PARTY_NOTICES.md`, so it works offline. See the note on the Create rule below. |
| 2 | Wheels: kg 0.25 steps, reps 1 step, RIR 0.5 steps 0-5; set kind normal, warm-up or drop; a flick followed at once by Log never records a still-settling value; prefill from the previous set of this exercise in this session, else set 1 of last time, else defaults | VERIFIED | `units.ts`: `KG_STEP_CENTI = 25`, `KG_ITEMS = 2001` (0 to 500 kg), `REPS_ITEMS = 50`, `RIR_ITEMS = 11` (0 to 5 in halves). `Wheel.tsx:114-133` `readSettled()` returns at once only when `!moving && !finger`; otherwise it queues a waiter that is released by `idle()` on `scrollend` or a debounce, with a safety timer. `LogSetSheet.tsx:292-298` awaits `readSettled()` on every wheel before calling `logSet`. `prefill.ts` applies the order previous set in this session, then the same-index set from `lastTimeSets` (`prefillRepo.ts`, newest finished session, active session excluded), then `defaultLoad`. `sets.ts` `stickyKind` and `isValidSetValues` cover the three kinds. Wheel unit tests pass. The e2e flick harness (`e2e/wheel-flick.spec.ts`, 12 trials) could not be run here (Playwright Chromium is not installed). Device behaviour is covered by UAT 1, 2 and 7 (user-asserted). |
| 3 | Mid-session: add an exercise; swap one with no logged sets (once sets exist only adding is offered); remove one | VERIFIED | `sessionExercises.ts`: `addSessionExercise` (duplicate returns `already_in_session`), `swapSessionExercise` (returns `has_sets` when the card has sets, so history is never re-attributed), `removeSessionExercise` (deletes the card and its sets in one transaction, renumbers order). All run in one Dexie rw transaction against an active session. `sessionExercises.test.ts` passes. |
| 4 | Force-stop or restart mid-session and reopening returns to the same session with every logged set. After Finish the session is closed, its duration ends at the last logged set, and the next session prefills from it | VERIFIED | `schema.ts:132-148`: `new Dexie(name, { chromeTransactionDurability: 'strict' })`. `logSet.ts` writes one row per call inside one rw transaction and resolves only after it commits. `ResumeGate.tsx` reads the active session once per page load and replaces the route with `/session` unless the session is stale (over 6 hours), in which case it shows the stale dialog and finishes or discards nothing itself. `finishSession.ts:46-59` sets `endedAt = finishEndedAt(sets)` (last set, not the tap time) and `durationSeconds` from start to that set; with no sets the session is deleted. `prefillRepo.ts:lastTimeSets` returns the newest finished session containing the exercise, so the finished session becomes next time's prefill source. Reload persistence is in `e2e/session.spec.ts:73` (not run here). Kill and reboot are covered by UAT 5 (user-asserted). |
| 5 | On Android Back closes an open sheet first and never silently leaves an active session; autocomplete, sheets and wheels stay clear of system bars, notch and keyboard | VERIFIED | `backButton.ts:dispatchBack` pops the sheet stack first (`pushBackHandler`, wired through `ui/hooks/useBackClose.ts`, used in `LogSetSheet.tsx:115`), then returns `'minimize'` for `/session`, so Back never leaves or ends an active session. `installBackButton` registers one native `backButton` listener. `ui/theme/insets.ts` uses `env(safe-area-inset-*)`. `backButton.test.ts` passes. Hardware Back, IME and cutout behaviour are covered by UAT 3, 4 and 6 (user-asserted). |

**Score:** 5/5 truths verified (0 behavior-unverified).

Note on the Create rule (SC1): the spec says Create is offered "when nothing matches". The implementation offers Create whenever the query is non-empty and no result has an identical normalised name (`shouldOfferCreate`). That is a superset: Create is always available when nothing matches, and also when only fuzzy neighbours exist. The goal is met. This is a deliberate, documented choice in the code comment.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/domain/exercises/bundled.generated.ts` | Offline catalogue | VERIFIED | 739 entries, pinned commit and SHA-256 |
| `THIRD_PARTY_NOTICES.md` | Licence record | VERIFIED | Unlicense, commit and checksums recorded; the build script refuses without it |
| `src/domain/exercises/search.ts` | Prefix and fuzzy ranking, sections, Create rule | VERIFIED | Wired through `ExerciseSearchSheet` and `ExerciseSearch` |
| `src/ui/components/Wheel.tsx` | Settle-safe wheel | VERIFIED | `readSettled` and `isMoving` handle used by `LogSetSheet` |
| `src/ui/session/LogSetSheet.tsx` | Log sheet | VERIFIED | Prefill, sticky kind, settle-safe read, `logSet` call, single-flight guard |
| `src/app/commands/{startSession,logSet,sessionExercises,finishSession,createExercise,seedExercises}.ts` | Transactional commands | VERIFIED | Each in one Dexie rw transaction; each has a test file |
| `src/platform/backButton.ts` | Back dispatch | VERIFIED | Installed from `ui/App.tsx` |
| `src/platform/haptics.ts` | Haptic port | VERIFIED | Fire and forget; `@capacitor/haptics` 9.0.0 is pinned and in `android/capacitor.settings.gradle` and `capacitor.plugins.json` |
| `src/ui/session/ResumeGate.tsx` | Resume after kill | VERIFIED | Mounted once per page load |
| `src/db/schema.ts` | Strict durability | VERIFIED | `chromeTransactionDurability: 'strict'` at line 132 |

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| `LogSetSheet` | `Wheel.readSettled` | `Promise.all(handles.map(readSettled))` before `logSet` | WIRED |
| `LogSetSheet` | `prefillSet` and `lastTimeSets` | load on open, then wheel start indexes | WIRED |
| `LogSetSheet` | `logSet` | `logSet(db, {...})` after settled values are read | WIRED |
| `SessionLabelSheet` | `recentLabels` | `useLiveQuery` | WIRED |
| `CreateExerciseSheet` | `createExercise` | `createExercise(db, {...})` | WIRED |
| `App` | `installBackButton` | import and call | WIRED |
| Sheets | `pushBackHandler` | `useBackClose` | WIRED |
| `ResumeGate` | `loadActiveSessionView` | one check per page load | WIRED |
| `main.tsx` / `ImportFlow` | `seedBundledExercises` | boot and after import | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| Search results | done-before rows | `exerciseRepo` (Dexie sets joined to exercises) | Yes | FLOWING |
| Wheel prefill | `Prefill` | `lastTimeSets` (Dexie) and session sets | Yes | FLOWING |
| Label suggestions | `recentLabels` | Dexie sessions | Yes | FLOWING |
| Resume | active session view | Dexie `sessions.status = 'active'` | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Type check | `npx tsc --noEmit` | exit 0 | PASS |
| Full unit and UI suite | `npx vitest run` | 1923 of 1931 pass on the first run. The 8 failures were in `finishSheet.test.tsx`, `editLoggedSet.test.tsx` and `sessionDetail.test.tsx`, all 2.2 s findBy timeouts under full-suite load (a second full run failed only 2 of those tests). Run alone, those three files pass 39 of 39. | PASS (flaky under load, see Anti-Patterns) |
| Phase 2 e2e | `npx playwright test e2e/session.spec.ts e2e/wheel-flick.spec.ts` | Chromium for Testing is not installed here, so all 7 tests fail at browser launch. Not a code result. | SKIPPED (environment) |

### Probe Execution

No probes declared by this phase. Step 7c: not applicable.

### Requirements Coverage

Plan frontmatter IDs (plans 02-01 to 02-12) cover exactly the 14 IDs in the ROADMAP row. No ID in REQUIREMENTS.md mapped to Phase 2 is unclaimed, so there are no orphans.

| Requirement | Source plans | Status | Evidence |
|-------------|--------------|--------|----------|
| EXER-01 | 02-02, 02-05 | SATISFIED | 739-exercise bundled dataset, notice and checksum gate |
| EXER-02 | 02-02, 02-05, 02-08 | SATISFIED | `search.ts` prefix, fuzzy, done-before above database |
| EXER-03 | 02-08 | SATISFIED | `CreateExerciseSheet` and `createExercise.ts` |
| SESS-01 | 02-04, 02-05, 02-08 | SATISFIED | `startSession` with no label and no exercise, exercises added from search |
| SESS-02 | 02-04 | SATISFIED | optional label, `normalizeKey`, `SessionLabelSheet`, unlabeled session shows "Workout" |
| SESS-06 | 02-10 | SATISFIED | `addSessionExercise` |
| SESS-07 | 02-10 | SATISFIED | `swapSessionExercise` with the `has_sets` refusal |
| SESS-08 | 02-10 | SATISFIED | `removeSessionExercise` |
| SESS-10 | 02-06, 02-09, 02-11 | SATISFIED | strict durability, per-set transaction, `ResumeGate`; UAT 5 |
| SESS-12 | 02-07, 02-09 | SATISFIED | `finishSession` ends at the last set |
| LOG-01 | 02-01, 02-06, 02-12 | SATISFIED | grids in `units.ts`, `readSettled`; UAT 1, 2, 8 |
| LOG-02 | 02-06 | SATISFIED | `prefill.ts` order; the logged RIR is read from the RIR wheel |
| LOG-03 | 02-06 | SATISFIED | `SetKind` normal, warmup and drop; sticky kind |
| PLAT-03 | 02-03, 02-04, 02-11 | SATISFIED | `backButton.ts`, `insets.ts`; UAT 3, 4 |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (phase files) | n/a | No TBD, FIXME or XXX markers in the covered source files. Empty-array matches seen were initial state or test helpers overwritten by live queries, not stubs. | Info | None |
| `src/ui/session/finishSheet.test.tsx`, `src/ui/session/editLoggedSet.test.tsx`, `src/ui/history/sessionDetail.test.tsx` | n/a | Intermittent 2.2 s `findBy` timeouts when the whole suite runs. These tests belong to phase 4 features (Finish sheet, editing) and pass alone. | Warning, non-blocking | Possible CI flake; not a phase 2 defect |
| `src/app/commands/seedExercises.ts:47-53`, `src/ui/settings/ImportFlow.tsx:112-116` (review WR-01) | n/a | After a backup import from an older catalogue version, the seed fast path can skip when the row count matches, leaving renamed or corrected bundled exercises stale until the catalogue changes. I confirmed the fast path and the import call are as described. It leaves no set lost, no wrong session and no failing must-have: stale names or muscles only affect later stats grouping and the duplicate-name check. | Warning, non-blocking | Disposition is open in `02-REVIEW-DISPOSITION.md`; the review's suggested fix is to delete `bundledDatasetVersion` from `meta` before seeding after a successful import |

The 11 review info items were not re-evaluated; none touches a must-have.

### Human Verification Required

None open. The device-only checks (flick-then-Log, scrollend, Back matrix, keyboard and system bars, force-stop and reboot, stale-session dialog, font scale, native haptics, install over existing app) are recorded in `02-UAT.md` (status complete, 10 of 10 pass).

Caveat for the record: every item in the UAT carries `source: user-asserted (assumed pass on 2026-12-07, not individually observed)`. UAT 8 still describes plan 02-12 as pending, which is out of date: 02-12 is done and `@capacitor/haptics` 9.0.0 is installed. This report treats the UAT as the human sign-off for the device-only truths, as instructed, but the on-device behaviour of the settle-safe read, Back handling and kill survival rests on that assertion and on the unit tests, not on an observation I made.

### Security and Review Cross-Check

- `02-SECURITY.md`: threats_open 0, 37 rows, 27 mitigate all CLOSED. I spot-checked that the cited mitigations are present: strict durability (`schema.ts:132`), settle-safe read (`Wheel.tsx`, `LogSetSheet.tsx:292-298`), the Back stack (`backButton.ts`), error-name-only logging (`logSet.ts`, `startSession.ts`).
- `02-REVIEW.md`: 0 critical, 1 warning (WR-01, above), 11 info.

### Gaps Summary

No gaps. All five success criteria hold in the code as it stands, and all 14 requirement IDs are accounted for. The remaining items are non-blocking: WR-01 (catalogue refresh after import), full-suite test flakiness in three later-phase test files, and the fact that the e2e specs could not be run in this environment because Playwright's Chromium is missing.

---

_Verified: 2026-12-09T19:40:00Z_
_Verifier: Claude (gsd-verifier)_
