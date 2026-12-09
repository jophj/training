---
phase: "03"
slug: "volume-to-beat-rest-timer"
status: draft
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-09"
---

# Phase 03 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

> **Scope note (read first).** Commits `59e0d0e` and `eacb6f0` (quick task `261205-d6m`) removed
> rest-alert scheduling, the notification permission request, and notification tap routing after plans
> 03-07 and 03-09 shipped, and changed the rest timer to count up. Threats whose code path no longer
> exists are recorded as `closed (surface removed)`. That status means the path is unreachable in the
> current source, not that a mitigation was verified. Re-open those rows if alert scheduling returns.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| imported backup to read-time math | Imported rows pass Zod shape checks but carry arbitrary time-zone strings and values | Imported workout data |
| imported backup to settings reads | `settings` is `z.record(z.string(), z.json())`, so any JSON arrives as a value | Imported settings |
| app to native plugin | A missing or failing plugin must not break the session | Plugin calls |
| meta row to UI | The timer row is device-local but read back as `unknown` | Device-local timer state |
| WebView timers to displayed time | Background throttling pauses timers | Elapsed time |
| imported backup to e1RM math | Imported sets may have `reps: 0` or unbounded weights | Imported sets |
| user text input to bodyweight rows | Free text typed into the sheet becomes a stored number | User-entered bodyweight |
| stored rows to rendered grid | Database values, including imports, are rendered as text | Stored sets |
| app to Android notification system | Removed in `59e0d0e`; the app no longer schedules alarms or posts notifications | — |
| notification tap to app routing | Removed in `59e0d0e` | — |
| one tap to history-wide figures | A toggle changes how every past set of an exercise is counted | Historical figures |
| app to Android permission system | Removed in `59e0d0e`; no runtime permission request remains | — |
| test fixtures to the import path | Fixtures go through the real validation and import | Test data |
| npm registry to repo and APK | Two native plugins enter the dependency tree and the signed APK | Dependencies |
| APK manifest to the OS | Permissions granted at install | Manifest permissions |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-03-01 | Denial of service | `localDateIn` with an imported invalid timezone (RangeError) | medium | mitigate | RangeError caught, falls back to the device zone; `src/domain/stats/bodyweight.test.ts` | closed |
| T-03-02 | Denial of service | Live query throwing during render blanks /session | medium | mitigate | Querier catches and returns an error sentinel; `src/ui/session/SessionVolumeCard.test.tsx` | closed |
| T-03-03 | Tampering | Imported `keepAwake` / `restSeconds` values | medium | mitigate | `readKeepAwake` validates on read (`src/db/settingsRepo.ts:21`); no `restSeconds` reader remains, so the imported value is inert | closed |
| T-03-04 | Denial of service | Wake lock or plugin rejection | low | mitigate | Port calls caught; `src/platform/keepAwake.test.ts` | closed |
| T-03-05 | Tampering | Malformed `restTimer` meta value | low | mitigate | `parseRestTimerRow` returns null for non-conforming values; `src/domain/session/restTimer.test.ts` | closed |
| T-03-06 | Denial of service | Wrong remaining time after background (drift) | medium | mitigate | Time derived from the clock on every paint and on `visibilitychange`; grep-level evidence only, since the timer became count-up in `eacb6f0` | closed |
| T-03-07 | Tampering | Imported `reps: 0` or out-of-range RIR giving a misleading e1RM | low | mitigate | `e1rmEligible` requires reps ≥ 1 and effective reps ≤ 10; `src/domain/stats/e1rm.test.ts` | closed |
| T-03-08 | Denial of service | Per-card live queries re-reading all history per logged set | low | mitigate | No per-card query pattern located at grep level; not verified | open — below high threshold (non-blocking) |
| T-03-09 | Tampering | Bodyweight input | low | mitigate | `parseBodyweightInput` accepts one separator, 30–300 kg, rounded to 0.1; `src/domain/stats/bodyweight.test.ts` | closed |
| T-03-10 | Repudiation | Same-day replace silently drops the earlier entry | low | accept | Stated in the sheet helper; see Accepted Risks R-03-01 | closed (accepted) |
| T-03-11 | Tampering | Imported numeric values rendered in cells | low | accept | React text escaping through `formatKg` / `formatRir`; see R-03-02 | closed (accepted) |
| T-03-12 | Elevation of privilege | `schedule()` auto-requesting permission or opening the exact-alarm screen | medium | mitigate | No schedule or permission request code remains in `src` | closed (surface removed) |
| T-03-13 | Information disclosure | Exercise name shown on the lock screen | low | accept | See R-03-03 | closed (accepted) |
| T-03-14 | Denial of service | Stale alert firing during the next set or after reopening | medium | mitigate | `clearLegacyRestAlert` cancels any 0.3.0 alert at session start (`src/ui/session/SessionRuntime.tsx:89`) | closed |
| T-03-15 | Spoofing | Notification tap routing | low | mitigate | No notification tap handler remains in `src` | closed (surface removed) |
| T-03-16 | Tampering | Accidental load-type toggle rewriting history figures | low | mitigate | Reversible toggle; `requestBackup('history-edit')` keeps a backup | closed |
| T-03-17 | Elevation of privilege | Repeated or unprompted permission requests | low | mitigate | No permission request code remains in `src` | closed (surface removed) |
| T-03-18 | Tampering | E2E fixtures bypassing validation | low | mitigate | Fixtures built with the app serializer (`e2e/phase3-data.ts`); grep-level evidence | closed |
| T-03-19 | Elevation of privilege | Manifest permission drift from the plugins | medium | mitigate | `check_permissions` allowlist (`scripts/verify-apk.sh:38`), proven by `--self-test` | closed |
| T-03-20 | Denial of service | R8 stripping plugin classes in the release build | medium | mitigate | Keep rules for both plugin packages (`android/app/proguard-rules.pro:36-37`) | closed |
| T-03-SC (01) | Tampering | npm installs | low | accept | No new packages in plan 01; see R-03-04 | closed (accepted) |
| T-03-SC (02) | Tampering | npm installs | low | accept | No new packages in plan 02; see R-03-04 | closed (accepted) |
| T-03-SC (03) | Tampering | npm installs | low | accept | No new packages in plan 03; see R-03-04 | closed (accepted) |
| T-03-SC (04) | Tampering | npm installs | low | accept | No new packages in plan 04; see R-03-04 | closed (accepted) |
| T-03-SC (05) | Tampering | npm installs | low | accept | No new packages in plan 05; see R-03-04 | closed (accepted) |
| T-03-SC (06) | Tampering | npm installs | low | accept | No new packages in plan 06; see R-03-04 | closed (accepted) |
| T-03-SC (07) | Tampering | npm installs | low | accept | No new packages in plan 07 (install is plan 11); see R-03-04 | closed (accepted) |
| T-03-SC (08) | Tampering | npm installs | low | accept | No new packages in plan 08; see R-03-04 | closed (accepted) |
| T-03-SC (09) | Tampering | npm installs | low | accept | No new packages in plan 09; see R-03-04 | closed (accepted) |
| T-03-SC (10) | Tampering | npm installs | low | accept | No new packages in plan 10; see R-03-04 | closed (accepted) |
| T-03-SC (11) | Tampering | npm install of `@capacitor/local-notifications` (flagged too new) and `@capacitor-community/keep-awake` | high | mitigate | Exact pins (`9.0.0`, `8.0.1`) in `package.json`; lockfile committed; neither plugin has install-time scripts; blocking legitimacy checkpoint (plan 03-11 Task 1) | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*
*Duplicate IDs: `T-03-SC` is the per-plan supply-chain row each plan declares; the plan number in parentheses keeps the rows distinct.*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-03-01 | T-03-10 | Same-day bodyweight replace drops the earlier entry; stated in the sheet helper ("A second entry today replaces the first.") | Plan threat model (03-05-PLAN.md) | At plan time |
| R-03-02 | T-03-11 | Imported numeric values render as escaped React text; no HTML injection path | Plan threat model (03-06-PLAN.md) | At plan time |
| R-03-03 | T-03-13 | Exercise name and rest length on the lock screen, on the user's own phone; the notification surface was later removed (`59e0d0e`) | Plan threat model (03-07-PLAN.md) | At plan time |
| R-03-04 | T-03-SC (01–10) | No new packages in plans 01–10; npm installs accepted at plan time. The plugin install in plan 11 is mitigated separately (T-03-SC (11)) | Plan threat models (03-01 to 03-10) | At plan time |

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-09 | 31 | 30 | 1 | gsd-secure-phase orchestrator, grep-level (L1); auditor skipped (threats_open 0, ASVS L1, register authored at plan time) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed (grep-level; blocking threshold high)
- [ ] `status: verified` set in frontmatter

**Approval:** pending
