# Fretline releases

For the gold pick app, see the [independent build instructions](#independent-android-build-for-fretline-04). Keep releases separate with `--latest=false` so older phones continue to check their own channel.

The [legacy Android update channel](https://github.com/serterr123/Fretline/releases/latest) serves signed APKs. The browser build has no installer or update checks.

## Publish a legacy purple pick build

1. Use the original signing machine with the tools in README.md, GitHub CLI connected to the repository, and json-20250107.jar in SDK_DIR. Keep KEY_DIR outside the checkout. It contains the original signing.p12 and password files. Back them up privately. Never commit them or put them in the app.
2. Commit reviewed source changes on main. From a clean working tree run `bash publish.sh` with KEY_DIR set. The script runs the tab, MIDI and release policy tests, builds the next 0.4 patch version and verifies the signer, application ID, version, bundled editor and update address. It commits the signed APK and pushes main. The release commit contains a public signed installer in release/Fretline.apk. No signing credentials go to GitHub.
3. [GitHub Actions](https://github.com/serterr123/Fretline/actions) automatically verifies the new installer, attaches it to a release for that commit and checks the GitHub download digest. Check the workflow result and the latest release. For a failed upload with no existing tag, run the workflow again on main. Never overwrite an existing version.
4. Verify the update on an Android device. Keep the existing app installed. From 0.3.6, open Pick logo → App updates, enter serterr123/Fretline and tap Check now. Earlier versions need an initial manual APK update. Official builds from 0.3.1 include this address.

Code-only pushes do not publish installers. The release job runs on a change to release/Fretline.apk on main or a manual dispatch on main. It uses GitHub's built-in workflow token on a standard hosted runner. Protect the main branch and review workflow changes. No custom GitHub secrets are required.

## Update checks

A release tagged v0.4.N has an APK named Fretline-C.apk, where C is N plus 25. Fretline checks the GitHub SHA-256 digest, package ID, higher version code and original signing certificate. It rejects packages over 32 MiB. The 0.3.9 updater also checks the version name against the release tag and pins the official source to the same SHA-256 certificate fingerprint as verify-apk.sh. Android handles installation and asks for confirmation.

## Play Protect

The app is distributed as a signed APK from GitHub. Google can request a [scan of a new build](https://support.google.com/googleplay/answer/2812853). Leave protection enabled. If a build is flagged as harmful, stop the installation and record the exact message and version for investigation. The developer can [appeal a mistaken classification](https://support.google.com/googleplay/android-developer/answer/2992033) after investigating. An ordinary scan request does not establish a harmful classification.

For personal testing, Android offers [free limited distribution registration](https://developer.android.com/developer-verification/guides/limited-distribution) for up to 50 authorized devices. This requires a developer account and device enrollment. Registration does not guarantee Play Protect clearance or remove Android installation prompts.

## Local checks

Use `bash tests/releases.sh` for the update policy tests. With KEY_DIR pointing to the existing private signing directory, `bash tests/channel.sh` tests the missing-key failure and a build with a test address. Use `python3 tests/update_ui.py` for the Android settings link and `PREVIOUS=/absolute/path/to/older.html python3 tests/import.py` for browser storage compatibility.

## Independent Android build for Fretline 0.4

The offline practice app has ID `app.fretline.practice`, a gold pick icon, its own library and a manual updater from 0.4.3. It cannot replace the original app. Keep both apps installed while transferring files. Use the same practice key and keep the build code at 25 plus the patch number for v0.4.x. The practice updater scans the 100 most recent public releases for stable v0.4.x tags and requires Fretline-0.4.x.apk with matching version, signing certificate and SHA-256 digest. It does not use /releases/latest. Update the version policy before changing series.

For a UI check, run `python3 build.py`, create `build/gold/assets`, run `python3 tools/standalone.py build/gold` in a fresh directory, then run `node tests/practice_updates.js build/gold` with Playwright available. Run `bash tests/releases.sh` to check both release channels.

Set KEY_DIR to the directory containing the private PKCS12 keystore signing.p12 (alias fretline) and password file password. The public certificate SHA-256 for the first practice build is 5f9100b840a34415c06bff52c36feb9769c11c770b6d3e3cf56aa5df4918cb8b. Do not commit any signing credentials.

### Native Windows build

Run `./PracticeSigning.ps1 -Native` in PowerShell 7.3+ with Python 3 on PATH. The script reads the current Windows user's protected practice credentials from the sibling directory `Fretline Backups`. Keep that directory outside Git. Set JAVA_HOME to JDK 21 or extract a Microsoft JDK 21 ZIP under the sibling directory `FretlineSDK`. Extract the Windows Build Tools 35.0.0 and Platform 36 ZIPs there as `android-15` and `android-36`. SDK_DIR, BUILD_TOOLS and ANDROID_JAR can override these paths. The verified APK appears in build with its version in the filename. The script does not publish it.

### Linux build

Use SDK platform 36, Build Tools 35.0.0, Java 21 and ECJ 3.39.0. With SDK_DIR, BUILD_TOOLS and ANDROID_JAR set as described in README, run `bash standalone-apk.sh`. Verify with `STANDALONE_APK=build/Fretline-standalone.apk python3 tests/home.py`. Do not send this build to the original GitHub release channel.

For the practice release workflow, copy the verified signed APK to `release/Fretline-practice.apk` and update `release/practice-notes.md`. Run `bash verify-practice.sh "$BUILD_TOOLS"`. Commit the APK with `git add -f release/Fretline-practice.apk` and commit the source and notes together. A push to main with a changed practice APK triggers the practice workflow. It verifies the package and publishes both Android and desktop builds without changing the legacy latest-release pointer.
