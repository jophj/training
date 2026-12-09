---
phase: 01-installable-shell-data-safety
plan: 11
subsystem: infra
tags: [capacitor, android, spike, local-notifications, keep-awake]

requires:
  - phase: 01-installable-shell-data-safety
    provides: "plan 01-05: Capacitor 9 shipping major, JDK 21 and Android SDK toolchain, build-android.sh toolchain check pattern"
provides:
  - "spikes/device-spike/: self-contained Capacitor 9 spike (application id com.jophj.training.spike, debug-signed) built by one command"
  - "Spike S5 and S6 device results and Phase 3 implications in spikes/device-spike/README.md"
affects: [phase-03 rest timer, phase-03 wake lock]

actuals:
  tokens: 14000
  tasks: 3
  commits: 2
plan_head_before: e80c49e1fbfa69beb9ef97ee625f11f9cd58921b
plan_head_after: 7eeb6edb2d3ee5fa09ffc3510c72c60158af613b

tech-stack:
  added: []
  patterns:
    - "Spike build script resolves JAVA_HOME and ANDROID_HOME from the environment, accepts platforms/android-37 or android-37.0, and embeds no install path (public repo, D-15)"
    - "Spike manifest permissions are patched idempotently into the regenerated, gitignored spike android/ directory"

key-files:
  created:
    - spikes/device-spike/package.json
    - spikes/device-spike/package-lock.json
    - spikes/device-spike/capacitor.config.json
    - spikes/device-spike/www/index.html
    - spikes/device-spike/www/spike.js
    - spikes/device-spike/patch-manifest.mjs
    - spikes/device-spike/build.sh
    - spikes/device-spike/README.md
  modified: []

key-decisions:
  - "Spike pinned to the shipping Capacitor major 9 (core/cli/android/local-notifications 9.0.0, keep-awake 8.0.1)"
  - "Phase 3 should schedule rest-timer notifications with allowWhileIdle true and route the user to the exact-alarm setting"
  - "keep-awake 8.0.1 is usable on Capacitor 9; the Screen Wake Lock API fallback is not needed on this evidence"

requirements-completed: [PLAT-01]

status: complete
completed: 2026-12-04
---

# Phase 1 Plan 11: Device Spike S5 and S6 Summary

**Throwaway Capacitor 9 spike app (id com.jophj.training.spike) answering, on a real OnePlus 7 Pro: a local notification fires on the screen-off phone in both modes, and keep-awake 8.0.1 builds on Capacitor 9 and holds the screen on.**

## Performance

- **Tasks:** 3 of 3 (Task 1 tracer, Task 2 human-action, Task 3 auto)
- **Commits:** 2 task commits (plus the SUMMARY commit)

## Accomplishments

- `bash spikes/device-spike/build.sh` checks the toolchain first, then runs `npm ci`, assembles `dist-spike/www`, runs `cap add android` and `cap sync`, patches the manifest, and builds the debug APK. `aapt2 dump badging` showed package `com.jophj.training.spike`, debuggable, with POST_NOTIFICATIONS and SCHEDULE_EXACT_ALARM.
- Root `package.json`, its lockfile and the shipping manifest are unchanged. The build never reads the release keystore.
- S5 and S6 were run on the phone and recorded in `spikes/device-spike/README.md`.

## Task Commits

1. **Task 1: self-contained spike app and debug APK** - `010e25d` (feat)
2. **Task 3: record S5 and S6 results and Phase 3 implications** - `7eeb6ed` (docs)

Task 2 is a human-action checkpoint with no commit.

## Spike results for Phase 3 (shipping Capacitor major: 9)

Spike versions: `@capacitor/core`, `cli`, `android` 9.0.0, `@capacitor/local-notifications` 9.0.0, `@capacitor-community/keep-awake` 8.0.1.

