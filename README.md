# FLAME: Fundamentals of Learning and Applying Musical Elements

**[Play it](https://togetherings.github.io/flame/)** · [Download FLAME](https://github.com/togetherings/flame/releases/latest)

A game for learning to read music: the staff and clefs, note names, and rhythms, and then playing what you read
on a piano, on the screen or on your computer keyboard. It's for anyone learning an instrument, on their own or
with a teacher.

FLAME works in Kolibri (through Kolibri Studio), Moodle and other learning systems, RACHEL, Sugarizer, and Kiwix,
and on its own web page. It's made with [Edugame Kit](https://github.com/togetherings/edugame-kit). English and
French.

## Lessons so far

Each lesson is its own zip: in Kolibri, its own resource. Each teaches one thing, lets you practise it, then checks
it; 80% in the check passes. On the website, a menu lists them.

**Rhythm**
1. **Keep the beat:** tap along with a metronome.
2. **Quarter notes and bars:** bars, the 4/4 time signature, and counting.
3. **Half notes:** press and hold for two beats.
4. **Whole notes:** four beats.
5. **Rests:** counted silence.
6. **Eighth notes:** counted 1 and 2 and.
7. **3/4 and dotted half notes.**
8. **Dotted quarter notes and ties.**
9. **Review: rhythm.**

**The staff and the keyboard**
1. **Lines and spaces.**
2. **Up and down:** higher on the staff, further right on the piano.
3. **Steps and skips.**
4. **Black keys in twos and threes.**
5. **C, D, and E,** and middle C.
6. **F, G, A, and B.**
7. **Half steps and whole steps.**
8. **Sharps, flats, and naturals,** and which path to take next.
9. **Review: the staff and the keyboard.**

**Treble clef** (violin, flute, guitar, higher voices, and others) **or bass clef** (cello, trombone, bass guitar, lower
voices, and others): two paths side by side, lesson for lesson. Not sure? Start with the treble clef.
1. **The treble clef, G, and middle C** / **The bass clef, F, and middle C.**
2. **D and E** / **B and A.**
3. **F and G** / **G and F.**
4. **A, B, and C** / **E, D, and C.**
5. **The C major scale.**
6. **The top of the staff** / **The bottom of the staff.**
7. **Ledger lines.**
8. **Review.**

**Playing** (in your clef): tunes read from the staff and played on the piano, one hand on C to G.
1. **Play what you see:** one note at a time; the game waits for each right key.
2. **Play in time:** each note on its beat, with the metronome.
3. **Longer notes:** half notes and whole notes, held.
4. **A whole tune:** eight bars, two to a line, with rests.
5. **Review.**

[DESIGN.md](DESIGN.md) has the plan for the lessons to come (keys), the standards the game uses (ABC notation, MIDI note numbers), and how the computer keyboard plays like a
piano.

## Playing the piano on a computer keyboard

The middle row of letters plays the white keys, starting from middle C, and the row above plays the black keys;
Z and X move an octave (on a French keyboard, the same keys: Q to Ù, Z to P, W and X).

```
 W E   T Y U   O P
A S D F G H J K L ; '
```

## Download FLAME

- **To try a change:** the **Actions** tab, the latest **Build** run, then **game-zips** at the bottom.
- **To use it:** download the bundle from the latest release: a zip of every lesson's zip, in one language or all.
  To put a lesson in Kolibri, upload its zip to a channel in Kolibri Studio as an HTML5 app, in the order of the
  lessons above.

## Working on it

Install the kit (`pip install git+https://github.com/togetherings/edugame-kit.git`), then:

```bash
edugame preview .               # play it as you change it
edugame check .                 # problems, and missing words
node tests/unit.js              # the music basics
python -m tests.e2e_browser     # plays every lesson in Chromium (pip install playwright)
```

GitHub runs these on every pull request, and also plays the game in a real Kolibri and on the Edugame Hub games
page. [CLAUDE.md](CLAUDE.md) has the rules the code follows.

## Licences

FLAME's code and content are under the MIT licence ([LICENSE](LICENSE)). It includes
[abcjs](https://github.com/paulrosen/abcjs) (MIT) to draw music.
