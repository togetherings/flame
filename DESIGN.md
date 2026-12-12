# FLAME design

**FLAME: Fundamentals of Learning and Applying Musical Elements** teaches beginners to read standard music
notation: anyone learning an instrument, singing from written music, or playing percussion. It also teaches them to
play what they read on a piano. It isn't ear training: it never asks learners to name a pitch they hear.

It's a **Scored Game** made with [Edugame Kit](https://github.com/togetherings/edugame-kit). **Each lesson is a
package of its own**, like LIT's: its own zip and its own Kolibri resource, with its own scoreboard. A round's score is
a percentage (questions right, or beats on time). The learner's best round counts (most %, then the fastest), and 80%
passes a lesson.

## Standards, not formats of our own

FLAME uses existing standards wherever one exists, and invents no data format.

| What | Standard | Where |
|---|---|---|
| Music shown to learners | **ABC notation** ([abcnotation.com](https://abcnotation.com/wiki/abc:standard)): plain text, short, easy to write by hand and to read in a pull request | `game.js` makes it; `#music[data-abc]` holds the tune on screen |
| Drawing it | **abcjs** (MIT), which reads ABC and draws it as SVG | `vendor/abcjs/` |
| A note as written | Spelled the way **MusicXML** spells it: step (C to B), alter (−1, 0, +1), and octave, in **scientific pitch notation** (middle C is C4) | `js/music.js` (`parse`, `name`) |
| A note as played | **MIDI note numbers** (middle C is 60). They lose the spelling (F♯ and G♭ are both 66), so they're only used to compare what was played | `js/music.js` (`midi`), the piano |
| Keys on a computer keyboard | **W3C KeyboardEvent `code` values** (UI Events), which name a key by where it is, not by the letter printed on it | `js/music.js` (`KEYS`) |
| Saves and scores | Edugame Kit's save format and `scoring` | `edugame.json` |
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
  its usual keyboard shows (`piano.white`, `piano.black`, `piano.octave`).
- **The letters show on the piano's keys only once the learner has pressed a key on the computer keyboard** (any
  key: Tab, an arrow, a letter; kept on the device, `flame.keyboard_used`), or always or never as Options say
  ("Letters on the piano"). A beginner tapping the screen never sees them, so the A on the key that plays C is never
  taken for its name. Until they show, a line under the piano says a computer's letter keys play it too (hidden on
  phones and tablets: `hover: none` and `pointer: coarse`, and with "Never"). Learn pages show the names of the
  notes the lesson has taught (its `names`) on their keys, above the letters; Try and Check never show names, not
  even to screen readers, since questions ask for them.
- **Questions answered with a note's name** (`namekey`, `readname`) take the key with that name's letter (C for
  C), in a language whose note names are single letters (English; `nameKeys()` in game.js checks the words), as
  well as 1-7. French names notes do ré mi, so it keeps 1-7 only. Meanwhile the piano doesn't play from the
  computer keyboard. Questions answered on the piano are played on it, since finding a note's key is the skill
  they teach: a letter would skip it, has no octave, and can't say which black key.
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

## How a lesson works

Like LIT: first teach one small thing, then practise it, then check it. Each lesson only uses what earlier lessons
taught.

1. **Learn:** one to three short pages, each teaching one idea. Pages about notes show **a staff above a piano**:
   tapping a key shows its note on the staff, and tapping a note lights its key, so learners read the staff and learn
   the piano together.
2. **Try:** about five practice questions, not scored. A wrong answer gets a hint and another try, and the right
   note and key light up.
3. **Check:** ten scored questions, about seven on the new idea and three reviewing earlier lessons in the same
   path. 80% passes. On a wrong answer, the right note shows on the staff and its key lights, then the round goes on.

**Questions come from a balanced set:** each answer as often as the others, shuffled, and never the same question
twice in a row. Answers are mostly played **on the piano** (on the screen, or the computer keyboard), so naming a note
and finding its key become one skill. Name buttons appear only where the lesson is about names.

