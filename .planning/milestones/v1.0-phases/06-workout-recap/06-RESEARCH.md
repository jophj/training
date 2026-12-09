# Phase 6: Workout Recap - Research

**Researched:** 2026-12-09
**Domain:** Read-only per-session recap on an existing Dexie/React/wouter-hash PWA (as-of baselines, record tags, Finish navigation, Android Back matrix, edit-mode toggle)
**Confidence:** HIGH (every finding is from reading this repo's code this session; the only open items are product interpretations flagged in the Assumptions Log)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

### Recap contents
- **D-01:** The session-level header shows the existing three figures (volume, working sets, duration, from `SessionStats` / `sessionFigures`), one comparison line against the session-level baseline (D-06) with the change in volume, working sets and duration, the session's average RIR (Phase 5 rule: mean of normal and drop sets; hidden for a warm-up-only session), and hard sets per muscle group for this session.
- **D-02:** Hard sets per muscle group use the same horizontal bars as the Stats muscle card (Phase 5), listing **only the groups trained in this session**, in Phase 5's fixed group order. They use Phase 5's display-group table and the `hardSetMaxRirHalves` setting as it stands now. Bars are scaled to the largest group in this session.
- **D-03:** Each exercise row shows its logged sets (kg × reps · RIR, warm-up and drop tagged as in Phase 2's SetRow), then the exercise's working volume and top-set e1RM, each with its change against the exercise baseline (D-07). It reuses Phase 3's `exerciseFigures`, so the recap's e1RM and volume always agree with the live card and the Stats trend.
- **D-04:** Records get a neutral, muted text tag on the set or row: "Best e1RM" (the highest e1RM-eligible set for that exercise) and "Heaviest set" (the highest effective load among working sets, ties broken by more reps, matching Phase 5's "heaviest working set" rule). There is no colour, no "PR", "New" or exclamation, and the copy guard applies. The tag goes on the single set that holds the record.
- **D-05:** Deltas follow the Phase 3/5 display rules: computed from already-rounded values, minus sign U+2212, deltas in `fg` for every sign (colour never grades a result), and '—' when a figure cannot be computed.

### Comparison baseline
- **D-06:** The session-level baseline is "as of that session": the newest finished session with the same `labelKey` and at least one working set **that started before this session** (by `startedAt`, ties by id, the same ordering as `newerThan`). An unlabeled session has no baseline (Phase 3 rule). — **Reversibility:** costly — it defines what every recap's comparison line means. Switching to "latest session" later would make old recaps change as new sessions are logged.
- **D-07:** The exercise baseline is the newest finished session **before this one** that contains the exercise, **under any label**: the same walk as Phase 3's `lastTimeFor`, bounded by this session. The session line is compared by label, but exercise rows are not.
- **D-08:** Record tags mean "best up to and including that session". A set is tagged if no earlier finished session's set for that exercise beat it. An old record keeps its tag after a later session beats it, and the recap of a session never changes because of later sessions (only because of edits to it or to earlier sessions). — **Reversibility:** costly — same reason as D-06.
- **D-09:** With no baseline, the recap shows the figures without deltas and one muted line: "First {label} session" at the session level, "First time" on an exercise row. A first-ever exercise gets no record tags, because every set would otherwise be a "best".

### History detail and editing
- **D-10:** `#/history/:sessionId` opens the read-only recap by default. "Edit session" in the header menu switches to the existing Phase 4 editable view (tap a set to edit it, card menus with Add set, Change exercise, Delete exercise). A Done action in edit mode returns to the recap. The editing commands, sheets and invariants from Phase 4 are unchanged.
- **D-11:** The recap's header menu keeps Edit session, Rename label, Save as workout and Delete session. Each exercise row in the recap opens Exercise history (`#/exercises/:id`, Phase 5). Only set-level and card-level edits need edit mode.

### After Finish
- **D-12:** A successful Finish (`outcome.kind === 'finished'`) navigates with `replace` to `#/history/:sessionId` in a "just finished" variant, so the recap after Finish is the History screen itself. — **Reversibility:** costly — it touches the Android Back matrix in `src/platform/backButton.ts` and the Finish flow tests.
- **D-13:** In the just-finished variant, a "Done" button sits at the bottom (thumb zone). Done, the header back arrow and Android Back all go to Train (`/`, replace). They never lead into the History list or back to `/session`.
- **D-14:** When the same session is opened from History (or Train's last-session card), there is no Done button: the back arrow and Android Back return to where it was opened from, as they do today.
- **D-15:** Discard, and a zero-set Finish that discards, keep today's behaviour: straight to Train with no recap and no notice. The "Update {workout}" toggles in the Finish sheet stay before Finish and are unchanged.

### Claude's Discretion
- How "just finished" is marked (a query parameter such as `?from=finish`, or wouter navigation state). It must survive a reload of the recap only if that is cheap. Otherwise a reloaded recap may behave like the History variant.
- Edit mode is component state (not a route). Android Back in edit mode returns to the recap first. If a sheet is open, Back closes the sheet first (existing `useBackClose`).
- Exercise order in the recap follows the session's card order (`sessionExercises.order`). An exercise card with zero sets is left out of the recap but still appears in edit mode.
- Warm-up sets are listed in the exercise row (tagged), never counted in figures, and never tagged as records.
- The comparison line's exact wording and layout (e.g. '+430 kg · +2 sets · −4 min vs Pull · Tue 1 Dec'). Tapping the baseline date may open that session's recap.
- Whether the average RIR line also shows the baseline session's average RIR ('1.4 · was 1.8'). This is fine if it fits on one line.
- Whether a "best session volume for this label" tag appears in the header (D-04 covers per-exercise records). Include it only if it stays one muted tag.
- Data loading: one `loadSessionRecap(db, sessionId)` read inside `useLiveQuery`, with pure fold functions in `src/domain/recap` (or `src/domain/history`) and table tests. Nothing is cached in the database (research Anti-Pattern 3), so Phase 4 edits show at once.
- New strings go in `src/ui/copy/recap.ts` (or additions to `history.ts`), checked by the copy guard.
- Tests: Vitest table tests for the as-of baselines and record tagging (an earlier record beaten later, a tie, a first-ever exercise, an unlabeled session, a warm-up-only baseline skipped); component tests for the recap, the edit-mode toggle and the Finish navigation; a Playwright e2e that finishes a session, sees the recap, taps Done to reach Train, then opens the session from History and edits a set. Run `npm run screenshots` after the UI change (project convention).

### Deferred Ideas (OUT OF SCOPE)
None. The discussion stayed within the phase scope. (Phase boundary also excludes: sharing or exporting a recap, recap notifications, changing the live workout screen, new stats on the Stats tab.)
</user_constraints>

<phase_requirements>
## Phase Requirements

ROADMAP lists "Requirements: TBD", so no REQ-IDs are mapped. The three success criteria are the scope.

| ID | Description | Research Support |
|----|-------------|------------------|
| SC-1 | Finishing a workout opens a recap of that session instead of dropping back to Train | "Finish navigation" pattern (replace to `/history/:id` with `history.state` flag), race note in Pitfall 2, Back matrix in Pattern 4 |
| SC-2 | Selecting a session in History shows the same recap component, built from the same data | Single `loadSessionRecap` loader + one `SessionDetail` screen (Pattern 1, 5) |
| SC-3 | The recap is neutral and technical | Copy catalog `src/ui/copy/recap.ts` under the copy guard (Pitfall 8, Code Example 6) |

Suggested new requirement text for the planner to add to REQUIREMENTS.md (HIST-04, "Workout recap") is optional; the planner decides.
</phase_requirements>

## Summary

Phase 6 needs **no new package, no schema change and no stored data**. Everything is a read-time fold over the existing Dexie tables (`sessions`, `sessionExercises`, `sets`, `exercises`, `settings`). The existing indexes are sufficient: `[labelKey+startedAt]` on `sessions` for the session-level "as of" baseline, and `[exerciseId+loggedAt]` on `sets` (already consumed by `loadExerciseHistory`) for the per-exercise baseline and record tags. [VERIFIED: src/db/schema.ts:157,159] — `sessions: 'id, status, startedAt, localDate, [labelKey+startedAt], sourceTemplateId'` and `sets: 'id, sessionId, sessionExerciseId, [exerciseId+loggedAt]'`.

The core design is one loader `loadSessionRecap(db, sessionId)` that wraps the existing `loadSessionDetail` (so edit mode and recap share one live query), adds a new bounded baseline function `findBaselineBefore` next to (not replacing) `findBaseline`, and reuses the existing `loadExerciseHistory` per distinct exercise to get every earlier session of that exercise in one range read. All as-of decisions (baseline, record tags) are then pure functions in a new `src/domain/recap/` module that filter that history with a single ordering predicate (`startedAt`, ties by id, the same as `newerThan`). The live-screen functions (`findBaseline`, `lastTimeFor`) are untouched.

Navigation: the "just finished" marker must be **`history.state`, not a query parameter**. wouter's hash `navigate` writes `?search` into the real `location.search` (before the `#`) and never clears it on later navigations, so a `?from=finish` would leak into every later URL. `history.state` is per-entry, survives reload, survives the push to Exercise history and the Back return, and the app already stamps state through `stateForNavigation(replace, extra)`. The Back matrix needs one new optional context flag and one new action.

**Primary recommendation:** Build `src/domain/recap/*` (pure, table-tested) + `loadSessionRecap` in `src/db/recapRepo.ts` + a `Recap` presentational component, keep `SessionDetail` as the single route component with an `editing` boolean (edit mode renders the existing `DetailBody` content), mark the post-Finish entry with `history.state.trainingRecapFrom === 'finish'`, and add a `recapAfterFinish` flag to `dispatchBack`.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| As-of session baseline, exercise baseline, record tags, hard sets per group, average RIR | Domain (pure `src/domain/recap`) | — | Integers in, integers out; no clock or DB; table-testable (project pattern: pure folds + thin repo reads) |
| Reading earlier sessions bounded by "before this one" | Repo (`src/db/comparisonRepo.ts`, `src/db/recapRepo.ts`) | Dexie indexes (existing) | Only the repo layer touches Dexie; indexes already exist |
| One data loader for the recap and edit mode | Repo (`loadSessionRecap`) | `useLiveQuery` in the screen | Live re-run on any table change so Phase 4 edits show at once; nothing persisted |
| Recap rendering, delta formatting, tags | UI (`src/ui/history/Recap*.tsx`, `src/ui/copy/recap.ts`) | Domain formatters (`formatDeltaTenths`, `wholeKg`) | Copy catalog + copy guard apply to all strings |
| Edit-mode toggle | UI component state in `SessionDetail` | `useBackClose` | Not a route (locked); Back closes edit mode via the existing back-handler stack |
| "Just finished" marker | Platform (`history.state` via `src/platform/inAppHistory.ts`) | UI reads it once at mount | Per-entry, reload-safe, no URL leak |
| Finish navigation | UI (`SessionHeader.confirmFinish`) | wouter `navigate` with `replace` + `state` | Existing call site |
| Android Back for the just-finished variant | Platform (`src/platform/backButton.ts`) | `BackButtonBridge` in `App.tsx` | Back matrix is centralised in `dispatchBack` |

## Standard Stack

No new libraries. All versions are already installed and pinned in package.json. [VERIFIED: package.json] `"dexie": "4.4.7"`, `"dexie-react-hooks": "4.4.0"`, `"wouter": "3.13.0"`, `"@chakra-ui/react": "3.38.0"`, `"react": "19.3.1"`, `"@capacitor/app": "9.0.2"`; dev: `"@playwright/test": "1.65.2"`, `"fake-indexeddb": "6.2.8"`. Local node is v26.13.0 and `npx vitest run` works (36 tests passed in the two files run this session). [VERIFIED: shell]

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Dexie + dexie-react-hooks | 4.4.7 / 4.4.0 | `loadSessionRecap` inside `useLiveQuery` | Existing pattern for every read model (`loadSessionDetail`, `loadStatsInput`) |
| wouter (hash) | 3.13.0 | Route `/history/:sessionId`, navigate with `{ replace, state }` | Already routes the app via `useTrackedHashLocation` |
| Chakra UI v3 | 3.38.0 | Recap UI from style props and existing primitives | Locked project decision (CLAUDE.md): no hand-written CSS |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `history.state` flag | `?from=finish` query | Rejected: see Pitfall 1 (query leaks into `location.search`, never cleared) |
| New route `/history/:id/edit` | `editing` component state | Locked by CONTEXT (edit mode is component state) |
| Persisted recap rows | Compute on read | Locked: nothing cached (Phase 4 edits must show at once) |

**Installation:** none.

## Package Legitimacy Audit

No external packages are installed in this phase. Packages removed due to SLOP: none. Packages flagged SUS: none.

## Architecture Patterns

### System Architecture Diagram

```
 Finish tap (SessionHeader.confirmFinish)
   |  finishSession() -> { kind: 'finished' }
   |  navigate('/history/<id>', { replace: true, state: { trainingRecapFrom: 'finish' } })
   v
 #/history/:sessionId  ---- also reached from History list / Train LastSessionCard (push)
   |
   v
 SessionDetail (route component)
   |  useLiveQuery(loadSessionRecap(db, id))  <-- re-runs on ANY read-table change
   |      |
   |      +--> loadSessionDetail(db,id)            (view, figures, cardFigures, workoutName)  [existing]
   |      +--> findBaselineBefore(db, session)     ([labelKey+startedAt] <= this session)    [new, next to findBaseline]
   |      +--> loadExerciseHistory(db, exerciseId) x each distinct exercise with sets         [existing]
   |      +--> loadStatsSettings(db)               (hardSetMaxRirHalves)                      [existing]
   |      +--> loadBodyweights(db)                                                            [existing]
   |
   |  buildSessionRecap(...)  (pure, src/domain/recap)
   |      session figures + as-of baseline figures + deltas
   |      mean RIR (this + baseline), hard sets per group (this session)
   |      per exercise: figures, as-of exercise baseline, deltas, record tags
   v
 editing === false  -> <Recap/>  (read-only; Done button iff just-finished)
 editing === true   -> existing Phase 4 body (HistoryExerciseCard, EditSetSheet, ...)  [unchanged]
   |
   +-- exercise row tap  -> push #/exercises/:id (Phase 5)  -> Back returns to this entry (state intact)
   +-- Done / back arrow / Android Back (just-finished) -> navigate('/', { replace: true })
   +-- back arrow / Android Back (History variant) -> leaveRoute / history-back (as today)
   +-- Android Back in edit mode -> useBackClose handler -> setEditing(false)
```

### Recommended Project Structure
```
src/
├── domain/recap/
│   ├── order.ts            # startedBefore(a, b): the one "before this session" predicate
│   ├── exerciseAsOf.ts     # exercise baseline + record tags from loadExerciseHistory output
│   ├── sessionRecap.ts     # buildSessionRecap(): composes figures, deltas, mean RIR, muscle rows
│   ├── muscleSession.ts    # hard sets per display group for ONE session (reuses isHardSet/groupOf)
│   └── *.test.ts           # table tests
├── db/
│   ├── comparisonRepo.ts   # + findBaselineBefore (findBaseline/lastTimeFor unchanged in behaviour)
│   └── recapRepo.ts        # loadSessionRecap(db, sessionId)
├── platform/
│   ├── inAppHistory.ts     # + RECAP_FROM_KEY helpers (read/stamp the just-finished flag)
│   └── backButton.ts       # + recapAfterFinish ctx flag and 'replace-train' action
└── ui/
    ├── copy/recap.ts       # all new strings (copy guard walks ./*.ts automatically)
    ├── history/Recap.tsx, RecapExerciseRow.tsx, RecapMuscleBars.tsx (names are the planner's)
    ├── stats/MuscleBarRow.tsx   # extracted presentational bar row shared with MuscleGroupCard
    └── screens/SessionDetail.tsx # recap default + editing state
```

### Pattern 1: One loader, one live query, two views
**What:** `loadSessionRecap` returns `{ detail: SessionDetailData, recap: SessionRecap | null }` (`recap` is null for an active session, which the screen already redirects to `/session`). The existing `SessionDetail` keeps its LOADING/FAILED/null/active handling; `DetailBody` is split into the shared header+sheets and either `<Recap/>` or the existing card list, selected by `editing`.
**When:** Always. Edit mode reuses `detail` (cards, `cardFigures`, `workoutName`) so there is a single read.
**Example:** see Code Example 1.

### Pattern 2: "As of" via one ordering predicate, applied in memory
**What:** Do not use `loggedAt` or index upper bounds to decide "before this session" for exercise-level data. Read the exercise's full finished history once (`loadExerciseHistory`, already one plain index range read plus one `bulkGet`) and filter with `startedBefore(candidate, session)`. The same read supplies both the baseline (D-07) and the earlier-best figures for record tags (D-08), which need *all* earlier sessions anyway.
**Why:** `startedBefore` is exactly `newerThan(session, candidate)` of `comparisonRepo` [VERIFIED: src/db/comparisonRepo.ts:15-17] `a.startedAt > b.startedAt || (a.startedAt === b.startedAt && a.id > b.id)`, so D-06, D-07 and D-08 all use the same ordering and cannot disagree. The `loggedAt` index walk of `lastTimeFor` is equivalent on non-overlapping data (history edits never write `loggedAt` of existing sets and `pastSetStamp` keeps new sets inside the session; [VERIFIED: src/app/commands/historyEdit.ts:128-129] "`loggedAt`, `index`, `exerciseId` and the ids are never written"), so a parity test against `lastTimeFor` for the newest session is a valid guard.
**Cost:** one exercise's full set history per exercise in the recap (hundreds to low thousands of rows for a long-used lift); the Exercise history page already does this.

### Pattern 3: Session-level as-of baseline next to `findBaseline`
**What:** Add `findBaselineBefore(database, session)`: `[labelKey+startedAt]` range from `[labelKey, Dexie.minKey]` to `[labelKey, session.startedAt]` **inclusive on both ends** (so equal-`startedAt` ties are visible), then filter `status === 'finished' && id !== session.id && startedBefore(c, session)`, sort newest first, and take the first with a working set. Extract the existing "first candidate that has a working set, return `{session, sets, exercises}`" loop from `findBaseline` into a shared private helper so both use identical skip rules (warm-up-only session skipped, unlabeled returns null).
**Do not** add an optional parameter to `findBaseline`; leave its signature and callers (`useSessionComparison`) alone and let `comparisonRepo.test.ts` (existing) guard the extraction.
**Dexie note:** `between(lower, upper, includeLower?, includeUpper?)` [VERIFIED: node_modules/dexie/dist/dexie.d.ts:115]. Pass `true, true` explicitly rather than rely on defaults (the default upper-inclusive behaviour is [ASSUMED] from training memory).

### Pattern 4: Just-finished marker and the Back matrix
**Marker:** `history.state` key. Existing state stamping: `stateForNavigation(replace, extra)` spreads `extra` and adds `trainingInAppDepth` [VERIFIED: src/platform/inAppHistory.ts:11] `const DEPTH_KEY = 'trainingInAppDepth';` and `useTrackedHashLocation` forwards `options.state` into it. wouter's `useLocation().navigate(to, opts)` passes `opts` through to the hook's `navigate` [VERIFIED: node_modules/wouter/src/index.js:80] `router.aroundNav(navigate, absolutePath(to, router.base), opts)`. So:
`navigate(`/history/${id}`, { replace: true, state: { [RECAP_FROM_KEY]: 'finish' } })`.
Read it once at mount with a helper in `inAppHistory.ts` that returns true only when `window.history.state[RECAP_FROM_KEY] === 'finish'` (strict equality; anything else is false). `replace` keeps the current in-app depth, so the entry that was `/session` becomes the recap at the same depth.

**Back matrix (`src/platform/backButton.ts`):** current union [VERIFIED: src/platform/backButton.ts:9] `export type BackAction = 'closed' | 'minimize' | 'history-back' | 'replace-fallback';` and signature [VERIFIED: src/platform/backButton.ts:47] `export function dispatchBack(ctx: { path: string; canGoBack: boolean }): BackAction {`. Required changes:

| State when Back is pressed | Result |
|---|---|
| any sheet/dialog/menu/edit-mode handler registered | `'closed'` (top of stack runs) — unchanged |
| `/session` | `'minimize'` — unchanged |
| just-finished recap (`/history/:id` + flag), no handler open | **new `'replace-train'`**: `replaceTo('/')` |
| History-variant recap, `canGoBack` | `'history-back'` — unchanged (D-14) |
| History-variant recap, no history (deep link) | `'replace-fallback'` to `/history` — unchanged |

Add an **optional** `recapAfterFinish?: boolean` to the ctx (existing callers/tests that pass `{ path, canGoBack }` keep compiling; the existing test calls `dispatchBack({ path: '/history/push-1', canGoBack: false })` [VERIFIED: src/ui/history/sessionDetail.test.tsx, "closes an open sheet on Android Back"]). `installBackButton(getPath, replaceTo)` gets an optional third getter (`getRecapAfterFinish`, default `() => false`) so its existing tests are unaffected; `BackButtonBridge` in `App.tsx` passes the `history.state` reader. The in-screen back arrow for the just-finished variant must call `navigate('/', { replace: true })` itself (not `useLeave`/`leaveRoute`, which would `history.back()` to whatever lies behind the replaced `/session` entry, or fall back to `/history` at depth 0).

### Pattern 5: Edit mode
`const [editing, setEditing] = useState(false)`; `useBackClose(editing, () => setEditing(false))`. Sheets opened inside edit mode register their own handlers later, so the LIFO stack [VERIFIED: src/platform/backButton.ts, module-level `stack`, `dispatchBack` does `stack.pop()`] closes the sheet first, then edit mode, then the route-level rule. Header menu: Edit session (recap mode) / Done (edit mode) per D-10. The existing `DetailBody` body (HistoryExerciseCard list, EditSetSheet, announcements, `liveCard` lookup) is kept as the edit branch with no behavioural change.

### Anti-Patterns to Avoid
- **Reading "latest" instead of "as of":** never call `findBaseline`/`lastTimeFor` from the recap; they return the newest session and would make old recaps drift (D-06/D-08 reversibility: costly).
- **Persisting recap rows or tags:** forbidden; compute on read.
- **A second muscle table or hard-set rule:** reuse `groupOf`, `GROUP_ORDER`, `isHardSet`.
- **Using `?from=finish`:** see Pitfall 1.
- **Navigating after `await appRestService.clear()`:** see Pitfall 2.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Session volume / sets / duration | New sums | `sessionFigures`, `workingSetCount`, `durationMinutes`, `sessionBodyweightCentikg` (`src/domain/history/figures.ts`) | Same numbers as Train and History list |
| Exercise volume / top e1RM / working count | New math | `exerciseFigures(sets, loadType, bodyweightCentikg)` | D-03: must agree with live card and Stats trend |
| Top e1RM set of one session | New loop | `sessionTopSet` (strict `>`, lower index wins a tie) | Same tie rule as `topE1rmTenths` |
| Heaviest working set | New comparison | `exerciseBests(views, loadType).heaviest` / the same `(effective load, reps)` comparison | D-04 says match Phase 5 |
| Earlier sessions of an exercise | Custom index walk | `loadExerciseHistory(db, exerciseId)` + `exerciseSessions` | Already one range read, finished-only, set-ordered, with bodyweights |
| Hard-set test, group lookup, group order | Re-implement | `isHardSet(set, maxRirHalves)`, `groupOf`, `GROUP_ORDER` | Phase 5 rules; `hardSetMaxRirHalves` from `loadStatsSettings` |
| Mean RIR | Re-derive | Export a small `meanRirTenths(sets)` from `avgRir.ts` and make its private `sessionMeans` call it | One rounding rule: `divRound(10 * sumHalves, 2 * count)` over `isCountableSet` sets |
| Delta text | New formatters | `formatDeltaTenths` (e1RM); signed whole-kg / int differences computed on rounded values with U+2212 | D-05 |
| Back handling in edit mode / sheets | Custom listener | `useBackClose` | Existing LIFO stack |
| Hash navigation with state | Direct `history.pushState` | `navigate(to, { replace, state })` through `useTrackedHashLocation` | Keeps the in-app depth stamp consistent |

**Key insight:** every number in the recap already has an owner function. The recap's job is only *which sessions are in scope* (the "as of" filter) and *composition*; if a planned task writes new volume, e1RM, hard-set or rounding code, it is wrong.

## Common Pitfalls

### Pitfall 1: `?from=finish` leaks into the real URL
**What goes wrong:** wouter's hash `navigate` splits `to` at `?` and assigns the search part to `url.search` (the part *before* the `#`), and only when `search !== undefined`. [VERIFIED: node_modules/wouter/src/use-hash-location.js:27,32] `const [hash, search] = to.replace(hashPrefix, "").split("?");` and `if (search !== undefined) url.search = search;`. `currentHashLocation` returns only the hash part [VERIFIED: use-hash-location.js:22] `const currentHashLocation = () => "/" + location.hash.replace(hashPrefix, "");`. So the query never reaches `useLocation()`/route matching, is read via `useSearch` from `location.search`, and every later navigation that has no `?` keeps the stale `?from=finish` in the URL (it also rides into later entries and reloads).
**How to avoid:** use `history.state` (Pattern 4). It is per-history-entry, so the Exercise-history push and Back return behave correctly, and it survives a reload in Chromium/WebView.
**Warning signs:** the Train URL still shows `?from=finish`; Done appears on a recap opened later from History.

### Pitfall 2: The live `/session` screen races the Finish navigation
**What goes wrong:** `Session` renders `<Redirect to="/" replace />` when the active-session live query returns null [VERIFIED: src/ui/screens/Session.tsx:288]. `confirmFinish` currently does `await appRestService.clear()` before `navigate('/', { replace: true })` [VERIFIED: src/ui/session/SessionHeader.tsx:91]. After the Finish transaction commits, the redirect can fire to `/` first, producing a visible Train flash before the recap; the end state is still the recap (both are `replace`), but the flash is a regression.
**How to avoid:** in `confirmFinish`, navigate to the recap **immediately** when `outcome.kind === 'finished'`, then run `appRestService.clear()` (it touches no React state). Keep `discarded` and `failed` exactly as today (D-15). Add a test that the hash after Finish is `#/history/<id>` and that the flag is present in `window.history.state`.

### Pitfall 3: "Contains the exercise" and warm-up-only baselines
**What goes wrong:** the session-level baseline skips sessions with no working set (SESS-05), but `lastTimeFor` (the walk D-07 names) does **not** skip a session where the exercise has only warm-ups; its sets include warm-ups. If the recap skipped them, the exercise row would disagree with the live card's "Last:" line.
**How to avoid:** exercise baseline = newest earlier finished session with any set of the exercise (warm-ups count), matching `lastTimeFor`; its figures then may be 0 volume and null e1RM, which render as '—' deltas (D-05). Session-level baseline = skip warm-up-only sessions. Test both. (See Open Question 2.)

### Pitfall 4: Tie semantics of record tags
**What goes wrong:** D-08 ("tagged if no earlier session's set beat it") can be read as `>=`, which would tag a repeated identical top set every session. Phase 5 gives the record to the **earlier** holder on a tie [VERIFIED: src/domain/stats/exerciseHistory.ts:60-76 doc comment] "an equal best keeps the earlier session" and for heaviest [VERIFIED: exerciseHistory.ts:86-90] "ties by more reps, then the earlier set in session order and set index". Exercise history's Best sets card then points at a different set than the recap tag.
**How to avoid:** tag only on a **strict** improvement over the earlier best (`tenths >` for e1RM; `load >` or `load ===` with `reps >` for heaviest), and only when an earlier best exists (generalises D-09 and avoids "beating nothing" when earlier sessions hold only warm-ups). Within the current session, the single tagged set is the first by set index on a tie (`sessionTopSet` rule). Put the strictness in one predicate so changing it is one line (Assumption A1).

### Pitfall 5: Bodyweight exercises with no bodyweight set
**What goes wrong:** `exerciseFigures` with bodyweight 0 returns added-load-only figures; the live card renders a bare bodyweight set's 0 as '—' via `bodyweightUnknown`. [VERIFIED: src/ui/session/ExerciseComparison.tsx, `unknownIfZero`] The recap would show "0 kg" or a −X delta.
**How to avoid:** reuse the same rule: `bodyweightOnOrBefore(...).known` false and `loadType === 'bodyweight'` → treat a 0 volume / 0 e1RM as unknown ('—', no delta). At session level reuse the `useSessionComparison` condition (a working bodyweight set with unknown bodyweight) to show the existing `volumeCopy.session.bodyweightMissing` line.

### Pitfall 5b: Baseline sessions are valued with their own bodyweight and current `loadType`
Use `sessionFigures({ session: baseline.session, sets: baseline.sets, loadTypeOf: from baseline.exercises, bodyweights })` and `exerciseFigures(baselineSets, loadType, bodyweightOf(baselineSession))`, exactly as `useSessionComparison` / `useExerciseComparison` do, so a recap's baseline equals what the live screen showed.

### Pitfall 6: Existing tests and e2e assume the edit view at `#/history/:id`
Tests that open `#/history/:id` and tap set rows or card menus now need an "Edit session" step first: `sessionDetail.test.tsx` (19 refs), `exerciseHistoryEntry.test.tsx` (7; the card-menu "Exercise history" item moves to the recap row), `sessionStructure.test.tsx`, `editLoggedSet.test.tsx` (check; it may be the live screen), `exerciseHistoryPage.test.tsx` (1). E2E: `history.spec.ts`, `exercise-history.spec.ts` (goto `#/history/${newest}` at :103, URL assertions at :117,:128), `stats.spec.ts` (goto at :383, :416), `workouts.spec.ts` (1). `historyCopy.detail.hint` ("Tap a set to edit it.") must appear only in edit mode.
**Finish-lands-on-Train assertions that must change** (they now land on the recap): `lifecycleFlow.test.tsx:133`, `finishSheet.test.tsx:178,198,375` (the `['#/', '']` checks; discard cases at `lifecycleFlow.test.tsx:190,246` stay), and e2e `phase5-data.ts` `finishSession` helper (used by `stats.spec.ts`), `session.spec.ts` (two Finish flows), `workouts.spec.ts` (`confirmFinishInSheet` and one plain-dialog Finish), and the `history.spec.ts` 360 px Finish sheet check (that one only opens the sheet and asserts layout, then likely needs no change). The helper should tap Done (or navigate to `#/`) so downstream steps still start from Train.

### Pitfall 7: Do not re-run heavy reads per render
`useLiveQuery` re-runs the whole loader on any change to a table it read; recap data is small, but `buildSessionRecap` is pure and should run in `useMemo` keyed on the loader result, not inside the query, so settings changes do not need a re-read of history. (Reading `hardSetMaxRirHalves` inside the loader is simplest and correct; it re-runs when the setting changes.)

### Pitfall 8: Copy guard and Biome
New strings live in `src/ui/copy/recap.ts`; the guard walks every `./*.ts` in `src/ui/copy` automatically [VERIFIED: src/ui/copy/copy.test.ts:125-127] `import.meta.glob('./*.ts', { eager: true })` excluding `./rules.ts` and `*.test.ts`. It bans `!`, emoji and terms including `great`, `nice`, `milestone`, `achievement`, `streak`, `badge`, `crush`, `proud`. "Best e1RM", "Heaviest set", "First time", "First {label} session" pass. [VERIFIED: src/ui/copy/rules.ts WHOLE_WORD_TERMS] Note `historyCopy` header comment says "no record wording" (Phase 4); that comment should be updated, the guard itself does not ban "best". TSX may not use literal `aria-label`/`title`/`alt`/`placeholder`/`label` strings (guard) or JSX text children (Biome `noJsxLiterals`). Function leaves are called with `0, 1, 2, 'x'` by the guard, so copy functions must tolerate those arguments (e.g. `(label: string)` receives `0`).

### Pitfall 9: `useLeave` for the History variant, explicit navigate for just-finished
`useLeave` = `leaveRoute`: `history.back()` when in-app depth > 0, else replace to `backFallback(path)`. For the History variant (D-14) keep it. For the just-finished variant do not (Pattern 4). Also decide delete behaviour: current code navigates to `/history` after Delete session; from the just-finished variant that would put the History list behind the user, contradicting D-13's spirit (Open Question 3).

## Code Examples

Skeletons only; every field/type name below was read this session. Planner/executor fills in details.

### 1. Loader (`src/db/recapRepo.ts`)
```ts
// Types read this session: SessionDetailData (src/db/historyRepo.ts:95-102), Baseline (comparisonRepo.ts:8-13),
// ExerciseHistoryInput (exerciseHistoryRepo.ts:6-12), StatsSettings (settingsRepo.ts:59-62).
export type SessionRecapData = { detail: SessionDetailData; recap: SessionRecap | null };

export async function loadSessionRecap(database: TrainingDb, sessionId: string) {
  return database.transaction(
    'r',
    [database.sessions, database.sessionExercises, database.sets, database.exercises,
     database.templates, database.settings],
    async (): Promise<SessionRecapData | null> => {
      const detail = await loadSessionDetail(database, sessionId);
      if (detail === null) return null;
      const { session, cards } = detail.view;
      if (session.status !== 'finished') return { detail, recap: null };
      const [baseline, settings, bodyweights] = [
        await findBaselineBefore(database, session),
        await loadStatsSettings(database),
        await loadBodyweights(database),
      ];
      const histories = new Map<string, ExerciseHistoryInput['sessions']>();
      for (const id of new Set(cards.filter((c) => c.sets.length > 0).map((c) => c.sessionExercise.exerciseId))) {
        histories.set(id, (await loadExerciseHistory(database, id)).sessions); // sequential awaits inside the tx
      }
      return { detail, recap: buildSessionRecap({ view: detail.view, baseline, histories,
        bodyweights, hardSetMaxRirHalves: settings.hardSetMaxRirHalves }) };
    },
  );
}
```
`loadExerciseHistory` opens its own `'r'` transaction on `[sets, sessions, exercises, settings]`, a subset of the outer scope, so it nests. Keep the awaits sequential (no `Promise.all`) inside the transaction. The screen wraps the call in `try/catch` returning the existing `FAILED` sentinel, as `SessionDetail` does today.

### 2. Ordering predicate (`src/domain/recap/order.ts`)
```ts
import type { Session } from '../../db/schema';
/** True when `a` started before `b`: startedAt, equal values by id (the inverse of comparisonRepo's newerThan). */
export function startedBefore(a: Pick<Session, 'startedAt' | 'id'>, b: Pick<Session, 'startedAt' | 'id'>): boolean {
  return a.startedAt < b.startedAt || (a.startedAt === b.startedAt && a.id < b.id);
}
```

### 3. Session-level baseline (`comparisonRepo.ts`, new export)
```ts
export async function findBaselineBefore(database: TrainingDb, session: Session): Promise<Baseline | null> {
  if (session.labelKey === '') return null;               // Phase 3 rule, same as findBaseline
  const candidates = await database.sessions
    .where('[labelKey+startedAt]')
    .between([session.labelKey, Dexie.minKey], [session.labelKey, session.startedAt], true, true)
    .toArray();
  const newestFirst = candidates
    .filter((c) => c.status === 'finished' && c.id !== session.id && startedBefore(c, session))
    .sort((a, b) => (newerThan(a, b) ? -1 : newerThan(b, a) ? 1 : 0));
  return firstWithWorkingSet(database, newestFirst);       // extracted from findBaseline's loop, behaviour identical
}
```

### 4. Exercise as-of (`src/domain/recap/exerciseAsOf.ts`)
```ts
export type RecordTag = 'bestE1rm' | 'heaviest';
export function exerciseAsOf(input: {
  session: Session; sets: SetEntry[]; loadType: LoadType;
  history: ExerciseHistoryInput['sessions']; bodyweights: Bodyweight[];
}) {
  const earlier = input.history.filter((h) => h.session.id !== input.session.id && startedBefore(h.session, input.session));
  const views = exerciseSessions({ sessions: earlier, bodyweights: input.bodyweights }, input.loadType); // newest first
  const baselineView = views[0] ?? null;                   // D-07: any label, warm-ups count (parity with lastTimeFor)
  const earlierBestTenths = views.reduce<number | null>((best, v) => {
    const top = sessionTopSet(v.sets, (s) => effectiveLoadCentikg(input.loadType, s.weightCentikg, v.bodyweightCentikg));
    return top !== null && (best === null || top.tenths > best) ? top.tenths : best;
  }, null);
  const earlierHeaviest = exerciseBests(views, input.loadType).heaviest;   // {loadCentikg, set.reps}
  // current top set = sessionTopSet(...); tag only if earlierBestTenths !== null && top.tenths > earlierBestTenths
  // current heaviest = first countable working set by (load desc, reps desc, index asc); tag only if
  //   earlierHeaviest !== null && (load > e.load || (load === e.load && reps > e.set.reps))
  // returns { baselineView, tags: Map<setId, RecordTag[]> }  (one set may hold both tags)
}
```
`exerciseBests` sorts by `compareChronological` (localDate first); for "best among earlier sessions" only the *values* matter, so that is safe.

### 5. Hard sets per group for one session (`src/domain/recap/muscleSession.ts`)
```ts
// Reuses: groupOf(primaryMuscle), GROUP_ORDER, isHardSet(set, maxRirHalves), isCountableSet(set)
// A group is "trained" when it has >= 1 countable working set (warm-up-only groups are omitted);
// its value is the hard-set count (may be 0). Rows: GROUP_ORDER filtered, then 'other' only if present.
// Scale: percent = value / max(values in this session) * 100; all zero -> 0%.
```
Hard-set threshold: `hardSetMaxRirHalves` default `6` (RIR 3) [VERIFIED: src/db/settingsRepo.ts:55] `export const HARD_SET_MAX_RIR_HALVES_DEFAULT = 6;`.

### 6. Finish navigation and flag (`SessionHeader.confirmFinish`, `inAppHistory.ts`)
```ts
// inAppHistory.ts
export const RECAP_FROM_KEY = 'trainingRecapFrom';          // new key, namespaced like DEPTH_KEY
export function recapAfterFinish(): boolean {
  const s: unknown = window.history.state;
  return typeof s === 'object' && s !== null && (s as Record<string, unknown>)[RECAP_FROM_KEY] === 'finish';
}
// SessionHeader.confirmFinish, outcome.kind === 'finished':
void requestBackup('session-finished');
navigate(`/history/${view.session.id}`, { replace: true, state: { [RECAP_FROM_KEY]: 'finish' } });
await appRestService.clear();   // after navigate (Pitfall 2); 'discarded' and 'failed' unchanged
```
```ts
// backButton.ts (additive)
export type BackAction = 'closed' | 'minimize' | 'history-back' | 'replace-fallback' | 'replace-train';
export function dispatchBack(ctx: { path: string; canGoBack: boolean; recapAfterFinish?: boolean }): BackAction {
  const top = stack.pop();
  if (top) { top.close(); return 'closed'; }
  if (ctx.path === '/session') return 'minimize';
  if (ctx.recapAfterFinish === true && /^\/history\/[^/]+$/.test(ctx.path)) return 'replace-train';
  if (ctx.canGoBack) return 'history-back';
  return backFallback(ctx.path) === null ? 'minimize' : 'replace-fallback';
}
// installBackButton: handle 'replace-train' -> replaceTo('/'); read the flag via a new optional getter.
```
Tests to add in `backButton.test.ts`: `replace-train` only with the flag AND a `/history/:id` path; a registered handler still wins; the flag with other paths is ignored; `canGoBack` true with the flag still returns `replace-train`.

### 7. Delta formatting (D-05)
```ts
// volume: wholeKg(cur) - wholeKg(base)   (NOT wholeKg(cur - base)); sets: int diff; minutes: durationMinutes diff
// sign: > 0 '+', < 0 '−' (U+2212), 0 -> '0' ; any missing side -> '—'
// e1RM: formatDeltaTenths(thisTenths, baseTenths)   (existing; returns '0.0' for equal)
```

## Runtime State Inventory

Not a rename/refactor/migration phase. Omitted. (No stored data, schema, service config or OS state changes; no Dexie `version(4)` is needed because no table or index changes.)

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Detail = edit view only | Detail = recap by default, edit mode on demand | This phase | Tests/e2e that edit from `#/history/:id` add an "Edit session" step |
| Finish returns to Train | Finish replaces the live entry with the recap | This phase | Back matrix gains `replace-train`; Finish test assertions change |

**Deprecated/outdated:** none. `findBaseline` and `lastTimeFor` stay as the live-screen functions (latest-based on purpose).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | D-08's "no earlier set beat it" is implemented as a **strict** improvement (ties keep the earlier holder's tag), matching Phase 5's `exerciseTrend.best`/`exerciseBests.heaviest` tie rules. The literal text also admits `>=`. | Pitfall 4, Code Example 4 | A repeated identical top set would or would not show a tag each session. Costly-reversibility decision (D-08), so confirm before execution; implement as one predicate. |
| A2 | An exercise with earlier sessions but **no earlier eligible set** (warm-ups only) gets no record tag, i.e. tags require a non-null earlier best. Generalises D-09. | Pitfall 4 | A first working session after a warm-up-only one would otherwise tag every best. |
| A3 | "Groups trained in this session" = has at least one countable working set (reps >= 1, not warm-up); a trained group may show 0 hard sets. | Code Example 5 | Groups at RIR above the threshold would be hidden or shown as empty bars. |
| A4 | Exercise baseline counts a warm-up-only earlier session (parity with `lastTimeFor`); session baseline skips it. | Pitfall 3 | Row shows '—' deltas vs skipping to an older session with working sets. |
| A5 | An unlabeled session shows no comparison line at all (not "First Workout session"). | Summary / Open Q 3 | Copy/UX only. |
| A6 | `history.state` survives a reload of the recap in Chromium and the Capacitor Android WebView. (Standard History API behaviour; not exercised in this session.) | Pattern 4 | If not, a reloaded recap behaves like the History variant, which CONTEXT explicitly allows. |
| A7 | Dexie `between()` defaults are includeLower `true` / includeUpper `false`; the plan passes both explicitly so it does not matter. | Pattern 3 | None if both are passed. |
| A8 | Deleting a session from the just-finished recap should go to Train (`/`), not `/history`. | Pitfall 9 | Only where the user lands after Delete. |

## Open Questions (RESOLVED)

All four questions are resolved. The answers come from the approved `06-UI-SPEC.md` ("Assumptions decided autonomously" and the layout tables) and are carried into the phase plans as cited below.

1. **Tie rule for record tags (A1) and "nothing earlier to beat" (A2).**
   - What we know: D-08 text is ambiguous; Phase 5 tie rules favour the earlier holder; D-09 exists to stop "everything is a best".
   - What's unclear: whether a repeat of the same top set should re-tag.
   - Recommendation: strict improvement + require a non-null earlier best; make it one predicate in `exerciseAsOf.ts`; the required "a tie" table test then documents it. Planner may ask the user in one line, otherwise proceed with this.
   - **RESOLVED:** strict improvement over a non-null earlier best; a tie keeps the earlier holder's tag and an exercise whose earlier sessions had no eligible set gets no tag. Decided in 06-UI-SPEC "Assumptions decided autonomously" #16. Implemented as the single predicate `improves` in `src/domain/recap/exerciseAsOf.ts` and table-tested (tie, warm-up-only earlier sessions, first time) in 06-07 Task 2 (the record tags moved from 06-04 to 06-07 in plan revision 2).

2. **Exercise baseline when the previous session has the exercise as warm-ups only (A4).**
   - Recommendation: follow `lastTimeFor` (counts), show '—' deltas. Alternative (skip to older) is a one-line change but breaks parity with the live card.
   - **RESOLVED:** follow `lastTimeFor`: a warm-up-only earlier session is the exercise baseline and its deltas read '—'. Decided in 06-04 Task 1 (the earlier views keep warm-up-only sessions, parity with `lastTimeFor`) and in 06-UI-SPEC "RecapExerciseCard" ("A baseline whose figures are zero or null renders the delta as —"); table-tested in 06-04 Task 2 (warm-up-only baseline row and the `lastTimeFor` parity row). The session-level baseline still skips warm-up-only sessions (D-06, 06-03 Task 2).

3. **Edge UX the CONTEXT leaves to discretion:** unlabeled-session comparison line (omit), Delete from the just-finished variant (go to Train), whether the header back arrow in edit mode exits edit mode first (recommend yes, same as Android Back). These belong to the UI-SPEC pass; the technical hooks are `afterDelete()` and `onBack()` in `SessionDetail`.
   - **RESOLVED:** all three follow the recommendation. Unlabeled session: no comparison line and no first-session line (06-UI-SPEC Assumption #14 and the Copywriting row "Unlabeled session"; 06-03 Task 1 returns `{ kind: 'none' }`). Delete from the just-finished variant goes to Train (06-UI-SPEC Assumption #11 and the Variants table; 06-02 Task 1, tested in 06-02 Task 3). The header back arrow in edit mode leaves edit mode first, like Android Back (06-UI-SPEC Assumption #10 and the "Android back" table; 06-01 Task 2).

4. **Optional "best session volume for this label" tag.** Needs a label-wide `[labelKey+startedAt]` read bounded by this session plus a max; cheap (reuse `findBaselineBefore`'s candidates and `summarizeSessions`-style figures). Only add if the UI-SPEC includes it.
   - **RESOLVED:** not included. 06-UI-SPEC Assumption #5 leaves it out (an extra label-wide read and a second tag style; the exercise page already shows "Best session volume"). No plan implements it.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build, vitest | yes | v26.13.0 (project engines `>=24`) | — |
| Vitest | unit/component tests | yes | 5.1.2 (ran 36 tests this session) | — |
| Playwright + Chromium | e2e, `npm run screenshots` | `playwright` bin present in node_modules; browser binary not probed | 1.65.2 | `npm run e2e:install` (`PLAYWRIGHT_BROWSERS_PATH=0 playwright install chromium`) |
| Android device/emulator | Back-button behaviour on the real WebView | not probed | — | Unit tests of `dispatchBack`; manual check goes to the deferred human verification list (STATE.md) |

Missing dependencies with no fallback: none.

## Test Approach (Validation Architecture section omitted: `workflow.nyquist_validation` is `false` in `.planning/config.json`)

Framework: Vitest 5.1.2 with happy-dom for component tests (`// @vitest-environment happy-dom` + `render` from `src/ui/test/render`), `fake-indexeddb` via `createDb(\`name-${Math.random()}\`)` for repo tests (pattern in `comparisonRepo.test.ts`), Playwright for e2e. Quick commands: `npx vitest run <file>`; full: `npm run check` (biome + tsc + vitest); copy guard: `npm run check:copy`; e2e: `npm run test:e2e`.

| Area | Test type | What to assert |
|------|-----------|----------------|
| `startedBefore` | unit | ordering, equal `startedAt` by id |
| `findBaselineBefore` | repo | later same-label session ignored; same-`startedAt` tie by id; warm-up-only skipped; unlabeled null; active/self excluded; **parity**: for the newest finished session equals `findBaseline(db, labelKey, id)` |
| `exerciseAsOf` baseline | domain table | any label; warm-up-only counts; first time -> null; bounded by this session (later session never used); parity with `lastTimeFor` for newest session |
| record tags | domain table | earlier record beaten later keeps its tag in the earlier recap; strict tie (A1); first-ever exercise no tags; earlier warm-ups only no tags (A2); warm-up never tagged; same set can hold both tags; bodyweight effective load uses each session's own bodyweight |
| hard sets per group / mean RIR | domain table | only trained groups, fixed order, `other` last, threshold from setting, warm-up-only session hides mean RIR, drop counts, 0-rep ignored |
| deltas | domain table | rounded-value deltas, U+2212, '—' for missing, equal -> 0 |
| Recap component | component | same figures as Train/History list; no Done in History variant; Done in just-finished; exercise row link goes to `#/exercises/<encoded id>` (use `exerciseHistoryPath`); "Edit session" shows set buttons; Done in edit mode returns; edit changes show at once; set with 0 sets omitted in recap but present in edit mode; copy guard strings |
| Finish navigation | component (extend `lifecycleFlow.test.tsx`, `finishSheet.test.tsx`) | finished -> hash `#/history/<id>` and `history.state.trainingRecapFrom === 'finish'`; discard and zero-set finish -> `#/` (D-15 unchanged) |
| Back matrix | unit (`backButton.test.ts`) + component | see Code Example 6; edit mode Back -> recap; sheet Back -> sheet only |
| e2e | Playwright | finish -> recap -> Done -> Train; open from History (no Done) -> Edit session -> edit a set -> Done -> recap shows new figures; update the Pitfall 6 specs |

Wave 0 gaps: none for infrastructure; new test files are listed above.

## Security Domain

`security_enforcement` is enabled (ASVS level 1). This phase adds no network, auth, storage or import path.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | single-user local app |
| V3 Session Management | no | not a web session (the word "session" here is a workout) |
| V4 Access Control | no | single user |
| V5 Input Validation | yes (light) | `:sessionId` route param is only passed to Dexie `get`; a missing id already renders `MissingSession`. The `history.state` flag is read with strict `=== 'finish'`. Exercise ids in links use `exerciseHistoryPath` (`encodeURIComponent`) and `exerciseIdFromParam` |
| V6 Cryptography | no | none |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Hand-edited hash / `history.state` forcing the "just finished" variant | Tampering | Harmless: it only changes where Back/Done go (Train); validate flag by strict equality |
| Imported data with odd values (0 reps, bad time zone, odd `localDate`) breaking recap math | Tampering / DoS | Reuse the already-hardened functions (`isCountableSet`, `e1rmEligible`, `bodyweightOnOrBefore` zone fallback); the screen's loader `catch` returns the FAILED state instead of throwing |
| Strings with user-provided names (labels, exercise names) | Injection | React text children only; no `dangerouslySetInnerHTML` |

## Sources

### Primary (HIGH confidence: files read in full or in the cited range this session)
- `.planning/phases/06-workout-recap/06-CONTEXT.md`, `.planning/STATE.md`, `.planning/REQUIREMENTS.md`, `.planning/config.json`
- `src/db/schema.ts`, `comparisonRepo.ts`, `historyRepo.ts`, `exerciseHistoryRepo.ts`, `statsRepo.ts`, `sessionRepo.ts`, `settingsRepo.ts` (constants)
- `src/domain/history/figures.ts`; `src/domain/stats/{volume,e1rm,e1rmSeries,exerciseComparison,exerciseHistory,hardSets,avgRir,muscleGroups,statsBase,rounding,bodyweight}.ts`
- `src/ui/screens/{SessionDetail,Session}.tsx`, `src/ui/session/SessionHeader.tsx`, `src/ui/history/{SessionStats,HistoryExerciseCard,HistorySetRow,LastSessionCard}.tsx`, `src/ui/stats/{MuscleGroupCard.tsx,routes.ts}`, `src/ui/session/{ExerciseComparison,SetRow}.tsx`, `src/ui/hooks/{useTrackedHashLocation,useBackClose,useExerciseComparison,useSessionComparison}.ts`, `src/ui/App.tsx`, `src/ui/copy/{rules,copy.test,history,volume,session,muscleGroups}.ts`
- `src/platform/{backButton,inAppHistory}.ts` and their tests
- `node_modules/wouter/src/{use-hash-location,use-browser-location,index}.js`; `node_modules/dexie/dist/dexie.d.ts:115`
- e2e specs and unit tests referenced in Pitfall 6 (grep + targeted reads)

### Secondary / Tertiary
- None. No web sources were needed: the phase uses only already-installed libraries whose behaviour was verified from source in `node_modules`.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, no new dependencies.
- Architecture: HIGH, every integration point was read; the loader/filters reuse existing functions.
- Pitfalls: HIGH for code-verified ones (1, 2, 3, 5, 6, 8); MEDIUM for A1/A2 which are interpretation, not code.

**Research date:** 2026-12-09
**Valid until:** until Phase 6 is planned/executed; invalidated if `comparisonRepo`, `backButton` or the wouter pin change.
