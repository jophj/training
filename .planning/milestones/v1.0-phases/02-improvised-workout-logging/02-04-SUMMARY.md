---
phase: 02-improvised-workout-logging
plan: 04
subsystem: ui
tags: [dexie, react, chakra, wouter, session-start, safe-area, tdd]

requires:
  - phase: 02-improvised-workout-logging
    provides: "02-01 wheel units and loggingCopy; 02-03 useBackClose, insetTop/insetBottom, SearchIcon, CloseIcon"
  - phase: 01-foundation
    provides: "Dexie schema v1, hash-routed tab shell, copy catalogue scan, test render helper"
provides:
  - "normalizeKey, cleanLabel, LABEL_MAX (40), EXERCISE_NAME_MAX (60)"
  - "startSession: one rw transaction, one-active invariant, label casing adoption, StartOutcome union"
  - "sessionRepo: getActiveSession, loadSessionView, loadActiveSessionView, recentLabels, SessionView, SessionCard"
  - "StartSheet (label field, recent-label chips, ExerciseSearch, Back-closable) and a thin ExerciseSearch"
  - "/session full-screen route (outside TabLayout) with header, reserved slots, scroller and one-card accordion"
  - "ExerciseCard shell (expanded/collapsed), Improvise block on Train"
  - "sessionCopy and exercisesCopy full key trees (plus equipmentLabel/muscleLabel helpers)"
affects: [02-05, 02-06, 02-07, 02-08, 02-09, 02-10, 02-11]

plan_head_before: b254ebebe5979e023ccfe0b4d0d7e0b34f2c23bc
plan_head_after: 74d56fd33d469fcc947045806d2cb735eb383a50

actuals:
  tokens: 13600
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Commands take the TrainingDb and run one rw transaction; all outcomes are a discriminated union, never a throw"
    - "Live screens read through useLiveQuery with a 'loading' sentinel (screens) or a stable empty array (lists)"
    - "Single-flight via a ref guard in the Start sheet, backed by the one-active check inside the transaction"
    - "Reserved Phase 3 and later slots are comments plus one 16px spacer, not empty wrapper elements"

key-files:
  created:
    - src/domain/keys.ts
    - src/domain/keys.test.ts
    - src/app/commands/startSession.ts
    - src/app/commands/startSession.test.ts
    - src/db/sessionRepo.ts
    - src/ui/components/ExerciseSearch.tsx
    - src/ui/session/StartSheet.tsx
    - src/ui/session/ExerciseCard.tsx
    - src/ui/session/startFlow.test.tsx
    - src/ui/screens/Session.tsx
    - src/ui/copy/session.ts
    - src/ui/copy/exercises.ts
  modified:
    - src/ui/screens/Train.tsx
    - src/ui/App.tsx

key-decisions:
  - "The tracer shipped keys.ts, startSession and recentLabels in a simpler first form (trim, collapse, lowercase, UTF-16 slice, no casing adoption); Task 2's RED tests then failed on NFKC, surrogate cut and casing adoption, as the plan's 'fix' wording implies"
  - "The selected recent-label chip uses bg.muted fill with border.emphasized outline and semibold text (UI-SPEC colour contract), not the accent subtle style the plan text mentions, because the UI-SPEC reserves accent for a closed list that excludes chips"
  - "An empty search query returns no database rows (shows 'Type an exercise name.'); done-before history for an empty query arrives with 02-08"
  - "Train treats the sessions count as 0 while the first read resolves, so the Phase 1 empty line never waits; the active-session read uses a sentinel so the Improvise block never flashes while a session is active"
  - "cleanLabel drops a space left at the end by the 40-code-point cut"
  - "The destructive error colour in ExerciseSearch is the literal #FF7B7F until 02-07 adds the danger palette"

patterns-established:
  - "Full-screen routes: Flex h=100dvh, header pt={insetTop}, scroller pb=calc(insetBottom + 16px)"
  - "Every sheet registers useBackClose(open, close) before rendering its Drawer"
  - "TAP evidence for the RED gate must avoid multi-line assertion messages (use toBe on single values) or the YAML block fails the classifier"

requirements-completed: [SESS-01, SESS-02, PLAT-03]

