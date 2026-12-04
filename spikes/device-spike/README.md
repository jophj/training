# Device spike S5 and S6

Throwaway Capacitor project. It answers two ROADMAP Phase 1 questions for Phase 3 on a real phone:

- S5: does a local notification scheduled 60 s ahead fire with the screen locked (with and without `allowWhileIdle`)?
- S6: does `@capacitor-community/keep-awake` 8.0.1 build on the shipping Capacitor major and hold the screen on?

Shipping Capacitor major: 9 (root `package.json` pins `@capacitor/core` 9.0.0; the 01-05 SUMMARY records that the 8.x fallback was not used).
Spike versions installed: `@capacitor/core` 9.0.0, `@capacitor/cli` 9.0.0, `@capacitor/android` 9.0.0, `@capacitor/local-notifications` 9.0.0, `@capacitor-community/keep-awake` 8.0.1.

The spike has its own application id `com.jophj.training.spike`, is debug-signed, and never reads the release keystore. It cannot replace or update `com.jophj.training`. Nothing from this directory is added to the shipping app, its manifest or its root `package.json`.

## Build

```
bash spikes/device-spike/build.sh
```

Needs JDK 21 (`JAVA_HOME`, or found through `/usr/libexec/java_home -v 21`) and an Android SDK with platform 37 (`ANDROID_HOME` or `ANDROID_SDK_ROOT`). The script stops before any npm or Gradle step when either is missing. Output: `spikes/device-spike/dist-spike/training-spike-debug.apk` (gitignored). `android/`, `node_modules/` and `dist-spike/` are local only.

## Procedure (on the phone)

1. `adb install spikes/device-spike/dist-spike/training-spike-debug.apk`
2. Open Training Spike. Tap "Request notification permission" and allow it. Tap the exact-alarm status button and note the value.
3. Tap "Schedule in 60 s (allowWhileIdle)", lock the phone immediately, wait 2 minutes. Note whether and when the notification arrived.
4. Repeat with "Schedule in 60 s (no allowWhileIdle)".
5. Tap "Keep awake on" and leave the phone untouched for longer than its screen timeout; note whether the screen stayed on. Tap "Allow sleep" and confirm the screen times out again.
6. Note the phone model and Android version, then uninstall: `adb uninstall com.jophj.training.spike`.

## Results (primary: Capacitor 9, the shipping major)

| Row | Result |
|---|---|
| Notification permission | granted (`{"display":"granted"}`, 21:44:13) |
| Exact-alarm setting | initially `denied` (21:44:21); after the user opened it through `changeExactNotificationSetting`, `granted` (21:44:28). On this Android 17 build exact alarms start denied on a fresh install. |
| Locked-screen notification with allowWhileIdle (fired? delay) | fired. Scheduled 21:52:56 for 21:53:55.355; `localNotificationReceived` at 21:53:55.362, about 7 ms late. Screen was off for the whole wait ("Going to sleep due to sleep_button" at 21:52:56, still Dozing afterwards). Exact alarm was granted at the time. |
| Locked-screen notification without allowWhileIdle (fired? delay) | fired. Scheduled 21:44:30 for 21:45:30; delivered 21:45:44, 14 s late. The user reported locking the phone and seeing the notification. Exact alarm was granted at the time. |
| Keep-awake held the screen on (yes/no, minutes) | yes. `keepAwake` 21:49:34, `isKeptAwake` returned `{"isKeptAwake":true}` at 21:49:37, `allowSleep` 21:50:56: 82 s of screen on against a 60 s `screen_off_timeout`, with no "Going to sleep" event in between. After `allowSleep` the screen timed out on its own ("Going to sleep due to timeout", 21:52:41). `stay_on_while_plugged_in` is 0, so charging did not hold the screen. |
| Keep-awake 8.0.1 compiles on Capacitor 9 | yes (built with AGP 9.4.1 and Gradle 9.8.2, `assembleDebug` succeeded) |
| Phone model and Android version | OnePlus 7 Pro (GM1911), Android 17 / API 37, LineageOS-based ROM |
| Spike uninstalled | yes (`adb uninstall com.jophj.training.spike` returned Success; Training `com.jophj.training` is still installed) |

### Provenance

- The user ran the on-phone taps. Their own words: "done, permission granted, both notifications showed, screen stayed on".
- The orchestrator then checked that report against `adb logcat`, at the user's request. The log showed the user's run did not cover two rows: the allowWhileIdle schedule was never tapped (only the no-allowWhileIdle notification was scheduled), and keep-awake was released 3 s after it was set.
- The user re-ran keep-awake. The orchestrator itself ran the allowWhileIdle check over adb: `input tap` on the button, then `KEYCODE_SLEEP` to turn the screen off.
- All timings above come from logcat on the phone.

### Caveats

- `isKeyguardShowing=false` after wake, so "locked" here means screen off or dozing, not a secure keyguard.
- Waits were 1 to 2 minutes, so deep Doze was not reached. A notification many minutes into a rest period was not tested.
- The phone was on USB and charging during the tests.
- A Do Not Disturb "Sleeping" rule is active 22:00 to 07:00. The tests ran before 22:00, so it did not apply.

## Implications for Phase 3

For the shipping Capacitor major (9):

- Notifications: both modes fired on the screen-off phone. With `allowWhileIdle: true` the notification arrived about 7 ms after its target. Without it, it arrived 14 s late. Both ran with exact alarms granted and without deep Doze, so the difference between the modes beyond about 2 minutes is untested. The rest timer should schedule with `allowWhileIdle: true`.
- Exact alarms: on this Android 17 build the exact-alarm setting starts as `denied` after a fresh install, and the user has to grant it in system settings. The app has to check `checkExactNotificationSetting` and route the user to `changeExactNotificationSetting`. What happens to a notification scheduled while it is `denied` was not tested.
- Notification permission: `requestPermissions` returned `granted` after the user allowed it.
- Keep-awake: `@capacitor-community/keep-awake` 8.0.1 builds on Capacitor 9 and held the screen on for 82 s against a 60 s timeout. It is usable on this major, and the Screen Wake Lock API path is not needed on this evidence. Behaviour in a long workout, after backgrounding the app, and on a phone that is not charging was not tested.
- No Capacitor 9 result was obtained while the app shipped on 8, so there is no Secondary table.