**Help that steps back:** hints show in Check until the learner knows the lesson (a best of 90%), or as they choose
in Options (**Help: Until I know it / Always / Never**, the kit's `EduGame.addHelpOption`).

**Reviews** close each unit, like LIT's checkpoints: recommended, not required, with no Learn pages.

**Note names** follow the language: letters (C D E F G A B) in English, do ré mi fa sol la si in French. The lessons
teach landmarks and stepping, which work in every language. English mnemonics ("Every Good Boy Does Fine", "FACE")
can be an extra tip on the English pages.

## Paths

Different players need different things. A violinist needs the treble clef, a cellist the bass clef, a drummer only
rhythm, and a pianist both clefs. So after the shared start, the lessons split into paths that don't depend on each
other.

```
Rhythm ─▶ The staff and the keyboard ─┬─▶ Treble clef ─┐
(everyone;                            └─▶ Bass clef ───┼─▶ Playing ─▶ Keys ─────────────┬─▶ Sharp keys ─┐
 percussion may                                        │                               └─▶ Flat keys ──┴─▶ the other
 stop here)                                            └─▶ Both clefs (optional)                             ladder
```

- **Rhythm comes first.** It's simpler than pitch, needs nothing else, and is all many percussion players need.
- **Treble and bass are parallel paths.** Each bass lesson mirrors a treble lesson in purpose and pace, so a learner
  can take either one without the other. **Treble is the default** for anyone who isn't sure.
- **Sharp keys and flat keys are two ladders that everyone takes**, one after the other, in either order. Each
  ladder stays together, so every new key visibly builds on the one before (one more sharp, or one more flat).
- **Playing units follow the learner's clef.**

### Who takes which path

| Treble clef | Bass clef |
|---|---|
| Violin, flute, oboe, clarinet, all saxophones, trumpet, French horn (mostly), recorder | Cello, double bass, bassoon, trombone, euphonium, tuba |
| Guitar, ukulele, mandolin, and xylophone and glockenspiel | Bass guitar, timpani |
| Soprano, alto, and tenor voices | Baritone and bass voices |
| Piano, right hand | Piano, left hand |

- Guitar, tenor voice, double bass, and bass guitar sound an octave lower than written. They read the same notes, so
  the lessons don't change; a Learn page explains the small 8 under the treble clef in tenor parts.
- **Tenors who sing from hymnals** also read the bass clef: hymnals print the tenor part on the bass staff.
- The viola reads the **alto clef**, and the cello, bassoon, and trombone read the **tenor clef** for high passages:
  an optional unit.
- Euphonium and baritone parts in British-style brass bands are written in the treble clef.

**Keys by kind of music**, for the Learn pages' examples and for which ladder the menu suggests first:

| Tends to use | Who |
|---|---|
| Sharp keys (G, D, A, E) | String instruments (their open strings are G, D, A, E, and C) |
| Sharp keys (E, A, D, G) | Guitar, bass guitar, ukulele, mandolin; folk, rock, country, and bluegrass |
| Flat keys (F, B♭, E♭, A♭) | Concert and brass bands, jazz, and most wind and brass music (many of the instruments are pitched in B♭ or E♭); gospel music often too |
| Both | Piano, choirs, and orchestras. Singing music chooses keys to suit the voices, so singers meet both |

**Transposing instruments:** a trumpet or clarinet in B♭ sounds B♭ when it reads C, and an alto saxophone in E♭ sounds
E♭. FLAME teaches reading written notes, so the lessons don't change. A Learn page in the keys units explains it, and
later an option could play the note the instrument actually sounds.

### In Kolibri, on the website, and offline

- **In Kolibri**, each lesson is a resource of its own: it can't open another lesson or see another lesson's results.
  The paths are the channel's folders ("Start here: rhythm", "The staff and the keyboard", "Treble clef", "Bass clef",
  "Both clefs", "Playing", "Keys", "Sharp keys", "Flat keys", and the optional units), and coaches can make
  lesson plans from them. A lesson's result screen names the next lesson in its path ("Next: D and E"), with
  no button. The channel's description says which path suits which instrument or voice.
- The shared lesson **"Which path is yours?"** (a Learn page in The staff and the keyboard) lists instruments and voices
  and the folder each should take next.
- **The website's menu** has a card for each unit (`group` in each package's `config.menu`, in edugame.json), each
  numbered from 1 (`"numbers": "card"` in `pages.menu`). A review (`"review": true`) has a ★, isn't counted in "x of
  y done", and always takes a whole row of its own, below its unit's lessons: after an odd number of lessons, the
  space beside the last one stays empty. These are the kit's menu settings (0.5.2), and `menu/` is the kit's own.
