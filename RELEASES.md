# Fretline releases

Publish only the gold pick app (`app.fretline.practice`) from main. Follow the [build instructions](#independent-android-build-for-fretline-04). Keep `--latest=false` because older purple clients still query the GitHub latest-release pointer.

The [purple pick archive](https://github.com/serterr123/Fretline/tree/archive/purple-pick-v0.3.20) preserves the final 0.3.20 release. Keep its APK and tags intact.

## Update checks

For tag v0.4.N use Fretline-0.4.N.apk and build number 25 + N. The Android updater verifies the GitHub digest, package ID, version, build number and original signing certificate. Android asks before installing.

## Play Protect

The app is distributed as a signed APK from GitHub. Google can request a [scan of a new build](https://support.google.com/googleplay/answer/2812853). Leave protection enabled. If a build is flagged as harmful, stop the installation and record the exact message and version for investigation. The developer can [appeal a mistaken classification](https://support.google.com/googleplay/android-developer/answer/2992033) after investigating. An ordinary scan request does not establish a harmful classification.

For personal testing, Android offers [free limited distribution registration](https://developer.android.com/developer-verification/guides/limited-distribution) for up to 50 authorized devices. This requires a developer account and device enrollment. Registration does not guarantee Play Protect clearance or remove Android installation prompts.

## Local checks

Use `bash tests/releases.sh` for the update policy tests. Use `python3 tests/update_ui.py` for the Android settings link and `PREVIOUS=/absolute/path/to/older.html python3 tests/import.py` for browser storage compatibility.

## Independent Android build for Fretline 0.4

The offline practice app has ID `app.fretline.practice`, a gold pick icon, its own library and a manual updater from 0.4.3. It cannot replace the original app. Keep both apps installed while transferring files. Use the same practice key and keep the build code at 25 plus the patch number for v0.4.x. The practice updater scans the 100 most recent public releases for stable v0.4.x tags and requires Fretline-0.4.x.apk with matching version, signing certificate and SHA-256 digest. It does not use /releases/latest. Update the version policy before changing series.

For a UI check, run `python3 build.py`, create `build/gold/assets`, run `python3 tools/standalone.py build/gold` in a fresh directory, then run `node tests/practice_updates.js build/gold` with Playwright available. Run `bash tests/releases.sh` to check both release channels.

Set KEY_DIR to the directory containing the private PKCS12 keystore signing.p12 (alias fretline) and password file password. The public certificate SHA-256 for the first practice build is 5f9100b840a34415c06bff52c36feb9769c11c770b6d3e3cf56aa5df4918cb8b. Do not commit any signing credentials.

### Native Windows build

Run `./PracticeSigning.ps1 -Native` in PowerShell 7.3+ with Python 3 on PATH. The script reads the current Windows user's protected practice credentials from the sibling directory `Fretline Backups`. Keep that directory outside Git. Set JAVA_HOME to JDK 21 or extract a Microsoft JDK 21 ZIP under the sibling directory `FretlineSDK`. Extract the Windows Build Tools 35.0.0 and Platform 36 ZIPs there as `android-15` and `android-36`. SDK_DIR, BUILD_TOOLS and ANDROID_JAR can override these paths. The verified APK appears in build with its version in the filename. The script does not publish it.

### Linux build

Use SDK platform 36, Build Tools 35.0.0, Java 21 and ECJ 3.39.0. With SDK_DIR, BUILD_TOOLS and ANDROID_JAR set as described in README, run `bash standalone-apk.sh`. Verify with `STANDALONE_APK=build/Fretline-standalone.apk python3 tests/home.py`. Do not send this build to the original GitHub release channel.

For the practice release workflow, copy the verified signed APK to `release/Fretline-practice.apk` and update `release/practice-notes.md`. Run `bash verify-practice.sh "$BUILD_TOOLS"`. Commit the APK with `git add -f release/Fretline-practice.apk` and commit the source and notes together. A push to main with a changed practice APK triggers the practice workflow. It verifies the package and publishes both Android and desktop builds without changing the legacy latest-release pointer.
