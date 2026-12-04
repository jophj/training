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
| Notification permission | not filled |
| Exact-alarm setting | not filled |
| Locked-screen notification with allowWhileIdle (fired? delay) | not filled |
| Locked-screen notification without allowWhileIdle (fired? delay) | not filled |
| Keep-awake held the screen on (yes/no, minutes) | not filled |
| Keep-awake 8.0.1 compiles on Capacitor 9 | not filled |
| Phone model and Android version | not filled |
| Spike uninstalled | not filled |

## Implications for Phase 3

not filled