- **On the website and in the offline all-lessons copy** (the kit's menu, as LIT has), the menu starts with **"What do
  you play or sing?"**: instruments, voices, "Piano", "Drums and percussion", and "Not sure yet" (treble). The answer
  highlights a path and suggests which key ladder to take first (sharps for strings and guitar, flats for band
  instruments, either for piano and voices). It's only a suggestion: every lesson stays open, and the answer can be
  changed. Results show a **Next lesson** button there.
- Review lessons stand alone, since in Kolibri they can't know what a learner got wrong in earlier lessons.

## Lessons

Ids are the scoreboards' names: never change one after a release. (0.1.x's lessons `staff`, `landmarks`, and `beat`
were removed in 0.2.0, before any release; `staff-1`, `staff-2`, and `rhythm-1` take their place.) Each lesson's
data is in `js/lessons.js`.

### Rhythm (everyone, first) — built in 0.2.0

On a one-line percussion staff (ABC `clef=perc stafflines=1`). Rhythms are tapped: Space, the big Tap button, or
any letter key of the piano rows. From `rhythm-3` on, notes of two beats or more must be held into their last beat
(less 150 ms of leeway: a half note past its first beat, a whole note past its third), since learners let go early
to be ready for the next note. Each rhythm is two bars, made at random from what the lesson has taught (`js/rhythm.js`): halves and
longer start on a strong beat, and every rhythm has at least one of the lesson's new note or rest. A tapped note sounds
while it's held.

- **Learn:** two or three pages, each with an example to **Listen** to (a bar of clicks to count in, then the
  rhythm, with each note lit as it plays and the count shown).
- **Try:** one question and one rhythm (rhythm 1: two rhythms). A wrong answer gets a hint and another go; a
  rhythm can be listened to first and tried again as often as wanted.
- **Check:** two questions and three rhythms (rhythm 1: four rhythms at different tempos; the review: four
  questions and six rhythms, with no Learn or Try). A question is a point, and a rhythm is the share of its notes
  tapped right (an extra tap takes a note away). The count shows while playing until the learner knows the lesson.
- **Questions:** "How many beats does the note (or rest) marked ▼ last?" (an ABC annotation marks it), and "How
  many beats does this bar add up to?" (a bar one beat short, right, or one beat over).

| Id | Lesson | Learn |
|---|---|---|
| `rhythm-1` | Keep the beat | The beat is a steady pulse; tap along with the metronome, after a count-in that measures the device's delay |
| `rhythm-2` | Quarter notes and bars | One beat each, four to a bar of 4/4, counted "1 2 3 4" |
| `rhythm-3` | Half notes | Two beats: press and hold |
| `rhythm-4` | Whole notes | Four beats |
| `rhythm-5` | Rests | Count the beat, but don't play |
| `rhythm-6` | Eighth notes | Two to a beat, counted "1 and 2 and" |
| `rhythm-7` | 3/4 and dotted half notes | Three beats to a bar; a dot adds half again |
| `rhythm-8` | Dotted quarter notes and ties | A tie joins two notes into one longer one |
| `rhythm-r` | Review: rhythm | |

### The staff and the keyboard (everyone) — built in 0.3.0

No clef yet, so no note names on the staff. A staff sits above a piano of C4 to F5, fixed (no octave buttons, and
no note names shown on it). A staff with no clef draws its notes where the treble clef would, so a key played lines
up with the staff: the bottom line sounds E4, and middle C is the ledger line below. Black keys don't show on the
staff yet (sharps and flats are taught on the keyboard here; on the staff, with a clef, in the Keys unit). Questions
come from `js/staffq.js`.

- **Learn:** pages with a staff, a piano, or both. **Show me** plays the staff's notes in turn, each lit on the staff
  and on the piano, or lights groups of keys. Some pages let the learner play: each white key played shows on the
  staff.
