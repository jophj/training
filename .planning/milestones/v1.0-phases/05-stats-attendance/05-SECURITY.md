---
phase: "05"
slug: "stats-attendance"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-09"
---

# Phase 05 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Imported backup to IndexedDB to Stats fold | Sessions, sets, exercises and settings restored from a user-picked JSON file may hold malformed dates, values or settings | Dates, set values, muscle names, two stats settings |
| Device clock to current week | The week and every average depend on the device date | Local date |
| Sheet input to settings write | Stepper values cross into persistent storage | Two integers |
| Route parameter to exercise page | `#/exercises/{id}` is typable and can hold any text or malformed escapes | Route string |
| Stored names and labels to accessible names | Exercise names and session labels come from user input and imports | Text rendered as React text and aria props |
| Touch input to page scroll | The chart layer sits inside the Stats scroller | Pointer events |
| Hardware Back to navigation | Back must never land outside the app's routes | Route strings (fixed table only) |
| Test harness to local ports | The preview server binds a local port while other projects run on this machine | Local port only |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-05-01 | DoS | prepareStats / weeks.ts | high | mitigate | `isValidYmd` drops invalid dates in loader and fold; querier and fold both catch into the 'error' state (weeks.ts:34-37, statsRepo.ts:9-11,24, statsBase.ts:77,84-90, useStats.ts:30-48) | closed |
| T-05-02 | Tampering | statsToday | medium | mitigate | Display today capped at +2 days and the device week's Sunday; future-dated sessions counted in the current week, never dropped (weeks.ts:147-150, statsBase.ts:106) | closed |
| T-05-03 | Info disclosure | Stats querier | low | mitigate | Plain catch returns the error value, no logging (useStats.ts:32-34) | closed |
| T-05-04 | DoS | 1y load | medium | mitigate | One read transaction, one `sessionId` range read (statsRepo.ts:22,33). Device timing is a manual test, user-asserted | closed |
| T-05-05 | Tampering | settings readers | high | mitigate | `readIntegerInRange`: safe integer inside range, else default (settingsRepo.ts:69-93,121-129) | closed |
| T-05-06 | Repudiation | settings save | medium | mitigate | `requestBackup('settings-change')` after every 'saved' outcome (StatsSettingSheets.tsx:172) | closed |
| T-05-07 | Info disclosure | settings commands | low | mitigate | `error.name` only (statsSettings.ts:40-43) | closed |
| T-05-08 | DoS | route parameter | medium | mitigate | try/catch around `decodeURIComponent`, not-found state (routes.ts:15-23, ExerciseHistory.tsx:180,185) | closed |
| T-05-09 | Tampering | names in links and aria | low | mitigate | No `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML` or `document.write` anywhere in src/ | closed |
| T-05-10 | Info disclosure | exercise history loader | medium | mitigate | Only `status === 'finished'` sessions (exerciseHistoryRepo.ts:44) | closed |
| T-05-11 | DoS | useToday | low | mitigate | Timer cleared and both listeners removed on unmount (useToday.ts:62,70-75) | closed |
| T-05-12 | Tampering | device clock | low | accept | Device clock is the only time source (D-01); forward move bounded (weeks.ts:147-150, statsBase.ts:106) | closed |
| T-05-13 | DoS | pointer capture | low | mitigate | `touchAction="pan-y"`; capture released on pointerup and pointercancel (WeekBars.tsx:64,78,184,194-195) | closed |
| T-05-14 | Tampering | e1RM math | low | mitigate | `e1rmEligible` limits effective reps to 10, drops warm-ups and 0-rep sets; integer tenths; `paddedDomain` guards a zero span (e1rm.ts:11-23, lineGeometry.ts:17-25) | closed |
| T-05-15 | Spoofing | Back fallback | low | mitigate | Fixed regex table, `/exercises/x` returns only '/stats' (backButton.ts:42-47, ExerciseHistory.tsx:99) | closed |
| T-05-16 | Tampering | ids in the route | low | mitigate | `exerciseHistoryPath` uses `encodeURIComponent`; guarded decode (routes.ts:5-23) | closed |
| T-05-17 | DoS | accessible name length | low | accept | Accepted per 05-UI-SPEC; hidden table carries every value (charts/TrendLine.tsx) | closed |
| T-05-18 | DoS | lift rows | low | mitigate | First 5 rows by default (E1rmCard.tsx:20,124) | closed |
| T-05-19 | Tampering | muscle grouping | medium | mitigate | `typeof` plus `Object.hasOwn`, else 'other'; Other shown only when non-zero (muscleGroups.ts:58-61, hardSets.ts:78-79,101) | closed |
| T-05-20 | Tampering | imported target and threshold | high | mitigate | Cards take settings only through `loadStatsSettings`; failed read gives defaults (Stats.tsx:24,76,78, useStatsSettings.ts:13-20) | closed |
| T-05-21 | DoS | e2e preview port | low | mitigate | `--strictPort`, 127.0.0.1, `reuseExistingServer: false`, no kill commands (package.json:16, playwright.config.ts:7-8,38) | closed |
| T-05-22 | Info disclosure | e2e fixtures | low | accept | Synthetic labels, dates and weights (e2e/phase5-data.ts) | closed |
| T-05-SC | Tampering | dependencies | low | accept | No package.json or lockfile change in the phase's `(05-` commits (D-14) | closed |

*Status: open · closed · open — below high threshold (non-blocking)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-05-01 | T-05-12 | Device clock is the only time source; forward drift is bounded and future sessions are never dropped. | plan-time register | 2026-12-09 |
| AR-05-02 | T-05-17 | Long chart accessible names accepted per 05-UI-SPEC; the hidden table carries every value. | plan-time register | 2026-12-09 |
| AR-05-03 | T-05-22 | Fixtures are synthetic; no personal data or secrets. | plan-time register | 2026-12-09 |
| AR-05-04 | T-05-SC | Phase 5 adds no packages (verified against phase commits). | plan-time register | 2026-12-09 |

---

## Informational Notes (non-blocking)

- T-05-21: the code default for `E2E_PORT` is 4173 (package.json:16), not the 4174 the plan names; 4174 comes from the run command used in the plan's checks. A port clash still fails loudly and nothing kills a process.
- T-05-18: each sparkline has one point per session in the range, so it grows with the range; the 5-row cap is the real mitigation, not "a few path commands".
- T-05-04 device timing and the on-device checks are recorded user-asserted in 05-UAT.md, not observed.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-09 | 23 | 23 | 0 | gsd-security-auditor |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-09
