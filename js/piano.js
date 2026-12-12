/* The piano: keys on the screen, and the computer keyboard played like one (js/music.js has the layout).

   FlamePiano.create(element, {onNote: function (midi) {}, letters: function () -> show the letters?,
                                hint: function () -> say the keyboard plays it, while the letters are hidden?}) -> piano
   piano.show(base, {low, high, fixed, names}) shows the keys from `low` to `high` (MIDI notes on white keys; base to
   base + 17 if not given). The computer keyboard plays 18 of them, from `base` (a C): lang/*.json has each
   language's letters ("piano.white", "piano.black"), since the letters printed on keyboards differ. The keys show
   those letters only when opts.letters() says so (game.js: once the learner plays with the computer keyboard, or
   always, as Options say), so a beginner doesn't take the letter on a key for its note's name; meanwhile a line
   under the keys says a computer's letter keys play it (not on phones and tablets). When the keys shown
   are more than the letters can play, Z and X (or the two buttons, shown with the letters) move the letters an
   octave, within the keys shown; with `fixed`, they never move. names: the note names ("C", "D") to write on their
   white keys (Learn pages, for the names taught so far); otherwise no key gives its note's name, not even to screen
   readers, since questions ask for it.
   piano.keys(false): the computer keyboard doesn't play (a question answered by name: its letters choose the
   name); piano.keys(true) again after. While it plays, the keys are an application to screen readers
   (role="application"), so letters reach it in their browse mode too.
   While shown, a tap on a key or a press of a computer key calls onNote(midi, time) and plays it; letting go
   calls onRelease(midi, time) (time: the event's timeStamp, on performance.now()'s clock). With opts.hold()
   true (a tune played in time), a key sounds for as long as it's held; otherwise each press is a short note.
   Each key has data-midi. light(midis, cls) marks keys: "lit" (●), "good" (✓), each a mark as well as a colour. */
