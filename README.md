# Fretline

## Fretline Gold 0.4.36 PC preview

[Download the updated PC player](https://github.com/serterr123/Fretline/raw/refs/heads/gold-pc-0.4.36/Fretline-0.4.36.html)

The kit brings kick and snare forward and varies hi-hat strikes. Bends overlay the strings without expanding the tab. Android signing is pending.

## Fretline 0.4.35 (build 60) - Gold pick

[Download the Android APK](https://github.com/serterr123/Fretline/releases/download/v0.4.35/Fretline-0.4.35.apk) · [Download the offline PC player](https://github.com/serterr123/Fretline/releases/download/v0.4.35/Fretline-0.4.35.html)

Open the APK on Android and choose **Update** if you have an earlier gold pick version. Keep it installed to preserve your tabs. The older purple pick app uses separate storage. Use **Settings > Import from purple pick** in the new app for transfer instructions.

**Quick tour** - Tap the gold pick, then Settings and Quick tour. Try drawing and changing a fret in the guide without editing your song.

**Measure counts** - In Edit mode each bar shows written beats against capacity. Red means too short or too long. Tap a count marked left to add the missing rests. A chord counts once, using its longest note.

**Editing** - Swipe the right gold handle inward and turn on Edit mode. Tap a string on the tab, then choose a fret number below. Pick the length under the fret numbers. Switch to Techniques or Dynamics to adjust a note. Done restores the mixer. Switching to Annotation mode also exits Edit mode.

**Handwritten annotations** — Swipe the right gold handle inward or tap it, then turn on Annotation mode. The drawer closes and the drawing toolbar replaces the mixer. Draw with a pen or finger. Use two fingers to scroll or pinch to zoom. Done restores the mixer. Switch tracks there to annotate another instrument. Use Show annotations in the right drawer to hide or reveal the marks.

Ink saves locally per track and measure. The marks resize as the score reflows. MIDI and Guitar Pro exports contain the music only.

**Large libraries** move automatically to IndexedDB on this device. When importing a large tab, wait for the sheet to open before closing Fretline. The previous library stays in place until the first database save succeeds. If you saw the storage error in an earlier version, open the original file again after updating. Keep backups of important edits and avoid opening an older player against a migrated library.

On your PC, save the HTML file and open it in a current desktop browser. It includes the editor and instrument sounds. Your saved library stays local to the browser. Use Guitar Pro or MIDI files to transfer songs between devices.

### Work on the code from a PC

Clone the project using GitHub Desktop or run these commands with Git and Python 3 installed on Windows.

```powershell
git clone https://github.com/serterr123/Fretline.git
cd Fretline
py -X utf8 build.py
Start-Process .\build\Fretline.html
```

Edit the files in `web/`, rebuild and reload the page. Changes to `web/mixer.js` and `web/style.css` control the mixer. The Android file picker and document handling are in `android/src/`. Generated files under `build/` stay out of version control. The desktop build requires no Android signing key.

### Sidebar and dynamics

- **Display** in the pick menu lets you choose the starting sidebar tab, pin a tool above the tabs and hide playback controls after inactivity. Tap Controls to bring them back.
- Hold a mixer track or right-click it for its name, color, sound and live EQ. Choose Standard or Metal on a drum track. Pitched tracks have individual tuning, capo and playback transpose. Track transpose adds to the global transpose under Practice.
- **Audio sync** in Settings plays a reference click. Move Visual delay until the flash matches the sound. This changes the playhead and viewer timing on this device. Test again when switching between Bluetooth and wired output.
- **Loop** lets you choose the number of full passes per tempo increase and an optional beat countdown between passes.
- **Display** includes fullscreen and left-handed instrument views. Drum pitches 35 and 36 use separate pedal indicators. The mapping is a display convention because MIDI pitch alone does not identify which foot played a note.

Drag the small grip in the instrument header to resize it, or tap to reset. Gold shows the current notes and drum hits. Harder drum hits glow brighter. During playback the viewer animates strikes, strings and keys and slides when the current fret falls outside the visible range. Enable reduced motion on the device for static highlights.

Turn on **Instrument viewer** under **Display** in the left sidebar. Select a track in the mixer to see its notes while you play or move through the tab. Guitar and bass show string and fret positions, drums show kit hits, bowed strings use a fingerboard and other pitched parts use piano keys. Mute the selected track to play along with the remaining parts. Close the viewer with the X to give the score more space. The setting is saved on this device.

Pull the left handle for **Practice** (tempo, transpose, metronome and count-in), **Display** (viewer, follow and performance mode) or **Loop**. Tap Current section to repeat a marked passage. Set a loop to reveal the trainer and pause options. Transpose shifts pitched playback by up to 12 semitones either way.

In **Edit**, tap a fret and choose a dynamic from **ppp** through **fff**. For a new note, select the dynamic before entering the fret. **Original** restores the imported velocity and **Default** removes a manual override. Guitar Pro uses one dynamic per beat, so different velocities within a chord may be combined on export.

In the pick menu, **Settings → Touch vibration** controls short pulses on the sidebar and mixer. Switching it on gives a test pulse on a touch device. Android sound and vibration settings may limit feedback.

### Getting started

Home shows your current section and bar. Tap the title to read or the play button to listen immediately. Tap a practice riff for a three-track exercise. Use Recent or Favorites, search across all saved tabs, or choose View all for folder management. From a sheet use the pick menu to return Home or disable Start on Home.

Choose Open a tab for the file picker. On Android you can also use Open with or Share for one supported attachment, depending on how the source app identifies the file. The import preview lets you reopen saved copies or keep both versions. File fingerprints stay on the device. In a connected Android folder choose Include subfolders to search up to 256 directories and 5,000 files. Refresh to see changes. Existing local edits stay separate.

The hosted preview below may run an older version. The signed Android download above is for 0.4.35.

[Try Fretline in your browser](https://fretline-tabs.alightmorningglory19.chatgpt.site/). Play Sunset Drive with guitar, bass and drums or import a file. The first visit saves the player and about 13 MB of instrument samples for offline use. Open **Pick logo → App → Install Fretline** or use **Add to Home Screen** in the browser menu. Open the installed app online once and wait for **Ready offline** in the pick menu before disconnecting. Browser storage can be cleared or evicted, so export important tabs. Your library stays in that browser on that device. Use **Pick logo → App → Share app** to send the same public link without including your songs.

A fresh Android installation opens the six-step quick tour over the built-in Sunset Drive demo. Other players offer the tour when opening the first sheet normally. The Home play shortcut skips the tour. Choose **Skip** or **Done** to dismiss it. Choose **Pick logo → App → Quick tour** to see it again. Clearing site or app data also resets the tour.

Fretline works offline on Android 8 or later with an up-to-date Android System WebView. Import uses the system file picker.

**View** is the default when you open, create or import a tab. Swipe vertically to read, pinch to zoom or tap a bar number to seek. Tap a fret or an empty string position in View to move there. Playing continues from the tapped spot. When paused, tap Play to start there. A soft yellow highlight follows the whole current measure. Choose **Edit mode** in the right drawer to enter notes, change techniques, add bars or undo. Tap **Done** to dismiss the keypad and cancel an unfinished PM range. Changes already applied stay saved. Drum grids keep their existing playback controls.

Tap the pick logo and choose **Library** for songs and files, **Display** for zoom, display and mixer settings, or **Settings** for startup, updates and help. Press Play to hear the example. Choose New tab and give it a name. Start with a blank bar or paste six lines of standard guitar tab with high e at the top. Select **Edit** and tap a string to choose a fret from 0 to 24. Tap the erase icon to clear a fret. Notes in the same column play together. Add bar extends the tab. In View, tap a bar number to move there. In Edit, the same number opens shared bar settings.

New tabs start with eight eighth-note positions in 4/4. Added bars follow the final meter. The tempo control adjusts playback. Pasted tabs use aligned columns for chords and distribute the notes evenly through each bar. Complex timing and playing techniques are simplified. Playback uses offline General MIDI samples. Dark mode is saved on this device.

My tabs stores changes in the current browser profile or Android app data. Moving the HTML file, clearing site data, private browsing or uninstalling the app may remove access to saved tabs. There is no cloud account or sync.

## Finding a tab

Open **Pick logo → My tabs**. Search by title, artist or folder. Star a song to put it in **Favorites**. **Recent** lists the ten tabs you opened most recently. Sort by last opened, title or artist.

Use **•••** beside a tab to change the title or artist and assign a folder. **Folders** lets you create, rename and remove folders. Removing a folder returns its tabs to **Unfiled**. These folders organize your saved copies on this device. Your original files in a connected folder stay where they are.

## Practice a riff

- In **View**, double-tap the position where you want playback to start. Reopening a saved tab restores your last position on this device.
- In View, press and hold a bar until it highlights. Drag to another bar and release to loop the range. Drag near the top or bottom edge to scroll. You can also hold one bar, release, tap another and choose **Loop**. For a shorter riff, open the left handle, choose **Pick A–B** and tap the first and last positions. The green band includes the final position. **Current bar** loops just one measure. Tap the green label to clear the loop.
- Enable **Speed trainer** in the left panel. The default starts at 60% of the current tempo and adds five percentage points after each full loop up to 100%. Change **Start** or **Step** to suit the passage. The trainer counts passes and uses no microphone. Loops play the written range straight through. Exports keep the song's tempo and repetitions.
- Choose **Performance mode** in the same panel to hide the header and mixer. The floating controls show the current section and bar. Tap the section to jump, use restart or play/pause, and choose **Exit** to return.

## Editing notes and passages

Each instrument remembers the length, dot and beat subdivision you select during entry. New frets inherit the length. The next empty beat proposes the same subdivision at its first position. Closing the keypad leaves that beat untouched. Existing notes and populated beats keep their own timing. Choose **Auto** for grid-based note length. Ties and rests use the tapped slot unless you explicitly select a duration for them.

In Edit, tap the overlapping squares beside a bar heading to insert a copy immediately after it on every track. This keeps instruments aligned. The section heading stays on the original. Tap **Undo** to reverse the insertion.

The note editor stays open as you apply changes. **Note** contains fret, length, dot, tie and rest. **Techniques** includes slides, bends, trills, harmonics and palm mute. **Dynamics** groups velocity, accent and ghost notes. **Advanced** includes the beat grid, fill rests and grace notes. Tap Done to close the editor.

- Select **Edit**, then tap a string. Choose **Length** and optionally **Dotted** before inserting a fret or **Rest**. Tap inside a rest to clear it. **Fill rests** completes all gaps in that bar. Tapping the red shortfall in Edit does the same.
- To sustain a note, tap the next position on the same string, choose its length and tap **Tie**. This repeats the previous fret without picking again. Tap **Tie** on a linked note to unlink it.
- Hold a fret in **Edit**, choose **Note**, then tap other frets to add or remove them from the selection. Drag any selected fret to move the group. The frets keep their relative timing and spacing. Moving to a different string changes the pitch. A move onto existing notes asks for confirmation. Incompatible grids and out-of-range moves leave the original intact.
- Use the quick buttons below the selection to apply or remove palm muting, accent, staccato, vibrato, let ring or ghost notes together. A selected group can also be copied, moved, duplicated, deleted or looped.
- Hold a bar and tap a second bar to select a passage. **Copy** and **Move** ask for a destination on the active track. For bars, select a destination with matching lengths. **Paste** reuses a copy.
- In the hold menu, **Duplicate** and **Delete** change whole bars across all tracks after confirmation. Duplicating one note fills the next empty position if it is free. The arrows beside View and Edit give you **Undo** and **Redo**. A new edit clears Redo. History stays with the current editing session and clears when switching tracks or tabs. Keyboard shortcuts include Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z.
- Hold a guitar track in the mixer to turn **Guitar amp & cabinet** on or off. Guitar programs use EQ, with added drive on overdriven and distorted sounds and subtle modulation on clean electric guitar. These effects apply during playback.

## Landscape, metronome and count-in

- On Android, open **Pick logo → Display → Orientation** and choose **Landscape**, **Portrait** or **Auto-rotate**. Auto-rotate follows your device settings. The app remembers your choice. In landscape the sheet fits more bars on a line. Collapse **Tracks** for extra reading space.
- Swipe right from the gold handle on the left edge or tap the handle. Play, pause, restart or adjust BPM directly in the panel. Switch off **Follow playback** to read ahead. Swipe left on the heading or tap outside to close. Choose a metronome, count-in of one or two bars, or both. Adjust the click volume. The buttons save your choices on this device. Play shows the beats remaining. Tap again to cancel. Jumping while the song is playing skips the count-in.
- The downbeat has a higher click. In 6/8, 9/8 and 12/8 the click groups eighths in threes. In 7/8 it plays each eighth. BPM remains quarter notes per minute. Clicks stay out of exported MIDI.
- On songs with tempo changes, adjusting the starting tempo scales each change by the same ratio. Tap the original BPM beside the reset arrow to restore the starting BPM.

## Reading the sheet

Use **Pick logo → Display → Rhythm notation** to hide or show stems, beams, triplet brackets and rest symbols. This display preference leaves playback, bar checks and exports unchanged. The sheet reserves space for bends, slides, palm mutes and vibrato. The section timeline uses full names where they fit and initials or abbreviations for narrow segments.

Each written measure has one number and a continuous staff. At 100% a phone in portrait usually shows one measure per row. Landscape or a smaller zoom can fit several whole measures per row. View mode gives dense passages more room and compresses long gaps. Edit keeps the empty positions large enough to tap. Swipe sideways within a very dense line to reach every fret.

In Edit mode the count above each bar shows written time and capacity. Short and overfilled bars are red. In View mode, short bars retain the missing-time warning. **3/4 · 1 beat missing** means three of the four beats in a 4/4 bar are filled. Three quarter notes in 3/4 already fill the bar. Chords count once. Dotted lengths and triplets count at their written durations. A short articulation like staccato still occupies the full written length. This check leaves playback and exported timing unchanged.

New Guitar Pro imports count written rests and tied notes. The check combines voices on a track and uses rests from its longest active voice. Changing a fret preserves the note’s imported duration, velocity and timing. Erasing it clears those details. MIDI and older imports treat existing silence as rests, so reimport the original Guitar Pro file as a separate tab to check unfinished bars in an older score.

## Edit a measure

1. Choose **Edit** and tap the bar number. The meter applies only to the selected measure. Set a BPM to change tempo from there until the next tempo mark. Clear the BPM on later bars to inherit the previous tempo.
2. To repeat bars 1–4 with a first ending at bar 4, create at least five bars. On bar 4 choose **Repeat ends here**, set **From bar** to 1 and **Plays** to 2, then choose **Starts at bar 4**. Bar 5 becomes the second ending. Playback follows 1, 2, 3, 4, 1, 2, 3, 5.
3. **Apply to all tracks** updates the whole arrangement. Shortening a bar is blocked if it would remove note starts or tempo changes. Use **Undo** to restore the previous score. The meter must fit the current grid.

Import your original Guitar Pro or MIDI file as a new tab to recover timing data omitted by earlier versions. Keep any previously edited copies. MIDI exports write the performed passes and their timing changes in order.

## Song sections

Tap a colored section to jump. The bar counter below the title shows the current written bar and total.

Tap the title or pencil for **Song structure**. Tap a row to jump, use its pencil to edit or drag the handle to move the music across every track. A section starts at the selected bar by default. Removing a label keeps the music. Deleting bars or shortening a section requires confirmation.

- Choose **Edit mode** in the right drawer, then tap **+ Section** next to a bar number. Choose a preset such as Verse or Chorus or type your own heading. Save it to mark that bar across all instruments.
- Tap a bold heading in Edit to rename, move or remove it. You can also tap the name under the title and use the pencil in the list. Undo reverses a section change.
- New Guitar Pro and MIDI imports read section markers automatically. A marker applies at the start of its bar. The first nonempty marker in a bar wins. Section positions and jump times include meter changes, tempo changes and played repetitions.
- To restore headings to a tab saved in an older version, choose **Song structure > Load labels from file** and pick the original score. Check the preview and tap **Add sections**. Fretline adds missing headings by written bar number and keeps all existing headings, frets, sounds and tracks. Use the same arrangement so the bars line up.
- Undo and redo follow your edits across tracks in the current song.

## Sheet zoom and palm muting

Pinch the sheet with two fingers or open **Pick logo → Display → Sheet zoom** and tap **−** or **+**. Tap the percentage to reset to 100%. Zoom ranges from 40% to 150% and is saved on the device. The sheet fits more bars on each line when space allows. The controls and mixer stay the same size. On a computer, hold Ctrl and scroll over the sheet.

- Tap a note and choose **Palm mute** to switch it on or off. For a new note, select **Palm mute** before choosing the fret.
- For a passage, tap the first note, choose **PM range**, then tap the last note. This includes all chord notes on that track and can span bars. Selecting a fully muted passage again removes the effect. **Undo** reverses the whole change.
- **PM** above the tab marks the start of palm muting. A dashed line shows how far it continues within each bar. Underlines identify the affected strings in a chord. Playback keeps the pick attack and quickly dampens the high frequencies and sustain.

Guitar Pro imports now read palm-mute markings. For songs imported before 0.3.5, import the original file again as a new tab to recover the markings. You can also add them manually to existing tabs and MIDI imports.

## Reading rhythm and ties

Stems and beams below the fret numbers show note lengths. A single beam means eighth notes, two mean sixteenths and three mean 32nds. Dots add half the original length. For chords with different durations the shortest written length sets the shared stem. Complex independent voices are simplified.

Curved ties connect notes on the same string, splitting at line and block boundaries. On new Guitar Pro imports the smaller continuation frets show where each tied segment starts. They play as one sustained note. Older saved tabs keep the combined durations they already have. Import the original file as a separate tab to recover the written tie positions and ornaments.

## Note techniques and rhythm

In **Edit**, tap a string. For a new note, choose any options first, then tap a fret. For an existing note, tap an option to apply it and hear a preview. Tap an active technique again to clear it.

- Tap **Harmonic** and select natural, artificial, pinch, tapped or semi. Try frets 5, 7 and 12 for natural harmonics. The other types let you select an interval above the fretted pitch. Playback uses the guitar sample at the harmonic pitch. The five markings share the same underlying instrument sound.
- **Grace note** adds one small fret at the start of the beat. It takes up to a 32nd note or 40% of the main note, whichever is shorter. Before-beat grace notes and more elaborate ornaments may be simplified on import. Use **Remove** in either panel to clear it.
- Mark the **destination** note on the same string with **Hammer-on** (H) for a higher fret or **Pull-off** (P) for a lower fret. These soften the attack. **Tapping** (T) gives the note a bright, percussive attack. Choose one of these three at a time.
- **Staccato** (•) cuts the note short. **Accent** (>) adds emphasis. Both can combine with palm muting and a playing technique.
- **Length** sets how long the note rings, from a whole note to a 32nd. **Auto** uses the imported duration or the default sustain. A new note on the same string stops the previous one. Damping and the end of playback can also limit sustain.
- **Frets > Grid** changes the selected track’s current quarter-note beat. Choose **8ths** for two slots, **Triplet** for three, **16ths** for four or **32nds** for eight, then enter the frets. A bracket labelled 3 identifies triplets. Switching grids rearranges existing notes within that beat. Clear excess columns first if moving to fewer slots. The control appears on full beats within a displayed bar segment.

- **Tremolo** repeats one pitch. Slanted strokes above the fret indicate picking speed. **Trill** alternates between two frets. Choose **16th**, **32nd** or **64th** for 4, 8 or 16 notes per quarter note. On an existing fret, tap **Preview** to hear a quarter note at the current tempo without saving. Tap **Apply** to keep your choice. The duration controls how many strokes fit. Try a quarter note with a 32nd-note speed for eight attacks. Auto uses one beat for a new trill or tremolo and respects imported durations.
- **Tremolo → Tremolo bar** opens a pitch graph with a dip, dive, scoop or lift. Arrows show the pitch movement above the fret. Manual edits apply to one note. Imported bar movements apply to the notes of the beat.
- **Slide** can glide into the note from above or below, out in either direction, or to the next note on the string. **Shift** picks the destination. **Legato** softens the next attack. A destination like ↗7 follows the next fret even across a bar line. If you see ↝, add the next note on that string.
- **Bend** shows a pitch graph. Choose a bend, bend and release, pre-bend or pre-bend and release, then a height from ¼ to 2 tones. Full means two semitones. A curved arrow points up to the bend amount. A downward arrow shows a release. A vertical arrow with a dashed hold shows a pre-bend. Tap the fret or arrow in **Edit** to open its controls. For an imported custom shape, choose **Original curve** to keep it. After replacing a curve, use Undo to restore it.
- **Light vibrato** and **Hard vibrato** show a narrow or wide wave above the note. Tap the active setting to turn it off.
- **Ghost** softens the pitch. **× Dead** plays a percussive strike. **Let ring** extends sustain. **Dotted** adds half of the note length.

See the [Guitar Pro feature review](GUITAR-PRO.md) for examples, comparison and limitations.

New Guitar Pro imports read these techniques and common eighth-note triplets. Reimport older scores to recover effects that earlier versions did not store. Playing techniques use processed samples. Complex tuplets, simultaneous rhythms within a part and some split beats are simplified.

## Import MIDI or Guitar Pro

Tap **Pick logo → Import MIDI or Guitar Pro**, pick a file up to 8 MB, leave **All instruments** selected and tap **Import as new tab**. Fretline reads the file on the device. You can still select just one part. Tabs imported before 0.3.3 contain only the notes you previously selected. Reimport the original file to recover all parts as a new song. Your existing tabs stay in My tabs.

### Tracks panel

Swipe horizontally on a track row or the collapsed instrument name to adjust volume. Tap the collapsed name to choose an instrument.

Choose **Pick logo → Display → Compact mixer rows** to show just names, mute and solo. Tap a row name to expand the controls for that track. Tap it again to fold them away. The compact preference stays on this device.

Drag the raised handle above **Tracks** up or down. A short pull changes one row. Tap the handle to collapse or reopen the mixer. The height snaps to whole track rows. Drag all the way down to collapse the panel. The phone remembers separate heights for portrait and landscape.

- Press **Play** to hear the tracks together. Tap a track name to display its part without changing playback position. Every pitched part uses an editable fret grid, including older multitrack imports. Where the source has no playable fingering, the app estimates string positions and may add strings to fit the pitch range. Notes that cannot fit a 12-string grid remain in playback. Drums keep their beat grid.
- **M** mutes one track. **S** (solo) plays only the selected track or tracks. Press the same button again to turn it off. Open **Mix** to reset all levels and clear mute and solo. Open it again to undo the last reset during this song session.
- In the standard mixer each row shows the track name and sound on one line. Hold a track name to open its settings. Choose a General MIDI sound or restore **Original**. Choose a tuning preset or set each string, then **Apply to track**. String 1 is at the top. Retuning keeps the frets and changes the sounding pitches. Drums offer Standard, Bright and Warm with a pitch adjustment.
- The colored strips show bars that have note starts. Use the timeline to seek. Scroll the panel for more tracks. Tap the handle to collapse or reopen it. Each song saves its mix on this device.

**Guitar Pro** supports GP3, GP4, GP5, GPX (6) and GP (7 and 8). Fretline reads playable staves including percussion, and keeps string positions, tuning and capo where possible. Empty staves are omitted. Fretted dead notes appear as ×. For simple repeats, the sheet shows one editable copy of each bar and playback follows the repeat count. The time slider includes all passes. Jumping to a written bar selects its first pass. The import preview lists the repeated bars or warns when complex repeats play once. First and second endings can have different lengths and meters. Nested repeats, segno and coda jumps are unsupported.

Guitar Pro imports keep fretted slides, both vibrato widths, tremolo picking, trills, bend curves and tremolo-bar movements, including curves across ties. Drum triplets share the same beat subdivisions as other tracks. Import the original file again to recover details omitted in earlier versions.

**MIDI** supports beat-based type 0 and 1 files (.mid and .midi). Each track and channel combination becomes a separate part, including channel 10 drums. In a full arrangement the original pitches are retained. For single guitar arrangements, Fretline estimates string positions and allows octave changes. A combined guitar arrangement may skip out-of-range notes, drums or dense chords. Sustain pedals, bends and program changes are omitted.

Editing and import support up to 512 measures and 16,384 grid steps, enough for 512 bars of 4/4 at 32nd-note resolution. Larger meters may reach the step limit sooner. Import limits include, 96 tracks and 100,000 notes per arrangement, or 40,000 notes for individual guitar conversions. The library can grow beyond the original Web Storage limit. Available storage, browser quotas and device memory still apply.

The display uses eighths, triplets, sixteenths or 32nds based on note starts. Playback retains the timing offsets of imported notes between grid positions. The app reads discrete tempo changes, including changes within a bar, and meter changes that fit its grid. Continuous tempo ramps are approximated as steps. Use the same Android package and signing certificate for updates. Open the APK and choose Update. Keep the existing app installed to preserve local data.

## Android updates

In gold pick 0.4.3 or later, choose **Check for updates** on Home or in the pick menu (under **Settings** from 0.4.6). For 0.4.0 through 0.4.2, download the APK above and choose **Update**. Keep the app installed to preserve your tabs.

Tap the button to check public GitHub releases. Fretline downloads a newer gold pick APK only after you choose Update. It verifies the download, package, build number and signing certificate before handing off to Android. The editor still works offline. The check sends no songs or library data.

The [purple pick edition](https://github.com/serterr123/Fretline/tree/archive/purple-pick-v0.3.20) was archived at 0.3.20. It has separate storage. Keep it installed until you have transferred your tabs. All new Android releases target the gold pick edition.

Keep [Google Play Protect](https://support.google.com/googleplay/answer/2812853) on. If Google asks to scan an unfamiliar build, let it scan the app and read the result. If it reports a harmful app or blocks the install, stop. A matching signature identifies the publisher. Google independently assesses the app.

## Build

Publish only `index.html`, `manifest.webmanifest`, `sw.js`, `instruments.bin`, `pick192.png`, `pick512.png` and `sounds/*.ogg` from the build directory to the HTTPS site root. The worker caches only the public player and sounds. Run `python3 tests/offline.py` for offline startup and playback, and `python3 tests/reading.py` for gestures, layout and editing. The standalone HTML embeds its own sounds and Android bundles the samples in the APK. Run `python3 tests/tour.py` after building to exercise the tour, sharing, demo playback and editing.

Run `python3 build.py` from this folder to rebuild the standalone HTML. DM Sans is bundled under the SIL Open Font License in web/OFL.txt.

For the gold pick Android build, use `bash standalone-apk.sh` with SDK platform 36. See [Independent Android build](RELEASES.md#independent-android-build-for-fretline-04) for setup. Run `python3 tests/edge_controls.py`, `python3 tests/long_sheet.py` and `python3 tests/bar_limit.py` for the mixer and long-score tests.

Run `node tests/checktabs.js` and `node tests/midi.js` to test the parsers and create the MIDI fixtures. Run `python3 tests/check.py` and `python3 tests/import.py` for browser checks with Python Playwright and /usr/bin/chromium. The checks run the built HTML on a temporary loopback server. Set PREVIOUS to the absolute path of the original HTML to test saved tabs across an update.

## Guitar Pro reader

Fretline bundles the unmodified [alphaTab 1.9.0](https://www.npmjs.com/package/@coderline/alphatab/v/1.9.0) JavaScript library by Daniel Kuschny and contributors. Its [source](https://github.com/CoderLine/alphaTab/tree/9f1aa10460df1b326123d28a2222f7b20d081e61) is available under the [Mozilla Public License 2.0](web/vendor/alphaTab.LICENSE). The library runs in a local worker and loads no remote scripts, fonts or sound banks.

Run `python3 tests/guitarpro.py` after building the HTML for the generated two-part GP test. Optional GP_FIXTURES points to a directory with old.gp3, old.gp4 and old.gp5 (quarter notes at frets 5, 7, 9 and 10 on string two), plus the alphaTab test scores guitarpro6/chords.gpx and guitarpro8/accentuations.gp saved as chords.gpx and accents.gp.

Run `python3 tests/mixer.py` after the HTML build and MIDI tests to verify multitrack audio, selection, editing and persistence. It generates an original four-track Guitar Pro practice file in build/band.gp.

Run `python3 tests/palm.py` after the HTML build to test zoom, Guitar Pro PM import, editing, persistence and damped playback. It generates build/palm.gp and a four-second comparison in build/palm.wav.

Run `python3 tests/techniques.py` to test editing, note timing, Guitar Pro effects, layout, undo and playback. It generates build/techniques.gp.

Run `python3 tools/gp5_study.py` with PyGuitarPro 0.11 installed, then `python3 tests/precision.py` after the MIDI tests and HTML build. This checks GP5 techniques, dense beats and MIDI timing.

Run `python3 tests/long_sheet.py` to check scrolling, zoom, jumps and editing on a 160-bar score. Long pitched tracks keep the full bar layout and load fret buttons near the viewport.

Run `python3 tests/edge_controls.py` and `python3 tests/completeness.py` after building to exercise touch gestures, bar feedback and rest handling.

Run `python3 tools/meter_study.py` with PyGuitarPro 0.11 to include GP5 coverage, then `python3 tests/practice.py` for GP7, meter and tempo changes, repeat endings, audio, orientation and MIDI round trips.

Run `python3 tests/repeats.py` after building to test repeat counts, seeking, drum triplets, slides and bends in a generated score.

## Connected folder and export

- Open **Pick logo → Connect folder → Choose folder**. On Android, select a personal tab folder in the system picker and grant access. Fretline remembers read access to that tree. Use **Tab folder** to browse subfolders, search the current list and import a copy. Use **Disconnect** to release the permission. Previously imported tabs remain in My tabs. Providers must support Android folder access. The browser version keeps the selection only until reload.
- Edits stay in the local library. Fretline leaves your originals alone. Folder access is read-only and does not synchronize changes. Each directory can list up to 5,000 tabs and folders on Android.
- Choose **Pick logo → Export MIDI or Guitar Pro → Save Guitar Pro file** for an editable .gp file for Guitar Pro 7 and later. Fretline writes all tracks, frets, tuning, meter changes, section names and repeats. It uses one voice per part, rounds to 1/48 of a quarter note and fills gaps with rests. Some effects and complex voices may change. Keep the original file. If a part contains pitches that cannot fit on the strings, use MIDI.
- Choose **Pick logo → Export MIDI or Guitar Pro → Save MIDI file** to create a separate .mid file. Android asks where to save it. The standalone browser downloads it.
- Type 1 MIDI at 960 ticks per quarter note includes all tracks, even muted ones, with tempo, meter, section markers, programs, levels and played repetitions. Tremolos and trills become notes. Slides, bends and vibrato use pitch wheels on isolated notes only, since a wheel affects an entire MIDI channel. Drum tone and drum tuning are playback settings. Players that ignore MIDI port events may share sounds across parts in large scores.
- MIDI cannot restore exact string positions, fret numbers or technique markings. Keep the original Guitar Pro file and the editable tab. GP5.2 export is not included.

Run `python3 tests/workspace.py` for the touch controls, section timeline, playback cursor and tab library. Run `python3 tests/notation.py` for harmonic pitches, grace timing, tie curves, dragging, grouped edits, Redo and audio sleep/resume. Run `python3 tests/studio.py` for gestures, clipboard, rhythm, practice, restore and editable export checks. Run `python3 tests/mobile_tools.py` after the HTML build and `tests/sections.py` for the touch controls, folder interface with a simulated Android provider, and MIDI export. See [practice feature research](PRACTICE-FEATURES.md) for further ideas.

## Instrument sounds

The offline bank contains rendered notes from [FluidR3 GM](https://packages.debian.org/stable/fluid-soundfont-gm), copyright Frank Wen and Toby Smithe, distributed under the [MIT license](web/vendor/fluid.LICENSE). The bank covers all 128 General MIDI programs and standard percussion. Nearby pitches use transposed samples. Notes that outlast the recording can sustain by looping a crossfaded section of the same pitched sample. A synthesized fallback handles unavailable decoders.

The Android app loads numbered samples from its APK. Desktop builds embed them in the standalone HTML. Both decode the current song's instruments locally. The bank is included in source, so no download or audio tools are needed to build the app. To regenerate it, run `python3 tools/render_bank.py path/to/FluidR3_GM.sf2` with libfluidsynth.so.3, NumPy and FFmpeg installed. Run `python3 tests/sounds.py release/Fretline.apk` to check decoding from APK assets and render a sample in build/sounds.wav.

Run `python3 tests/expression.py` after building to check the phone controls, imported techniques and playback pitch curves.

Run `python3 tests/view_mode.py` to check touch scrolling, switching modes, bend symbols and alignment across zoom levels.

Run `node tests/midi.js` followed by `python3 tests/sections.py` to test section imports, repeated names, playback jumps, marker editing and merging.
