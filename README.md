# FLAME: Fundamentals of Learning and Applying Musical Elements

**Play it: https://togetherings.github.io/flame/** (once GitHub Pages is turned on)

A game for learning to read music: the staff and clefs, note names, and rhythms, and then playing what you read
on a piano, on the screen or on your computer keyboard. It's for anyone learning an instrument, on their own or
with a teacher.

FLAME works in Kolibri (through Kolibri Studio), Moodle and other learning systems, RACHEL, Sugarizer, and Kiwix,
and on its own web page. It's made with [EduGame Kit](https://github.com/togetherings/edugame-kit). English and
French.

## Lessons so far

1. **The staff:** lines and spaces, and higher or lower.
2. **Landmark notes:** treble G, middle C, and bass F, named or played on the piano.
3. **Keep the beat:** tap along with a metronome.

Each lesson keeps your best round, and 80% passes it. [DESIGN.md](DESIGN.md) has the plan for the lessons to come,
the standards the game uses (ABC notation, MIDI note numbers), and how the computer keyboard plays like a piano.

## Playing the piano on a computer keyboard

The middle row of letters plays the white keys, starting from middle C, and the row above plays the black keys;
Z and X move an octave (on a French keyboard, the same keys: Q to Ù, Z to P, W and X).

```
 W E   T Y U   O P
A S D F G H J K L ; '
```

## Get the zips

- **To try a change:** the **Actions** tab, the latest **Build** run, then **game-zips** at the bottom.
- **To use it:** download the zips from the latest release. To put the game in Kolibri, upload the zip to a channel
  in Kolibri Studio as an HTML5 app.

## Working on it

Install the kit (`pip install git+https://github.com/togetherings/edugame-kit.git`), then:

```bash
edugame preview .               # play it as you change it
edugame check .                 # problems, and missing words
node tests/unit.js              # the music basics
python -m tests.e2e_browser     # plays every lesson in Chromium (pip install playwright)
```

GitHub runs these on every pull request, and also plays the game in a real Kolibri and on the Kolibri Games games
page. [CLAUDE.md](CLAUDE.md) has the rules the code follows.

## Licences

FLAME's code and content are under the licence in [LICENSE](LICENSE). It includes
[abcjs](https://github.com/paulrosen/abcjs) (MIT) to draw music.
