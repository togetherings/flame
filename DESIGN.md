# FLAME design

**FLAME: Fundamentals of Learning and Applying Musical Elements** teaches reading standard music notation, for
anyone learning an instrument, and playing what they read. It isn't ear training: it never asks learners to name
a pitch they hear.

It's a **Scored Game** made with [EduGame Kit](https://github.com/togetherings/edugame-kit). Each lesson is a
scoreboard of its own, and a total scoreboard counts the lessons passed. A round's score is a percentage
(questions right, or beats on time). The learner's best round counts (most %, then the fastest), and 80% passes a
lesson.

## Standards, not formats of our own

FLAME uses existing standards wherever one exists, and invents no data format.

| What | Standard | Where |
|---|---|---|
| Music shown to learners | **ABC notation** ([abcnotation.com](https://abcnotation.com/wiki/abc:standard)): plain text, short, easy to write by hand and to read in a pull request | `game.js` makes it; `#music[data-abc]` holds the tune on screen |
| Drawing it | **abcjs** (MIT), which reads ABC and draws it as SVG | `vendor/abcjs/` |
| A note as written | Spelled the way **MusicXML** spells it: step (C to B), alter (−1, 0, +1), and octave, in **scientific pitch notation** (middle C is C4) | `js/music.js` (`parse`, `name`) |
| A note as played | **MIDI note numbers** (middle C is 60). They lose the spelling (F♯ and G♭ are both 66), so they're only used to compare what was played | `js/music.js` (`midi`), the piano |
| Keys on a computer keyboard | **W3C KeyboardEvent `code` values** (UI Events), which name a key by where it is, not by the letter printed on it | `js/music.js` (`KEYS`) |
| Saves and scores | EduGame Kit's save format and `scoring` | `edugame.json` |
| Times | Milliseconds on the page's clock (`performance.now()`, `event.timeStamp`) | `js/sound.js`, `game.js` |

If real pieces are wanted later that only exist as MusicXML, converters to ABC exist, so ABC stays the only format
inside the game.

## The piano

Learners answer and play on a piano: keys on the screen (tap or click), or the computer keyboard played like one,
the way Ableton Live's "Computer MIDI Keyboard" works, without velocity.

```
 W E   T Y U   O P          black keys:  C♯ D♯   F♯ G♯ A♯   C♯ D♯
A S D F G H J K L ; '       white keys: C  D  E  F  G  A  B  C  D  E  F
Z X                         an octave lower, higher
```

- The keys are matched by `event.code`, so a French (AZERTY) keyboard plays the same notes from the same places:
  its keys read Q S D F G H J K L M Ù, Z E T Y U O P, and W X. Each language's `lang/*.json` writes the letters
  its usual keyboard shows (`piano.white`, `piano.black`, `piano.octave`), and the piano on the screen shows them
  on its keys.
- It starts at middle C (C4), so it plays C4 to F5; Z and X move it an octave, from C1 to C7 at most.
- Q, R, and I sit in the gaps between black keys and play nothing.
- A held key plays once (`event.repeat` is ignored); keys with Ctrl, Alt, or Cmd held are left to the browser;
  every key handled calls `preventDefault()` (Firefox opens Quick Find on `'`); every key is let go when the page
  loses the keyboard, so no note gets stuck.
- Melodies only: many computer keyboards can't register some combinations of three or more keys at once, so chords
  aren't asked for on it.
- A computer keyboard reaches the game in Kolibri only after a tap inside it (Kolibri's frame doesn't give the
  game the keyboard by itself).

MIDI instruments and the microphone aren't used for now: browsers only allow them on secure (HTTPS) pages, and
Kolibri is often served over plain HTTP on a school network. Web MIDI also doesn't work in Safari. Either could be
added later as another way to play, using the same MIDI numbers.

## Sound and timing

Sound is made with Web Audio, with no sound files (a soft triangle-wave note, and clicks for the metronome), so
there's nothing to license and the zip stays small. abcjs's own player isn't used: it would load instrument samples
from the web.

- Metronome clicks are put on the sound card's clock ahead of time, so they never drift (a `setInterval` metronome
  drifts audibly within a few bars).
- Each click's time is turned into the page's clock, adding the sound card's own delay (`outputLatency`), and taps
  are measured on the page's clock (`event.timeStamp`).
- **The count-in measures the device's delay.** Learners tap along with four clicks before the bars start. The
  median of how early or late those taps were (at most 250 ms either way) is taken off every later tap, so a slow
  touchscreen or Bluetooth speaker doesn't make every tap "late".
- **Judging:** each beat takes the nearest tap within 150 ms that no other beat has taken. Taps left over are
  extra, and each takes a hit away, so tapping all the time scores nothing.

## Lessons

Lessons come in three strands, taken in turns, each lesson using only what earlier ones taught. Built so far: 1, 2,
and 3.

**Reading pitch** (answers: buttons with note names, or the piano)
1. **The staff** *(built)*: line or space, and which of two notes is higher, on a staff with no clef, so no names
   yet.
2. **Landmark notes** *(built)*: treble G (the line the clef curls round), middle C in both clefs, and bass F (the
   line between the clef's dots). Named with buttons or played on the piano, in any octave.
3. Treble clef, notes inside the staff, read from the landmarks.
4. Ledger lines above and below.
5. Bass clef, then both clefs mixed.
6. Sharps, flats, and naturals, then key signatures (G and F major first).

From lesson 5, playing a note asks for the right octave too.

**Reading rhythm** (answer: tapping)
1. **Keep the beat** *(built)*: tap along with the metronome, four clicks to count in, then two bars of quarter
   notes, at 80 beats a minute.
2. Quarter, half, and whole notes in 4/4, with bar lines.
3. Rests.
4. Eighth notes.
5. Dotted notes, then 3/4 and 2/4.
6. Ties and simple syncopation.

**Playing** (answer: the piano)
1. Find the key: one note on the staff, played untimed.
2. Play a rhythm on one key with the metronome.
3. Play what you see, untimed: the next note waits for the right key.
4. Play what you see with the metronome: each note judged for pitch and for time.

**Note names** follow the language: letters (C D E F G A B) in English, do ré mi fa sol la si in French. Tonic
sol-fa, used by many choirs in West Africa, could be a later bridge lesson.

## Help that steps back

A hint shows until the learner knows a lesson (a best of 90%), or as they choose in Options (**Help: Until I know
it / Always / Never**, the kit's `EduGame.addHelpOption`): where each landmark is, what a line or space looks like,
which note is sounding.

## How it's tested

- `node tests/unit.js`: the music basics in `js/music.js` (MIDI numbers, ABC for each octave, staff places on both
  clefs, the keyboard layout, the count-in delay, judging taps).
- `python -m tests.e2e_browser`: every language opens and fits a phone; plays every lesson in Chromium on the kit's
  test page: lesson 1 by its buttons, lesson 2 on the computer keyboard (checking a QWERTY "D" key plays E), and
  lesson 3 by pressing Space on the beat; checks the saved results.
- `tests/kolibri_play.py`: the steps the kit's real-Kolibri and games page tests play (lesson 1).

## Accessibility

Lessons can be played with the keyboard alone (1-7 choose an answer, the arrows move between buttons, Space taps),
and the ⌨ button lists the keys. The kit's Okabe-Ito colours mark right and wrong, always with a word or a mark too.
Reading notation is a visual skill: the staff is drawn as a picture whose description never gives the answer away,
so this game can't teach it to someone who can't see the staff.

## Licences

- FLAME: see `LICENSE` and `edugame.json`.
- abcjs: MIT, © Paul Rosen and Gregory Dyke (`vendor/abcjs/LICENSE.txt`).
