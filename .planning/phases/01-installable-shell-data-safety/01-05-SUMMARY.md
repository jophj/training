---
phase: 01-installable-shell-data-safety
plan: 05
subsystem: infra
tags: [capacitor, android, gradle, signing, apksigner, r8]

requires:
  - phase: 01-installable-shell-data-safety
    provides: "plans 01-01/01-02/01-03: capacitor.config.ts identity, Dexie meta.firstLaunchAt and Settings screen, copy-guarded build:android"
provides:
  - "android/ Capacitor 9 project (applicationId com.jophj.training, R8 on, allowBackup true)"
  - "Fail-hard release signing from a keystore outside the repo; guard on release packaging and signing tasks"
  - "scripts/build-android.sh (one command to a verified, checksummed release APK) and scripts/verify-apk.sh"
  - "release/CERT_SHA256.txt public release-certificate fingerprint"
  - "Release-signed 0.1.0 and 0.1.1 APKs in dist-release/ (gitignored), installed over each other on a real phone"
affects: [01-09 Android icons, 01-11 spike, 01-13 backup plugin and R8 check, 01-15 release procedure]

actuals:
  tokens: 40000
  tasks: 3
  commits: 2
plan_head_before: babe8a80569dacef4a59e9fadbd86bb12383744e
plan_head_after: 9fa890d20319073155609aea180347e58b38432c

tech-stack:
  added: []
  patterns:
    - "Release signing guard attached with doFirst via tasks.matching/configureEach to packageRelease, packageReleaseBundle, packageReleaseUniversalApk and sign*Release* tasks; compile and R8 tasks stay unguarded"
    - "Build scripts read JAVA_HOME and ANDROID_HOME and embed no install path (public repo); keystore properties are only tested for existence and mode"
    - "verify-apk.sh compares the APK signer SHA-256 with release/CERT_SHA256.txt before an APK may leave the build"

key-files:
  created:
    - android/ (Capacitor-generated project, 57 files)
    - scripts/build-android.sh
    - scripts/verify-apk.sh
    - release/CERT_SHA256.txt
  modified:
    - android/app/build.gradle
    - capacitor.config.test.ts
    - package.json
    - package-lock.json

key-decisions:
  - "Capacitor 9.0.0 builds cleanly with AGP 9.4.1 and Gradle 9.8.2, so the 8.x fallback was not used"
  - "android:allowBackup=\"true\" kept (review round 1 user decision), guarded by the identity test"
  - "Version passed as -PtrainingVersionName / -PtrainingVersionCode (code = MAJOR*10000+MINOR*100+PATCH)"

requirements-completed: [PLAT-01, DATA-01]

coverage:
  - id: D1
    description: "One command (bash scripts/build-android.sh) produces a release-signed, verified, checksummed APK whose certificate equals release/CERT_SHA256.txt"
    requirement: PLAT-01
    verification:
      - kind: other
        ref: "bash scripts/build-android.sh (0.1.0 and 0.1.1); bash scripts/verify-apk.sh dist-release/training-0.1.1.apk 0.1.1 101; shasum -a 256 -c"
        status: pass
    human_judgment: false
  - id: D2
    description: "Release builds without the keystore fail with the refusing-to-fall-back message on assembleRelease, aggregate assemble and bundleRelease, while compile and R8 still run"
    requirement: PLAT-01
    verification:
      - kind: other
        ref: "TRAINING_KEYSTORE_PROPERTIES=/nonexistent ./gradlew assembleRelease | assemble -x assembleDebug | bundleRelease (all exit 1 with the message); :app:compileReleaseJavaWithJavac :app:minifyReleaseWithR8 (exit 0)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Identity guard covers applicationId, the signing guard message, allowBackup and the synced native capacitor config"
    requirement: PLAT-01
    verification:
      - kind: unit
        ref: "capacitor.config.test.ts (android project identity)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Install-over-update keeps IndexedDB (First opened unchanged) and the app cold-starts offline on the phone"
    requirement: DATA-01
    verification:
      - kind: manual_procedural
        ref: "Task 3 device run, see Device results"
        status: pass
    human_judgment: true
    rationale: "Real-device install behaviour cannot be asserted by an automated test"

