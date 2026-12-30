#!/usr/bin/env bash
# Local release build: toolchain check, check, android bundle, cap sync, signed assembleRelease,
# verification, checksum. One command: bash scripts/build-android.sh
# Reads JAVA_HOME (else JDK 21 via /usr/libexec/java_home) and ANDROID_HOME (else ANDROID_SDK_ROOT).
# No install path is embedded here because the repo is public (D-15). The keystore properties file
# is only tested for existence and mode here; it is never read, printed or copied by this script.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# --- toolchain -------------------------------------------------------------------------------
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
  echo "JAVA_HOME does not point at a JDK 21" >&2
  exit 1
fi
if [ ! -d "$ANDROID_HOME/platforms/android-37" ] && [ ! -d "$ANDROID_HOME/platforms/android-37.0" ]; then
  # The current SDK repository names the platform android-37.0; older ones name it android-37.
  echo "Android SDK platform android-37 is not installed under ANDROID_HOME" >&2
  exit 1
fi

# --- signing properties (existence and mode only) -------------------------------------------
PROPS="${TRAINING_KEYSTORE_PROPERTIES:-$ROOT/.ignored/.training-signing/keystore.properties}"
if [ ! -f "$PROPS" ]; then
  echo "Keystore properties file not found; set TRAINING_KEYSTORE_PROPERTIES or create the default file" >&2
  exit 1
fi
MODE="$(stat -f '%Lp' "$PROPS")"
if [ "$MODE" != "600" ]; then
  echo "warning: keystore properties file mode is $MODE, expected 600" >&2
fi

# --- version ---------------------------------------------------------------------------------
VERSION="$(node -p "require('./package.json').version")"
case "$VERSION" in
  [0-9]*.[0-9]*.[0-9]*) ;;
  *) echo "package.json version is not MAJOR.MINOR.PATCH: $VERSION" >&2; exit 1 ;;
esac
code_of() {
  local v="${1#v}"
  v="${v%%[-+]*}"
  local major="${v%%.*}" rest="${v#*.}"
  local minor="${rest%%.*}" patch="${rest#*.}"
  echo $((major * 10000 + minor * 100 + patch))
}
CODE="$(code_of "$VERSION")"
if LAST_TAG="$(git describe --tags --match 'v*' --abbrev=0 2>/dev/null)"; then
  LAST_CODE="$(code_of "$LAST_TAG")"
  if [ "$CODE" -le "$LAST_CODE" ]; then
    echo "versionCode $CODE for $VERSION is not greater than $LAST_TAG ($LAST_CODE)" >&2
    exit 1
  fi
fi

# --- build -----------------------------------------------------------------------------------
npm ci
npm run check
npm run build:android
npx cap sync android
(cd android && ./gradlew assembleRelease "-PtrainingVersionName=$VERSION" "-PtrainingVersionCode=$CODE")

BUILT="android/app/build/outputs/apk/release/app-release.apk"
bash scripts/verify-apk.sh "$BUILT" "$VERSION" "$CODE"

mkdir -p dist-release
OUT="dist-release/training-$VERSION.apk"
cp "$BUILT" "$OUT"
(cd dist-release && shasum -a 256 "training-$VERSION.apk" > "training-$VERSION.apk.sha256")

echo "output: $OUT"
echo "version: $VERSION (code $CODE)"
