# Notes for working on this repository

- FLAME is a **Scored Game** made with Edugame Kit (github.com/togetherings/edugame-kit). **Each lesson is a package**
  (its own zip, Kolibri resource and scoreboard; `edugame.json` "packages", config `{"lesson": id}`): ids like
  `rhythm-3` are the scoreboards' names, so never change one after a release. A score in %, 80% passes. A lesson
  can't open another in Kolibri: the result names the next one; on the website, `EduGame.site().next` is a button.
  Read the kit's docs/MAKING_GAMES.md, docs/HELPER.md (saving) and docs/SCORING.md (scores) before changing saving
  or scoring. **DESIGN.md** has the plan for the lessons, the standards used, and the keyboard layout: keep it up to
  date.
- **No formats of our own** when a standard exists (owner's rule): music is ABC notation (drawn by abcjs in
  `vendor/abcjs/`), written pitch is step/alter/octave in scientific pitch notation, played pitch is a MIDI note
  number, computer keys are KeyboardEvent `code` values.
- `js/lessons.js` has the lessons (Learn pages, what rhythms and questions they use); `js/rhythm.js` makes, writes
  (ABC) and judges rhythms; `js/staffq.js` makes the staff and keyboard lessons' questions; `js/tune.js` makes, writes
  (ABC with a clef) and judges the Playing lessons' tunes; `js/music.js` the music basics; all five run in Node
  (`tests/unit.js`). `js/sound.js` is sound and timing, `js/piano.js` the piano (keys
  carry data-midi; lit keys get a mark as well as a colour; the computer's letters show on them only once the
  learner has pressed a key on the computer keyboard, or as Options say; note names only on Learn pages), `game.js` Learn, Try and Check for both kinds of
  lesson ("notes" lessons, with or without a clef, and rhythm ones). `menu.html` and `menu/` are the website's menu
  (the kit's starter, never in a zip, unchanged: update it by copying the kit's). Each unit is a card
  (`config.menu.group`), numbered from 1 (`"numbers": "card"` in `pages.menu`); a review has `"review": true` (the
  whole row, a ★, not counted).
- A new lesson needs: its data in `js/lessons.js`, its package in `edugame.json` (with `config.menu.group`, its
  unit's card), its board name in `scoring.boards.names`, and its words in every `lang/*.json`.
- The browser test answers questions from `#music`'s `data-answer` (a button) or `data-play` (keys to play): keep
  them when changing questions.
- Focus moves only just after the learner tapped or pressed a key (`focus()` in game.js,
  `navigator.userActivation.isActive`): Kolibri's frame refuses it otherwise, and the browser test fails on the error. A press ends only the way it started (key or pointer).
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
  `edugame check .`, `node tests/unit.js` and `python -m tests.e2e_browser` (about 10 minutes: it plays rhythms in
  real time; `--only lessons` and so on runs a part). GitHub also plays it in a real Kolibri
  and on the Edugame Hub games page.
- Changes reach `main` through pull requests only; the owner merges and publishes releases (tag `vX.Y.Z`).
