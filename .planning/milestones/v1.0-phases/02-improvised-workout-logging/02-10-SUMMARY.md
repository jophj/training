---
phase: 02-improvised-workout-logging
plan: 10
subsystem: ui
tags: [react, chakra-ui, dexie, session-editing, tdd]

requires:
  - phase: 02-improvised-workout-logging
    provides: "Live Session screen and ExerciseCard (02-04, 02-06), ExerciseSearch (02-04), ConfirmDialog (02-07), useBackClose and icons (02-03)"
provides:
  - "addSessionExercise, swapSessionExercise, removeSessionExercise: one read-write transaction each, typed outcomes"
  - "ExerciseSearchSheet: full-height Add and Swap sheet around ExerciseSearch, Back-closable"
  - "Add exercise row, Swap (zero sets only) and Remove actions on the live screen with a danger confirmation when sets exist"
affects: [02-08, 02-09, phase-03-stats, phase-04-templates]

actuals:
  tokens: 10000
  tasks: 2
  commits: 4
plan_head_before: 146d4b8ca06cdb76bdc1dd1e7c42f46cc3231107
plan_head_after: 3acbaba540748420e941f78e3285af010695bc57

tech-stack:
  added: []
  patterns:
    - "Session-structure commands are single rw transactions returning a discriminated outcome; the UI maps outcomes to sheet/dialog state"
    - "Scroll-into-view uses a pending-target ref consumed by a render effect, so a just-added card scrolls once its element exists"
    - "Dialog text is snapshotted at open time so a live-query update cannot change it mid-exit"

key-files:
  created:
    - src/app/commands/sessionExercises.ts
    - src/app/commands/sessionExercises.test.ts
    - src/ui/session/ExerciseSearchSheet.tsx
    - src/ui/session/sessionEdit.test.tsx
  modified:
    - src/ui/screens/Session.tsx
    - src/ui/session/ExerciseCard.tsx

key-decisions:
  - "Picking (or swapping to) an exercise already in the session expands its existing card and adds no duplicate (the plan's flagged assumption; needs the user's one-line confirm)"
  - "A has_sets swap outcome (a set landed between render and tap) closes the sheet silently, as the plan specifies"
  - "Remove on a card with zero sets is immediate and has no error UI if the write fails; the dialog path shows dialogs.failed"
  - "No new copy keys were needed: every string already existed in session.ts and exercises.ts"

patterns-established:
  - "Swap chain: swappedFromExerciseId = existing ?? original, null when swapped back to the original"
  - "Remove renumbers remaining orders to 0..n-1 inside the same transaction"

requirements-completed: [SESS-06, SESS-07, SESS-08]

coverage:
  - id: D1
    description: "Add exercise row opens the Add sheet; picking appends a card at max order + 1 in one transaction, expands it and collapses the previous one; an exercise already in the session expands its card instead of duplicating"
    requirement: SESS-06
    verification:
      - kind: unit
        ref: "src/app/commands/sessionExercises.test.ts#addSessionExercise (SESS-06)"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/sessionEdit.test.tsx#Add exercise mid-session (SESS-06)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Swap on a card with zero sets replaces the exercise in place with the swap chain recorded and cleared on swap-back; refused with has_sets once a set exists; Swap button not rendered then"
    requirement: SESS-07
    verification:
      - kind: unit
        ref: "src/app/commands/sessionExercises.test.ts#swapSessionExercise (SESS-07)"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/sessionEdit.test.tsx#swaps a card with no sets in place and names the card being replaced"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/sessionEdit.test.tsx#does not offer Swap on a card that has a logged set"
        status: pass
    human_judgment: false
  - id: D3
    description: "Remove deletes the card and its sets and renumbers orders in one transaction; immediate with no sets, danger confirmation with the set count otherwise; Keep and Back change nothing; no orphan set after a racing Log"
    requirement: SESS-08
    verification:
      - kind: unit
        ref: "src/app/commands/sessionExercises.test.ts#removeSessionExercise (SESS-08)"
        status: pass
      - kind: automated_ui
        ref: "src/ui/session/sessionEdit.test.tsx#Swap and remove mid-session (SESS-07, SESS-08)"
        status: pass
    human_judgment: false
  - id: D4
    description: "One-handed ergonomics of the Add row, the 48px Swap and Remove buttons and the full-height search sheet on the phone"
    verification: []
    human_judgment: true
    rationale: "Thumb reach, tap-target feel and keyboard-over-sheet layout need a real device; happy-dom has no layout"

duration: 12min
completed: 2026-12-05
status: complete
---

# Phase 2 Plan 10: Add, Swap and Remove Exercises Summary

**Mid-session Add exercise row, swap-before-sets and remove-with-danger-confirmation, each a single Dexie transaction with typed outcomes (SESS-06, SESS-07, SESS-08)**

## Performance

- **Duration:** 12 min
- **Started:** 2026-12-05T00:30:00Z
- **Completed:** 2026-12-05T00:42:00Z
- **Tasks:** 2
- **Files modified:** 6 (4 created, 2 modified)

## Accomplishments