- **Try:** three questions; a wrong answer gets a hint and another go. **Check:** six questions (the review: ten,
  with no Learn or Try). Answers are buttons, or keys played on the piano (the screen's, or the computer keyboard).
  On a wrong key in the check, the right key is marked ✓.

| Id | Lesson | Learn | Questions |
|---|---|---|---|
| `staff-1` | Lines and spaces | Five lines and four spaces, counted from the bottom; a note sits on a line or in a space; play and see | Line or space? Which line, or which space? |
| `staff-2` | Up and down | Higher on the staff sounds higher, and is further right on the piano | Higher or lower? Play two notes going the same way as these |
| `staff-3` | Steps and skips | Line to the next space is a step, line to line a skip; on the piano, the next white key, or jumping one | Step or skip? The first note is lit: play the second |
| `staff-4` | Black keys in twos and threes | The repeating pattern, which is how you find your place | Tap a black key in a group of two (or three); is the lit key in a group of two or three? |
| `staff-5` | C, D, and E | The white keys' names; C just left of two black keys; middle C; D between them, E just right | Play a C (any octave); name the lit key; play middle C |
| `staff-6` | F, G, A, and B | F just left of three black keys, G and A between, B just right; C to C | Play an F (and so on); name the lit key (asking about F, G, A, and B twice as often) |
| `staff-7` | Half steps and whole steps | A half step is the very next key, black or white; a whole step has a key between. **E–F and B–C have no black key between them, so they're half steps**, though the staff draws every step the same | Half or whole step? Play a half (or whole) step up (or down) from the lit key |
| `staff-8` | Sharps, flats, and naturals | ♯ raises a note a half step (the next key to the right), ♭ lowers it (the next key to the left), so each black key has two names: F♯ is G♭. ♮ is the plain note, the white key; a note with no sign is natural too. On the keyboard only: a staff with no clef can't name its notes. Then: **which path is yours?** | Play F♯ (or B♭, or F♮: a natural now and then), in any octave; which of three names is the lit black key's (all sharps, or all flats)? |
| `staff-r` | Review: the staff and the keyboard | | All of these, twelve questions |

The note names took two lessons, not one (C, D, and E, then F, G, A, and B), for beginners' sake.

### Treble clef and bass clef (parallel; treble is the default) — built in 0.4.0

Each lesson reads notes on the staff and plays them on the piano at once. From the first lesson, playing a note asks
for the right octave. Lessons work as in the staff and keyboard unit (Learn with Show me and "Try it" pages, three
questions to practise, six in the check, ten in a review), with a clef on the staff and notes named ("G4").

- **Questions** (`js/staffq.js`): play the note shown (its own key, in its own octave); name it (the seven name
  buttons); which of three notes is the one named; a half step or a whole step between two notes taught. Each
  lesson asks most about its new notes (`asks`), and pairs and review questions come from every note taught.
- **The piano** shows each lesson's range: treble C4 to F5, then A3 to C6 for ledger lines and the review; bass C3
  to F4, then E2 to E4 from the bottom of the staff on. The letter keys play 18 keys from a C (C4 treble, C3 bass);
  where the piano shows more, **Z and X** (or the Lower and Higher buttons) move them an octave, and the piano says
  which keys they play.
- **The C major scale** lessons label each step 1 (whole) or ½ (half). The English pages give the mnemonics for the
  lines and spaces ("Every Good Boy Does Fine", "FACE", "Good Boys Do Fine Always", "All Cows Eat Grass"); the French
  pages list the names instead.
- The two paths match lesson for lesson (a test checks they ask the same kinds of question and have as many Learn
  pages).

| Treble id | Treble lesson | Bass id | Bass lesson | Learn (both) |
|---|---|---|---|---|
| `treble-1` | The treble clef, G, and middle C | `bass-1` | The bass clef, F, and middle C | The clef marks one line: treble curls round G above middle C; bass's two dots sit either side of F below middle C. Then middle C on its own short line: two notes, so the very first questions have something to tell apart |
| `treble-2` | D and E | `bass-2` | B and A | Step away from middle C. Treble steps up, two whole steps. Bass steps down, and B is only a **half step** below C: the staff looks the same, the piano shows the difference |
| `treble-3` | F and A | `bass-3` | G and E | Treble: E to F is a **half step**, the first on the way up; then A, a skip past G (the clef's line, known from lesson 1). Bass: G a whole step below A; then E, a skip past F (the clef's line), and F to E is the **half step** on the way down |
| `treble-4` | B and C | `bass-4` | D and C | An octave: middle C to the C above it (treble, passing the half step B–C), or middle C to the C below it (bass) |
| `treble-5` | The C major scale | `bass-5` | The C major scale | You've just read and played C to C. Its pattern is whole, whole, half, whole, whole, whole, half, which is what makes it sound major. All white keys, so no sharps or flats |
| `treble-6` | The top of the staff | `bass-6` | The bottom of the staff | The rest of the staff: D, E, F (treble), or B, A, G (bass) |
| `treble-7` | Ledger lines | `bass-7` | Ledger lines | Notes above and below the staff |
| `treble-r` | Review: the treble clef | `bass-r` | Review: the bass clef | |

**Both clefs** (optional, for pianists and some tenors; after both paths): `both-1` The grand staff, where the two
staves meet at middle C; `both-2` Reading across the two staves; `both-r` Review.

### Playing (in the learner's clef) — built in 0.5.0

Each has a treble and a bass version (`play-t1`, `play-b1`, and so on), side by side as the clef paths are, with a
card of its own on the menu ("Playing: treble clef", "Playing: bass clef"; each lesson's short name there, such as
"Play what you see", is `menu.play-1` and so on). Tunes are read from the clef's staff and played on the piano.

- **One hand on five white keys, C to G:** thumb on middle C, right hand (treble), or little finger on the C below
  it, left hand (bass). On a computer, the first five letter keys of the middle row play the same five notes (the
  letters start at C4 in treble and C3 in bass).
- **Tunes are made at random** (`js/tune.js`): rhythms from the lesson's note values (js/rhythm.js), and pitches
  that start on C, E, or G, move by steps and skips (mostly steps, now and then the same note again), use at least
  three notes, and end on C.
- **Read** (lesson 1, untimed): the next note to play is lit on the staff, and the game waits for its key. A wrong
  key is marked; the right key lights in Try (and in Check with help on). A note right the first time counts.
- **In time** (lessons 2 to 4): **Start** plays a bar of clicks to count in, then the metronome, as for rhythms
  (72 a minute). The keys played are judged at the end (`js/tune.js`'s `judge`): each note needs its own key on
  time (the rhythm lessons' window), and long notes held into their last beat. A key on time but wrong is "on the
  wrong key"; keys no note took are extra, and each takes a note away. While a tune plays, a key sounds as long as
  it's held. **Listen** (Learn, and Try) plays the tune, each key lit as its note sounds.
- **Try:** one tune (Try this again, as for rhythms). **Check:** three tunes (A whole tune: two; the review: four,
  one of each lesson's kind, the last four bars long). A tune scores the share of its notes played right.

| Treble id | Bass id | Lesson | Tunes |
|---|---|---|---|
| `play-t1` | `play-b1` | Play what you see | Two bars of quarter notes, untimed. Learn: the hand's five keys (Show me), and a tune shown note by note |
| `play-t2` | `play-b2` | Play in time | Two bars of quarter notes, with the metronome. Learn: Listen; look ahead |
| `play-t3` | `play-b3` | Longer notes | Two bars with half notes or whole notes, held |
| `play-t4` | `play-b4` | A whole tune | Eight bars, two to a line (so the notes stay big on a phone), mostly notes with quarter and half rests now and then |
| `play-tr` | `play-br` | Review: playing | Four tunes, one of each kind |

### Keys (everyone)

Sharps, flats, and naturals are taught on the keyboard in `staff-8`. This unit puts them on the staff and moves on to
keys.

| Id | Lesson | Learn |
|---|---|---|
| `keys-1` | Sharps and flats on the staff | The sign goes before the note, on its line or space; it lasts to the end of the bar; ♮ cancels it |
| `keys-2` | Key signatures and the circle of fifths | A key signature puts sharps or flats on every bar. The **circle of fifths** shows every major key: clockwise, each key starts a fifth higher and adds one sharp; counter-clockwise, a fifth lower and one more flat. Transposing instruments, and which music uses which keys |

**The circle of fifths** is drawn on every key lesson's Learn page, with the new key lit up and the keys already
learned marked, so each key has a place to hang on. It's a reference to look at, not something to memorize.

### Sharp keys and flat keys (everyone, either order)

The menu suggests which ladder comes first; each ladder stays together. Every key is taught as the major-scale pattern
(whole, whole, half, whole, whole, whole, half) starting on a new note, which is why it needs one more sharp or flat.
Each Learn page names who plays in that key a lot ("Violinists and guitarists often play in D major", "Band music is
often in B♭").

| Sharp id | Sharp key | Flat id | Flat key |
|---|---|---|---|
| `sharps-1` | G major (F♯) | `flats-1` | F major (B♭) |
| `sharps-2` | D major (F♯, C♯) | `flats-2` | B♭ major (B♭, E♭) |
| `sharps-3` | A major (3 sharps) | `flats-3` | E♭ major (3 flats) |
| `sharps-4` | E major (4 sharps) | `flats-4` | A♭ major (4 flats) |
| `sharps-r` | Review: sharp keys | `flats-r` | Review: flat keys |

Each ladder also teaches its shortcut: in a sharp key, the key is a half step above the last sharp; in a flat key, the
key is the next-to-last flat (F major, with one flat, is the one to remember). Keys with 5 to 7 sharps or flats, and minor keys (each major key's relative minor), are
for later.

### Optional units

| Unit | For | Lessons |
|---|---|---|
| Choir: four parts | Choir singers | The hymn layout (soprano and alto on the treble staff, tenor and bass on the bass staff); finding your own part (stems up or down); following it while the other parts are there |
| Alto and tenor clefs | Viola, cello, bassoon, and trombone | Each clef marks middle C on a different line |
| Tonic sol-fa | Choirs that read sol-fa (many in West Africa) | Do is the first note of the key, wherever the key signature puts it |
| Drum kit | Drummers | Each line and space is a drum or cymbal; notes with an x for cymbals |

## How it's tested

- `node tests/unit.js`: `js/music.js` (MIDI numbers, ABC for each octave, staff places on both clefs, the keyboard
  layout, the count-in delay) and `js/rhythm.js` with `js/lessons.js` (lengths, ABC with beams, ties, and a marked
  note; tied notes as one tap; judging on time, held long enough, and extra taps; every lesson's rhythms, made 40
  times each, add up to whole bars, start long notes on strong beats, and have what the lesson teaches), and
  `js/tune.js` (every Playing lesson's tunes, made 40 times each, stay in the hand, start on C, E, or G, end on C,
  and move by steps and skips; ABC with a clef and rests; judging keys in time).
- `python -m tests.e2e_browser` (`--only` runs some parts): each lesson served as its own package, as learners get
  it. Both languages open and fit a phone; every word reads 4.5:1 in both themes. Rhythm 1 the whole way (Learn
  with Listen, a missed exercise and Try this again, Try, Check at 100%), and the checks of rhythm 3, 5, 6, 7, 8, and
  the review at 100% (by key presses sent when each note is due). A long note held with a key while the mouse rests
  on the Tap button's edge. A check done badly scores 0%. French Learn pages. Every Playing lesson's check at 100%
  (tunes read by tapping each key, tunes in time by each note's own computer key when it's due), and a tune read
  with a wrong key, and one in time with a wrong key and a long note let go too soon.
- `tests/kolibri_play.py`: the steps the kit's real-Kolibri and games page tests play (the first lesson's check).

## Accessibility

Lessons can be played with the keyboard alone (1-7 or a note name's letter choose an answer, the arrows move
between buttons, Space taps), and the ⌨ button lists the keys. Screen readers: each question is read out
(`EduGame.prompt`, or the keyboard moving to it) and is the description of the answer buttons and the piano, so
their "where am I" key (NVDA+Tab) reads it again; feedback is said once with `EduGame.say`. The piano is
`role="application"` while it plays, so screen readers in browse mode let its letters through. The kit's Okabe-Ito colours mark right and wrong, always with a word or a mark too.
Reading notation is a visual skill: the staff is drawn as a picture whose description never gives the answer away,
so this game can't teach it to someone who can't see the staff.

## Licences

- FLAME: see `LICENSE` and `edugame.json`.
- abcjs: MIT, © Paul Rosen and Gregory Dyke (`vendor/abcjs/LICENSE.txt`).
