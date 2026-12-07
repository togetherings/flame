/* The piano: keys on the screen, and the computer keyboard played like one (js/music.js has the layout).
   It shows 18 keys, C to the F an octave and a half above, the keys the computer keyboard plays; Z and X
   (or the two buttons) move it an octave. Each key shows the letter that plays it, from lang/*.json
   ("piano.white", "piano.black"), since the letters printed on keyboards differ between languages.

   FlamePiano.create(element, {onNote: function (midi) {}}) -> {show(c), hide(), active, base}
   While shown, a tap on a key or a press of a computer key calls onNote with the MIDI note and plays it. */
(function (root) {
  "use strict";
  var M = root.FlameMusic, t = root.EduGame.t;
  var WHITE = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote"];
  var BLACK = ["KeyW", "KeyE", null, "KeyT", "KeyY", "KeyU", null, "KeyO", "KeyP", null];   // after each white key

  function create(el, opts) {
    var piano = { active: false, base: 60 }, keys = {};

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

    WHITE.forEach(function (code, i) {
      var w = key(code, "white");
      w.style.gridColumn = (i * 2 + 1) + " / span 2";
      board.appendChild(w);
      if (BLACK[i]) {
        var b = key(BLACK[i], "black");
        b.style.gridColumn = (i * 2 + 2) + " / span 2";
        board.appendChild(b);
      }
    });

    function key(code, color) {
      var k = document.createElement("button");
      k.type = "button";
      k.className = "key " + color;
      k.setAttribute("data-code", code);
      k.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        press(code);
        setTimeout(function () { release(code); }, 180);
      });
      // A key on the screen chosen with Tab and Enter or Space plays too.
      k.addEventListener("click", function (e) { if (e.detail === 0) { press(code); setTimeout(function () { release(code); }, 180); } });
      keys[code] = k;
      return k;
    }

    function label() {
      var white = t("piano.white").split(" "), black = t("piano.black").split(" "), b = 0;
      WHITE.forEach(function (code, i) {
        keys[code].setAttribute("data-letter", white[i] || "");
        if (BLACK[i]) keys[BLACK[i]].setAttribute("data-letter", black[b++] || "");
      });
      Object.keys(keys).forEach(function (code) {
        var n = M.keyNote(code, piano.base);
        keys[code].textContent = keys[code].getAttribute("data-letter");
        keys[code].setAttribute("aria-label", t("piano.key", { note: noteName(n), key: keys[code].getAttribute("data-letter") }));
      });
      range.textContent = t("piano.range", { from: noteName(piano.base), to: noteName(piano.base + 17) });
    }

    function noteName(midi) {
      var pc = M.pitchClass(midi), octave = Math.floor(midi / 12) - 1;
      var steps = { 0: "C", 2: "D", 4: "E", 5: "F", 7: "G", 9: "A", 11: "B" };
      if (steps[pc] !== undefined) return t("note." + steps[pc]) + octave;
      return t("note." + steps[pc - 1]) + "♯" + octave;
    }

    function press(code) {
      var n = M.keyNote(code, piano.base);
      if (n === null || !piano.active) return;
      keys[code].classList.add("down");
      root.FlameSound.note(n);
      if (opts.onNote) opts.onNote(n);
    }
    function release(code) { if (keys[code]) keys[code].classList.remove("down"); }
    function releaseAll() { Object.keys(keys).forEach(release); }

    function shift(by) {
      piano.base = M.shiftOctave(piano.base, by);
      label();
    }
    down.addEventListener("click", function () { shift(-1); });
    up.addEventListener("click", function () { shift(1); });

    document.addEventListener("keydown", function (e) {
      if (!piano.active || e.ctrlKey || e.altKey || e.metaKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector("[role=dialog]:not([hidden])")) return;
      if (M.OCTAVE_KEYS[e.code]) {
        e.preventDefault();
        if (!e.repeat) shift(M.OCTAVE_KEYS[e.code]);
      } else if (M.keyNote(e.code, piano.base) !== null) {
        e.preventDefault();               // keep ' and / from opening Firefox's Quick Find
        if (!e.repeat) press(e.code);     // a held key plays once
      }
    });
    document.addEventListener("keyup", function (e) { release(e.code); });
    root.addEventListener("blur", releaseAll);   // no key stuck down when the page loses the keyboard

    piano.show = function (base) {
      if (base !== undefined) piano.base = base;
      piano.active = true;
      el.hidden = false;
      label();
    };
    piano.hide = function () { piano.active = false; el.hidden = true; releaseAll(); };
    piano.relabel = label;
    piano.noteName = noteName;
    return piano;
  }

  root.FlamePiano = { create: create };
})(this);
