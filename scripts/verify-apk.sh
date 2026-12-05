#!/usr/bin/env bash
# Verify a built APK: release certificate fingerprint, package name, version, debuggable flag and
# the permission allowlist.
# Usage: bash scripts/verify-apk.sh APK VERSION_NAME VERSION_CODE
#        bash scripts/verify-apk.sh --self-test
# Needs ANDROID_HOME (else ANDROID_SDK_ROOT) pointing at the Android SDK. No install path is
# embedded here because the repo is public (D-15). --self-test needs neither the SDK nor an APK: it
# runs the permission check over embedded fixture dumps.
# Plain bash 3.2 (macOS): no associative arrays, no mapfile, no ${var,,}. Lists are newline-separated
# strings compared with grep -Fx.
set -euo pipefail

# Permission allowlist (T-03-19, Pitfall 14). A token is NAME, or NAME@N when the permission carries
# maxSdkVersion N, or declared:NAME for a permission the app itself declares. A new legitimate
# permission is added to a list below with a comment saying where it comes from, never silently.
#
# REQUIRED, from the app manifest (android/app/src/main/AndroidManifest.xml):
#   INTERNET, VIBRATE, USE_EXACT_ALARM, SCHEDULE_EXACT_ALARM limited to Android 12L (max SDK 32)
# REQUIRED, from the @capacitor/local-notifications plugin manifest (RESEARCH F1):
#   POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, WAKE_LOCK
REQUIRED_PERMISSIONS="android.permission.INTERNET
android.permission.VIBRATE
android.permission.USE_EXACT_ALARM
android.permission.SCHEDULE_EXACT_ALARM@32
android.permission.POST_NOTIFICATIONS
android.permission.RECEIVE_BOOT_COMPLETED
android.permission.WAKE_LOCK"
# OPTIONAL, from androidx.core (ContextCompat.registerReceiver): the app declares and uses its own
# DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION. Allowed but not required.
OPTIONAL_PERMISSIONS="com.jophj.training.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION
declared:com.jophj.training.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"

# check_permissions DUMP REQUIRED OPTIONAL
# DUMP is the output of `aapt2 dump permissions`; REQUIRED and OPTIONAL are newline-separated token
# lists. Prints "missing: <token>" for each required token absent from the dump and
# "unexpected: <token>" for each token in neither list, both to stderr. Returns 1 if it printed
# anything, else 0.
check_permissions() {
  local dump="$1" required="$2" optional="$3"
  local q="'" tokens="" line name max decl token rc=0
  while IFS= read -r line; do
    case "$line" in
      "uses-permission: "* | "uses-permission-sdk-23: "*)
        name="${line#*name=$q}"
        name="${name%%$q*}"
        max=""
        case "$line" in
          *"maxSdkVersion=$q"*)
            max="${line#*maxSdkVersion=$q}"
            max="${max%%$q*}"
            ;;
        esac
        if [ -n "$max" ]; then
          tokens="$tokens$name@$max"$'\n'
        else
          tokens="$tokens$name"$'\n'
        fi
        ;;
      "permission: "*)
        decl="${line#permission: }"
        case "$decl" in
          "name=$q"*)
            decl="${decl#name=$q}"
            decl="${decl%%$q*}"
            ;;
        esac
        decl="${decl%% *}"
        tokens="$tokens""declared:$decl"$'\n'
        ;;
    esac
  done <<EOF_DUMP
$dump
EOF_DUMP
  while IFS= read -r token; do
    [ -n "$token" ] || continue
    if ! printf '%s\n' "$tokens" | grep -Fxq -- "$token"; then
      echo "missing: $token" >&2
      rc=1
    fi
  done <<EOF_REQUIRED
$required
EOF_REQUIRED
  while IFS= read -r token; do
    [ -n "$token" ] || continue
    if printf '%s\n' "$required" | grep -Fxq -- "$token"; then continue; fi
    if printf '%s\n' "$optional" | grep -Fxq -- "$token"; then continue; fi
    echo "unexpected: $token" >&2
    rc=1
  done <<EOF_TOKENS
$tokens
EOF_TOKENS
  return "$rc"
}

