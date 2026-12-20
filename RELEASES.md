# Fretline releases

The [Android update channel](https://github.com/serterr123/Fretline/releases/latest) serves signed APKs. The browser build has no installer or update checks.

## Publish the next version

1. Use the original signing machine with the tools in README.md, GitHub CLI connected to the repository, and json-20250107.jar in SDK_DIR. Keep KEY_DIR outside the checkout. It contains the original signing.p12 and password files. Back them up privately. Never commit them or put them in the app.
2. Commit reviewed source changes on main. From a clean working tree run `bash publish.sh` with KEY_DIR set. The script runs the tab, MIDI and release policy tests, builds the next 0.3 patch version and verifies the signer, application ID, version, bundled editor and update address. It commits the signed APK and pushes main. The release commit contains a public signed installer in release/Fretline.apk. No signing credentials go to GitHub.
3. [GitHub Actions](https://github.com/serterr123/Fretline/actions) automatically verifies the new installer, attaches it to a release for that commit and checks the GitHub download digest. Check the workflow result and the latest release. For a failed upload with no existing tag, run the workflow again on main. Never overwrite an existing version.
4. Verify the update on an Android device. Keep the existing app installed. From 0.3.6, open Pick logo → App updates, enter serterr123/Fretline and tap Check now. Earlier versions need an initial manual APK update. Official builds from 0.3.1 include this address.

Code-only pushes do not publish installers. The release job runs on a change to release/Fretline.apk on main or a manual dispatch on main. It uses GitHub's built-in workflow token on a standard hosted runner. Protect the main branch and review workflow changes. No custom GitHub secrets are required.

## Update checks

A release tagged v0.3.N has an APK named Fretline-C.apk, where C is N plus three. Fretline checks the GitHub SHA-256 digest, package ID, higher version code and original signing certificate. It rejects packages over 32 MiB. The 0.3.9 updater also checks the version name against the release tag and pins the official source to the same SHA-256 certificate fingerprint as verify-apk.sh. Android handles installation and asks for confirmation.

## Play Protect

The app is distributed as a signed APK from GitHub. Google can request a [scan of a new build](https://support.google.com/googleplay/answer/2812853). Leave protection enabled. If a build is flagged as harmful, stop the installation and record the exact message and version for investigation. The developer can [appeal a mistaken classification](https://support.google.com/googleplay/android-developer/answer/2992033) after investigating. An ordinary scan request does not establish a harmful classification.

For personal testing, Android offers [free limited distribution registration](https://developer.android.com/developer-verification/guides/limited-distribution) for up to 50 authorized devices. This requires a developer account and device enrollment. Registration does not guarantee Play Protect clearance or remove Android installation prompts.

## Local checks

Use `bash tests/releases.sh` for the update policy tests. With KEY_DIR pointing to the existing private signing directory, `bash tests/channel.sh` tests the missing-key failure and a build with a test address. Use `python3 tests/update_ui.py` for the Android settings link and `PREVIOUS=/absolute/path/to/older.html python3 tests/import.py` for browser storage compatibility.
