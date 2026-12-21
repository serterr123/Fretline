# Guitar Pro features in Fretline 0.3.20

The biggest improvement for a fast riff comes from keeping its original timing. A denser grid alone still rounds a slightly early or late pick stroke. Fretline now stores the difference between the displayed position and the original note start, and uses that difference during playback.

## Try it on your phone

1. Tabs open in **View** so you can scroll and play without bringing up the keypad. Bends already saved in a tab show curved arrows automatically. For older imports that discarded pitch or timing information, import the original as a new tab. Choose **Edit** beside Tracks to try these techniques.
2. In Edit, tap a note and choose **Rhythm → Beat → 32nds** for eight independent attacks in one quarter-note beat. Enter each fret. **Length → 1/32** controls the duration of a single note. **Dotted** adds half of that duration.
3. For automatic repetitions, try **Length → 1/4** on fret 5. Reopen the note and choose **Tremolo → 1/32 → Apply**. Listen for eight picks on fret 5. Change to **Trill → Second fret 8 → 32nd → Preview → Apply** for eight alternating attacks. Keep the rest of that beat empty on the same string.
4. Compare **Light vibrato** and **Hard vibrato** on a sustained note. **× Dead** gives a percussive strike. **Ghost** keeps the pitch and reduces its volume. **Let ring** lets the sample sustain until another note on the string, a stop or the end of the sample.
5. Enter frets 2, 4 and 2 on one string. On the first two notes choose **Slide → Shift → Apply**. Try **Legato** for a softer arrival. The slashes and arrows show direction and target fret.
6. Try **Bend → Bend & release → Full → Apply** on a half note to raise pitch two semitones and return. Follow the upward arrow to **full** and the downward arrow back to the string. For downward movement try **Tremolo → Tremolo bar → Dip & return**.
7. Pinch to zoom or use **Pick logo → Sheet zoom**. Try 40% for an overview. In a densely subdivided line, swipe sideways to reach additional frets.

8. Tap the section under the song title and pick a destination by name, bar or start time. In Edit, choose **+ Section** beside a bar number for a new heading. Use **Load from file** in the section list to add missing markers from the original score.

9. Swipe right from the left handle to open playback controls. Drag the short handle above Tracks to resize the mixer.
10. Enter three quarter notes in 4/4. The red bar shows **3/4 · 1 beat missing**. Enter the last quarter note to clear the warning.

## Feature review

This review covers the musical tools and workflow relevant to a phone tab editor. GP5 file support was checked against the version-specific reader, its inherited effects and original test scores. The current Guitar Pro guide also describes tools added in later versions. The list distinguishes current Fretline support from ideas for future releases.

| Area | Available in Fretline | Still missing or simplified |
| --- | --- | --- |
| Fretted instruments | Editable tab, chords, tuning presets, per-string tuning and imported capo, bass and extended-range strings | Capo editor, alternate fingerings, string reassignment and transposition |
| Rhythm | Whole through 32nd lengths, dotted duration, eighths, triplets, sixteenths and 32nds, imported timing offsets, editable rests, gap filling, curved ties, stems, beams and single on-beat grace notes | Independent voices, before-beat grace placement, arbitrary and nested tuplets |
| Song structure | Tempo changes, mixed meters, seek, color-coded section timeline and picker, editable repeats and first and second endings | Gradual tempo ramps, nested repeats, pickup editing, swing settings, segno and coda |
| Fretting hand | Hammer-on, pull-off, trill with second fret, light and hard vibrato, bend and release presets, pre-bends, shift and legato slides, slides into and out of notes | Freehand curves, pick slides and fret noise |
| Picking hand | Tapping, tremolo picking, tremolo-bar pitch curves, chords, palm mute and PM ranges | Pick direction, brush strokes, rasgueado, slap and pop |
| Attack and sustain | Dead strings, ghost notes, accents, staccato, let ring, imported velocity | Editable dynamic levels, heavy accent distinction, crescendo, decrescendo, fades and volume swells |
| Harmonics | Natural, artificial, pinch, tapped and semi-harmonic markings and pitch playback | Dedicated harmonic samples and picking noise |
| Notation and layout | Dark mode, performance mode, adaptive measure widths, optional rhythm notation, measure highlight, smooth cursor, upcoming notes, tab zoom, string names, bar numbers, technique marks, drum grid | Standard notation, chord diagrams, fingerings, lyrics, text, page layout and print settings |
| Multitrack | Swipe to switch instruments, compact mixer, volume, mute, solo, track overview and 128 General MIDI programs plus a drum kit, optional guitar amp processing | Add and reorder instruments, drum-note editing, pan, effect sends, patch changes, amp and pedal models |
| Practice | Start from a tapped position, change tempo, isolate an instrument, metronome, count-in, A–B loop and progressive speed trainer | Tuner, scale and chord tools, fretboard or piano display |
| Editing and files | Local library, undo, redo, multi-note selection, drag to move, technique shortcuts, note and passage copy, move, duplication and deletion, ASCII tab paste, folder access, MIDI and GP7 export, MIDI and GP3–GP8 import | GP5.2 export, portable backup, audio, PDF, MusicXML and image export |
| Later Guitar Pro workflows | Local sample playback | Synced audio tracks, input monitoring, signature sound chains and online sheet-music services |

**Recommended next work.** Add independent voices and finer control over grace-note placement.

## Checks and boundaries

- Shift and legato slides follow the next written note on the same string. An open-ended slide uses an approximate three-semitone glide. Legato softens the destination attack in continuous playback. Manual tremolo-bar edits affect one note at a time.
- The expression test imports an original GP score with both vibrato widths, slides, a bend and a tremolo-bar dip. It verifies the pitch changes, checks new slides across bar lines and tests the controls at phone sizes.

- A generated GP5 score at 100 BPM contains an eight-attack trill, four tremolo strokes, eight individual 32nds, vibrato, a ghost note and let ring. A second score checks a dead string. A separate three-track MIDI test checks slightly early and late notes before and after switching tracks.
- Timing offsets preserve note positions relative to the starting beat. Tempo and meter changes follow the written positions. Unsupported nested repeats play once. Some overlapping notes can share a grid position, and manual beat changes deliberately move notes onto the new grid.
- Techniques use Fretline's offline samples and audio processing. Very short notes may allow only one stroke at the chosen speed. Repeated notes stop at the next note on the same string and are limited to 128 attacks per written note.

## Sources

- [Guitar Pro user guide](https://static.guitar-pro.com/gp8/manual/Guitar-Pro-8-user-guide.pdf), especially the score editing and symbols sections, pages 112–123, plus the practice, file and tools chapters. This is the version 8 guide.
- [PyGuitarPro GP5 reader](https://github.com/Perlence/PyGuitarPro/blob/v0.11/src/guitarpro/gp5.py) and [inherited GP4 effects](https://github.com/Perlence/PyGuitarPro/blob/v0.11/src/guitarpro/gp4.py). The review used the installed PyGuitarPro 0.11 source to check file fields, trill frets, speed values, beat strokes, slide types and directions.
- [alphaTab 1.9.0](https://www.npmjs.com/package/@coderline/alphatab/v/1.9.0), the reader bundled with Fretline. The GP5 test passes files from an independent writer through this reader and the app's playback engine.
