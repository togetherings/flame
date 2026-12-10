/* The piano: keys on the screen, and the computer keyboard played like one (js/music.js has the layout).

   FlamePiano.create(element, {onNote: function (midi) {}}) -> piano
   piano.show(base, {low, high, fixed}) shows the keys from `low` to `high` (MIDI notes on white keys; base to
   base + 17 if not given). The computer keyboard plays 18 of them, from `base` (a C), the letters on those keys
   showing which: lang/*.json has each language's letters ("piano.white", "piano.black"), since the letters printed
   on keyboards differ. When the keys shown are more than the letters can play, Z and X (or the two buttons) move the
   letters an octave, within the keys shown; with `fixed`, they never move, and no note names show (lessons that
   haven't taught them yet).
   While shown, a tap on a key or a press of a computer key calls onNote with the MIDI note and plays it.
   Each key has data-midi. light(midis, cls) marks keys: "lit" (●), "good" (✓), each a mark as well as a colour. */
(function (root) {
  "use strict";
  var M = root.FlameMusic, t = root.EduGame.t;
  var WHITE_CODES = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote"];
  var BLACK_CODES = ["KeyW", "KeyE", "KeyT", "KeyY", "KeyU", "KeyO", "KeyP"];

  function isWhite(m) { return [0, 2, 4, 5, 7, 9, 11].indexOf(M.pitchClass(m)) >= 0; }

  function create(el, opts) {
    var piano = { active: false, base: 60, low: 60, high: 77, fixed: false }, keys = {};

    el.classList.add("piano");
    el.textContent = "";
    var top = document.createElement("div");
    top.className = "piano-top";
    var down = button("piano-down", "piano.lower"), up = button("piano-up", "piano.higher");
    var range = document.createElement("span");
    range.className = "piano-range";
    top.appendChild(down); top.appendChild(range); top.appendChild(up);
    var board = document.createElement("div");
    board.className = "piano-keys";
    board.setAttribute("role", "group");
    el.appendChild(top);
    el.appendChild(board);

    function button(cls, word) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "quiet small " + cls;
      b.setAttribute("data-t", word);
      b.textContent = t(word);
      return b;
    }

    // The keys from low to high: white keys two columns wide, each black key over the edge between two whites.
    function build() {
      board.textContent = "";
      keys = {};
      var col = 1;
      for (var m = piano.low; m <= piano.high; m++) {
        var k = document.createElement("button");
        k.type = "button";
        k.setAttribute("data-midi", String(m));
        if (isWhite(m)) {
          k.className = "key white";
          k.style.gridColumn = col + " / span 2";
          col += 2;
        } else {
          k.className = "key black";
          k.style.gridColumn = (col - 1) + " / span 2";
        }
        hook(k, m);
        keys[m] = k;
        board.appendChild(k);
      }
      board.style.gridTemplateColumns = "repeat(" + (col - 1) + ", 1fr)";
    }

    function hook(k, m) {
      k.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        press(m);
        setTimeout(function () { release(m); }, 180);
      });
      // A key on the screen chosen with Tab and Enter or Space plays too.
      k.addEventListener("click", function (e) { if (e.detail === 0) { press(m); setTimeout(function () { release(m); }, 180); } });
    }

    /** The letter that plays a note, or "" if the letters don't reach it. */
    function letterFor(m) {
      var white = t("piano.white").split(" "), black = t("piano.black").split(" ");
      var offset = m - piano.base, code = null;
      Object.keys(M.KEYS).forEach(function (c) { if (M.KEYS[c] === offset) code = c; });
      if (code === null) return "";
      var w = WHITE_CODES.indexOf(code), b = BLACK_CODES.indexOf(code);
      return w >= 0 ? (white[w] || "") : (black[b] || "");
    }

    function label() {
      Object.keys(keys).forEach(function (m) {
        m = Number(m);
        var letter = letterFor(m);
        keys[m].textContent = letter;
        keys[m].setAttribute("aria-label", piano.fixed ? (letter || t("piano.key_plain")) :
          t("piano.key", { note: noteName(m), key: letter || "–" }));
      });
      var reaches = piano.high - piano.low > 17;
      top.hidden = piano.fixed || !reaches;
      range.textContent = t("piano.letters", { from: noteName(Math.max(piano.base, piano.low)), to: noteName(Math.min(piano.base + 17, piano.high)) });
      down.disabled = piano.base - 12 + 17 < piano.low;
      up.disabled = piano.base + 12 > piano.high;
    }

    function noteName(midi) {
      var pc = M.pitchClass(midi), octave = Math.floor(midi / 12) - 1;
      var steps = { 0: "C", 2: "D", 4: "E", 5: "F", 7: "G", 9: "A", 11: "B" };
      if (steps[pc] !== undefined) return t("note." + steps[pc]) + octave;
      return t("note." + steps[pc - 1]) + "♯" + octave;
    }

    function press(m) {
      if (!piano.active || !keys[m]) return;
      keys[m].classList.add("down");
      root.FlameSound.note(m);
      if (opts.onNote) opts.onNote(m);
    }
    function release(m) { if (keys[m]) keys[m].classList.remove("down"); }
    function releaseAll() { Object.keys(keys).forEach(function (m) { release(Number(m)); }); }

    // Z and X: the letters an octave lower or higher, as long as they still reach a key shown.
    function shift(by) {
      if (piano.fixed) return;
      var to = piano.base + 12 * by;
      if (to + 17 < piano.low || to > piano.high) return;
      piano.base = to;
      label();
    }
    down.addEventListener("click", function () { shift(-1); });
    up.addEventListener("click", function () { shift(1); });

    var held = {};
    document.addEventListener("keydown", function (e) {
      if (!piano.active || e.ctrlKey || e.altKey || e.metaKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector("[role=dialog]:not([hidden])")) return;
      if (M.OCTAVE_KEYS[e.code]) {
        e.preventDefault();
        if (!e.repeat) shift(M.OCTAVE_KEYS[e.code]);
        return;
      }
      var m = M.keyNote(e.code, piano.base);
      if (m === null) return;
      e.preventDefault();                 // keep ' and / from opening Firefox's Quick Find
      if (e.repeat || held[e.code] !== undefined) return;   // a held key plays once
      held[e.code] = m;
      press(m);
    });
    document.addEventListener("keyup", function (e) {
      if (held[e.code] !== undefined) { release(held[e.code]); delete held[e.code]; }
    });
    root.addEventListener("blur", function () { held = {}; releaseAll(); });   // no key stuck down

    piano.show = function (base, how) {
      how = how || {};
      piano.base = base === undefined ? 60 : base;
      piano.low = how.low === undefined ? piano.base : how.low;
      piano.high = how.high === undefined ? piano.base + 17 : how.high;
      piano.fixed = !!how.fixed;
      piano.active = true;
      el.hidden = false;
      build();
      label();
    };
    piano.hide = function () { piano.active = false; el.hidden = true; releaseAll(); };
    piano.relabel = label;
    piano.noteName = noteName;
    /** Lights keys (MIDI notes) with a class: "lit" (the default), "good" or "bad"; light([]) clears that class. */
    piano.light = function (midis, cls) {
      cls = cls || "lit";
      Object.keys(keys).forEach(function (m) { keys[m].classList.remove(cls); });
      midis.forEach(function (m) { if (keys[m]) keys[m].classList.add(cls); });
    };
    piano.clearAll = function () { ["lit", "good", "bad"].forEach(function (c) { piano.light([], c); }); };
    /** Plays a note as if its key were pressed, without calling onNote (Show me). */
    piano.flash = function (midi, seconds) {
      root.FlameSound.note(midi, seconds || 0.6);
      var k = keys[midi];
      if (!k) return;
      k.classList.add("down");
      setTimeout(function () { k.classList.remove("down"); }, (seconds || 0.6) * 800);
    };
    return piano;
  }

  root.FlamePiano = { create: create };
})(this);
