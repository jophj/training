---
phase: 03-volume-to-beat-rest-timer
plan: 11
subsystem: infra
tags: [capacitor, android, local-notifications, keep-awake, manifest, r8, verify-apk, bash]

requires:
  - phase: 03-volume-to-beat-rest-timer
    provides: "03-07 restAlerts.ts (channel rest-timer-v1, sound rest_silent.wav) and 03-02 keepAwake.ts (isPluginAvailable('KeepAwake')), both reaching the plugins by registerPlugin name"
  - phase: 02-logging-core
    provides: "02-12 @capacitor/haptics 9.0.0 already installed and synced; the generated Gradle files keep it"
provides:
  - "@capacitor/local-notifications 9.0.0 and @capacitor-community/keep-awake 8.0.1 installed as exact pins, both Android modules in the generated Gradle files"
  - "App manifest exact-alarm permissions: USE_EXACT_ALARM plus SCHEDULE_EXACT_ALARM limited to maxSdkVersion 32 (tools:node=replace)"
  - "res/raw/rest_silent.wav silent channel sound, res/drawable/ic_stat_rest.xml white status-bar vector, plugins.LocalNotifications.smallIcon"
  - "R8 keep rules for both plugin packages"
  - "scripts/verify-apk.sh permission allowlist (check_permissions) with an SDK-free --self-test over four fixture dumps"
affects: [phase-3-device-verification, release-build, 03-MANUAL-TESTS]

plan_head_before: bde89a02b49ddc91137f8708d748dbda67238d1f
plan_head_after: 040bffa427656dd96a436bc7db0378b2c2d33ccf

actuals:
  tokens: 5100
  tasks: 3
  commits: 2

tech-stack:
  added: ["@capacitor/local-notifications 9.0.0", "@capacitor-community/keep-awake 8.0.1"]
  patterns:
    - "Permission allowlist as one pure bash 3.2 function over aapt2 output, proven by embedded fixtures that must name the offending token"
    - "App manifest line with tools:node=replace to cap a library's unlimited permission"

key-files:
  created:
    - android/app/src/main/res/raw/rest_silent.wav
    - android/app/src/main/res/drawable/ic_stat_rest.xml
  modified:
    - package.json
    - package-lock.json
    - android/capacitor.settings.gradle
    - android/app/capacitor.build.gradle
    - android/app/src/main/AndroidManifest.xml
    - android/app/proguard-rules.pro
    - capacitor.config.ts
    - capacitor.config.test.ts
    - scripts/verify-apk.sh
    - .planning/phases/03-volume-to-beat-rest-timer/03-MANUAL-TESTS.md

key-decisions:
  - "Used tools:node=replace on the app's SCHEDULE_EXACT_ALARM line (the plan's choice) rather than relying on attribute-priority merging, so the merged manifest cannot silently lose maxSdkVersion 32"
  - "Single REQUIRED/OPTIONAL lists in verify-apk.sh serve both real mode and --self-test, so editing a list changes what the self-test sees and the mutation checks bite"
  - "Each self-test case asserts the exit code and that the output names the expected token, so a fixture cannot fail for the wrong reason"

requirements-completed: [LOG-06, SESS-11]

coverage:
  - id: D1
    description: "Both native plugins installed as exact pins and present in the generated Android Gradle project, so registerPlugin('LocalNotifications') and registerPlugin('KeepAwake') can resolve to native code"
    requirement: SESS-11
    verification:
      - kind: automated_ui
        ref: "npm run build:android && npx cap sync android (6 plugins found, capacitor-local-notifications and capacitor-community-keep-awake in android/capacitor.settings.gradle)"
        status: pass
    human_judgment: true
    rationale: "Native plugin dispatch and keep-awake exist only on the physical device (03-MANUAL-TESTS items (g), (k))"
  - id: D2
    description: "Locked-screen rest alert reaches the phone: exact-alarm permissions in the manifest, silent channel sound, status-bar icon and R8 keep rules"
    requirement: LOG-06
    verification:
      - kind: unit
        ref: "capacitor.config.test.ts#declares the exact-alarm permissions with SCHEDULE_EXACT_ALARM limited to Android 12"
        status: pass
      - kind: unit
        ref: "capacitor.config.test.ts#points the rest-over notification at the white status-bar vector"
        status: pass
    human_judgment: true
    rationale: "Alarm delivery, lock screen, Doze and R8 behaviour exist only on the physical device (03-MANUAL-TESTS items (a), (d), (f), (i), (k))"
  - id: D3
    description: "verify-apk.sh fails a release APK whose permissions drift from the allowlist, through check_permissions, proven by a fixture self-test"
    requirement: LOG-06
    verification:
      - kind: other
        ref: "bash scripts/verify-apk.sh --self-test (ok complete, missing-required, unexpected-permission, unlimited-schedule-exact-alarm; self-test ok)"
        status: pass
    human_judgment: true
    rationale: "The real aapt2 line format was not confirmed on a real dump (no Android SDK in this environment); item (k) runs the real check on the release APK"