duration: 50min
completed: 2026-12-04
status: complete
---

# Phase 1 Plan 05: Android Packaging and Release Signing Summary

**Capacitor 9 Android project with fail-hard release signing from an out-of-repo keystore, a one-command verified APK build, and 0.1.0 then 0.1.1 installed over each other on a real phone with IndexedDB intact.**

## Performance

- **Duration:** about 50 min of executor time (Task 1 and Task 3 were user-side)
- **Tasks:** 3 of 3 (Task 1 and Task 3 human-action, Task 2 tracer)
- **Commits:** 2 task commits

## Accomplishments

- Generated `android/` with `npx cap add android`; applicationId `com.jophj.training`, label `Training`, R8 on in release, `allowBackup="true"` kept, no debuggable flag.
- `android/app/build.gradle` signs release from `keystore.properties` (path from `TRAINING_KEYSTORE_PROPERTIES`, default `~/.training-signing/keystore.properties`) and attaches the refusing-to-fall-back guard to the release packaging and signing tasks, so every route to a release artifact fails the same way without the keystore.
- `scripts/build-android.sh` runs toolchain checks, `npm ci`, `npm run check`, `npm run build:android`, `cap sync`, signed `assembleRelease`, `verify-apk.sh`, then writes `dist-release/training-<version>.apk` and its `.sha256`. It only tests the properties file for existence and mode.
- `scripts/verify-apk.sh` checks the signer SHA-256 against `release/CERT_SHA256.txt`, the package name, versionName, versionCode and the absence of `application-debuggable`.
- Built and verified 0.1.0 (code 100) and 0.1.1 (code 101); both carry certificate `91073a616633896e6af63641dd54a1b77fea0e2ff9c26b4e79bdfa17513e8531`.

## Task Commits

1. **Task 2: Android project, signing guard, build and verify scripts, fingerprint, identity test** - `e8505b1` (feat)
2. **Task 2: version bump to 0.1.1** - `9fa890d` (chore)

Tasks 1 and 3 are human-action checkpoints with no commit.

## Device results (Task 3)

The orchestrator ran the installs and read the screens through adb at the user's request ("phone is plugged in, run the installs"). These are the orchestrator's observations, not the user's own words.

- **Device:** OnePlus 7 Pro (GM1911), Android 17 / API 37, over USB.
- **Install 0.1.0:** `adb install training-0.1.0.apk` succeeded; versionName 0.1.0, versionCode 100, firstInstallTime 2026-12-04 21:22:34. Settings showed Version 0.1.0, Build 100, Persistent storage "No", Usage 0.0 MB, First opened "4 Dec 2026, 21:22".
- **Install over 0.1.1 (S1):** `adb install -r training-0.1.1.apk` succeeded with no INSTALL_FAILED_UPDATE_INCOMPATIBLE; versionCode 101, lastUpdateTime 21:23:13, firstInstallTime unchanged at 21:22:34. The phone clock was past 21:22 (21:23:14) before relaunch; the display has minute precision, so a wiped database would have shown a later minute. Settings showed Version 0.1.1, Build 101, Persistent storage "No", First opened "4 Dec 2026, 21:22", unchanged. **S1 passes: IndexedDB survived install-over-update.**
- **S2 (persistent storage):** `navigator.storage.persist()` reports "No" in the WebView. The plan lists this as a normal result; it is recorded as a finding, not a failure. Export/import and the rolling backup stay the durability story.
- **Offline cold start:** force-stop, airplane mode enabled (airplane_mode_on=1, ping unreachable), relaunch. A screenshot at 21:24 with the airplane icon showing has the dark Train screen ("FRIDAY 4 DEC", "Train", "No sessions yet.", Train/Workouts/Stats tabs). **Pass.** Airplane mode was turned off again afterwards.
- **Build consent:** yes, given in the Task 1 reply; covers this plan's builds, 0.1.0 and 0.1.1, and plan 01-15's 0.2.x builds.

