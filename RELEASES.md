# Fretline release setup

## Publish from the signing machine

The official Android release channel is [serterr123/Fretline](https://github.com/serterr123/Fretline/releases). The browser build has no installer or update checks.

Push the reviewed code to main. On the machine with the original signing key, set KEY_DIR to its private directory outside the checkout. With GitHub CLI authenticated and the build tools installed, run `bash publish.sh` from a clean checkout. This checks the remote commit, runs the tests, chooses the next version, builds and signs the app, publishes the APK and checks its digest. Only the signed installer is attached to the release. A code push alone does not publish an APK in this mode.

## Optional GitHub Actions setup

Use only one publishing method at a time. When switching to Actions, make sure the workflow run number exceeds the last published 0.3 patch number. The job stays disabled until RELEASE_REPO is set.

1. Decide what can be public. The updater reads public APK releases. For private source, use a private code repository and a separate public releases repository containing an initial README commit. For public source, one public repository can do both jobs. Use a standard hosted runner, keep paid usage disabled and check available Actions minutes for private repositories.
2. Keep the original Android signing key and password secure. Never commit them, share them in chat, or use a new key for an upgrade. Signing is pinned to the original Fretline certificate. Uploading signing secrets to GitHub requires the owner's approval.
3. Put the source and .github/workflows/release.yml on the main branch of the code repository. Protect main and restrict who can change workflows or run release jobs. Set the repository variable RELEASE_REPO to the public owner/repository name. If this variable is empty, the job is skipped.
4. Configure the fretline-release environment with access restricted to main. Store the original PKCS#12 file as a single-line base64 environment secret FRETLINE_KEYSTORE_BASE64 and the password as FRETLINE_STORE_PASSWORD. For a separate public release repository only, add FRETLINE_RELEASE_TOKEN with write access to contents of that repository only. For the same repository the workflow uses its own GitHub token. The app receives no credentials.
5. On the first run use Actions → Fretline Android release → Run workflow on main. The job tests tab parsing, MIDI and release policy, checks the signing certificate, then publishes a single APK to GitHub Releases. Verify that the release is public and the APK has a SHA-256 digest on GitHub.
6. In the 0.3 app, open My tabs → App updates, enter that public repository and tap Check now. CI builds ship with this repository preconfigured. Confirm the Android install prompt. A phone still running 0.1 or 0.2 needs an initial manual APK update.

## Subsequent builds

Changes to Android, web or build files pushed to main trigger the workflow. The tag is v0.3.N and the APK is Fretline-C.apk, where N is the workflow run number and C is N plus three. Keep the workflow identity stable to preserve the increasing version counter. If a release already exists, use a fresh run rather than overwriting its artifacts. Only use this repository for Fretline releases.

The updater accepts a full release with a numeric v-prefixed tag, a matching versioned filename, and a GitHub-provided SHA-256 digest. It rejects unsigned or differently signed packages, a different package ID, downgrades and packages over 32 MiB. Android performs the final system check.

## Local checks

With the build tools from README.md and json-20250107.jar in SDK_DIR, run bash tests/releases.sh. With KEY_DIR pointing to the existing private signing directory, bash tests/channel.sh checks that a missing key fails and builds a temporary version 0.3.1 with a test address. That test artifact is never published. The shipping command is REQUIRE_SIGNING_KEY=1 bash apk.sh with KEY_DIR set to the original signing directory. RELEASE_REPO may be set to embed the public source address. Use python3 tests/update_ui.py for the Android-origin link and PREVIOUS=/absolute/path/to/older.html python3 tests/import.py for browser storage compatibility.

A real update from GitHub and installation on an Android device are separate checks. Test both before relying on remote upgrades.
