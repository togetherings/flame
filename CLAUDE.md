# Notes for working on this repository

- FLAME is a **Scored Game** made with EduGame Kit (github.com/togetherings/edugame-kit): one scoreboard per lesson
  (board ids `staff`, `landmarks`, `beat`: never change one once learners have played), a score in %, 80% passes.
  Read the kit's docs/MAKING_GAMES.md, docs/HELPER.md (saving) and docs/SCORING.md (scores) before changing saving
  or scoring. **DESIGN.md** has the plan for the lessons, the standards used, and the keyboard layout: keep it up to
  date.
- **No formats of our own** when a standard exists (owner's rule): music is ABC notation (drawn by abcjs in
  `vendor/abcjs/`), written pitch is step/alter/octave in scientific pitch notation, played pitch is a MIDI note
  number, computer keys are KeyboardEvent `code` values.
- `js/music.js` has the music basics with no page (Node tests in `tests/unit.js`); `js/sound.js` sound and timing;
  `js/piano.js` the piano; `game.js` the lessons.
- The game's files are at the top of the repository; `exclude` in `edugame.json` keeps the README, tests and other
  repository files out of the zip.
- Plain JavaScript that runs on old phones: no build step, no libraries loaded from other servers.
- Games run in sandboxed frames (Kolibri): no forms that submit, `alert()`, pop-ups or downloads, and no
  `focus()` without a tap. Save as the learner plays: a save made as they leave may never arrive.
- 0 is a value: never test a time, index, level or score for truth (`if (!value)`).
- Every word players see is in `lang/*.json`, in every language (English and French; no other language without the
  owner's permission). Sentence case for everything (titles, buttons, labels too), plain words, active voice, and the
  Oxford comma in English lists. Note names: letters in English, do ré mi in French.
- Every update: bump `version` in `edugame.json`, add a CHANGELOG section (a plain `## X.Y.Z` heading), and run
  `edugame check .`, `node tests/unit.js` and `python -m tests.e2e_browser`. GitHub also plays it in a real Kolibri
  and on the Kolibri Games games page.
- Changes reach `main` through pull requests only; the owner merges and publishes releases (tag `vX.Y.Z`).
