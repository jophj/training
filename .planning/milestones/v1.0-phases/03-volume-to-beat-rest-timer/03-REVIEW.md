---
phase: 03-volume-to-beat-rest-timer
reviewed: 2026-12-09T00:00:00Z
depth: standard
files_reviewed: 10
files_reviewed_list:
  - android/app/src/main/res/drawable/ic_stat_rest.xml
  - package.json
  - package-lock.json
  - android/capacitor.settings.gradle
  - android/app/capacitor.build.gradle
  - android/app/src/main/AndroidManifest.xml
  - android/app/proguard-rules.pro
  - capacitor.config.ts
  - capacitor.config.test.ts
  - scripts/verify-apk.sh
findings:
  critical: 0
  warning: 2
  info: 2
  total: 4
  necessity: 4
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-09
**Depth:** standard
**Files Reviewed:** 10
**Status:** issues_found

## Summary

This is the packaging side of plan 03-11: the local-notifications and keep-awake plugins, the exact-alarm permissions, the notification icon, R8 keep rules, and the APK permission allowlist.

The mechanics are correct. Evidence:
- `bash scripts/verify-apk.sh --self-test` passes.
- I ran the script's permission parser against the real `aapt2 dump permissions` output of `android/app/build/outputs/apk/release/app-release.apk`. The line format matches what the parser expects, and the permission set matches the allowlist.
- The vector icon path is geometrically valid. Under `evenOdd`, the ring and hand render and the inner disc is empty.
- The signing digest on the built APK matches `release/CERT_SHA256.txt`.
- The generated Gradle files are consistent with `package.json` and `package-lock.json`.
- `@capacitor/local-notifications` is pinned at 9.0.0 and keep-awake at 8.0.1 (peer `>=8`, already noted in CLAUDE.md as unvalidated against Capacitor 9). A release APK builds with both.

No bugs or security vulnerabilities were found. The substantive defect is a necessity problem: most of what this plan installs and enforces serves a feature that was removed after the plan was written.

Commit `59e0d0e` (quick-261205-d6m) removed rest-end notification scheduling. `src/platform/restAlerts.ts` now contains only `cancel`, `removeDeliveredNotificationsById` and `deleteChannel`, used to clean up the 0.3.0 alert. A repo-wide grep of `src` (excluding tests) finds no `schedule(`, no `createChannel`, no `smallIcon` and no `rest_silent` reference. The native packaging was never reduced to match.

## Warnings

### WR-01: Phantom requirement — exact-alarm permissions and allowlist lock-in for a removed alarm feature

**Category:** necessity
**File:** `android/app/src/main/AndroidManifest.xml:44-56`, `scripts/verify-apk.sh:14-27`, `capacitor.config.test.ts:65-80`
**Issue:** The manifest declares `USE_EXACT_ALARM` and a `tools:node="replace"` override of `SCHEDULE_EXACT_ALARM` (max SDK 32). Their stated purpose is "Rest-end alert (LOG-06)", with the comment that USE_EXACT_ALARM is granted at install "for apps whose core function is an alarm or timer".

Nothing in the app schedules an alarm any more. Commit `59e0d0e` dropped "scheduling, permission and exact-alarm handling". `restAlerts.ts` only cancels and deletes. Cancelling a stale 0.3.0 alert needs no alarm permission. The rest timer counts up and has no end.

As shipped, the 0.5.0 APK holds an install-time, non-revocable exact-alarm grant that no code path uses. It also claims the app's "core function is an alarm or timer", which is no longer true.

`verify-apk.sh` makes this worse. `REQUIRED_PERMISSIONS` fails verification if `USE_EXACT_ALARM` or `SCHEDULE_EXACT_ALARM@32` is absent. `capacitor.config.test.ts` asserts the same. Anyone who removes the dead permissions is blocked by the release gate and the unit test.

The allowlist's own `unexpected:` check would not have flagged these, because they are listed as required.

Evidence the state cannot occur: `grep -rn "\.schedule(\|createChannel\|checkExactNotificationSetting" src` has no non-test hits. The only local-notifications calls are `cancel`, `removeDeliveredNotificationsById` and `deleteChannel` in `src/platform/restAlerts.ts:57-59`.

**Fix:** Remove the `USE_EXACT_ALARM` and `SCHEDULE_EXACT_ALARM` lines from `AndroidManifest.xml`.

