---
phase: quick-261205-f5n
plan: 01
subsystem: session
tags: [session, set-editing, dexie, chakra]
status: complete
commits: 2
plan_head_before: e3f57ad78bbcfb655a86ed07dcc0f0133870bee9
plan_head_after: f1bc7a5
key-files:
  created:
    - src/app/commands/liveSetEdit.ts
    - src/app/commands/liveSetEdit.test.ts
    - src/ui/session/editLoggedSet.test.tsx
  modified:
    - src/ui/history/EditSetSheet.tsx
    - src/ui/session/SetRow.tsx
    - src/ui/session/SetRow.test.tsx
    - src/ui/session/ExerciseCard.tsx
---

# Quick 261205-f5n: Edit and delete a logged set from the session screen

A logged row of the expanded card's set grid is now a 48px button that opens the existing Edit-set sheet in a new `live` scope; Save and Delete write through two new live-session commands, and the volume card, card comparison and next Log set prefill follow through the existing Dexie live queries.

## What changed

- `liveSetEdit.ts`: `updateLiveSet` (changed fields only, never loggedAt/index/ids, `not_active` for a non-active session, `invalid` via `isValidSetValues`) and `deleteLiveSet` (renumbers the card's later sets, never deletes the session or a card, never writes `endedAt`). Failure logging is the error name only. `historyEdit.ts` is untouched, so History still refuses the live session.
- `EditSetSheet.tsx`: optional `scope: 'history' | 'live'` (default `'history'`, so `SessionDetail.tsx` is unchanged). Live scope calls the live commands, requests no backup, and always shows the per-set delete dialog (`onlySet` is history-only).
- `SetRow.tsx`: logged rows render a `chakra.button` (48px, `data-set-id`, label from `historyCopy.detail.setRowLabel`, `aria-describedby` pointing at the hidden "Last time" text). Pending and next rows stay inert, now 48px tall. Doc comment updated.
- `ExerciseCard.tsx`: holds the edit target and open state, renders `EditSetSheet scope="live"`, announces through the existing live region.

## Verification

- `npm run check` (biome, tsc, full vitest): 117 files, 1642 passed, 1 skipped.
- `npm run check:copy`: passed (no copy added).
- `historyEdit.test.ts` and `sessionDetail.test.tsx` pass unedited.
- All plan grep checks hold (0 `corrected in History`, 1 `data-set-id`, 2 `minH="48px"`, 0 `minH="40px"`, 1 `scope="live"`, 1 `updateLiveSet(`, 1 `deleteLiveSet(`, 1 `export async function deleteLiveSet`).
- The `human-check` (phone / 390x844 touch viewport) was not run.

## Deviations from Plan

- **Test-first order not followed strictly.** Tests and implementation were written together and run once green, so no separate RED run was observed for Task 1 or 2. The behavior list is fully covered by the tests.
- **Flaky test seen once:** the first full `npm run check` had one failure in `sessionEdit.test.tsx` (an add-exercise test, a file this plan does not touch); two later full runs passed. Unrelated to this change.
- No change was needed for the 'Logged' check image role query inside the button; the existing SetRow assertions still match.
- The prefill baseline grep from 261205-fb9 did not matter: the prefill test seeds no finished session, so it holds under the new previous-set-first order.

## Known Stubs

None.

## Threat Flags

None. The new commands follow the plan's threat register (T-f5n-01 to 05): status checked inside the write transaction, values validated, no timestamp writes, error-name-only logging.

## Self-Check: PASSED

- Files present: the three created and four modified files above.
- Commits: cdfe691, f1bc7a5 on `worktree-agent-a0dea08736ec83767`.