coverage:
  - id: D1
    description: "Train's Improvise block opens the Start sheet; a label plus a picked exercise writes ONE active session with its first card and lands on /session with that card expanded; closing the sheet or an empty label writes nothing"
    requirement: SESS-01
    verification:
      - kind: integration
        ref: "src/ui/session/startFlow.test.tsx#Improvise start flow (SESS-01) (2 tests) and 'asks for a label, focuses the field and writes nothing'"
        status: pass
      - kind: unit
        ref: "src/app/commands/startSession.test.ts#startSession (invalid_label, already_active, concurrent starts, exercise_not_found)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Labels are stored NFKC-folded, trimmed, collapsed and capped at 40 code points; a label whose key matches an earlier session adopts its casing (newest startedAt, then id); recent labels are one per labelKey, newest first, at most 8, shown as 48px chips that fill the field"
    requirement: SESS-02
    verification:
      - kind: unit
        ref: "src/domain/keys.test.ts; src/app/commands/startSession.test.ts#startSession and #recentLabels"
        status: pass
      - kind: integration
        ref: "src/ui/session/startFlow.test.tsx#Start sheet recent labels (SESS-02)"
        status: pass
    human_judgment: false
  - id: D3
    description: "/session is outside the tab shell with no nav and no back control, h=100dvh, header padded by insetTop, scroller padded by insetBottom, exactly one card expanded and tapping a collapsed card swaps them; a missing exercise row renders 'Unknown exercise'; no active session redirects to Train"
    requirement: PLAT-03
    verification:
      - kind: integration
        ref: "src/ui/session/startFlow.test.tsx#Live screen layout (D-04, PLAT-03) (4 tests)"
        status: pass
      - kind: other
        ref: "grep acceptance criteria (100dvh, insetTop, aria-expanded); npm run check; npm run build"
        status: pass
    human_judgment: true
    rationale: "Cutouts, gesture bar height, the instant scroll-to-top and thumb reach exist only on the phone; confirm on the OnePlus 7 Pro (02-MANUAL-TESTS.md)"
  - id: D4
    description: "Start sheet closes on Android Back without writing (useBackClose), and every new UI string comes from the copy modules (copy scan passes)"
    requirement: PLAT-03
    verification:
      - kind: unit
        ref: "src/ui/copy/copy.test.ts (catalogue scan over session.ts and exercises.ts; no literal aria-label/placeholder in TSX)"
        status: pass
    human_judgment: true
    rationale: "useBackClose is covered by 02-03's stack tests; the hardware Back press into this sheet needs the phone"

duration: 9min
completed: 2026-12-05
status: complete
---

# Phase 2 Plan 04: Improvise start flow and live screen shell Summary

**Train's Improvise action opens a Start sheet (label field, up to 8 recent-label chips, exercise search); one transaction writes the single active session and its first card, and /session shows an accordion of exercise cards under safe-area insets**

## Performance

- **Duration:** about 9 min
- **Started:** 2026-12-05T00:08Z
- **Completed:** 2026-12-05T00:17Z
- **Tasks:** 3 (tracer, TDD, auto)
- **Files modified:** 14 (12 created, 2 modified)

## Accomplishments

- `startSession` is one `rw` transaction over sessions, sessionExercises and exercises: it refuses a second active session by returning `already_active` with the existing id, refuses a missing exercise, adopts the casing of the newest earlier session with the same `labelKey`, and logs only `error.name` on failure. A concurrent-start test confirms exactly one session results.
- `keys.ts`: `normalizeKey` (NFKC, trim, collapse, lowercase, diacritics kept) and `cleanLabel` (NFKC, trim, collapse, cut to 40 code points without splitting a surrogate pair).
- `sessionRepo.ts`: `loadSessionView` reads session, ordered cards (bulkGet exercises; missing row stays `undefined`) and sets by index; `recentLabels` dedupes by `labelKey` newest first with an explicit id-descending tie-break.
- `StartSheet`: bottom full-height Chakra Drawer, 48px close button, 56px label field (40 max, whitespace collapsed on blur), `Recent labels` chip row, thin `ExerciseSearch` (56px input, name-contains matching, 30-row cap, prefix matches first, `In session` tag). Empty label shows `Enter a session label.`, focuses the field and writes nothing. `useBackClose` closes it on Android Back.
- `/session` route outside `TabLayout`: header `pt={insetTop}`, scroller `pb = insetBottom + 16px`, `h="100dvh"`, accordion with `aria-expanded` collapsed buttons, instant scroll-to-top on expand, redirect to `/` with no active session.
- `sessionCopy` and `exercisesCopy` carry the full UI-SPEC key trees, plus `equipmentLabel(value | null)` and `muscleLabel(value)`.

## Task Commits

1. **Task 1: Improvise, type a label, pick an exercise, land on the live screen (tracer)** - `c5a893d` (feat)
2. **Task 2: Label rules, recent-label chips and start validation (TDD)**
   - RED - `1d9d2fd` (test)
   - GREEN - `a7257ec` (feat)
   - REFACTOR - none needed
3. **Task 3: Live screen layout and accordion under safe-area insets** - `74d56fd` (feat)