Because the plugin manifest still declares `SCHEDULE_EXACT_ALARM`, strip it from the merge with:
```xml
<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove" />
```
Do the same for `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED` and `WAKE_LOCK`, if the legacy cleanup can run without them. The cleanup only cancels and deletes. If the pending alarm restore on boot is wanted, keep `RECEIVE_BOOT_COMPLETED`.

Then update `REQUIRED_PERMISSIONS` and the self-test fixtures in `verify-apk.sh`, and the exact-alarm test in `capacitor.config.test.ts`. Move any permission that stays only for plugin reasons into `OPTIONAL_PERMISSIONS`.

If the plugin is meant to be dropped entirely once 0.3.0 installs are gone, record that in a TODO with a removal condition.

### WR-02: Phantom requirement — notification small icon, silent sound and `smallIcon` config for a notification that is never posted

**Category:** necessity
**File:** `android/app/src/main/res/drawable/ic_stat_rest.xml:1-13`, `capacitor.config.ts:16-17`, `capacitor.config.test.ts:56-58,85-88`
**Issue:** `ic_stat_rest.xml` is "the status-bar small icon of the rest-over notification", wired through `plugins.LocalNotifications.smallIcon`. `res/raw/rest_silent.wav` is the channel sound for the same notification.

The app no longer posts a rest-over notification (see WR-01). No source file references `rest_silent`. The only references to the wav are the existence assertion in `capacitor.config.test.ts:87` and the planning docs. The channel is only deleted, never created, so `smallIcon` is never read.

Three artifacts exist only to keep each other consistent: the icon, the config key and the tests asserting them. The test at `capacitor.config.test.ts:85` is titled "keeps the rest-over notification icon resources" but also asserts a `.wav`, which is not an icon.

**Fix:** Delete `android/app/src/main/res/drawable/ic_stat_rest.xml` and `android/app/src/main/res/raw/rest_silent.wav`. Remove `plugins: { LocalNotifications: { smallIcon: … } }` from `capacitor.config.ts`. Remove the two corresponding tests. Re-run `npx cap sync android` so `android/app/src/main/assets/capacitor.config.json` drops the key too.

## Info

### IN-01: Already-defended-elsewhere — blanket R8 keep rules for two plugin packages

**Category:** necessity
**File:** `android/app/proguard-rules.pro:29-31`
**Issue:** The comment says R8 must not rename or strip the receivers, the provider and the plugin classes. Two layers already cover that.
- AAPT2 generates keep rules for every component named in the merged manifest (receivers, providers, activities). That covers `TimedNotificationPublisher`, `NotificationDismissReceiver`, `LocalNotificationRestoreReceiver` and `LocalNotificationsAssetProvider`.
- The rules at lines 21-25 already keep every `@CapacitorPlugin` class and every `@PluginMethod` / `@ActivityCallback` method. Both `LocalNotificationsPlugin` and `KeepAwakePlugin` carry `@CapacitorPlugin`.

So `-keep class com.capacitorjs.plugins.localnotifications.** { *; }` and `-keep class com.getcapacitor.community.keepawake.** { *; }` add no protection beyond preventing shrinking of two small packages. This is a judgment call: the research notes call them "cheap insurance", the cost is small, and a release-APK locked-screen test was planned. It is not a defect.

**Fix:** Either keep the rules and reword the comment to say they are belt-and-braces rather than required, or drop them and rely on the existing annotation rules plus a release-build smoke test of `KeepAwake` on a device.

### IN-02: Stale and redundant VIBRATE declaration comment

**Category:** necessity
**File:** `android/app/src/main/AndroidManifest.xml:41-43`, `capacitor.config.test.ts:50-55`
**Issue:** The comment says VIBRATE exists for the in-app rest-end vibration "while the Haptics plugin is not installed". `@capacitor/haptics` 9.0.0 is now installed (`package.json:27`). Its `AndroidManifest.xml` declares `android.permission.VIBRATE`, so the merged manifest has it regardless. The rest-end vibration was removed in `59e0d0e`. The app-level line is redundant, and the rationale in both the manifest and the test comment is out of date. The line only becomes dangerous if someone later drops `@capacitor/haptics` and forgets that `navigator.vibrate` needs it.

**Fix:** Reword the comment to say the app keeps it so the `navigator.vibrate` fallback in `src/platform/haptics.ts` works independently of the Haptics plugin, or remove the line and the test, since the merged-manifest check in `verify-apk.sh` already requires VIBRATE.

---

_Reviewed: 2026-12-09_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
