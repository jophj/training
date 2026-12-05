---
phase: 04-saved-workouts-history
plan: 09
subsystem: ui
tags: [react, chakra-ui, dexie, wouter, history, segment-group]
requires:
  - phase: 04-saved-workouts-history
    provides: "summarizeSessions, HistorySummary, historyCopy.list, formatDuration (04-04); SavedWorkoutList, workoutsCopy (04-05); /history/:sessionId detail route (04-07)"
provides:
  - "loadHistoryPage(db, limit) paged read model and HistoryPage type"
  - "HistoryList: finished sessions newest first, 30 per page, Show more sessions, empty/loading/error states"
  - "WorkoutsSegments: Saved / History segment control navigating with replace"
  - "#/history route inside TabLayout rendering the Workouts tab"
  - "BottomNav per-tab path lists so /history marks Workouts current"
affects: [04-10, 04-11, phase-04 verification]
actuals:
  tokens: 40000
  tasks: 3
  commits: 5
plan_head_before: 03086fbd3f61caa4da2d6d51cc6b5ccda38fedd7
plan_head_after: ed2bf8acdd0d84c5158751942a24821ad242b013
tech-stack:
  added: []
  patterns:
    - "Live query with 'loading'/'error' sentinels and a limit dep: useLiveQuery keeps the previous result while deps change, so the Show more button stays mounted"
    - "BottomNav tabs carry a paths list; Train is the fallback for any route in no other tab's list"
key-files:
  created:
    - src/ui/history/HistoryList.tsx
    - src/ui/history/historyList.test.tsx
    - src/ui/workouts/WorkoutsSegments.tsx
  modified:
    - src/db/historyRepo.ts
    - src/db/historyRepo.test.ts
    - src/ui/screens/Workouts.tsx
    - src/ui/App.tsx
    - src/ui/components/BottomNav.tsx
    - src/ui/copy/workouts.ts
    - src/ui/copy/shell.ts
    - src/ui/shell.test.tsx
key-decisions:
  - "Workouts reads its segment from the route ('/history' means History, anything else Saved) and App registers /history next to /workouts with the same component, so no extra state or provider is needed"
  - "Paging uses a limit state raised by 30 per tap, not an offset: the read always starts at the newest session, so a history edit or delete cannot shift or duplicate rows between pages"
  - "BottomNav keeps href as the tab's first path and derives Train's exclusion list from every other tab's paths"
requirements-completed: [HIST-01]
coverage:
  - id: D1
    description: "Workouts tab shows Saved and History segments (group 'Workouts view'); switching navigates with replace and adds no history entry"
    requirement: HIST-01
    verification:
      - kind: automated_ui
        ref: "src/ui/shell.test.tsx#switches Workouts to History with replace, so the tab adds one history entry"
        status: pass
      - kind: automated_ui
        ref: "src/ui/shell.test.tsx#opens Workouts on the Saved segment with the empty saved list and no Phase 1 line"
        status: pass
    human_judgment: false
  - id: D2
    description: "History list shows finished sessions newest first with date, label and 'volume kg · n sets · duration', never the active session; rows open the session detail"
    requirement: HIST-01
    verification:
      - kind: automated_ui
        ref: "src/ui/history/historyList.test.tsx#lists finished sessions newest first with date, label and figures, never the active one"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/historyList.test.tsx#opens the session detail from a row"
        status: pass
      - kind: unit
        ref: "src/db/historyRepo.test.ts#loadHistoryPage"
        status: pass
    human_judgment: false
  - id: D3
    description: "Paging: 30 rows, Show more sessions only when more exist, 30 more per tap, button stays mounted and focused"
    requirement: HIST-01
    verification:
      - kind: automated_ui
        ref: "src/ui/history/historyList.test.tsx#shows Show more sessions with 31 sessions and one tap lists all 31"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/historyList.test.tsx#adds 30 rows per tap and keeps focus on the button while it exists"
        status: pass
    human_judgment: false
  - id: D4
    description: "Empty, loading and error states of the History list"
    requirement: HIST-01
    verification:
      - kind: automated_ui
        ref: "src/ui/history/historyList.test.tsx#shows the empty heading and body and no button with no finished sessions"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/historyList.test.tsx#shows the error line when the history read fails"
        status: pass
    human_judgment: false
  - id: D5
    description: "Bottom nav marks Workouts current on #/history; unknown routes still mark Train"
    requirement: HIST-01
    verification:
      - kind: automated_ui
        ref: "src/ui/history/historyList.test.tsx#marks Workouts as the current tab on #/history and Train as not current"
        status: pass
      - kind: automated_ui
        ref: "src/ui/history/historyList.test.tsx#still marks Train as the current tab on an unknown route"
        status: pass
    human_judgment: false
  - id: D6
    description: "Phase 1 'No saved workouts yet.' card and string removed from the Workouts tab"
    verification:
      - kind: automated_ui
        ref: "src/ui/shell.test.tsx#opens Workouts on the Saved segment with the empty saved list and no Phase 1 line"
        status: pass
    human_judgment: false
  - id: D7
    description: "At 360px a row with a 40-character label keeps the date on one line and truncates the label; the figures line '11,400 kg · 17 sets · 1 h 12 min' fits on one line"
    verification: []
    human_judgment: true
    rationale: "happy-dom has no layout, so truncation and line fit at 360px need a real viewport (backstop truth, 04-11 360px check)"
