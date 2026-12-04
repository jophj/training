#!/usr/bin/env bash
# Verify a built APK: release certificate fingerprint, package name, version and debuggable flag.
# Usage: bash scripts/verify-apk.sh APK VERSION_NAME VERSION_CODE
# Needs ANDROID_HOME (else ANDROID_SDK_ROOT) pointing at the Android SDK. No install path is
# embedded here because the repo is public (D-15).
set -euo pipefail

if [ "$#" -ne 3 ]; then
  echo "usage: verify-apk.sh APK VERSION_NAME VERSION_CODE" >&2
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

echo "verified: $APK"
echo "package com.jophj.training, version $VERSION_NAME, code $VERSION_CODE, not debuggable"
echo "certificate sha256 $ACTUAL"
