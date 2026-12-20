# Fretline

[Download the latest Android APK](https://github.com/serterr123/Fretline/releases/latest) under **Assets**. If you already have Fretline, open the APK and choose **Update**. Leave the app installed to keep your tabs.

Fretline is a small, offline guitar tablature editor. Open build/Fretline.html in a modern desktop browser, or install build/Fretline.apk on Android 8 or later with an up-to-date Android System WebView. The Android package can check for GitHub releases and ask Android to install verified updates. The editor works offline. Import uses the system file picker.

Press Play to hear the example. Choose New tab and give it a name. Start with a blank bar or paste six lines of standard guitar tab with high e at the top. Tap a string to choose a fret from 0 to 24. Tap the erase icon to clear a fret. Notes in the same column play together. Add bar extends the tab. Tap the bar number to start playing there.

Each bar has eight eighth-note positions in 4/4. The tempo control adjusts playback. Pasted tabs use aligned columns for chords and distribute the notes evenly through each bar. Complex timing and playing techniques are simplified. Playback uses lightweight synthesized sounds for guitar, bass, drums and other instruments.

My tabs stores changes in the current browser profile or Android app data. Moving the HTML file, clearing site data, private browsing or uninstalling the app may remove access to saved tabs. There is no cloud account or sync.

## Import MIDI or Guitar Pro

Tap **Import**, pick a file up to 8 MB, leave **All instruments** selected and tap **Import as new tab**. Fretline reads the file on the device. You can still select just one part. Tabs imported before 0.3.3 contain only the notes you previously selected. Reimport the original file to recover all parts as a new song. Your existing tabs stay in My tabs.

### Tracks panel

- Press **Play** to hear the tracks together. Tap a track name to display its part without changing playback position. Guitar and bass tabs are editable. Pitch and drum grids are for viewing and seeking.
- **Mute** turns off one track. **Solo** plays only the selected track or tracks. Press the same button again to turn it off. Adjust volume with the slider. **Reset mix** restores the starting levels and clears all mutes and solos.
- The colored strips show bars that have note starts. Tap a strip to jump to a bar. Scroll the panel for more tracks. Tap **Tracks** to collapse or reopen it. Each song saves its mix on this device.

**Guitar Pro** supports GP3, GP4, GP5, GPX (6) and GP (7 and 8). Fretline reads playable staves including percussion, and keeps string positions, tuning and capo where possible. Empty staves and dead notes are omitted. Repeats play once. Effects and changes to tempo and meter are simplified.

**MIDI** supports beat-based type 0 and 1 files (.mid and .midi). Each track and channel combination becomes a separate part, including channel 10 drums. In a full arrangement the original pitches are retained. For single guitar arrangements, Fretline estimates string positions and allows octave changes. A combined guitar arrangement may skip out-of-range notes, drums or dense chords. Sustain pedals, bends and program changes are omitted.

Import limits are 256 measures, 4,096 steps, 96 tracks and 100,000 notes per arrangement, or 40,000 notes for individual guitar conversions. Available device storage also limits the size of the library.

The display uses eighths, triplets or sixteenths based on note starts. For readability a measure can span multiple groups, e.g. 1a and 1b. Fretline uses the initial meter and rounded tempo within 40–220 BPM. Later meter and tempo changes are omitted. Use the same Android package and signing certificate for updates. Open the APK and choose Update. Keep the existing app installed to preserve local data.

## Android updates

From version 0.3.1, official APKs come with the update source included. In 0.3, open **My tabs → App updates**, enter `serterr123/Fretline` and tap **Check now**. The automatic option checks when you open or return to Fretline, at most once a day after a successful check. If a check fails it can retry after an hour. With no source set there are no update requests.

When you choose Update, Fretline downloads the APK to its private cache and verifies its size, GitHub checksum, package name, higher version code and matching signing certificate. Android handles installation and asks for confirmation. On first use it may ask you to allow Fretline as an install source. Saved tabs and imported files are never sent to GitHub. See RELEASES.md for setup and limitations.

## Build

Run `python3 build.py` from this folder to rebuild the standalone HTML. DM Sans is bundled under the SIL Open Font License in web/OFL.txt.

To rebuild the Android package, use a Linux machine with Java 21, zip, OpenSSL, Google Android SDK platform 35 and build tools 35.0.0, plus Eclipse ECJ 3.39.0. Set SDK_DIR to the directory containing ecj-3.39.0.jar, BUILD_TOOLS to the Android build tools directory and ANDROID_JAR to the platform's android.jar. Run `bash apk.sh`. A local signing key is generated on first build. Keep your key private and reuse it for upgrades. A rebuild with a different key will not update an existing installation.

Run `node tests/checktabs.js` and `node tests/midi.js` to test the parsers and create the MIDI fixtures. Run `python3 tests/check.py` and `python3 tests/import.py` for browser checks with Python Playwright and /usr/bin/chromium. The checks run the built HTML on a temporary loopback server. Set PREVIOUS to the absolute path of the original HTML to test saved tabs across an update.

## Guitar Pro reader

Fretline bundles the unmodified [alphaTab 1.9.0](https://www.npmjs.com/package/@coderline/alphatab/v/1.9.0) JavaScript library by Daniel Kuschny and contributors. Its [source](https://github.com/CoderLine/alphaTab/tree/9f1aa10460df1b326123d28a2222f7b20d081e61) is available under the [Mozilla Public License 2.0](web/vendor/alphaTab.LICENSE). The library runs in a local worker and loads no remote scripts, fonts or sound banks.

Run `python3 tests/guitarpro.py` after building the HTML for the generated two-part GP test. Optional GP_FIXTURES points to a directory with old.gp3, old.gp4 and old.gp5 (quarter notes at frets 5, 7, 9 and 10 on string two), plus the alphaTab test scores guitarpro6/chords.gpx and guitarpro8/accentuations.gp saved as chords.gpx and accents.gp.

Run `python3 tests/mixer.py` after the HTML build and MIDI tests to verify multitrack audio, selection, editing and persistence. It generates an original four-track Guitar Pro practice file in build/band.gp.