# --self-test: exercise check_permissions over four embedded dumps in aapt2's line form. Uses the
# script's own lists above, so editing a list changes what the self-test sees.
run_self_test() {
  local complete missing unexpected unlimited failed=0
  read -r -d '' complete <<'EOF_FIXTURE' || true
package: com.jophj.training
uses-permission: name='android.permission.INTERNET'
uses-permission: name='android.permission.VIBRATE'
uses-permission: name='android.permission.POST_NOTIFICATIONS'
uses-permission: name='android.permission.USE_EXACT_ALARM'
uses-permission: name='android.permission.RECEIVE_BOOT_COMPLETED'
uses-permission: name='android.permission.WAKE_LOCK'
uses-permission: name='android.permission.SCHEDULE_EXACT_ALARM' maxSdkVersion='32'
permission: com.jophj.training.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION
uses-permission: name='com.jophj.training.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
EOF_FIXTURE
  read -r -d '' missing <<'EOF_FIXTURE' || true
package: com.jophj.training
uses-permission: name='android.permission.INTERNET'
uses-permission: name='android.permission.VIBRATE'
uses-permission: name='android.permission.POST_NOTIFICATIONS'
uses-permission: name='android.permission.RECEIVE_BOOT_COMPLETED'
uses-permission: name='android.permission.WAKE_LOCK'
uses-permission: name='android.permission.SCHEDULE_EXACT_ALARM' maxSdkVersion='32'
permission: com.jophj.training.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION
uses-permission: name='com.jophj.training.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
EOF_FIXTURE
  read -r -d '' unexpected <<'EOF_FIXTURE' || true
package: com.jophj.training
uses-permission: name='android.permission.INTERNET'
uses-permission: name='android.permission.VIBRATE'
uses-permission: name='android.permission.POST_NOTIFICATIONS'
uses-permission: name='android.permission.USE_EXACT_ALARM'
uses-permission: name='android.permission.RECEIVE_BOOT_COMPLETED'
uses-permission: name='android.permission.WAKE_LOCK'
uses-permission: name='android.permission.SCHEDULE_EXACT_ALARM' maxSdkVersion='32'
uses-permission: name='android.permission.READ_CONTACTS'
permission: com.jophj.training.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION
uses-permission: name='com.jophj.training.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
EOF_FIXTURE
  read -r -d '' unlimited <<'EOF_FIXTURE' || true
package: com.jophj.training
uses-permission: name='android.permission.INTERNET'
uses-permission: name='android.permission.VIBRATE'
uses-permission: name='android.permission.POST_NOTIFICATIONS'
uses-permission: name='android.permission.USE_EXACT_ALARM'
uses-permission: name='android.permission.RECEIVE_BOOT_COMPLETED'
uses-permission: name='android.permission.WAKE_LOCK'
uses-permission: name='android.permission.SCHEDULE_EXACT_ALARM'
permission: com.jophj.training.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION
uses-permission: name='com.jophj.training.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
EOF_FIXTURE

  # self_case NAME FIXTURE WANT_RC EXPECT_TEXT: the check must return WANT_RC and, for a failing
  # case, its output must name EXPECT_TEXT, so a fixture cannot fail for the wrong reason.
  self_case() {
    local name="$1" fixture="$2" want="$3" expect="$4" out got
    if out="$(check_permissions "$fixture" "$REQUIRED_PERMISSIONS" "$OPTIONAL_PERMISSIONS" 2>&1)"; then
      got=0
    else
      got=1
    fi
    if [ "$got" != "$want" ]; then
      echo "FAIL $name (exit $got, wanted $want)"
      [ -z "$out" ] || printf '%s\n' "$out" | sed 's/^/    /'
      failed=1
    elif [ -n "$expect" ] && ! printf '%s\n' "$out" | grep -Fq -- "$expect"; then
      echo "FAIL $name (output does not name $expect)"
      [ -z "$out" ] || printf '%s\n' "$out" | sed 's/^/    /'
      failed=1
    else
      echo "ok $name"
    fi
  }
  self_case complete "$complete" 0 ""
  self_case missing-required "$missing" 1 "missing: android.permission.USE_EXACT_ALARM"
  self_case unexpected-permission "$unexpected" 1 "unexpected: android.permission.READ_CONTACTS"
  self_case unlimited-schedule-exact-alarm "$unlimited" 1 "android.permission.SCHEDULE_EXACT_ALARM"
  if [ "$failed" -ne 0 ]; then
    echo "self-test FAILED" >&2
    return 1
  fi
  echo "self-test ok"
}

