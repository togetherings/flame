# Changelog

## 0.5.0

- **Playing**, two paths side by side (treble clef and bass clef), in English and French, each a card of its own on
  the menu. Tunes are read from the staff and played on the piano with one hand on C to G (on a computer, the first
  five letter keys of the middle row):
  1. **Play what you see:** one note at a time, untimed; the game waits for each right key.
  2. **Play in time:** each note on its beat, with the metronome.
  3. **Longer notes:** half notes and whole notes, held.
  4. **A whole tune:** eight bars, two to a line, with rests.
  5. **Review.**
  Tunes are made at random: they start on C, E, or G, move by steps and skips, and end on C. A tune in time is
  judged note by note: the right key, on time, held long enough; a key on time but wrong is said as such.
- **The piano holds a note as long as its key is held** while a tune plays, and tells the game when each key is let
  go, so long notes can be judged.
- The treble and bass clef reviews now name the Playing lessons as next.
- Edugame Kit 0.6.2: the menu shows each Playing lesson's short name ("Play what you see"), since its card already
  says which clef.
- **Sharps, flats, and naturals** (`staff-8`), the last lesson of the staff and the keyboard: ♯ raises a note a half
  step, ♭ lowers it, so each black key has two names (F♯ is G♭), and ♮ is the plain note. Questions: play F♯, B♭, or
  F♮ (and so on, in any octave), and choose a lit black key's name. "Which path is yours?" moves to the end of it,
  and the review asks about it too (twelve questions).
- **Clef lessons 1 to 4 bring two new notes each,** and never a note again as if it were new: the treble clef, G, and
  middle C; D and E; F and A; B and C. In bass: the bass clef, F, and middle C; B and A; G and E; D and C. So the
  very first questions have something to tell apart.
- **The piano stays put from question to question** in a clef lesson: every staff has room for the lesson's highest
  and lowest notes (ledger lines or not), every question's staff is drawn the same size, and the answer buttons sit
  below the piano.
- **Show me plays the notes of a step one after another**, never together: a half step, or a sharp and its white
  key, sounds as two notes, each key lit as it sounds.
- The plan: the unit after Playing is now **Keys** (sharps and flats on the staff, then key signatures and the
  circle of fifths), since sharps, flats, and naturals come earlier.

## 0.4.0

- **The treble clef and the bass clef**, two paths side by side (DESIGN.md), in English and French: the clef and its
  line (G or F); middle C and the two notes next to it; on to five notes in a row; an octave, C to C; the C major
  scale and its whole and half steps; the rest of the staff; ledger lines; a review each. Questions: play the note
  shown, name it, find the note named among three, and a half or a whole step between two notes.
- **The piano shows each lesson's range**, up to A3 to C6 (treble) and E2 to E4 (bass). The letter keys play 18
  keys; Z and X (or Lower and Higher) move them an octave where the piano shows more, and it says which they play.
- **The website's menu has a card for each unit**, each numbered from 1. Reviews have a ★ and always take a whole
  row of their own, below their unit's lessons. "Next" is the lesson after the last one done, a review too, and the
  number keys 1-9 open the lessons in the card you're in. These are EduGame Kit 0.5.2's menu settings (`"numbers":
  "card"`, `"review": true`), and `menu/menu.js` is the kit's again.
- **No computer letters on the piano's keys until the learner uses the keyboard:** a beginner could take the A on the
  key that plays C for its name. Any key pressed (Tab, an arrow, a letter) shows them from then on (kept on the
  device), and Options can show them always or never. Until then, a line under the piano says a computer's letter
  keys play it too (not on phones and tablets). Learn pages also show the names of the notes taught so far on their
  keys, never in questions, which ask for them (not to screen readers either).
- **Note names by their letter:** a question answered with a note's name takes the key with that letter (C for C),
  in a language that names notes with letters, like English; French (do ré mi) keeps 1-7. Meanwhile the piano
  doesn't play from the computer keyboard. Questions answered on the piano are still played on it, since they
  teach where each note is.
