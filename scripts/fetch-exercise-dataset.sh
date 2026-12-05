#!/usr/bin/env bash
# Downloads the free-exercise-db files this app bundles, at one pinned upstream commit, into a
# fresh directory outside the repo, and verifies both files by SHA-256 before anything uses them.
# Usage: bash scripts/fetch-exercise-dataset.sh [DEST]
# Prints only the destination path on stdout. Exits 1 on any failure and keeps no partial files.
# The downloaded files are only ever read as text; nothing is executed from DEST.
set -euo pipefail

COMMIT='f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5'
LICENSE_SHA='6b0382b16279f26ff69014300541967a356a666eb0b91b422f6862f6b7dad17e'
DATA_SHA='5bb747e3fc658f095a60dcbf6d53c96627acdcc6ffb6fffde86f7e26995d40bf'
BASE="https://raw.githubusercontent.com/yuhonas/free-exercise-db/${COMMIT}/"

DEST="${1:-${TMPDIR:-/tmp}/free-exercise-db-${COMMIT}}"
DEST="${DEST%/}"

fail() {
  echo "fetch-exercise-dataset: $1" >&2
  exit 1
}

sha_of() {
  shasum -a 256 "$1" | awk '{print $1}'
}

verified() {
  [ -f "$DEST/LICENSE.md" ] && [ -f "$DEST/exercises.json" ] &&
    [ "$(sha_of "$DEST/LICENSE.md")" = "$LICENSE_SHA" ] &&
    [ "$(sha_of "$DEST/exercises.json")" = "$DATA_SHA" ]
}

if [ -z "$DEST" ] || [ "$DEST" = "/" ]; then
  fail 'refusing an empty or root destination'
fi

if verified; then
  echo "$DEST"
  exit 0
fi

# Only ever delete a directory this script created (it carries the marker file) or an empty one.
# Anything else, such as a home directory or a repo folder passed by mistake, is refused.
MARKER='.fetched-by-fetch-exercise-dataset'
if [ -e "$DEST" ] && [ ! -f "$DEST/$MARKER" ] && [ -n "$(ls -A -- "$DEST" 2>/dev/null)" ]; then
  fail "refusing to overwrite non-empty $DEST that this script did not create"
fi
rm -rf -- "$DEST"
mkdir -p -- "$DEST"
: > "$DEST/$MARKER"

download() {
  curl -fsSL --retry 2 -o "$DEST/$2" "${BASE}$1" || {
    rm -rf -- "$DEST"
    fail "download failed for ${BASE}$1"
  }
}

download 'LICENSE.md' 'LICENSE.md'
download 'dist/exercises.json' 'exercises.json'

if [ "$(sha_of "$DEST/LICENSE.md")" != "$LICENSE_SHA" ]; then
  rm -rf -- "$DEST"
  fail 'LICENSE.md checksum mismatch'
fi
if [ "$(sha_of "$DEST/exercises.json")" != "$DATA_SHA" ]; then
  rm -rf -- "$DEST"
  fail 'exercises.json checksum mismatch'
fi

echo "$DEST"
