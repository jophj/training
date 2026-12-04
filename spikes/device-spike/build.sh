#!/usr/bin/env bash
# Device spike build (S5, S6): toolchain check, npm ci, assemble www, cap add/sync, debug APK.
# Run: bash spikes/device-spike/build.sh
# Reads JAVA_HOME (else JDK 21 via /usr/libexec/java_home) and ANDROID_HOME (else ANDROID_SDK_ROOT).
# No install path is embedded here because the repo is public (D-15). The spike is debug-signed under
# its own application id and never reads the release keystore.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE"

# --- toolchain (before any npm or Gradle step) -------------------------------------------------
if [ -z "${JAVA_HOME:-}" ]; then
  if JAVA_HOME="$(/usr/libexec/java_home -v 21 2>/dev/null)" && [ -n "$JAVA_HOME" ]; then
    :
  else
    echo "JAVA_HOME is not set and no JDK 21 was found; set JAVA_HOME to a JDK 21 home" >&2
    exit 1
  fi
fi
export JAVA_HOME

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -z "$SDK" ]; then
  echo "ANDROID_HOME is not set; point it at the Android SDK" >&2
  exit 1
fi
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"

if [ ! -x "$JAVA_HOME/bin/java" ] || ! "$JAVA_HOME/bin/java" -version 2>&1 | head -n 1 | grep -q '"21\.'; then
  echo "JDK 21 not found at JAVA_HOME ($JAVA_HOME), see 01-05 Task 1" >&2
  exit 1
fi
if [ ! -d "$ANDROID_HOME/platforms/android-37" ] && [ ! -d "$ANDROID_HOME/platforms/android-37.0" ]; then
  # The current SDK repository names the platform android-37.0; older ones name it android-37.
  echo "Android SDK platform 37 not found under $ANDROID_HOME/platforms, see 01-05 Task 1" >&2
  exit 1
fi

# --- build -------------------------------------------------------------------------------------
npm ci

rm -rf dist-spike/www
mkdir -p dist-spike/www/vendor
cp www/index.html www/spike.js dist-spike/www/
cp node_modules/@capacitor/core/dist/capacitor.js dist-spike/www/vendor/capacitor.js

if [ ! -d android ]; then
  npx cap add android
fi
node patch-manifest.mjs
npx cap sync android
(cd android && ./gradlew assembleDebug)

cp android/app/build/outputs/apk/debug/app-debug.apk dist-spike/training-spike-debug.apk
echo "output: $HERE/dist-spike/training-spike-debug.apk"
