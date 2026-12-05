---
phase: 02-improvised-workout-logging
verified: 2026-12-05T02:20:00Z
status: human_needed
score: 3/5 must-haves verified
covered_files:
  - THIRD_PARTY_NOTICES.md
  - e2e/session.spec.ts
  - e2e/wheel-flick.spec.ts
  - src/app/commands/finishSession.ts
  - src/app/commands/logSet.ts
  - src/app/commands/seedExercises.ts
  - src/app/commands/sessionExercises.ts
  - src/app/commands/startSession.ts
  - src/domain/exercises/bundled.generated.ts
  - src/domain/session/prefill.ts
  - src/platform/backButton.ts
  - src/platform/haptics.ts
  - src/ui/components/Wheel.tsx
  - src/ui/screens/Session.tsx
  - src/ui/session/LogSetSheet.tsx
  - src/ui/session/ResumeGate.tsx
covered_digest: "v4:sha256:cd701f3b9034303072bfe419e9f7113069a7d1735be61fd3cf4721bee947cbfa"
behavior_unverified: 2
overrides_applied: 0
behavior_unverified_items:
  - truth: "SC2: a flick followed immediately by Log never records a still-settling value, on a real phone (LOG-01)"
    test: "02-MANUAL-TESTS.md 1.1, 1.2, 1.3: flick each wheel hard and tap Log at once, about 50 times in a session, on the Android phone (WebView 157)"
    expected: "Every logged row equals the value the wheel came to rest on; the Log button text updates right after each wheel stops"
    why_human: "Settle-safe read is proven in desktop Chromium with touch emulation on the build-flagged harness (e2e/wheel-flick.spec.ts, 12 trials) but the real LogSetSheet is only unit-tested in happy-dom, which has no scrolling. Touch momentum and scrollend on the device WebView cannot be exercised here."
  - truth: "SC5: Android Back closes a sheet first and never silently leaves an active session; sheets, autocomplete and wheels stay clear of system bars, notch and keyboard"
    test: "02-MANUAL-TESTS.md section 2 (Back matrix 2.1-2.9) and section 3 (keyboard, system bars, 360/390 px, one-handed reach)"
    expected: "Each Back press behaves as the matrix says and the session stays active; no content hidden behind the keyboard, status bar, cutout or gesture bar"
    why_human: "The Back-stack decision logic and the Capacitor listener are unit-tested (backButton.test.ts), and insets use env(safe-area-inset-*), but hardware Back, the IME and cutout behaviour exist only on the device. AndroidManifest sets no windowSoftInputMode, so keyboard handling relies on Capacitor 9 defaults and is unproven."
human_verification:
  - test: "Wheel flick-then-Log on the phone (02-MANUAL-TESTS 1.1-1.3)"
    expected: "No mismatch between resting wheel value and logged row across about 50 logs"
    why_human: "Touch momentum and scrollend on the device WebView"
  - test: "scrollend on WebView 157 (1.2) and tall card with 15+ sets (1.4)"
    expected: "Log text updates right after the wheel stops; sticky Log set button stays reachable above the gesture bar"
    why_human: "Device rendering"
  - test: "Back button matrix (2.1-2.9)"
    expected: "Back closes the topmost sheet or dialog; on /session with nothing open the app minimises with the session intact"
    why_human: "Hardware Back exists only on Android"
  - test: "Keyboard, system bars, cutout, 360/390 px, one-handed reach, long names (3.1-3.5)"
    expected: "Search and label fields visible above the keyboard; headers and bottom controls clear system bars"
    why_human: "IME and display cutout behaviour"
  - test: "Force-stop and phone restart mid-session (4.1, 4.2), Finish then reopen with backup (4.3)"
    expected: "Reopening lands on /session with every set including the one logged just before the kill; no Active session after Finish"
    why_human: "OS process kill and reboot. Durability relies on Dexie chromeTransactionDurability 'strict' (src/db/schema.ts:132) and is proven in the browser only across a page reload."
  - test: "Stale session dialog after more than 6 hours idle (5.1)"
    expected: "Resume, Finish at last set (duration ends at last set), Discard and Back all behave as listed"
    why_human: "Needs real elapsed time or a phone clock change"
  - test: "Large font scale 130% and 150% (1.6) and TalkBack (1.7, optional)"
    expected: "No clipped text; wheels usable; announcements read as listed"
    why_human: "System accessibility settings"
  - test: "Plan 02-12 is PENDING: package-legitimacy checkpoint for @capacitor/haptics 9.0.0, then native haptics (1.5)"
    expected: "After the user confirms on npmjs.com that 9.0.0 is the first-party Ionic package and 02-12 runs: a light tick per wheel step and a light impact when a set is logged; nothing on cancel. Until then native calls reject with UNIMPLEMENTED and are swallowed (src/platform/haptics.ts); web uses navigator.vibrate."
    why_human: "blocking-human checkpoint by design, must not be auto-approved. Not a gap in the current verification."
  - test: "Decisions to confirm (6.1-6.6): dumbbell weight convention, exercise alias list, literal warm-up-first prefill, same exercise added twice opens the existing card, Done before column values, tone"
    expected: "User confirms or requests changes"
    why_human: "Product choices recorded in 02-CONTEXT.md and 02-MANUAL-TESTS.md"
  - test: "Install over the existing app and first-launch catalogue seed on the device (0.1-0.3), then clean-up import (7.1, 7.2)"
    expected: "Data survives the update; typing bench finds Barbell Bench Press; test sessions removed afterwards"
    why_human: "Signed build and install on the phone, performed by the user (never uninstall, keystore stays outside the repo)"
