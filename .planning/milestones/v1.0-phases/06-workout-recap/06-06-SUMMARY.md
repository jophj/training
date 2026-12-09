---
phase: 06-workout-recap
plan: 06
subsystem: testing
tags: [playwright, e2e, recap, 360px, production-build]
requires:
  - phase: 06-workout-recap
    provides: "06-02 Finish -> recap -> Done, 06-03/04 comparison and exercise figures, 06-07 record tags, 06-08 average RIR"
provides:
  - "e2e/recap.spec.ts: Finish -> recap -> Done -> Train, History -> recap -> Edit session -> Done editing, and the three UI-SPEC 360px backstops, in a production build"
  - "recapNarrowBackup() fixture with a documented volume, e1RM and record-tag derivation"
  - "finishSession() helper that lands on the recap and taps Done"
  - "Every earlier Playwright spec migrated to the recap (full suite 37/37 green)"
affects: [06-09]
actuals:
  tokens: 9000
  tasks: 2
  commits: 2
plan_head_before: 89286910096a0f297ec948da4b41b24de5dd9d23
plan_head_after: b6c32582e5cd1becb63cf6c7809dc5cc5d0e9430
tech-stack:
  added: []
  patterns:
    - "Edit mode is entered through Session menu -> Edit session in every spec that taps a set row"
    - "Recap exercise link (statsCopy.e1rm.openHistory(name)) replaces the card menu as the Exercise history entry"
key-files:
  created:
    - e2e/recap.spec.ts
  modified:
    - e2e/phase4-data.ts
    - e2e/phase5-data.ts
    - e2e/history.spec.ts
    - e2e/exercise-history.spec.ts
    - e2e/stats.spec.ts
    - e2e/session.spec.ts
    - e2e/workouts.spec.ts
key-decisions:
  - "The 360px edit-mode header check accepts either horizontal or vertical clamp overflow on the h1, because lineClamp ellipsises by height, not width"
  - "The two extra failures the plan did not list (history 360px group name, workouts detail heading level) were fixed in the spec, not the app: they are recap-induced test drift"
requirements-completed: [SESS-12, HIST-02]
coverage:
  - id: D1
    description: "Finishing a logged session opens #/history/{id} with the recap and a footer Done; Done lands on Train"
    requirement: "SESS-12"
    verification:
      - kind: e2e
        ref: "e2e/recap.spec.ts#Finish opens the recap and Done returns to Train (SC-1, D-12, D-13)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Opening a session from History shows the same recap without Done; Edit session, edit a set, Done editing shows the edited figures at once"
    requirement: "HIST-02"
    verification:
      - kind: e2e
        ref: "e2e/recap.spec.ts#History opens the same recap; Edit session edits it (SC-2, D-10, D-14)"
        status: pass
    human_judgment: false
  - id: D3
    description: "360px backstops: exercise figure cell with '12,345' and '+1,240', a set row with both record tags, and the edit-mode header with a 40-character label do not overflow or wrap"
    verification:
      - kind: e2e
        ref: "e2e/recap.spec.ts#360 px: exercise figures, both record tags and the edit-mode header fit (backstops)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Existing specs (session, workouts, history, stats, exercise-history) pass with Finish landing on the recap and History editing behind Edit session"
    verification:
      - kind: e2e
        ref: "npm run test:e2e (37 passed)"
        status: pass
    human_judgment: false
duration: 35min
completed: 2026-12-09
status: complete
---

# Phase 6 Plan 06: End-to-end recap proof Summary

**Playwright proof of the recap in a production build: Finish -> recap -> Done -> Train, History -> recap -> Edit session -> Done editing, three 360px backstops on one derived fixture, and every earlier spec migrated (full suite 37/37).**

## Performance

- **Duration:** about 35 min
- **Tasks:** 2
- **Files modified:** 8 (1 created, 7 modified)

## Accomplishments