Tracer gate: the tracer `<verify>` (vitest for startFlow, shell and copy, then `npm run check`) was re-run end to end after Task 1 and passed ("Tracer verified end-to-end, expanding").

**Plan metadata:** committed with this SUMMARY (docs: complete plan).

## RED evidence (Task 2)

- Command: `npx vitest run --reporter=tap-flat src/app/commands/startSession.test.ts`, exit 1, 12 tests, 3 failed.
- Classifier: `gsd_run check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`) for target `startSession > stores ' push ' as 'Push' when an earlier session was labelled 'Push'`.
- Semantic assessment: the target ran and failed on the planned assertion (stored label `push`, expected `Push`) because casing adoption did not exist yet. The two other `startSession` failures (newest casing wins, startedAt tie-break) are the same missing behaviour. `keys.test.ts` separately failed 3 tests on the planned assertions (NFKC fold of full-width letters twice; surrogate pair split at the cut: actual ended in a lone surrogate). That file's report was not submitted to the classifier because its assertion output contains full-width and lone-surrogate characters the TAP parser rejects ("Non-TAP data"); I read those three assertion messages directly. Tests for already_active, invalid_label, exercise_not_found, recentLabels limit/dedupe/ordering passed already (behaviour the tracer included); one recentLabels tie-order test also passed under fake-indexeddb and GREEN made that order explicit anyway.
- Evidence files live under the ignored `.gsd/tdd-evidence/02-04/` and are removed with the worktree.

## Files Created/Modified

- `src/domain/keys.ts`, `keys.test.ts` - key and label helpers (12 tests)
- `src/app/commands/startSession.ts`, `startSession.test.ts` - the command and 12 tests including `recentLabels`
- `src/db/sessionRepo.ts` - live-query read helpers
- `src/ui/components/ExerciseSearch.tsx` - thin shared search (02-08 extends the body only)
- `src/ui/session/StartSheet.tsx` - Start sheet
- `src/ui/session/ExerciseCard.tsx` - card shell with `aria-expanded` collapsed state
- `src/ui/session/startFlow.test.tsx` - 9 tests (start flow, chips, label error, layout/accordion, redirect, unknown name)
- `src/ui/screens/Session.tsx` - live screen
- `src/ui/screens/Train.tsx`, `src/ui/App.tsx` - Improvise block, `/session` route
- `src/ui/copy/session.ts`, `src/ui/copy/exercises.ts` - copy trees

## Decisions Made

See `key-decisions`. In short: the tracer was deliberately the thin form so Task 2's RED was genuine; the selected chip follows the UI-SPEC colour contract; an empty search query returns no rows until 02-08 adds done-before; reserved slots are comments (plus a 16px spacer for the session volume bar) so later plans do not inherit stray gaps.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Spec conflict] Selected recent-label chip colour**
- **Found during:** Task 2 (StartSheet chips)
- **Issue:** The plan says the chip equal to the field's normalized label "uses the accent subtle style"; UI-SPEC lists accent usage as a closed set that excludes chips and says selected states use `bg.muted` with `border.emphasized` and `fg` at 600.
- **Fix:** Followed the UI-SPEC: `bg.muted`, `border.emphasized`, semibold, plus `aria-pressed`.
- **Files modified:** `src/ui/session/StartSheet.tsx`
- **Committed in:** `a7257ec`

**2. [Rule 2 - Missing critical] cleanLabel trims a space exposed by the cut**
- **Found during:** Task 2 GREEN
- **Issue:** Cutting at 40 code points could leave a trailing space in the stored label (and a label key that differs from the shown text).
- **Fix:** `cleanLabel` drops a trailing space after the cut; added one test (`drops a space left at the end by the cut`) and corrected my own cut test's input so it does not end on a space.
- **Files modified:** `src/domain/keys.ts`, `src/domain/keys.test.ts`
- **Committed in:** `a7257ec`

**3. [Rule 2 - Missing critical] Concurrent-start and accessible-name coverage**
- **Found during:** Task 2
- **Issue:** The threat register (T-02-01) names double taps and two tabs; the plan's test list has no concurrent case. The search input also needed an accessible name.
- **Fix:** Added a two-simultaneous-starts test (exactly one `started`, one `already_active`, one session row); the input's `aria-label` and placeholder come from `sessionCopy.start`.
- **Files modified:** `src/app/commands/startSession.test.ts`, `src/ui/components/ExerciseSearch.tsx`
- **Committed in:** `1d9d2fd`, `c5a893d`