---

# Phase 2: Improvised Workout Logging Verification Report

**Phase Goal:** User can run a complete improvised workout on the phone: pick a session label, find or create exercises offline, log every set with thumb wheels and finish, without losing a set if the app is killed
**Verified:** 2026-12-05
**Status:** human_needed
**Re-verification:** No, initial verification

No gaps were found in the code. Every automated gate passes and every requirement ID has implementation evidence. The status is human_needed because the goal is phrased for a real phone and the phone-only checks (and plan 02-12) cannot be run unattended.

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Start a session by picking or typing a label (suggestions, "push" == " Push "), exercise autocomplete offline by prefix and fuzzy, Done before above dataset with last numbers and when, custom exercise create when nothing matches | VERIFIED | `src/domain/keys.ts` `normalizeKey` (NFKC, trim, collapse, lowercase) feeds `startSession` `[labelKey+startedAt]`; `search.ts` MiniSearch `prefix: true` + `fuzzy: fuzzyFor`; `ExerciseSearch.tsx` renders `doneBefore` rows; `createExercise.ts` and `CreateExerciseSheet.tsx` exist and are wired; catalogue is a static module of 739 rows seeded at boot (`main.tsx:23`) and after import (`ImportFlow.tsx:115`). Tests: startFlow, ExerciseSearch, startSession, createExercise, seedExercises; e2e session spec starts offline by typing "Barbell Bench Press". |
| 2 | Log sets with kg (2.5), reps (1), RIR (0.5, 0-5) wheels, mark normal/warm-up/drop; flick then Log never records a still-settling value; prefill same set number last time, else previous in session, else defaults | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED (phone) | Wiring is real: `LogSetSheet.tsx` `onLog` awaits `readSettled()` on all three wheels, loops while `isMoving()`, then writes through `logSet` (single transaction, validated ranges, set id minted per open). `prefillSet` implements last-time by set index, then previous set, then equipment default (`defaults.ts`, D-03). SegmentGroup Normal/Warm-up/Drop with sticky kind. Behavior evidence: e2e/wheel-flick.spec.ts, 12 flick-then-Log trials pass in Chromium on the harness using the same Wheel and the same settle loop. The real sheet's flick path has no scrolling test (happy-dom) and the criterion says "on a real phone". LOG-01 is correctly still Pending in REQUIREMENTS.md. |
| 3 | Mid-session add, swap (only with no sets; once sets exist only add is offered), remove | VERIFIED | `sessionExercises.ts` add/swap/remove, each one transaction; swap returns `has_sets` when sets exist and `ExerciseCard.tsx` renders the Swap button only when `card.sets.length === 0`; remove deletes sets and renumbers. `sessionEdit.test.tsx` includes "does not offer Swap on a card that has a logged set", confirm-before-remove, delete card and sets. Duplicate add opens the existing card (a documented decision, 6.4). |
| 4 | Force-stop or restart returns to the same session with every set; after Finish the session is closed, duration ends at last logged set, next session prefills from it | VERIFIED (browser; OS kill is a human item) | Each set is its own `logSet` transaction on a Dexie DB opened with `chromeTransactionDurability: 'strict'`. `ResumeGate.tsx` (mounted in `App.tsx:49`) routes to `/session` once per load, with a 6-hour stale guard (`lifecycle.ts` `STALE_SESSION_MS`). `finishSession.ts` sets `endedAt = finishEndedAt(sets)` (last set) and deletes a zero-set session. e2e/session.spec.ts passes offline: log 2 sets, reload, both present, finish, start again with the same label, wheel opens on the first set's values. Real process kill and reboot are listed under human verification (4.1, 4.2). |
| 5 | Android Back closes a sheet first and never silently leaves an active session; autocomplete, sheets and wheels clear of system bars, notch and keyboard | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED (phone) | `backButton.ts` module stack plus `dispatchBack` (closes top handler, minimises on `/session`, history-back elsewhere); `useBackClose` is used by the sheets and dialogs; the single listener is installed from `App.tsx:32` only on native. Insets use `env(safe-area-inset-*)` with a 24 px top floor (`theme/insets.ts`) and `100dvh` layouts. All logic is unit-tested; hardware behaviour, IME and cutout are not exercisable here. |

