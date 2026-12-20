#!/usr/bin/env bash
# Publish the already-pushed main commit with the original local signing key.
set -euo pipefail
cd "$(dirname "$0")"
repo=serterr123/Fretline
: "${KEY_DIR:?Set KEY_DIR to the private signing directory outside this repository}"
test -s "$KEY_DIR/signing.p12" && test -s "$KEY_DIR/password" || { echo "Missing signing files" >&2; exit 1; }
test -z "$(git status --porcelain)" || { echo "Commit your changes first" >&2; exit 1; }
commit=$(git rev-parse HEAD)
test "$(gh api "repos/$repo" --jq .visibility)" = public
check_main(){
  test "$(gh api "repos/$repo/commits/main" --jq .sha)" = "$commit" || { echo "Publish only the current GitHub main commit" >&2; exit 1; }
}
check_main
releases=$(gh api --paginate "repos/$repo/releases?per_page=100" --jq '.[].tag_name')
last=$(printf '%s\n' "$releases" | sed -n 's/^v0\.3\.\([1-9][0-9]*\)$/\1/p' | sort -n | tail -1)
number=$(( ${last:-0} + 1 ))
tag="v0.3.$number"
file="build/Fretline-$((number+3)).apk"
node tests/checktabs.js
node tests/midi.js
bash tests/releases.sh
REQUIRE_SIGNING_KEY=1 RELEASE_REPO="$repo" RELEASE_NUMBER="$number" APK_OUTPUT="$file" bash apk.sh
test "$(unzip -p "$file" assets/release-repo.txt)" = "$repo"
check_main
gh release create "$tag" "$file" --repo "$repo" --target "$commit" --title "Fretline $tag" \
  --notes "Android guitar tab editor with MIDI import, playback and daily update checks. Open the APK and choose Update to keep your tabs. Leave your existing app installed." --latest
digest="sha256:$(sha256sum "$file" | cut -d' ' -f1)"
test "$(gh api "repos/$repo/releases/latest" --jq '.assets[0].digest')" = "$digest" || { echo "Check the latest release on GitHub" >&2; exit 1; }
echo "Verified $tag on GitHub"
