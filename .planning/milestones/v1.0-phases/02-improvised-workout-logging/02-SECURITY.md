---
phase: "02"
slug: improvised-workout-logging
status: verified
asvs_level: 1
block_on: high
threats_open: 0
threats_total: 37
audited: 2026-12-09
auditor: gsd-security-auditor (opus)
register_authored_at_plan_time: true
---

# Phase 02 — Security

Threat mitigations verified against the current code (HEAD 65d83ab, which includes phases 3–6). 37 register rows: 27 `mitigate`, 10 `accept`. All 27 mitigations are CLOSED; all 10 accepted risks are CLOSED on rationale re-check. 19 covering unit and UI test files (247 tests) pass. The Playwright e2e suite was read, not run.

## Threat Register

| threat_id | category | severity | disposition | status | evidence |
|---|---|---|---|---|---|
| T-02-08 | Tampering | high | mitigate | CLOSED | `src/ui/components/Wheel.tsx:114-133, 156, 214-226`; `src/ui/session/LogSetSheet.tsx:291-297`; `e2e/wheel-flick.spec.ts:215-251` |
| T-02-11 | DoS | low | mitigate | CLOSED | `src/platform/haptics.ts:37-90`; `LogSetSheet.tsx:298-308` |
| T-02-25 | EoP | medium | mitigate | CLOSED | `vite.config.ts:63`; `src/main.tsx:44`; flag set only in `playwright.config.ts:37`; `dist/` has no harness strings |
| T-02-05 | Tampering | high | mitigate | CLOSED | `scripts/fetch-exercise-dataset.sh:9-12, 61-68`; `scripts/build-exercise-dataset.mjs:41-43, 184` |
| T-02-06 | EoP | medium | mitigate | CLOSED | `fetch-exercise-dataset.sh:14, 41-49`; `build-exercise-dataset.mjs:35-36, 53` |
| T-02-07 | Repudiation | medium | mitigate | CLOSED | `THIRD_PARTY_NOTICES.md:9-13, 28+`; build refuses without it (`build-exercise-dataset.mjs:48-51`) |
| T-02-03 | DoS | high | mitigate | CLOSED | `src/platform/backButton.ts:65, 90-91`; `backButton.test.ts` Back matrix |
| T-02-22 | DoS | medium | mitigate | CLOSED | `src/ui/theme/insets.ts:6-7` and its consumers; `02-MANUAL-TESTS.md` section 3 |
| T-02-01 | Tampering | medium | mitigate | CLOSED | `src/app/commands/startSession.ts:36-40`; `Train.tsx:23-28`; `startSession.test.ts:178` |
| T-02-02 | Info disclosure | low | mitigate | CLOSED | `startSession.ts:79` logs `error.name` only; all `console.*` in `src/` audited |
| T-02-04 | Tampering | low | mitigate | CLOSED | `src/domain/keys.ts:9-11, 22-24`; no `innerHTML` in `src/` |
| T-02-12 | Tampering | high | mitigate | CLOSED | `src/app/commands/seedExercises.ts:59-92` (updates only `bundled:` rows, no deletes); `seedExercises.test.ts` |
| T-02-14 | DoS | medium | mitigate | CLOSED | `src/ui/settings/ImportFlow.tsx:112-116`; `main.tsx:24`; `ExerciseSearch.tsx:166, 223-225` |
| T-02-09 | Tampering | medium | mitigate | CLOSED | `LogSetSheet.tsx:168, 261, 277-278, 425`; `logSet.ts:37-38, 52-53` |
| T-02-10 | Tampering | medium | mitigate | CLOSED | `logSet.ts:48-50, 66`; `src/domain/session/sets.ts:27-46` |
| T-02-15 | Tampering | high | mitigate | CLOSED | `SessionHeader.tsx:250-274`; `discardSession.ts:19-28`; `finishSession.ts:40-50`; `StaleSessionDialog.tsx:159` |
| T-02-18 | Tampering | medium | mitigate | CLOSED | `finishSession.ts:42`; `discardSession.ts:21`; `logSet.ts:41`; `logSet.test.ts:143` |
| T-02-13 | Tampering | low | mitigate | CLOSED | `src/app/commands/createExercise.ts:22-34, 53-60, 78` |
| T-02-16 | DoS | high | mitigate | CLOSED | `src/db/schema.ts:148` (`chromeTransactionDurability: 'strict'`); `logSet.ts:36-68`; `e2e/session.spec.ts:73-112` |
| T-02-17 | Tampering | medium | mitigate | CLOSED | `src/ui/session/ResumeGate.tsx:50-54`; `StaleSessionDialog.tsx`; `resumeFlow.test.tsx:269` |
| T-02-19 | Tampering | high | mitigate | CLOSED | `src/app/commands/sessionExercises.ts:79, 91-92`; `ExerciseCard.tsx:175` |
| T-02-20 | Tampering | high | mitigate | CLOSED | `src/ui/screens/Session.tsx:170-186, 268-278`; `sessionExercises.ts:137-160` |
| T-02-21 | Tampering | medium | mitigate | CLOSED | `logSet.ts:44-47`; `sessionExercises.test.ts:248` |
| T-02-23 | Tampering | medium | mitigate | CLOSED | `02-MANUAL-TESTS.md:20, 27, 31-36, 154-159` |
| T-02-SC (02-12) | Tampering | high | mitigate | CLOSED | Human legitimacy gate recorded (`02-12-SUMMARY.md:97-99`; `02-UAT.md` test 8); `package.json` exact pin `@capacitor/haptics` 9.0.0; lockfile committed |
| T-02-SC (02-05) | Tampering | medium | mitigate | CLOSED | `02-RESEARCH.md:131-138`; `package.json` exact pin `minisearch` 7.2.0 |
| T-02-SC (02-01..11 except 02-05) | Tampering | low | accept | CLOSED | No package addition in those plans (see Accepted Risks) |
| T-02-24 | EoP | low | accept | CLOSED | Haptics plugin declares only `VIBRATE` (`node_modules/@capacitor/haptics/android/src/main/AndroidManifest.xml`) |

## Accepted Risks Log

| ID | Threat | Rationale | Re-checked |
|---|---|---|---|
| AR-02-01 | T-02-SC rows for plans 02-01, 03, 04, 06, 07, 08, 09, 10, 11 | These plans add no dependency. 02-01 changed only the `preview` script. | 2026-12-09 |
| AR-02-02 | T-02-24 | `@capacitor/haptics` adds only the VIBRATE permission; accepted after the 02-12 legitimacy checkpoint. | 2026-12-09 |

## Notes (non-blocking)

1. Phone checks in `02-UAT.md` were recorded as user-asserted, not individually observed. The code-level mitigations for T-02-08, T-02-16, T-02-22 and T-02-23 stand on their own; only on-device confirmation rests on the assertion.
2. T-02-25 has no ongoing build check. `scripts/check-pages-build.mjs` covers the sample seed only; the compile-time flag is the actual mitigation and is present.
3. T-02-20: the "no sets, remove at once" path decides from the rendered set count and `removeSessionExercise` does not re-check for zero sets. Acceptable at ASVS L1 because the Log sheet is modal.

## Unregistered Flags

None. All 12 SUMMARY `## Threat Flags` sections say "None" or cite only existing IDs.
