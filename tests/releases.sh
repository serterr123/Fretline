#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${SDK_DIR:-$PWD/../scratch/android-sdk}"
mkdir -p build
classes=$(mktemp -d "$PWD/build/check.XXXXXX")
java -jar "$sdk/ecj-3.39.0.jar" -encoding UTF-8 -proc:none -1.8 -nowarn -d "$classes" -cp "$sdk/json-20250107.jar" android/src/Release.java tests/ReleaseTest.java
java -cp "$classes:$sdk/json-20250107.jar" app.fretline.tabs.ReleaseTest