(function (root) {
  "use strict";
  var M = root.FlameMusic, t = root.EduGame.t;
  var WHITE_CODES = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote"];
  var BLACK_CODES = ["KeyW", "KeyE", "KeyT", "KeyY", "KeyU", "KeyO", "KeyP"];

  function isWhite(m) { return [0, 2, 4, 5, 7, 9, 11].indexOf(M.pitchClass(m)) >= 0; }

  function create(el, opts) {
    var piano = { active: false, base: 60, low: 60, high: 77, fixed: false, names: [], keysOn: true }, keys = {};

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
    board.setAttribute("aria-label", t("piano.label"));
    board.tabIndex = -1;                  // the keyboard can be moved to it (Start, in a tune played in time)
    var hint = document.createElement("p");
    hint.className = "piano-hint";
    el.appendChild(top);
    el.appendChild(board);
    el.appendChild(hint);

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
      Object.keys(sounding).forEach(function (m) { sounding[m](); });
      sounding = {};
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

    // A key on the screen sounds from the finger (or mouse) going down until it lifts or slides off.
    function hook(k, m) {
      k.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        press(m, e.timeStamp);
      });
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
        k.addEventListener(ev, function (e) { release(m, e.timeStamp); });
      });
      // A key on the screen chosen with Tab and Enter or Space plays too.
      k.addEventListener("click", function (e) { if (e.detail === 0) { press(m, e.timeStamp); setTimeout(function () { release(m); }, 180); } });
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

    /** Shows the letters on the keys? Only while they play, and when the game says so. */
    function lettersShown() { return piano.keysOn && !!(opts.letters ? opts.letters() : true); }

    function label() {
      var letters = lettersShown(), steps = { 0: "C", 2: "D", 4: "E", 5: "F", 7: "G", 9: "A", 11: "B" };
      Object.keys(keys).forEach(function (m) {
        m = Number(m);
        var letter = letters ? letterFor(m) : "", step = steps[M.pitchClass(m)];
        var name = step && piano.names.indexOf(step) >= 0 ? t("note." + step) : "";
        keys[m].textContent = "";
        if (name) keys[m].appendChild(span("key-name", name));
        if (letter) keys[m].appendChild(span("key-letter", letter));
        keys[m].setAttribute("aria-label", name && letter ? t("piano.key", { note: name, key: letter })
          : name || (letter ? t("piano.key_letter", { key: letter }) : t("piano.key_plain")));
      });
      board.setAttribute("role", piano.keysOn ? "application" : "group");
      board.setAttribute("aria-label", t("piano.label"));
      var reaches = piano.high - piano.low > 17;
      top.hidden = piano.fixed || !reaches || !letters;
      hint.textContent = t("piano.hint");
      hint.hidden = letters || !piano.keysOn || !(opts.hint && opts.hint());
      range.textContent = t("piano.letters", { from: noteName(Math.max(piano.base, piano.low)), to: noteName(Math.min(piano.base + 17, piano.high)) });
      down.disabled = piano.base - 12 + 17 < piano.low;
      up.disabled = piano.base + 12 > piano.high;
    }

    function span(cls, text) {
      var s = document.createElement("span");
      s.className = cls;
      s.textContent = text;
      return s;
    }

    function noteName(midi) {
      var pc = M.pitchClass(midi), octave = Math.floor(midi / 12) - 1;
      var steps = { 0: "C", 2: "D", 4: "E", 5: "F", 7: "G", 9: "A", 11: "B" };
      if (steps[pc] !== undefined) return t("note." + steps[pc]) + octave;
      return t("note." + steps[pc - 1]) + "♯" + octave;
    }

    var sounding = {};                    // notes held down that keep sounding: their stop functions
    function press(m, time) {
      if (!piano.active || !keys[m]) return;
      if (sounding[m]) sounding[m]();
      keys[m].classList.add("down");
      if (opts.hold && opts.hold()) sounding[m] = root.FlameSound.hold(m);
      else root.FlameSound.note(m);
      if (opts.onNote) opts.onNote(m, time === undefined ? performance.now() : time);
    }
    function release(m, time) {
      if (!keys[m] || !keys[m].classList.contains("down")) return;
      keys[m].classList.remove("down");
      if (sounding[m]) { sounding[m](); delete sounding[m]; }
      if (opts.onRelease) opts.onRelease(m, time === undefined ? performance.now() : time);
    }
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

    // A panel over the page (Options, the list of keys) has the keyboard: the kit says so (EduGame.panelOpen, kit
    // 0.6.1). Before 0.6.1 its closed panels stayed in the page, hidden by a parent, so "showing" means taking up
    // room on the screen.
    function dialogOpen(e) {
      if (root.EduGame.panelOpen) return root.EduGame.panelOpen(e);
      return Array.prototype.some.call(document.querySelectorAll("[role=dialog], [aria-modal=true]"),
        function (d) { return d.getClientRects().length > 0; });
    }
    var held = {};
    document.addEventListener("keydown", function (e) {
      if (!piano.active || !piano.keysOn || e.ctrlKey || e.altKey || e.metaKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || dialogOpen(e)) return;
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
      press(m, e.timeStamp);
    });
    document.addEventListener("keyup", function (e) {
      if (held[e.code] !== undefined) { release(held[e.code], e.timeStamp); delete held[e.code]; }
    });
    root.addEventListener("blur", function () { held = {}; releaseAll(); });   // no key stuck down

    piano.show = function (base, how) {
      how = how || {};
      piano.base = base === undefined ? 60 : base;
      piano.low = how.low === undefined ? piano.base : how.low;
      piano.high = how.high === undefined ? piano.base + 17 : how.high;
      piano.fixed = !!how.fixed;
      piano.names = how.names || [];
      piano.active = true;
      el.hidden = false;
      build();
      label();
    };
    piano.hide = function () { piano.active = false; el.hidden = true; releaseAll(); };
    piano.relabel = label;
    piano.keys = function (on) {
      if (piano.keysOn === !!on) return;
      piano.keysOn = !!on;
      if (!on) { held = {}; releaseAll(); }
      label();
    };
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
