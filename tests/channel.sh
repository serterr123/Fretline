#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${SDK_DIR:-$PWD/../scratch/android-sdk}"
tools="${BUILD_TOOLS:-$sdk/android-15}"
mkdir -p build
work=$(mktemp -d "$PWD/build/channel.XXXXXX")
export REQUIRE_SIGNING_KEY=1 RELEASE_REPO=example/fretline RELEASE_NUMBER=1 APK_OUTPUT="$work/Fretline-4.apk"
if KEY_DIR="$work/no-key" bash apk.sh >"$work/invalid.log" 2>&1; then exit 1; fi
grep -q 'Original signing key required' "$work/invalid.log"
test ! -e "$APK_OUTPUT"
bash apk.sh
"$tools/aapt" dump badging "$APK_OUTPUT" > "$work/package.txt"
grep -q "name='app.fretline.tabs' versionCode='4' versionName='0.3.1'" "$work/package.txt"
test "$(unzip -p "$APK_OUTPUT" assets/release-repo.txt)" = "$RELEASE_REPO"
echo 'Local release rehearsal passed'