**4. [Rule 3 - Blocking] RED report format**
- **Found during:** Task 2 RED
- **Issue:** The TAP classifier rejected the first report as malformed because a `toMatchObject` assertion produced multi-line YAML text.
- **Fix:** Rewrote that assertion as two single-value `toBe` checks, then re-ran RED and got `RED_EVIDENCE_OK`.
- **Files modified:** `src/app/commands/startSession.test.ts`
- **Committed in:** `1d9d2fd`

---

**Total deviations:** 4 auto-fixed (1 spec conflict, 2 missing critical, 1 blocking)
**Impact on plan:** No scope change; one extra test case and one extra cleanup rule.

## Issues Encountered

- The first `npm run build` is gated by the copy scan (`vitest run src/ui/copy`); it passed with the new copy modules, including curly quotes and `—`, `·`, `…`.
- Existing e2e suite (5 tests: offline, export-import, wheel flick) passes on `E2E_PORT=4174` after the Train change; this plan adds no e2e spec. Port 4174 was free and the server Playwright started was stopped by Playwright; pid 42417 on 4173 and port 4410 were not touched.
- `npm run e2e:install` printed that it fetched a headless shell build; the project config uses the full Chromium channel, as 02-01 recorded.

## Known Stubs

None that block the plan goal. Intentional reserved space, each resolved by a named later plan:

- `src/ui/screens/Session.tsx`: right-side header slot (02-07 adds Finish and the menu) and a 16px spacer for the Phase 3 volume bar.
- `src/ui/session/ExerciseCard.tsx`: right-side name-row slot (02-10 Swap and Remove) and a slot comment for Phase 3 volume lines; the set grid and Log button are 02-06.
- `src/ui/components/ExerciseSearch.tsx`: thin version without ranked sections, done-before or Create (02-08). In a fresh install the `exercises` table has no bundled rows until the seeding plan runs, so the Start sheet finds only existing or custom exercises until then.
- `src/ui/screens/Train.tsx`: with an active session, Train shows no Resume card yet (02-07/02-09 own that); the Improvise block is hidden while a session is active.

## User Setup Required

None - no external service configuration required.

## Threat Flags

None. T-02-01 (double start) is mitigated by the in-transaction one-active check plus the Start sheet's single-flight guard and a concurrent test; T-02-02 (logging) logs only `error.name`; T-02-04 (label input) is bounded by `cleanLabel`. No new packages, endpoints or schema changes (`db.version(1)` untouched).

## Phone checks for 02-MANUAL-TESTS.md

- Open Train, tap Improvise, confirm the Start sheet's close button clears the status bar and the exercise list scrolls above the keyboard (IME) with the label field and search input both reachable.
- Press Android Back with the Start sheet open: it closes, nothing is written, Train remains.
- Start a session, confirm the label header clears the status bar/notch and the last card clears the gesture bar; with several cards, tapping a collapsed card expands it and scrolls it to the top; Back on /session minimises and reopening lands on /session.
- Recent-label chip row scrolls horizontally with the thumb without scrolling the sheet vertically (`touch-action: pan-x`).

## Next Phase Readiness

- 02-05/02-06 can read `loadActiveSessionView` and extend `ExerciseCard` (props unchanged); `ExerciseSearch` props are stable for 02-08.
- `sessionCopy`/`exercisesCopy` trees are complete; later plans may add keys, not rename.
- Bundled-exercise seeding (needed for the Start sheet to find the database exercises) belongs to a later plan in this phase.

## Self-Check: PASSED

- Files created exist: keys.ts, keys.test.ts, startSession.ts, startSession.test.ts, sessionRepo.ts, ExerciseSearch.tsx, StartSheet.tsx, ExerciseCard.tsx, startFlow.test.tsx, Session.tsx, session.ts, exercises.ts (verified before commit).
- Commits `c5a893d`, `1d9d2fd`, `a7257ec`, `74d56fd` are ancestors of HEAD; `git rev-list --count b254ebe..HEAD` = 4 at write time.
- Acceptance criteria re-run: `transaction('rw'` 1, `path="/session"` 1, `Improvise` 1, `sessionCopy` in Train 4, startFlow tests 9 (>= 5), `already_active` in startSession.test 3, `normalize('NFKC')` 1, `recentLabels` in StartSheet 3, `100dvh` 1, `insetTop` 2, `aria-expanded` 1.
- Plan verification: `npm run check` (Biome, tsc, 31 files, 333 tests passed, 1 skipped) and `npm run build` exit 0; existing e2e 5/5 on `E2E_PORT=4174`.
- TDD gate: `test(02-04)` commit `1d9d2fd` precedes `feat(02-04)` commit `a7257ec`; RED_EVIDENCE_OK recorded.

---
*Phase: 02-improvised-workout-logging*
*Completed: 2026-12-05*