- `e2e/recap.spec.ts` (3 tests) proves SC-1 and SC-2 against `vite preview`, and holds the three UI-SPEC backstop rows at 360 px: the exercise figure cell ('12,345' with '+1,240') inside its card, both record tags (`Best e1RM`, `Heaviest set`) inside the card box on set 12, and the edit-mode header with a 40-character label (one-line clamped h1, Done editing and Session menu at most 56 px tall, no sideways page scroll).
- `recapNarrowBackup()` builds two same-label sessions whose arithmetic is derived in its doc comment; the spec asserts the rendered figures, and the tags and figures matched the derivation on the first run.
- `finishSession()` now confirms Finish, expects `#/history/<id>`, taps the recap Done, then waits for Train.
- Migrated: session (2 Finish flows), workouts (`confirmFinishInSheet` and the plain Finish), history (`openEditMode` before set taps in 3 tests; Done editing before the back arrow), stats (Edit session before tapping a row), exercise-history (the recap's exercise link replaces the card menu, twice).

## Task Commits

1. **Task 1: End-to-end recap spec with the 360px backstops** - `fdc8a2a` (test)
2. **Task 2: Migrate the existing Playwright specs to the recap** - `b6c3258` (test)

Task 1 is a tracer; its feedback gate was the same `<verify>` re-run (3 passed) and it passed before Task 2 began.

## Files Created/Modified

- `e2e/recap.spec.ts` - three recap tests including the backstops
- `e2e/phase4-data.ts` - `recapNarrowBackup()`
- `e2e/phase5-data.ts` - `finishSession` taps the recap Done
- `e2e/history.spec.ts`, `e2e/stats.spec.ts` - enter edit mode before tapping a set
- `e2e/session.spec.ts`, `e2e/workouts.spec.ts` - Done after Finish
- `e2e/exercise-history.spec.ts` - Exercise history via the recap's exercise link

## Decisions Made

- The edit-mode h1 uses `lineClamp="1"` (ellipsis by height), so the "ellipsis in use" assertion is `scrollWidth > clientWidth || scrollHeight > clientHeight`; the one-line check (height below 32 px) is unchanged.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] history.spec 360px test: stats group name matched two groups**
- **Found during:** Task 2
- **Issue:** `getByRole('group', { name: 'Volume 11,400 kg' })` is a substring match and now also matches the exercise card's 'Working volume 11,400 kg' group (strict mode violation).
- **Fix:** match the summary group with `exact: true`.
- **Files modified:** e2e/history.spec.ts
- **Committed in:** b6c3258

**2. [Rule 3 - Blocking] workouts.spec history detail assertions were for the old detail screen**
- **Found during:** Task 2
- **Issue:** the last step of the TMPL-02 test expected a level-2 exercise heading and the 'Tap a set to edit it.' hint; the recap shows a level-3 exercise heading and the hint only in edit mode.
- **Fix:** assert the level-3 heading and that the hint is absent in the read-only recap.
- **Files modified:** e2e/workouts.spec.ts
- **Committed in:** b6c3258

Neither is listed in the plan's Task 2 steps; both were found by running the five specs and are recap-induced test drift, not application bugs.

**Total deviations:** 2 auto-fixed (2 blocking). **Impact on plan:** none on scope; same five spec files.

## Issues Encountered

None beyond the two above. The plan's hint that port 4173 may be held by a leftover server did not apply; all runs used `E2E_PORT=4174`.

## Known Stubs

None.

## Threat Flags

None. Test code and fixtures only; fixtures go through the real Zod-validated import path (T-06-17 mitigated: every e2e run used `E2E_PORT=4174`, never 4410).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

06-09 can run the full suite (already 37/37 here), regenerate the README screenshots and run the phone checklist (reloaded just-finished recap A6, hardware Back). `docs/screenshots/*.png` were not touched.

## Self-Check: PASSED

- `e2e/recap.spec.ts` present; `recapNarrowBackup` and `recapCopy.done` greps satisfied
- Commits `fdc8a2a`, `b6c3258` on HEAD
- `npm run lint` exits 0, `tsc --noEmit` clean, `npm run test:e2e` 37 passed

---
*Phase: 06-workout-recap*
*Completed: 2026-12-09*
