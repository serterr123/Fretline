# Fretline

[Download the latest Android APK](https://github.com/serterr123/Fretline/releases/latest) under **Assets**. If you already have Fretline, open the APK and choose **Update**. Leave the app installed to keep your tabs.

Fretline is a small, offline guitar tablature editor. Open build/Fretline.html in a modern desktop browser, or install build/Fretline.apk on Android 8 or later with an up-to-date Android System WebView. The Android package can check for GitHub releases and ask Android to install verified updates. The editor works offline. Import uses the system file picker.

Press Play to hear the example. Choose New tab and give it a name. Start with a blank bar or paste six lines of standard guitar tab with high e at the top. Tap a string to choose a fret from 0 to 24. Tap the erase icon to clear a fret. Notes in the same column play together. Add bar extends the tab. Tap the bar number to start playing there.

Each bar has eight eighth-note positions in 4/4. The tempo control adjusts playback. Pasted tabs use aligned columns for chords and distribute the notes evenly through each bar. Complex timing and playing techniques are simplified. Playback uses a single synthesized plucked-string sound.

My tabs stores changes in the current browser profile or Android app data. Moving the HTML file, clearing site data, private browsing or uninstalling the app may remove access to saved tabs. There is no cloud account or sync.

## Import MIDI or Guitar Pro

Tap **Import**, pick a file up to 8 MB, choose an instrument part and tap **Import as new tab**. Fretline reads the file on the device. Existing tabs stay in My tabs.

**Guitar Pro** supports GP3, GP4, GP5, GPX (6) and GP (7 and 8). Pick one track at a time. Six-string guitar tracks retain the written strings, frets 0–24, tuning and capo. Other pitched tracks are arranged for standard guitar. Repeats play once. Effects, muted notes, drums and later tempo or meter changes are omitted. The preview reports timing rounding and skipped notes.

**MIDI** supports .mid and .midi.

Fretline suggests a guitar part when possible. For files split across several tracks you can combine all pitched parts. Use the octave menu to bring a high or low part into range. The preview counts only the notes that fit.

Type 0 and 1 files with beat-based timing are supported up to 8 MB, 256 measures, 4,096 grid positions and 40,000 notes per selection. MIDI files carry pitches and timing, so string and fret choices are estimates. Fretline uses standard tuning, frets 0–24, and up to six strings at once. Channel 10 percussion is ignored. Dense chords can lose notes. The import summary reports skipped notes. The guitar sound uses the original velocity and shortens notes at note-off, with a natural decay for longer notes. Sustain pedals, bends and program changes are not reproduced.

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
