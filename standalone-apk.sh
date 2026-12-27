#!/usr/bin/env bash
# Build the independent Fretline 0.4 package. Never generate a replacement key silently.
set -euo pipefail
cd "$(dirname "$0")"
: "${KEY_DIR:?Set KEY_DIR to the existing private directory for app.fretline.practice}"
test -s "$KEY_DIR/signing.p12" && test -s "$KEY_DIR/password" || { echo "Missing standalone signing files" >&2; exit 1; }
sdk="${SDK_DIR:-$PWD/../scratch/android-sdk}"
tools="${BUILD_TOOLS:-$sdk/android-15}"
android="${ANDROID_JAR:-$sdk/android-36/android.jar}"
python3 build.py
target=$(mktemp -d "$PWD/build/standalone.XXXXXX")
mkdir -p "$target"/{assets/sounds,classes,dex}
cp build/sounds/[0-9]*.ogg "$target/assets/sounds/"
python3 tools/standalone.py "$target"
"$tools/aapt2" compile --dir "$target/res" -o "$target/res.zip"
"$tools/aapt2" link -I "$android" -A "$target/assets" --manifest "$target/AndroidManifest.xml" -o "$target/base.apk" "$target/res.zip"
java -jar "$sdk/ecj-3.39.0.jar" -encoding UTF-8 -proc:none -1.8 -nowarn -d "$target/classes" -cp "$android" "$target/MainActivity.java" android/src/{TabFiles,Updates,UpdateFile,Release}.java
(cd "$target/classes" && zip -rq "$target/code.jar" .)
"$tools/d8" --min-api 26 --lib "$android" --output "$target/dex" "$target/code.jar"
(cd "$target/dex" && zip -q "$target/base.apk" *.dex)
"$tools/zipalign" -f -p 4 "$target/base.apk" "$target/aligned.apk"
apk="$target/Fretline.apk"
"$tools/apksigner" sign --ks "$KEY_DIR/signing.p12" --ks-pass "file:$KEY_DIR/password" --ks-key-alias fretline --out "$apk" "$target/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$apk" | tee "$target/verification"
grep -qx 'Signer #1 certificate SHA-256 digest: 5f9100b840a34415c06bff52c36feb9769c11c770b6d3e3cf56aa5df4918cb8b' "$target/verification"
"$tools/zipalign" -c 4 "$apk"
"$tools/aapt2" dump badging "$apk" > "$target/metadata"
grep -E "^package: name='app.fretline.practice'|^application-label:|^launchable-activity:|^targetSdkVersion:" "$target/metadata"
grep -q "^package: name='app.fretline.practice'" "$target/metadata"
python3 tools/check-practice-permissions.py "$target/metadata"
cp "$apk" "${APK_OUTPUT:-build/Fretline-standalone.apk}"