- **Screen readers:** each question is read out (`EduGame.prompt`) and describes the answer buttons and the piano,
  so their "where am I" key reads it again; feedback is read once, not twice; the piano is an application while it
  plays, so its letters reach it in their browse mode too.
- **Fixed:** after the list of keys (⌨, ? or /) had been opened once, the computer keyboard stopped playing the
  piano: its closed panel was taken for an open dialog. The piano asks `EduGame.panelOpen` where the kit has it
  (0.6.1), and otherwise looks for a dialog that shows.
- Edugame Kit 0.6.0 (Edugame Hub is Kolibri Games' new name).

## 0.3.0

- **The staff and the keyboard**, the second unit (DESIGN.md), in English and French: lines and spaces; up and down;
  steps and skips; black keys in twos and threes; C, D, and E (and middle C); F, G, A, and B; half steps and whole
  steps (and which path to take next: treble or bass clef); a review. A staff above a piano: **Show me** plays the
  staff's notes on both, keys played show on the staff, and questions are answered with buttons or on the piano (the
  screen's, or the computer keyboard).
- **Fewer questions in the rhythm lessons:** Practise is one question and one rhythm (lesson 1: two rhythms), and
  the check two questions and three rhythms (lesson 1: four rhythms). The review's check is unchanged.
- **More leeway letting go of long notes:** a long note counts once it's held into its last beat (a half note past
  its first beat, a whole note past its third), less 150 ms, since learners let go early to be ready for the next note.
- **Fixed:** the rhythm review could ask how long a rest lasts in a bar with no rests. A question's bar now always
  comes from a rhythm that has what it asks about.

## 0.2.0

- **The rhythm unit**, the first of the new plan (DESIGN.md): nine lessons (keep the beat; quarter notes and bars;
  half, whole, and eighth notes; rests; 3/4 and dotted half notes; dotted quarter notes and ties; a review), in
  English and French.
- **Each lesson is its own package**: its own zip, Kolibri resource, and scoreboard. On the website, the kit's menu
  lists them, and a lesson's result has a Next lesson button; in Kolibri, the result names the next lesson.
- **Learn, then Try, then Check**, like LIT: short pages with examples to listen to, practice with hints that
  doesn't count, then a check (80% passes).
- Rhythms are made at random from what each lesson taught and drawn on a one-line staff; long notes must be held;
  the count shows as they play; each tapped note sounds while it's held.
- 0.1.x's lessons (The staff, Landmark notes, Keep the beat) are gone: the staff lessons come next, in the new plan.
- **EduGame Kit 0.5.1:** the header's buttons are symbols (⌨ keys, ⓘ About, ⚙ Options), with a new **About** panel
  (what FLAME is, and abcjs in its credits, in English and French) and a **text size** choice in Options; FLAME's
  text grows with it. The website's download section is "Download FLAME" (FLAME's "Get FLAME" is gone), and the
  website's menu is the kit's newest: text at the top of each button, its number or tick in the middle, and
  darker edges.
- **Colours that are easier to see:** "Right" and "wrong" in darker green and orange in the light theme (lighter in
  the dark theme), the note playing now in a darker orange on the staff, and the note asked about in a lighter blue
  in the dark theme.
- **The licence is MIT**, as in LICENSE (edugame.json said CC BY 4.0), and each zip has the LICENSE file.
- The README links to "Play it" and "Download FLAME".

## 0.1.1

- The dark theme shows every word again: outlined buttons (Lessons, Options, Lower, and Higher) and the lesson
  names had dark text on the dark page.
- Balanced questions: in The staff, as many lines as spaces and as many "higher" as "lower"; in Landmark notes,
  each landmark 2 or 3 times in 10, never the same one twice in a row.

## 0.1.0

- The first version: a Scored Game with three lessons, The staff, Landmark notes, and Keep the beat, in English
  and French.
- A piano on the screen, and the computer keyboard played like a piano (Ableton Live's layout, by key position).
- Music drawn from ABC notation with abcjs; sound and metronome made with Web Audio.