- `addSessionExercise` appends at `max order + 1` and reports an existing card instead of duplicating; the Add exercise row (56px, dashed) opens the sheet, then expands and scrolls to the new or existing card.
- `swapSessionExercise` replaces the exercise in place only while the card has no sets (`has_sets` refusal inside the transaction, T-02-19), records `swappedFromExerciseId` as the first original and clears it when swapped back.
- `removeSessionExercise` deletes the card and its sets and renumbers the rest in one transaction; `logSet` on the removed card returns `not_found`, so no orphan set (T-02-20, T-02-21). The UI removes at once with no sets and asks with a danger dialog (set count in the body) when sets exist.
- `ExerciseSearchSheet` serves Add and Swap (banner `Replacing {name} in this session only`), closes with Back first and shows `Exercise could not be added. Try again.` under the field on failure.

## Task Commits

1. **Task 1 (tracer): Add exercise end to end** - `1f7aea8` (feat)
2. **Task 2 (TDD): Swap and remove**
   - RED - `d86e0bc` (test): 14 tests, 11 failing
   - GREEN, commands - `159919a` (feat)
   - GREEN, UI - `3acbaba` (feat)

**Plan metadata:** committed with this SUMMARY (docs).

Tracer feedback gate: re-ran `npx vitest run src/ui/session/sessionEdit.test.tsx` (2 passed) and `npm run check` end-to-end after Task 1; passed, expanded.

## TDD Gate Compliance

- **RED:** `src/app/commands/sessionExercises.test.ts` written before the implementation. Run result: 14 tests, 11 failed, 3 passed (the three `addSessionExercise` cases, which were implemented in Task 1). Semantic assessment: every swap and remove case failed with `TypeError: swapSessionExercise/removeSessionExercise is not a function` because the exports did not exist yet. This is a missing-feature failure on the target tests, not a syntax, load or fixture fault, but it is not an assertion failure; the `gsd_run check tdd-red-evidence` classifier was not run (no evidence record was produced), so this RED is self-assessed only.
- **GREEN:** `159919a` makes all 14 pass.
- **REFACTOR:** none needed.

## Files Created/Modified

- `src/app/commands/sessionExercises.ts` - add, swap and remove commands and their outcome types
- `src/app/commands/sessionExercises.test.ts` - 14 command tests (behavior block plus add and not_found cases)
- `src/ui/session/ExerciseSearchSheet.tsx` - Add and Swap bottom drawer around ExerciseSearch
- `src/ui/session/sessionEdit.test.tsx` - 9 happy-dom flow tests (add, duplicate, swap, swap failure, no Swap with sets, Back, remove variants)
- `src/ui/screens/Session.tsx` - Add row, search sheet state, swap and remove handlers, remove ConfirmDialog
- `src/ui/session/ExerciseCard.tsx` - `onSwap` (zero sets only) and `onRemove` icon buttons in the name row

## Decisions Made

- Duplicate pick expands the existing card (the plan's flagged, user-unconfirmed assumption); the same applies to swapping onto an exercise already in the session, which leaves the swapped card unchanged.
- No copy keys were added: `card.swap/remove/add/addFailed`, `dialogs.remove` and `search.titles/swapReplacing/swapScope` already existed.
- Remove dialog title, body and set count are snapshotted when it opens so the live query cannot rewrite them while it closes.

## Deviations from Plan

None - plan executed exactly as written.

Two small notes, not deviations: the RED commit does not typecheck on its own (the test imports exports that do not exist until GREEN), which is inherent to test-first; and the GREEN work is split across two commits (commands, then UI) rather than one.

## Issues Encountered

- A first `npm run check` flagged biome formatting and one `dispatchBack()` call missing its required `{ path, canGoBack }` argument in my test; both fixed before the Task 2 commit.

## Known Stubs

None.

## Threat Flags

None. No new network, auth or trust-boundary surface; mitigations T-02-19, T-02-20, T-02-21 are implemented and tested.

## Phone-only checks (for 02-MANUAL-TESTS.md)

- One-handed reach of the Add exercise row (56px) at the bottom of a long card list, and the 48px Swap and Remove buttons next to a two-line exercise name.
- The search sheet with the soft keyboard open: the result list stays scrollable and the error text under the field stays visible.
- Android Back with the Add/Swap sheet open and with the Remove dialog open: each closes first, the session stays on screen.
- Removing the expanded card with sets: the confirmation reads correctly with a long exercise name, and the next card opens at the same position.
- Scroll behavior: a newly added card scrolls to the top of the list instantly (no animation).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 02-08 (search sections, Done, Create) and 02-09 can proceed; `ExerciseSearch` props were not changed.
- Open item: the user's one-line confirmation that an already-added exercise should expand its card rather than duplicate.
- No e2e spec was added by this plan; Playwright was not run because no e2e file was touched.

## Self-Check: PASSED

- Files present: `src/app/commands/sessionExercises.ts`, `src/app/commands/sessionExercises.test.ts`, `src/ui/session/ExerciseSearchSheet.tsx`, `src/ui/session/sessionEdit.test.tsx`, `src/ui/screens/Session.tsx`, `src/ui/session/ExerciseCard.tsx`
- Commits present on this branch: `1f7aea8`, `d86e0bc`, `159919a`, `3acbaba`
- Acceptance criteria: `transaction('rw'` count 1+ in sessionExercises.ts; `addSessionExercise(` and `ExerciseSearchSheet` in Session.tsx; `has_sets` 2 in the test; `swappedFromExerciseId` 4 in the command; `onSwap` 4 in ExerciseCard; sessionExercises.test.ts 14 passed; sessionEdit.test.tsx 9 passed
- `npm run check` (biome, tsc, 520 tests) and `npm run build` exit 0

---
*Phase: 02-improvised-workout-logging*
*Completed: 2026-12-05*