| Row | Result |
|---|---|
| Notification permission | granted (`{"display":"granted"}`, 21:44:13) |
| Exact-alarm setting | initially `denied` (21:44:21); after the user opened it via `changeExactNotificationSetting`, `granted` (21:44:28) |
| Locked-screen notification with allowWhileIdle | fired. Scheduled 21:52:56 for 21:53:55.355, delivered 21:53:55.362 (about 7 ms late). Screen off the whole wait, still Dozing. Exact alarm granted. |
| Locked-screen notification without allowWhileIdle | fired. Scheduled 21:44:30 for 21:45:30, delivered 21:45:44 (14 s late). Exact alarm granted. |
| Keep-awake held the screen on | yes. keepAwake 21:49:34, isKeptAwake true 21:49:37, allowSleep 21:50:56: 82 s on against a 60 s screen_off_timeout, no "Going to sleep" in between. Screen timed out normally after allowSleep (21:52:41). Charging stay-on setting was 0. |
| keep-awake 8.0.1 compiles on Capacitor 9 | yes (AGP 9.4.1, Gradle 9.8.2) |
| Phone | OnePlus 7 Pro (GM1911), Android 17 / API 37, LineageOS-based ROM |
| Spike uninstalled | yes; Training (com.jophj.training) still installed |

**Provenance.** The user ran the on-phone taps and reported, verbatim: "done, permission granted, both notifications showed, screen stayed on". The orchestrator checked that report against `adb logcat` at the user's request. The log showed the user's run did not cover two rows: the allowWhileIdle schedule was never tapped, and keep-awake was released 3 s after it was set. The user re-ran keep-awake, and the orchestrator itself ran the allowWhileIdle check over adb (`input tap` on the button, then `KEYCODE_SLEEP`). All timings come from logcat on the phone.

**Caveats.**
- `isKeyguardShowing=false` after wake, so "locked" means screen off or dozing, not a secure keyguard.
- Waits were 1 to 2 minutes, so deep Doze was not reached; a notification many minutes into a rest period was not tested.
- The phone was on USB and charging during the tests.
- A Do Not Disturb "Sleeping" rule is active 22:00 to 07:00; the tests ran before 22:00.

## Implications for Phase 3

- Both notification modes fired on the screen-off phone. With `allowWhileIdle: true` the delivery was about 7 ms after the target, without it 14 s late, both with exact alarms granted and short of deep Doze. The rest timer should schedule with `allowWhileIdle: true`.
- On this Android 17 build the exact-alarm setting starts `denied` on a fresh install. The app must call `checkExactNotificationSetting` and route the user to `changeExactNotificationSetting`. Delivery of a notification scheduled while the setting is `denied` was not tested.
- `@capacitor-community/keep-awake` 8.0.1 builds on Capacitor 9 and held the screen on for 82 s against a 60 s timeout; the Screen Wake Lock API path is not needed on this evidence. Long workouts, backgrounding and unplugged use were not tested.
- No Secondary Capacitor 9 table exists because the app ships on 9, not the 8 fallback.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] SDK platform directory is named android-37.0**
- **Found during:** Task 1 precondition
- **Issue:** the SDK installs `platforms/android-37.0`; no `android-37` directory exists.
- **Fix:** treated the precondition as met by `android-37.0`; `build.sh` accepts either name, mirroring `scripts/build-android.sh`. The `android-37` grep criterion still passes. compileSdk 37 resolved against it with no download.
- **Files modified:** spikes/device-spike/build.sh
- **Commit:** 010e25d

### Other notes

- Task 2 was answered by the user and then partly re-run, with the orchestrator checking logcat and running the allowWhileIdle check over adb. This is recorded under Provenance. The executor itself never ran adb.
- `npm audit` in the spike reports one high-severity transitive issue in `tar` (<=8.0.1), pulled in by `@capacitor/cli`. It affects only the build-time CLI of a throwaway project. The exact approved pins were kept and no `npm audit fix` was run.
- Tracer gate: the Task 1 `<verify>` was re-run end to end after the build and passed before the checkpoint.

## Authentication Gates

None.

## Known Stubs

None.

## Threat Flags

None. The spike permissions live only in the spike's generated manifest, and the root `package.json` has no spike plugin (T-01-23, T-01-24, T-01-SC mitigations hold).

## Self-Check: PASSED

- FOUND: spikes/device-spike/{package.json, package-lock.json, capacitor.config.json, www/index.html, www/spike.js, patch-manifest.mjs, build.sh, README.md}
- FOUND commits: 010e25d, 7eeb6ed (ancestors of HEAD)
- Task 3 verify: no unfilled placeholders left in the README, and the "Implications for Phase 3" heading is present.
