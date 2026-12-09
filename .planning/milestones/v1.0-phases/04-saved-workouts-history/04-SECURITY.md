---
phase: "04"
slug: "saved-workouts-history"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-09"
---

# Phase 04 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| UI to command layer | Sheets and screens call Dexie-backed commands (templates, finish, history edit, start, reorder) | User-entered names, set values, accepted change keys |
| Command layer to IndexedDB | One rw transaction per command with an explicit table list | Templates, sessions, session exercises, sets |
| Router / hardware Back | Hash routes and Back handler map to in-app destinations | Route strings (fixed table only) |
| Test runner | Playwright preview server port | Local port only |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-04-01 | Tampering | templates.ts | medium | mitigate | Repeated exercise ids refused; stored row re-read in transaction; fresh slotIds (templates.ts:107-133) | closed |
| T-04-02 | Info disclosure | logging | low | mitigate | Only `error.name` logged (templates.ts:21-24) | closed |
| T-04-03 | DoS | SavedWorkoutList | medium | mitigate | Querier error sentinel plus error line (SavedWorkoutList.tsx:133-172) | closed |
| T-04-04 | Tampering | finishSession | high | mitigate | Offered changes recomputed in transaction, intersected with accepted keys (finishSession.ts:61-85, apply.ts:61) | closed |
| T-04-05 | Tampering | finishSession | medium | mitigate | One rw transaction over four tables, rollback tested (finishSession.ts:38-40) | closed |
| T-04-06 | Tampering | apply.ts | medium | mitigate | Duplicate additions skipped, swaps resolved against final slots (apply.ts:25-43,123) | closed |
| T-04-07 | Tampering | historyEdit | medium | mitigate | Integer and range checks before any write (sets.ts:27-47) | closed |
| T-04-08 | Tampering | historyEdit | high | mitigate | `session_active` refusal before any write in all 7 commands (historyEdit.ts:92-101) | closed |
| T-04-09 | Repudiation | historyEdit | high | mitigate | `loggedAt` never rewritten on edit; added sets stamped from card (invariants.ts:4,50-82) | closed |
| T-04-10 | Info disclosure | logging | low | mitigate | `logFailure` logs `error.name` only (historyEdit.ts:84-87) | closed |
| T-04-11 | DoS | figures | medium | mitigate | Duration fallbacks, invalid zone caught (figures.ts:30, bodyweight.ts:14-20) | closed |
| T-04-12 | DoS | LastSessionCard | medium | mitigate | Sentinel renders nothing on read failure (LastSessionCard.tsx:26-40) | closed |
| T-04-13 | Tampering | startFromTemplate | medium | mitigate | Duplicate slots skipped, `empty` returned (startFromTemplate.ts:41-68) | closed |
| T-04-14 | DoS | startFromTemplate | high | mitigate | `already_active` check in transaction, single-flight UI (startFromTemplate.ts:31-35) | closed |
| T-04-15 | Tampering | reorder | medium | mitigate | `mismatch` unless ids match exactly (reorderSessionExercises.ts:38-45) | closed |
| T-04-16 | DoS | ReorderSheet | low | mitigate | Single-flight ref, buttons disabled while busy (ReorderSheet.tsx:53-222) | closed |
| T-04-17 | Tampering | SessionDetail | high | mitigate | Active session redirected; commands also refuse (SessionDetail.tsx:464-466) | closed |
| T-04-18 | Spoofing | backButton | low | mitigate | Fixed regex table, constant destinations (backButton.ts:42-47) | closed |
| T-04-19 | Tampering | EditSetSheet | high | mitigate | Delete only via danger ConfirmDialog (EditSetSheet.tsx:341,540-563) | closed |
| T-04-20 | Tampering | WorkoutEditor | medium | mitigate | Discard guard bound to Back (WorkoutEditor.tsx:158) | closed |
| T-04-21 | Tampering | WorkoutEditor | medium | mitigate | Named danger dialog; transaction covers templates only (WorkoutEditor.tsx:703-713, templates.ts:172-190) | closed |
| T-04-22 | DoS | HistoryList | low | mitigate | Page size 30, limit+1 read (HistoryList.tsx:20, historyRepo.ts:81-91) | closed |
| T-04-23 | DoS | HistoryList | medium | mitigate | Sentinel and error line (HistoryList.tsx:70-91) | closed |
| T-04-24 | Tampering | HistoryExerciseCard | medium | mitigate | `already_in_session` refusal shown (historyEdit.ts:281-287) | closed |
| T-04-25 | Tampering | HistoryExerciseCard | high | mitigate | Danger dialog states consequence (HistoryExerciseCard.tsx:273-299) | closed |
| T-04-26 | DoS | e2e config | medium | mitigate | `--strictPort`, `reuseExistingServer: false`, no kill commands (package.json:16, playwright.config.ts:37-38) | closed |
| T-04-SC | Tampering | dependencies | low | accept | Phase adds no packages (no package.json or lockfile change in phase commits) | closed |

*Status: open · closed · open — below high threshold (non-blocking)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-04-01 | T-04-SC | Supply-chain risk from npm installs accepted: Phase 4 installs no new packages (verified against phase commits). | plan-time register | 2026-12-09 |

---

## Informational Notes (non-blocking)

- `Train.tsx:99` (`loadActiveSessionView`, Phase 2) and `WorkoutEditor.tsx:143` (`recentLabels`) live queries have no error catch, and the app has no error boundary. A throwing read blanks that screen. Outside T-04-03's declared scope.
- `04-06-SUMMARY.md` has no `## Threat Flags` section; its threats are verified in code.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-09 | 27 | 27 | 0 | gsd-security-auditor |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-09