duration: 15min
completed: 2026-12-05
status: complete
---

# Phase 04 Plan 09: History list on the Workouts tab Summary

**Workouts tab with Saved / History segments (replace navigation), a paged History list of finished sessions (30 per page, Show more sessions) built on a `limit + 1` read model, `/history` routing, and a bottom nav that keeps Workouts current on `#/history`**

## Performance

- **Duration:** about 15 min
- **Completed:** 2026-12-05
- **Tasks:** 3 (tracer, two TDD tasks)
- **Files modified:** 11 (3 created, 8 modified)

## Accomplishments

- `loadHistoryPage` returns the newest finished sessions by `startedAt` (larger id first on ties), reads one extra row to set `hasMore`, and summarizes the page with `summarizeSessions` (one sets query, one exercises read, one bodyweights read per page). The active session never appears.
- `WorkoutsSegments` is a full-width 48px Chakra `SegmentGroup` ('Workouts view') whose change navigates `/workouts` or `/history` with `replace`, so Android Back leaves the tab instead of stepping between segments (D-39).
- `HistoryList` rows link to `#/history/{id}`: date (no wrap) + label (ellipsis) on line 1, `8,120 kg · 17 sets · 58 min` on line 2, chevron. Shows nothing while loading, the empty heading and body when no finished sessions exist, and the error line when the read throws. `Show more sessions` appears only when more exist, adds 30 per tap and stays mounted.
- `Workouts` renders the segments plus `HistoryList` or `SavedWorkoutList`; the Phase 1 placeholder card and `shellCopy.workouts.empty` are gone. `App` routes `/history` inside `TabLayout`.
- `BottomNav` tabs carry a `paths` list (Workouts: `/workouts`, `/history`), so `#/history` marks Workouts current and Train is still the fallback for unknown routes.

## Task Commits

1. **Task 1: tracer, read model, list, segments, route** - `c0783ca` (feat)
2. **Task 2 RED: paging, list states, tab highlight tests** - `5cad1f9` (test)
3. **Task 2 GREEN: Show more sessions and BottomNav path lists** - `a38017b` (feat)
4. **Task 3 RED: removed placeholder and segment switch tests** - `58da12e` (test)
5. **Task 3 GREEN: remove `shellCopy.workouts.empty`** - `ed2bf8a` (feat)

**Plan metadata:** the commit containing this SUMMARY (docs).

## TDD Gate Compliance

Task 2 RED (`5cad1f9`): `historyRepo.test.ts` and `historyList.test.tsx` were written before the UI paging and BottomNav work. Three UI tests failed for the planned reason: 'shows Show more sessions with 31 sessions…' and 'adds 30 rows per tap…' (no Show more button rendered) and 'marks Workouts as the current tab on #/history…' (`expected null to be 'page'`). The `gsd-tools check tdd-red-evidence` classifier returned `RED_EVIDENCE_OK` (target_test_failed) for the aria-current test. The `loadHistoryPage` table tests, the empty-state test and the error-line test passed immediately: the tracer commit (Task 1) had already shipped `loadHistoryPage`, the empty state and the error sentinel, so those behaviors were pinned by tests rather than driven by RED. Semantic assessment: the failing tests exercised the missing features, not setup or import faults.

Task 3 RED (`58da12e`): 'opens Workouts on the Saved segment…' failed on `expect('empty' in shellCopy.workouts).toBe(false)` (`expected true to be false`). The segment-switch/replace test passed immediately because the tracer already used `replace`. To prove its `window.history.length` assertion is not vacuous, `replace` was temporarily flipped to `false` in `WorkoutsSegments` and the test failed (`expected 8 to be 7`); the change was reverted and never committed.

GREEN commits (`a38017b`, `ed2bf8a`) follow each RED; no REFACTOR commit was needed.

## Files Created/Modified

- `src/db/historyRepo.ts` - `loadHistoryPage`, `HistoryPage`
- `src/db/historyRepo.test.ts` - page boundaries, ties, active session, empty database, figures
- `src/ui/history/HistoryList.tsx` - list, rows, Show more, empty/error/loading
- `src/ui/history/historyList.test.tsx` - order, row link, paging, focus, states, tab highlight
- `src/ui/workouts/WorkoutsSegments.tsx` - Saved / History segment control
- `src/ui/screens/Workouts.tsx` - header, segments, active segment content
- `src/ui/App.tsx` - `/history` route inside `TabLayout`
- `src/ui/components/BottomNav.tsx` - per-tab `paths`
- `src/ui/copy/workouts.ts` - `workoutsCopy.segments`
- `src/ui/copy/shell.ts` - `workouts.empty` removed
- `src/ui/shell.test.tsx` - Workouts cases rewritten; Workouts dropped from the empty-line loop (Stats keeps it)