**Score:** 3/5 truths verified (2 present, behavior-unverified on a device, 0 failed)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/ui/components/Wheel.tsx` | scroll-snap wheel with settle-safe read | VERIFIED | `readSettled`, `isMoving`, scrollend plus 100 ms debounce fallback, 400 ms safety timer, spinbutton role and arrow keys; used 3x in `LogSetSheet` |
| `src/app/commands/logSet.ts` | atomic per-set write | VERIFIED | one rw transaction, duplicate/not_active/not_found/invalid outcomes, index computed in-transaction |
| `src/app/commands/startSession.ts`, `finishSession.ts`, `discardSession.ts`, `sessionExercises.ts`, `createExercise.ts`, `seedExercises.ts` | commands | VERIFIED | all substantive, each with a test file, all called from UI |
| `src/domain/exercises/bundled.generated.ts` | 739-row pinned catalogue | VERIFIED | 739 rows, commit f00c92c7 and SHA-256 recorded; matches `THIRD_PARTY_NOTICES.md` (Unlicense, checksums, transformations) |
| `src/ui/session/ResumeGate.tsx` | boot resume plus stale guard | VERIFIED | wired in `App.tsx`; once per load |
| `src/platform/backButton.ts`, `src/ui/hooks/useBackClose.ts` | back stack | VERIFIED | wired from `App.tsx` and the sheets |
| `src/platform/haptics.ts` | tick and impact | PARTIAL by design | web path works; native `@capacitor/haptics` is not installed (plan 02-12 pending), calls are swallowed |
| `db.version(1)` in `src/db/schema.ts` | unchanged shipped schema | VERIFIED | still the only version block |

### Key Link Verification

| From | To | Status | Details |
|------|----|--------|---------|
| Train Improvise -> StartSheet -> `startSession` -> `/session` | live screen | WIRED | e2e start flow |
| `Session.tsx` -> `ExerciseCard` -> `LogSetSheet` -> `logSet` -> `sets` table | persistence | WIRED | live query re-renders the card; e2e shows rows after reload |
| `LogSetSheet` -> `lastTimeSets` (`prefillRepo`) -> `prefillSet` | LOG-02 | WIRED | e2e second session opens on the first session's values |
| `Session.tsx` -> `addSessionExercise` / `swapSessionExercise` / `removeSessionExercise` | SESS-06/07/08 | WIRED | sessionEdit tests |
| `SessionHeader` -> `finishSession` -> `requestBackup('session-finished')` | SESS-12 | WIRED | lifecycleFlow tests |
| `App.tsx` -> `installBackButton` + `ResumeGate` | PLAT-03, SESS-10 | WIRED | present at App.tsx lines 32 and 49 |
| `main.tsx` and `ImportFlow` -> `seedBundledExercises` | EXER-01 | WIRED | boot and post-import |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| `Session.tsx` cards and sets | `loadActiveSessionView(db)` via `useLiveQuery` | Dexie queries | Yes | FLOWING |
| `LogSetSheet` prefill | `lastTimeSets(db, ...)` plus session sets | Dexie | Yes | FLOWING |
| `ExerciseSearch` Done before | `exerciseRepo` last top set and date | Dexie | Yes | FLOWING |

### Behavioral Spot-Checks (run by the verifier)

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Lint, types, unit tests | `npm run check` | biome clean, tsc clean, 49 files, 565 passed, 1 skipped | PASS |
| Production build | `npm run build` | built, PWA precache 25 entries | PASS |
| Production build has no wheel harness | `ls dist/assets \| grep -i harness` after a normal build | empty; `E2E_HARNESS` gate only set by the Playwright web server | PASS |
| Offline session flow and wheel flick | `E2E_PORT=4177 npm run test:e2e` | 6 passed (offline session, 12 flick trials, key stepping, export/import, offline reopen) | PASS |

Note: the Playwright web server rebuilds `dist/` with the harness flag; the verifier re-ran `npm run build` afterwards so `dist/` is the normal build again. No source file was modified. Port 4173, pid 42417 and port 4410 were not touched.

### Probe Execution

SKIPPED. No probe scripts are declared by the phase plans.

### Requirements Coverage

All 14 IDs in the phase are claimed by at least one plan frontmatter and all appear in the ROADMAP phase line. There are no orphaned IDs.

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| EXER-01 | 02-02, 02-05 | bundled open-licensed dataset, offline | SATISFIED | 739-row module, notices file, boot seed |
| EXER-02 | 02-02, 02-05, 02-08 | prefix and fuzzy, Done before first | SATISFIED | MiniSearch config, ExerciseSearch sections |
| EXER-03 | 02-08 | create custom exercise | SATISFIED | `createExercise.ts`, `CreateExerciseSheet.tsx`, tests |
| LOG-01 | 02-01, 02-06, 02-12 | wheels, never log a settling value | NEEDS HUMAN | browser proof on harness; phone proof pending; REQUIREMENTS.md still shows Pending, consistent with this |
| LOG-02 | 02-06 | prefill order | SATISFIED | `prefill.ts`, tests, e2e |
| LOG-03 | 02-06 | normal / warm-up / drop | SATISFIED | segment control, `logSet` kind validation, sticky kind |
| PLAT-03 | 02-03, 02-04, 02-11 | Back, safe areas, keyboard | NEEDS HUMAN | logic verified; device behaviour pending |
| SESS-01 | 02-04, 02-05, 02-08 | start by typing an exercise | SATISFIED | e2e |
| SESS-02 | 02-04 | label pick/type, case and whitespace insensitive | SATISFIED | `normalizeKey`, `startSession` reuses earlier casing, tests |
| SESS-06 | 02-10 | add mid-session | SATISFIED | tests |
| SESS-07 | 02-10 | swap before sets only | SATISFIED | `has_sets`, UI hides Swap |
| SESS-08 | 02-10 | remove | SATISFIED | tests |
| SESS-10 | 02-06, 02-09, 02-11 | saved immediately, resume after kill | SATISFIED in browser; OS kill is a human item | per-set transaction, strict durability, ResumeGate, e2e reload |
| SESS-12 | 02-07, 02-09 | finish, duration to last set | SATISFIED | `finishEndedAt`, tests |

REQUIREMENTS.md tracking is consistent with these findings (LOG-01 Pending, the rest Complete). PLAT-03 is marked Complete there, which is slightly ahead of the evidence: it still needs the phone checks in section 2 and 3 of 02-MANUAL-TESTS.md. Treat it as provisionally complete.

### CONTEXT Decisions Honored

D-01 bottom sheet with exercise, set number, three wheels, set type, Log with value summary, Cancel: present. D-02 three-segment set type sticky per exercise: `stickyKind`. D-03 equipment defaults in one lookup table with tests: `defaults.ts`. D-04 accordion cards with reserved slots for Phase 3 lines and the volume bar: present (comments in `ExerciseCard.tsx` and `Session.tsx`). Zero-set Finish discards; Discard action exists; Finish requests the backup; 6-hour stale guard: all present. The dumbbell convention is recorded as entered and flagged for the user to confirm (6.1).

### Anti-Patterns Found

None blocking. No TBD, FIXME or XXX markers in `src`, `scripts` or `e2e`. No RPE terminology. Review findings WR-01 to WR-04 and IN-02 are fixed in commits (`02-REVIEW-FIX.md`). Remaining known, non-blocking review items: IN-01 unreachable guard in `onLog`, IN-03 duplicated helpers, IN-04 unused copy keys, IN-05 "newest finished session" defined in two repos (search row and prefill can disagree after out-of-order timestamps), IN-06 override value types not validated in the build script, IN-07 `not_active` and `not_found` show a retry message although retry cannot succeed, IN-08 native haptics (tracked by 02-12).

### Human Verification Required

See the `human_verification` and `behavior_unverified_items` frontmatter, all referencing `02-MANUAL-TESTS.md`. In short: wheel feel and flick-then-Log on the phone, hardware Back matrix, keyboard and system bars, force-stop and reboot, stale-session dialog, font scale and TalkBack, confirmation of the product decisions (6.1 to 6.6), and install-over plus cleanup. Plan 02-12 (native haptics) is pending behind its `blocking-human` package-legitimacy checkpoint for `@capacitor/haptics` 9.0.0 and must be run by the user. It is recorded here as a human item, not as a gap, and nothing was auto-approved.

### Gaps Summary

No code gaps. Phase 2 is functionally complete and wired for the browser-observable half of the goal. What remains is device confirmation (success criteria 2 and 5, and the OS-kill leg of criterion 4) and plan 02-12. The ROADMAP checkbox for Phase 2 should stay open until the phone checklist and 02-12 are done.

---

_Verified: 2026-12-05_
_Verifier: Claude (gsd-verifier)_