duration: 4min
completed: 2026-12-05
status: complete
---

# Phase 3 Plan 11: Native plugins, exact-alarm permissions and APK permission allowlist Summary

**@capacitor/local-notifications 9.0.0 and @capacitor-community/keep-awake 8.0.1 installed as exact pins and synced into the Android project, with exact-alarm permissions (SCHEDULE_EXACT_ALARM capped at SDK 32), a silent channel sound, a white status icon, R8 keep rules and a bash 3.2 permission allowlist in verify-apk.sh proven by an SDK-free fixture self-test.**

## Performance

- **Duration:** 4 min
- **Started:** 2026-12-05T08:14:53Z
- **Completed:** 2026-12-05T08:19:11Z
- **Tasks:** 3 (Task 1 resolved by the user's approval, Tasks 2 and 3 committed)
- **Files modified:** 12 (2 created, 10 modified)

## Accomplishments

- Both plugins installed with `--save-exact` and nothing else added or upgraded; `npx cap sync android` finds six plugins (keep-awake 8.0.1, app 9.0.2, filesystem 9.0.0, haptics 9.0.0, local-notifications 9.0.0, share 9.0.2), so haptics from 02-12 is kept.
- App manifest gains `USE_EXACT_ALARM` and a `SCHEDULE_EXACT_ALARM` line with `maxSdkVersion="32"` and `tools:node="replace"` (the plugin manifest declares it without a limit); the VIBRATE line and `allowBackup="true"` are untouched, and appId, androidScheme and hostname are unchanged.
- `rest_silent.wav` (0.2 s, 8 kHz, 16-bit mono PCM, 3244 bytes), `ic_stat_rest.xml` (24 dp white stopwatch outline) and `plugins.LocalNotifications.smallIcon: 'ic_stat_rest'` (the synced native `capacitor.config.json` carries it).
- R8 keep rules for `com.capacitorjs.plugins.localnotifications.**` and `com.getcapacitor.community.keepawake.**`.
- `verify-apk.sh`: `check_permissions DUMP REQUIRED OPTIONAL`, `--self-test`, and the real-mode check after the debuggable check.

## Task 1 outcome (blocking-human legitimacy checkpoint)

Resolved by the user: the reply "approved" on 2026-12-05 in the orchestrating session, meaning install both packages. This was not auto-approved. Before installing I re-ran `npm view` and the facts matched what the orchestrator had verified:

| Package | Version | Repository | Peer | Install scripts |
|---------|---------|------------|------|-----------------|
| @capacitor/local-notifications | 9.0.0 | git+https://github.com/ionic-team/capacitor-local-notifications.git | @capacitor/core >=9.0.0 | none (only a prepublishOnly build script, which does not run on install) |
| @capacitor-community/keep-awake | 8.0.1 | git+https://github.com/capacitor-community/keep-awake.git | @capacitor/core >=8.0.0 | none (same) |

The local-notifications maintainer set is the Ionic/OutSystems group (ionicjs, outsystems addresses, capacitor-plugin-bot). The lockfile integrity hashes in the commit equal the registry's `dist.integrity` values.

## Task Commits

1. **Task 1: Confirm both packages are legitimate before install** - no commit (user approval, see above)
2. **Task 2: Plugins, sync, manifest, resources, config (tracer)** - `dab434e` (feat)
3. **Task 3: Permission allowlist in verify-apk.sh with fixture self-test, manual-test updates** - `040bffa` (feat)

**Plan metadata:** committed with this SUMMARY (docs: complete plan)

Tracer gate: Task 2 carries no `gate` attribute and its `<human-check>` is device-only, which this unattended run records in 03-MANUAL-TESTS.md rather than stopping on. The automated verify passed end to end (`npx vitest run capacitor.config.test.ts src/platform`, `npm run build:android`, `npx cap sync android`), so the log line is: Tracer verified end-to-end, expanding.

## Verification results

- `npx vitest run capacitor.config.test.ts src/platform`: 8 files, 123 tests pass.
- `npm run build:android` then `npx cap sync android`: exit 0; `capacitor-local-notifications` and `capacitor-community-keep-awake` both in `android/capacitor.settings.gradle` and `android/app/capacitor.build.gradle`.
- Acceptance greps on Task 2: package.json pins 1 and 1; settings.gradle 2 and 2 (include plus projectDir lines); USE_EXACT_ALARM 1; `android:maxSdkVersion="32"` 1; `ic_stat_rest` in capacitor.config.ts 1; `localnotifications` in proguard 1 or more; `rest_silent.wav` non-empty. All pass.
- `bash -n scripts/verify-apk.sh` exit 0; `bash scripts/verify-apk.sh --self-test` prints `ok` for four cases and `self-test ok`, exit 0, also under macOS `/bin/bash` 3.2.57. `grep -c check_permissions` is 5, `grep -c 'dump permissions'` is 3, `grep -c 'declare -A'` is 0.
- Mutation record (run on copies of the script in the scratchpad, the real script was not touched): deleting `android.permission.USE_EXACT_ALARM` from REQUIRED makes `--self-test` exit 1 (complete and missing-required cases FAIL); adding `android.permission.READ_CONTACTS` to OPTIONAL makes it exit 1 (unexpected-permission FAIL); removing `@32` from the SCHEDULE_EXACT_ALARM required token makes it exit 1 (complete and unlimited FAIL).
- Real-mode smoke test with a fake SDK directory (stub `apksigner` and `aapt2` returning a matching certificate, package line and a permission dump): a complete dump prints `permissions match the allowlist` and exits 0; the same dump without WAKE_LOCK prints `missing: android.permission.WAKE_LOCK`, the full dump and the allowlist-failed message, and exits 1.
- `npm run check` (biome, tsc, vitest: 115 files, 1695 tests) and `npm run build` pass. No e2e spec was added or touched by this plan (no web source changed), so none was run.

## Deviations from Plan

**1. [Plan premise mismatch - not auto-fixable] Acceptance `grep -c '^(q)' 03-MANUAL-TESTS.md >= 1` evaluates to 0**
- **Found during:** Task 3
- **Issue:** The criterion assumed item (q) is a line that starts with `(q)`. In the checked-in file every item is a `### (x)` heading, and item (q) "In-app rest end without a native alert" already exists from plan 03-10, with the wording the plan asks for (fallback via `navigator.vibrate`, VIBRATE declared by 03-07). Rewriting the heading to start with `(q)` would break the file's consistent format.
- **Fix:** None needed for the content; the equivalent check `grep -c '^### (q)'` returns 1. Item (k) was updated as the plan asks (command, allowlist and self-test notes), and the intro now says the packages were confirmed.
- **Files modified:** `.planning/phases/03-volume-to-beat-rest-timer/03-MANUAL-TESTS.md`

**2. [Rule 3 - Blocking] `npx cap sync android` needs `dist/` first**
- **Found during:** Task 2
- **Issue:** The fresh worktree has no `dist/`, so sync stopped with "Could not find the web assets directory".
- **Fix:** Ran `npm run build:android` before the sync, which is the order of the plan's own verify chain. No file change.

**Total deviations:** 2 (one criterion-format mismatch, one ordering fix). **Impact on plan:** none on scope or outcome.

## Issues Encountered

- No Android SDK in this environment, so the merged manifest (`aapt2 dump permissions` on a built APK, manifest-merger report) was not inspected. The plan's expectation that `tools:node="replace"` leaves exactly one SCHEDULE_EXACT_ALARM line with `maxSdkVersion="32"` is therefore unconfirmed until a release build. aapt2 line format not confirmed on a real dump: the fixtures use the form given in the plan, and item (k) runs the real check; if it rejects a correct APK the printed dump shows what to adjust.
- npm prints a warning that fsevents' install script was blocked by the project's allowScripts policy. It is unrelated to this plan and was not touched.

## Phone-only checks for 03-MANUAL-TESTS.md

Already listed there and still to be run on the signed release APK built from this commit: (a) locked-screen alert, (d) permission offer once, (f) exact alarms On, (g) keep-awake over a session, (i) channel shows no sound (the `rest_silent.wav` fallback is a new channel id with sound off), (k) `verify-apk.sh` on the real APK plus the merged-manifest permission dump, then (a) under R8, and (q) in-app fallback. Nothing was added beyond the (k) wording.

## Known Stubs

None. No placeholder data or UI introduced.

## Threat Flags

None beyond the plan's register. New trust surface matches it: two plugins from the npm registry (T-03-SC, mitigated by the user's blocking confirmation, exact pins, lockfile hashes matching the registry, no install scripts), manifest permissions (T-03-19, mitigated by the allowlist and config test), R8 (T-03-20, mitigated by keep rules; device proof pending).

## User Setup Required

None - no external service configuration required. Building the signed release APK (RELEASING.md) and the device checks above are the user's morning steps; the release keystore was not touched and no release APK was built.

## Next Phase Readiness

- Phase 3 plans are complete once the orchestrator merges this worktree; remaining work is the device checklist in `03-MANUAL-TESTS.md`.
- Concern: the merged-manifest outcome and the aapt2 output format are the two things only the first release build can confirm.

---
*Phase: 03-volume-to-beat-rest-timer*
*Completed: 2026-12-05*

## Self-Check: PASSED

- FOUND: android/app/src/main/res/raw/rest_silent.wav, android/app/src/main/res/drawable/ic_stat_rest.xml, scripts/verify-apk.sh
- FOUND commits in HEAD history: dab434e, 040bffa
