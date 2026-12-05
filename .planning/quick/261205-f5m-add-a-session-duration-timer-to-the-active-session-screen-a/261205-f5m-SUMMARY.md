---
phase: quick-261205-f5m
plan: 01
subsystem: session, db, backup
tags: [session-clock, dexie-migration, backup-format, durationSeconds]
requires: [261205-f5n]
provides:
  - "Session clock on the right of the /session bottom bar"
  - "Session.durationSeconds, Dexie version(2) with backfill"
  - "Backup formatVersion 2 with a version 1 migration"
affects: [src/ui/session/RestBar.tsx, src/db/schema.ts, src/domain/backup, src/app/commands/finishSession.ts, src/app/commands/historyEdit.ts]
key-files:
  created:
    - src/domain/session/sessionClock.ts
    - src/domain/session/sessionClock.test.ts
    - e2e/session-timer.spec.ts
  modified:
    - src/ui/session/RestBar.tsx
    - src/ui/hooks/useRestTimer.ts
    - src/ui/screens/Session.tsx
    - src/ui/copy/rest.ts
    - src/db/schema.ts
    - src/domain/backup/format.ts
    - src/domain/backup/migrations.ts
    - src/domain/backup/serialize.ts
    - src/app/commands/finishSession.ts
    - src/app/commands/historyEdit.ts
decisions:
  - "One definition of duration: floor(max(0, end - start) / 1000); the live clock ends at now, the stored value at endedAt (last logged set)"
  - "Backup format moves to formatVersion 2 (D-07, DATA-03); BackupV1 type renamed Backup"
  - "Session clock lives in its own component inside RestBar.tsx so only it repaints each second"
metrics:
  tasks: 3
  commits: 3
  files_changed: 83
actuals:
  tokens: 0
  tasks: 3
  commits: 3
plan_head_before: 81b67963ca927c10ab8cbcfc94cf5e457df1a659
plan_head_after: 9bb94de869bbf9fb7de066cd08d6e73d747a9294
status: complete
---

# Phase quick-261205-f5m Plan 01: Session duration timer Summary

Two-sided /session bottom bar (Rest left once a set exists, a count-up Session clock right for the whole session) derived from Session.startedAt, plus Session.durationSeconds persisted at finish, backfilled by Dexie version 2 and carried in backup formatVersion 2 with a version 1 importer migration.

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| 1 | 3198293 | Session clock in the bottom bar (domain helpers, hook, bar, screen, copy, unit tests, e2e) |
| 2 | 4597c77 | durationSeconds field, database.version(2) backfill, formatVersion 2 and MIGRATIONS[1], fixture sweep |
| 3 | 9bb94de | finishSession and History syncEndedAt write durationSeconds |

## Verification

- `npm run check` (biome, tsc, full vitest): 118 files, 1670 passed, 1 skipped.
- `npm run build`: passes (copy guard included).
- version(1) block byte-identical to base 81b6796 (diff of the `database.version(1)` block is empty).
- E2E (E2E_PORT=4191), full suite: 25 of 26 pass; see Deferred Issues for the one failure. session-timer, rest-timer, session, volume (2 of 3), history and export-import specs pass.
- No non-test file under src/ui/stats or src/ui/history changed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixture sweep driven by fresh tsc on the new base**
- tsc flagged 52 test files; all were in files_modified. `src/app/commands/liveSetEdit.test.ts` and `src/ui/session/editLoggedSet.test.tsx` (from f5n) were NOT flagged (no Session literal), so they were not touched.
- `src/ui/session/RestBar.test.tsx` (Task 1 file) also needed the field in its `seedSession` literal and was swept in Task 2.
- No file outside files_modified was edited.

**2. [Rule 1 - Test] Hidden-state RestBar test needs a faked clock**
- The plan's "10:00 for a start 600 s before the faked now" requires freezing Date in that case; added fake timers in that one test.

**3. e2e builders use `sessionDurationSeconds(startedAt, endedAt)` unconditionally in phase5-data.ts** (its sessions are always finished) and conditionally in phase3/phase4 (null when active), same effect as the plan's "when endedAt is a number, else null".

The `[HEAD=0 EXPECT>=1 @5084524]` grep baselines were re-derived against base 81b6796 (still 0 before, >=1 after; version(1) gate compared to 81b6796:src/db/schema.ts).

## Deferred Issues

- `e2e/volume.spec.ts` "import last Push, start Push, log two sets: what to beat" fails at line 69 (`rir` wheel expected 1, got 2). Pre-existing, not caused by this plan: quick 261205-fb9 (already in the base) makes the log-set wheels prefill from this session's previous set, so set 2 now prefills RIR 2 (set 1's value) instead of last time's. The spec's expected value (1) is stale; the volume figures after it are unaffected. Not fixed here (out of scope). It was failing on the first Task 1 e2e run, before any DB or backup change.

## Known Stubs

None.

## Threat Flags

None. MIGRATIONS[1] type-guards every field it reads, builds new objects by spread, passes malformed input through for the strict schema to reject (tested); the version(2) upgrade awaits only Dexie operations and the old tables, indexes and rows are asserted intact in schema.test.ts.

## Pending human checks (not done, by instruction)

- Task 1 phone check: Session clock visible from session start with nothing on the left; Rest appears on the left after the first set; readable at arm's length; sticky Log set button above the bar; lock/unlock shows correct times.
- Task 3 phone check: export a backup from 0.3.1 first as a safety copy; install the new build; History shows the same sessions and durations; finish a short session and export again: `"formatVersion": 2` and every finished session carries `durationSeconds`.

## One-way door

A device that opens database version 2 cannot be opened by 0.3.1, and 0.3.1 refuses formatVersion 2 files as too new. Settled by the item text and Phase 1 D-07; data is never lost.

## Self-Check: PASSED

- src/domain/session/sessionClock.ts, src/domain/session/sessionClock.test.ts, e2e/session-timer.spec.ts exist.
- Commits 3198293, 4597c77, 9bb94de are on the branch.
