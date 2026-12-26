#!/usr/bin/env bash
# Build the next signed APK locally and trigger publication through GitHub Actions.
set -euo pipefail
cd "$(dirname "$0")"
repo=serterr123/Fretline
: "${KEY_DIR:?Set KEY_DIR to the private signing directory outside this repository}"
test -s "$KEY_DIR/signing.p12" && test -s "$KEY_DIR/password" || { echo "Missing signing files" >&2; exit 1; }
test -z "$(git status --porcelain)" || { echo "Commit your changes first" >&2; exit 1; }
test "$(git branch --show-current)" = main
test "$(git remote get-url --push origin)" = "https://github.com/$repo.git"
git fetch origin main
git merge-base --is-ancestor origin/main HEAD
test "$(gh api "repos/$repo" --jq .visibility)" = public
latest=$(gh api "repos/$repo/releases/latest" --jq .tag_name)
if [[ $latest = v0.3.20 ]]; then
  patch=0
elif [[ $latest =~ ^v0\.4\.(0|[1-9][0-9]{0,7})$ ]]; then
  patch=$(( BASH_REMATCH[1] + 1 ))
else
  echo "Unexpected release $latest" >&2
  exit 1
fi
number=$((22+patch))
tag="v0.4.$patch"
file="build/Fretline-$((number+3)).apk"
node tests/checktabs.js
node tests/midi.js
bash tests/releases.sh
REQUIRE_SIGNING_KEY=1 RELEASE_REPO="$repo" RELEASE_NUMBER="$number" APK_OUTPUT="$file" bash apk.sh
sdk="${SDK_DIR:-$PWD/../scratch/android-sdk}"
bash verify-apk.sh "${BUILD_TOOLS:-$sdk/android-15}" "$file"
cp "$file" release/Fretline.apk
git add -f release/Fretline.apk
git commit -m "Release Fretline $tag"
git push origin main
echo "Check https://github.com/$repo/actions for publication of $tag"