## Decisions Made

- Kept Capacitor 9: no 8.x fallback was needed.
- Kept `allowBackup="true"` and the identity test that guards it (review round 1 decision, T-01-33 accepted).
- Guard matches `packageRelease`, `packageReleaseBundle`, `packageReleaseUniversalApk` and `sign*Release*` only, leaving `packageReleaseResources` and compile/R8 tasks unguarded.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] SDK platform directory is named android-37.0**
- **Found during:** Task 2 precondition
- **Issue:** the current SDK repository installs `platforms;android-37.0` at `platforms/android-37.0`; no `android-37` exists.
- **Fix:** treated the precondition as satisfied by `android-37.0`; `build-android.sh` accepts either directory name (the `android-37` grep gate still passes). Gradle/AGP resolved compileSdk 37 against it with no download and compileSdk was not changed.
- **Files modified:** scripts/build-android.sh
- **Commit:** e8505b1

**2. [Rule 1 - Bug] Groovy parse error in versionCode line**
- **Found during:** Task 2 first Gradle run
- **Issue:** `versionCode (expr).toString().toInteger()` parsed as a method call and failed with "Value is null".
- **Fix:** compute `trainingVersionName` and `trainingVersionCode` into local variables before `android {}` and assign them.
- **Files modified:** android/app/build.gradle
- **Commit:** e8505b1

**3. [Rule 1 - Bug] apksigner output format differs from the plan**
- **Found during:** Task 2 first build (failed at verification; nothing copied to dist-release; 0.1.0 rebuilt afterwards)
- **Issue:** the installed apksigner prints `V2 Signer: certificate SHA-256 digest:` rather than `Signer #1 certificate SHA-256 digest:`.
- **Fix:** `verify-apk.sh` reads any `certificate SHA-256 digest` line and requires exactly one distinct digest equal to `release/CERT_SHA256.txt`.
- **Files modified:** scripts/verify-apk.sh
- **Commit:** e8505b1

### Other notes

- The identity guard checks `android/app/src/main/assets/capacitor.config.json` only when it exists; the Capacitor template gitignores it, so the check is skipped in a fresh clone.
- The per-plan commit ledger file could not be written because the sandbox refused the compound git command; `commits:` is measured with `git rev-list --count babe8a8..HEAD` against the known plan base.
- Tracer gate: the end-to-end `<verify>` was re-run after the build and passed before the checkpoint.

## Authentication Gates

Task 1 (toolchain install and keystore creation) was a human-action gate and is normal flow, not a deviation. The executor never read, printed or copied `keystore.properties` or the `.jks`.

## Issues Encountered

None beyond the deviations above.

## Known Stubs

None.

## Threat Flags

None. No new network endpoint, auth path or trust-boundary schema was introduced beyond the plan's threat model.

## User Setup Required

Already completed in Task 1: JDK 21, SDK platforms and build-tools, release keystore outside the repo, offline backups.

## Next Phase Readiness

The toolchain, signing key, build script and verified install-over-update path are ready for plans 01-09, 01-11, 01-13 and 01-15. Plan 01-15 should run `bash scripts/build-android.sh` for 0.2.x under the existing build consent and check `Persistent storage` messaging, since S2 reports "No".

## Self-Check: PASSED

- FOUND: scripts/build-android.sh, scripts/verify-apk.sh, release/CERT_SHA256.txt, android/app/build.gradle
- FOUND commits: e8505b1, 9fa890d (ancestors of HEAD)
- FOUND (untracked, local): dist-release/training-0.1.0.apk, dist-release/training-0.1.1.apk and their .sha256 files
