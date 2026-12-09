---
phase: "06"
slug: "workout-recap"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-09"
---

# Phase 06 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| URL hash → route param | `:sessionId` comes from a hand-editable hash | session id string (non-sensitive) |
| stored rows → rendered text | labels and exercise names may come from an imported file | user text (local only) |
| `history.state` → screen variant | the just-finished marker comes from the history entry | a flag that selects Done/Back targets only |
| Back press → navigation | the native Back event drives a navigation target | none (constant target) |
| stored sessions, sets, settings, bodyweights (possibly imported) → figures, baselines, tags, muscle rows | odd numbers in imported rows feed the recap math | training numbers (local only) |
| repository → published README images | screenshots come from the dev seed only | sample data, no personal data |
| e2e and dev servers → local ports | another project's server can hold a port | none |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-06-01 | Tampering | `:sessionId` into `loadSessionRecap` | low | mitigate | unknown id renders `MissingSession` (`SessionDetail.tsx:44,463`, copy `history.ts:99`) | closed |
| T-06-02 | Tampering | user labels and exercise names in the recap | low | mitigate | React text only; no `dangerouslySetInnerHTML`/`innerHTML` in `src/ui/history` or `SessionDetail.tsx` | closed |
| T-06-03 | Denial of Service | loader error blanking the screen | low | mitigate | `FAILED` sentinel renders `RecapFailed` (`SessionDetail.tsx:41,454,462`) | closed |
| T-06-04 | Tampering | exercise ids in the history link | low | mitigate | `exerciseHistoryPath` uses `encodeURIComponent` (`src/ui/stats/routes.ts:6`); tests assert encoded hrefs | closed |
| T-06-05 | Spoofing | `recapAfterFinish()` reading `history.state` | low | mitigate | strict `=== 'finish'` (`inAppHistory.ts:46`); flag changes only Done/Back targets | closed |
| T-06-06 | Tampering | 'replace-train' navigation target | low | mitigate | constant `replaceTo('/')` (`backButton.ts:98`) | closed |
| T-06-07 | Denial of Service | Finish → recap race with the /session Redirect | low | mitigate | `openFinishedRecap` before `appRestService.clear()` (`SessionHeader.tsx:89,91`) | closed |
| T-06-08 | Tampering | imported sessions in `findBaselineBefore` | low | mitigate | `startedBefore` total order, finished-only and self filter (`comparisonRepo.ts:2,39`) | closed |
| T-06-09 | Tampering | baseline label in the comparison link | low | mitigate | label as React text; href from stored id only (`RecapComparisonLine.tsx:35`) | closed |
| T-06-10 | Information Disclosure | none: data never leaves the device | low | accept | local-only app, no network call | closed |
| T-06-11 | Tampering | imported set values in `exerciseAsOf` | low | mitigate | only `exerciseFigures` (Phase 3/5) computes (`exerciseAsOf.ts:69,86`); import is Zod-validated (DATA-03) | closed |
| T-06-12 | Denial of Service | many history reads per session | low | accept | one indexed read per distinct exercise; small local volume | closed |
| T-06-13 | Repudiation | exercise baseline changing after later sessions | low | mitigate | as-of filter with `startedBefore` (`exerciseAsOf.ts:75`) | closed |
| T-06-14 | Tampering | imported `primaryMuscle` values | low | mitigate | `Object.hasOwn` guard maps unknown values to 'other' (`muscleGroups.ts:60`) | closed |
| T-06-15 | Tampering | imported `hardSetMaxRirHalves` | low | mitigate | existing `loadStatsSettings` reader (`settingsRepo.ts`) clamps to a safe integer in 0..10, else 6; covered by `recapRepo.test.ts:150-154` | closed |
| T-06-16 | Information Disclosure | README screenshots | low | mitigate | dev seed only loads under `import.meta.env.DEV || __DEMO__` (`main.tsx:29-30`); `build:pages` checks it | closed |
| T-06-17 | Tampering | e2e port collision | low | mitigate | `E2E_PORT` override with `--strictPort` (`package.json:16`, `playwright.config.ts:5-7`); no 4410 | closed |
| T-06-18 | Tampering | imported set values deciding a tag | low | mitigate | one strict predicate `improves` (`exerciseAsOf.ts:34,121,130`) over Phase 3/5 figures | closed |
| T-06-19 | Repudiation | record tag changing after later sessions | low | mitigate | tags from earlier views bounded by `startedBefore` (`exerciseAsOf.ts:75`) | closed |
| T-06-20 | Tampering | imported values in `meanRirTenths` | low | mitigate | `isCountableSet` filter and `divRound` (`avgRir.ts:2-3,32`) | closed |
| T-06-21 | Tampering | e2e and screenshot runs hitting another server | low | mitigate | `--strictPort`, screenshots on 5180 with `reuseExistingServer: false` (`playwright.screenshots.config.ts:5,27`, `playwright.config.ts:38`) | closed |
| T-06-SC | Tampering | npm installs | low | accept | no package installed in this phase | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

Code review WR-02 (Best e1RM tag ignores imported sessions whose `localDate` is not a real date) is a correctness edge case under T-06-18, not a security exposure: data stays local and only a tag can be wrong. It is tracked as open in `06-REVIEW-DISPOSITION.md`.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-06-01 | T-06-10 | Local-only app; no data leaves the device | Phase 06 plan threat model (06-03) | 2026-12-09 |
| AR-06-02 | T-06-12 | ~10 indexed reads per session on a small local database | Phase 06 plan threat model (06-04) | 2026-12-09 |
| AR-06-03 | T-06-SC | No package installed in this phase | Phase 06 plan threat models | 2026-12-09 |

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-09 | 22 | 22 | 0 | gsd-secure-phase (L1 grep verification, orchestrator) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-09