## Decisions Made

- Segment value comes from the route, not local state, so a reload or deep link to `#/history` opens the History segment.
- Paging is a growing `limit`, not an offset: every page starts at the newest session, so edits and deletes cannot skip or repeat rows.
- Task 1 had to touch `shell.test.tsx` (minimal edit: Workouts case now asserts the saved-list empty heading, Workouts removed from the empty-line loop) because `npm run check` runs the full suite and the placeholder was removed in the same task; Task 3 then added the behavior rows and removed the copy key.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Resume gate redirected the History test to /session**
- **Found during:** Task 1 (historyList.test.tsx)
- **Issue:** Seeding an active session before the first `App` mount makes `ResumeGate` (once per page load) replace the route with `#/session`, so the history rows never rendered.
- **Fix:** The test seeds the finished sessions, mounts, waits for the rows, then inserts the active session and checks the list still shows only the two finished ones. The "never the active session" rule is also covered by the `loadHistoryPage` unit test.
- **Files modified:** `src/ui/history/historyList.test.tsx`
- **Committed in:** `c0783ca`

**2. [Rule 3 - Blocking] Shell test edited in Task 1**
- **Found during:** Task 1 verify (`npm run check`)
- **Issue:** Removing the Phase 1 card from `Workouts` broke two shell test cases that read `shellCopy.workouts.empty`, and the Task 1 verify runs the whole suite.
- **Fix:** Minimal rewrite in Task 1 (see Decisions Made); the Task 3 behavior rows and the copy-key removal stayed in Task 3.
- **Files modified:** `src/ui/shell.test.tsx`
- **Committed in:** `c0783ca`

---

**Total deviations:** 2 auto-fixed (2 blocking, both test-side)
**Impact on plan:** No scope change; the plan's files and behaviors are unchanged.

## Issues Encountered

- `src/ui/session/finishSheet.test.tsx > Finish sheet states > shows the failure line above the footer and keeps the switches when the finish is rejected` failed once in one full `npm run check` run ('Unable to find an element with the text: Update Push') and passed in the next two full runs and three isolated runs. It is outside this plan's files and looks like a load-dependent timing flake; not fixed (scope boundary). Logged here for 04-11 or a later cleanup.
- `npm run check` prints one Biome info (template literal suggestion) in an existing test file (`src/ui/workouts/startFromWorkout.test.tsx`, around line 269); pre-existing, exit code 0.

## Verification

- `npx vitest run src/db/historyRepo.test.ts src/ui/history src/ui/shell.test.tsx src/ui/workouts`: passes (74 tests across 7 files in the final targeted run; `historyRepo.test.ts` + `historyList.test.tsx` alone are 38 tests, plan required at least 14).
- `npm run check`: exit 0 (90 files, 1236 passed, 1 skipped).
- `npm run build`: exit 0.
- Acceptance greps: `path="/history"` in `App.tsx` = 1; `export async function loadHistoryPage` = 1; `HistoryList` in `Workouts.tsx` >= 2; `'/history'` in `BottomNav.tsx` = 1; `limit + 1` in `historyRepo.ts` = 1; `No saved workouts yet.` outside comments in `shell.ts` = 0; `WorkoutsSegments` in `Workouts.tsx` = 2.
- Tracer verified end to end (the list test and `npm run check` re-run) before expansion.
- No Playwright spec was added or touched by this plan and no existing e2e spec references the Workouts tab, so no e2e run was needed.

## Phone-only checks (for 04-MANUAL-TESTS.md)

- At 360px, a History row with a 40-character label keeps the date on one line, truncates the label with an ellipsis, and `11,400 kg · 17 sets · 1 h 12 min` fits on one line (backstop truth).
- On Android, Saved to History to Back leaves the Workouts tab in one press (replace navigation), not back to Saved.
- The Saved / History segment items are comfortably tappable one-handed (48px) and the selected item is clearly distinguishable.
- Show more sessions with 30+ real sessions: the list extends below the button position without the scroll jumping to the top.

## Known Stubs

None.

## Threat Flags

None. No new endpoints, auth paths, file access or schema changes; T-04-22 (30-row pages, `limit + 1` read, one sets query per page) and T-04-23 ('error' sentinel and error line) are mitigated as planned.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 04-10 can add its menu items on the detail route that History rows now link to; no shared files with this plan.
- Visible in History: the saved-workout "open a finished session in History" copy now has a History list to point at.

---
*Phase: 04-saved-workouts-history*
*Completed: 2026-12-05*
