#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python3 build.py
sdk="${SDK_DIR:-$PWD/../scratch/android-sdk}"
tools="${BUILD_TOOLS:-$sdk/android-15}"
android="${ANDROID_JAR:-$sdk/android-35/android.jar}"
target=$(mktemp -d "$PWD/build/android.XXXXXX")
mkdir -p "$target"/{assets,classes,dex}
cp build/Android.html "$target/assets/Fretline.html"
cp -r build/sounds "$target/assets/"
python3 release_config.py "$target"
"$tools/aapt2" compile --dir android/res -o "$target/res.zip"
"$tools/aapt2" link -I "$android" -A "$target/assets" --manifest "$target/AndroidManifest.xml" --java "$target" -o "$target/base.apk" "$target/res.zip"
java -jar "$sdk/ecj-3.39.0.jar" -encoding UTF-8 -proc:none -1.8 -nowarn -d "$target/classes" -cp "$android" android/src/*.java
(cd "$target/classes" && zip -rq "$target/code.jar" .)
"$tools/d8" --min-api 26 --lib "$android" --output "$target/dex" "$target/code.jar"
(cd "$target/dex" && zip -q "$target/base.apk" *.dex)
"$tools/zipalign" -f -p 4 "$target/base.apk" "$target/aligned.apk"
private="${KEY_DIR:-$HOME/.fretline}"
if [ "${REQUIRE_SIGNING_KEY:-0}" = "1" ] || [ "${GITHUB_ACTIONS:-false}" = true ]; then
 test -s "$private/signing.p12" && test -s "$private/password" || { echo "Original signing key required" >&2; exit 1; }
fi
mkdir -p "$private"
if [ ! -e "$private/signing.p12" ]; then
 (umask 077; openssl rand -hex 32 > "$private/password")
 keytool -genkeypair -alias fretline -keyalg RSA -keysize 3072 -dname "CN=Fretline personal build" -validity 12000 -keystore "$private/signing.p12" -storepass:file "$private/password" -noprompt
fi
"$tools/apksigner" sign --ks "$private/signing.p12" --ks-pass "file:$private/password" --out "$target/Fretline.apk" "$target/aligned.apk"
"$tools/apksigner" verify --verbose "$target/Fretline.apk"
if [ "${REQUIRE_SIGNING_KEY:-0}" = "1" ] || [ "${GITHUB_ACTIONS:-false}" = true ]; then
 signer=$("$tools/apksigner" verify --print-certs "$target/Fretline.apk" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p')
 test "$signer" = "a97178fa0b5c3397584370e85ea5cc02087700dae80f6edb3e9292fb5e19a88d" || { echo "Unexpected signer" >&2; exit 1; }
fi
cp "$target/Fretline.apk" "${APK_OUTPUT:-build/Fretline.apk}"