if [ "${1:-}" = "--self-test" ]; then
  run_self_test
  exit $?
fi

if [ "$#" -ne 3 ]; then
  echo "usage: verify-apk.sh APK VERSION_NAME VERSION_CODE | verify-apk.sh --self-test" >&2
  exit 2
fi
APK="$1"
VERSION_NAME="$2"
VERSION_CODE="$3"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -z "$SDK" ]; then
  echo "ANDROID_HOME is not set; point it at the Android SDK" >&2
  exit 1
fi
if [ ! -d "$SDK/build-tools" ]; then
  echo "No build-tools directory under the Android SDK ($SDK)" >&2
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CERT_FILE="$ROOT/release/CERT_SHA256.txt"
if [ ! -f "$CERT_FILE" ]; then
  echo "release/CERT_SHA256.txt is missing" >&2
  exit 1
fi
if [ ! -f "$APK" ]; then
  echo "APK not found: $APK" >&2
  exit 1
fi

BT="$(ls -1 "$SDK/build-tools" | sort -V | tail -n 1)"
APKSIGNER="$SDK/build-tools/$BT/apksigner"
AAPT2="$SDK/build-tools/$BT/aapt2"
if [ ! -x "$APKSIGNER" ] || [ ! -x "$AAPT2" ]; then
  echo "apksigner or aapt2 not found in build-tools/$BT" >&2
  exit 1
fi

normalise() {
  printf '%s' "$1" | tr -d ': \t\r\n' | tr 'A-F' 'a-f'
}

CERTS="$("$APKSIGNER" verify --print-certs "$APK")"
# apksigner prints "Signer #1 certificate SHA-256 digest: ..." or, in newer build-tools,
# "V2 Signer: certificate SHA-256 digest: ...". Take every digest line; all must be one value.
DIGESTS="$(printf '%s\n' "$CERTS" | sed -n 's/^.*certificate SHA-256 digest: *//p' | sort -u)"
if [ -z "$DIGESTS" ]; then
  echo "could not read the signer certificate digest from apksigner" >&2
  exit 1
fi
if [ "$(printf '%s\n' "$DIGESTS" | wc -l | tr -d ' ')" != "1" ]; then
  echo "certificate mismatch: the APK reports more than one signer digest" >&2
  exit 1
fi
ACTUAL="$(normalise "$DIGESTS")"
EXPECTED="$(normalise "$(head -n 1 "$CERT_FILE")")"
if [ "$ACTUAL" != "$EXPECTED" ]; then
  echo "certificate mismatch: APK $ACTUAL, expected $EXPECTED (release/CERT_SHA256.txt)" >&2
  exit 1
fi

BADGING="$("$AAPT2" dump badging "$APK")"
PACKAGE_LINE="$(printf '%s\n' "$BADGING" | grep '^package:' | head -n 1)"
case "$PACKAGE_LINE" in
  *"name='com.jophj.training'"*) ;;
  *) echo "unexpected package: $PACKAGE_LINE" >&2; exit 1 ;;
esac
case "$PACKAGE_LINE" in
  *"versionCode='$VERSION_CODE'"*) ;;
  *) echo "versionCode mismatch (want $VERSION_CODE): $PACKAGE_LINE" >&2; exit 1 ;;
esac
case "$PACKAGE_LINE" in
  *"versionName='$VERSION_NAME'"*) ;;
  *) echo "versionName mismatch (want $VERSION_NAME): $PACKAGE_LINE" >&2; exit 1 ;;
esac
if printf '%s\n' "$BADGING" | grep -q 'application-debuggable'; then
  echo "APK is debuggable" >&2
  exit 1
fi

PERMS="$("$AAPT2" dump permissions "$APK")"
if ! check_permissions "$PERMS" "$REQUIRED_PERMISSIONS" "$OPTIONAL_PERMISSIONS"; then
  echo "--- aapt2 dump permissions ---" >&2
  printf '%s\n' "$PERMS" >&2
  echo "permission allowlist failed: add a legitimate new permission to the list with a comment, never silently" >&2
  exit 1
fi

echo "verified: $APK"
echo "package com.jophj.training, version $VERSION_NAME, code $VERSION_CODE, not debuggable"
echo "certificate sha256 $ACTUAL"
echo "permissions match the allowlist"
