/* Questions for the lessons about the staff and the keyboard (no clef yet). No page in sight, so tests/unit.js
   runs it in Node.

   The staff has no clef in these lessons, so notes are places on it: position 0 is the bottom line, 1 the space
   above it, 8 the top line (js/music.js's staffPlace). To draw and sound them, a position is the treble clef's
   note there (E4 on the bottom line), so the piano, from middle C, lines up with the staff.

   The piano shows C4 to F5 (MIDI 60 to 77), fixed. A question is one of these kinds:
     buttons:  "linespace", "whichline", "higher", "stepskip", "whichgroup", "namekey", "halfwhole"
     playing:  "direction" (two notes going the same way), "playstep", "group", "findname", "middlec", "playhalf"
   {kind, positions (on the staff), lit (keys lit), say (what the question's words need), answer, options}.
   A playing question's answer is {notes: how many notes it wants, ok: function (played) -> true or false}, and
   example: notes that answer it (for the tests). */
(function (root) {
  "use strict";
  var M = root.FlameMusic || (typeof require !== "undefined" ? require("./music.js") : null);

  var LOW = 60, HIGH = 77;                         // the keys shown: C4 to F5
  var NAMES = ["C", "D", "E", "F", "G", "A", "B"];
  var WHITE_PC = [0, 2, 4, 5, 7, 9, 11];

  function isWhite(m) { return WHITE_PC.indexOf(M.pitchClass(m)) >= 0; }
  function whites() { var out = []; for (var m = LOW; m <= HIGH; m++) if (isWhite(m)) out.push(m); return out; }
  function blacks() { var out = []; for (var m = LOW; m <= HIGH; m++) if (!isWhite(m)) out.push(m); return out; }
  function nameOf(m) { return NAMES[WHITE_PC.indexOf(M.pitchClass(m))]; }
  /** The note at a staff position, as a MIDI number (treble clef places). */
  function midiAt(p) { return M.midi(M.atPosition(p, "treble")); }
  function pick(list, random) { return list[Math.floor(random() * list.length)]; }
  function groupOf(m) { return [1, 3].indexOf(M.pitchClass(m)) >= 0 ? 2 : 3; }

  function only(list) { return { notes: 1, ok: function (played) { return list.indexOf(played[0]) >= 0; } }; }

  /** One question of a kind. `want` picks the answer (from a balanced deck); `names` are the note names the
      lesson has taught. */
  function make(kind, want, random, names) {
    var p, q, start, target;
    switch (kind) {
      case "linespace":       // want: "line" or "space"; on the staff only (0 to 8)
        do { p = Math.floor(random() * 9); } while ((p % 2 === 0) !== (want === "line"));
        return { kind: kind, positions: [p], answer: want, options: ["line", "space"] };
      case "whichline":       // want: a position 0 to 8
        return want % 2 === 0
          ? { kind: kind, positions: [want], say: "line", answer: want / 2 + 1, options: [1, 2, 3, 4, 5] }
          : { kind: kind, positions: [want], say: "space", answer: (want - 1) / 2 + 1, options: [1, 2, 3, 4] };
      case "higher":          // want: "higher" or "lower"
        do { p = Math.floor(random() * 11) - 1; q = Math.floor(random() * 11) - 1; } while (p === q);
        if ((q > p) !== (want === "higher")) { var x = p; p = q; q = x; }
        return { kind: kind, positions: [p, q], answer: want, options: ["higher", "lower"] };
      case "direction": {     // want: "up" or "down"; play any two keys going the same way
        do { p = Math.floor(random() * 11) - 1; q = Math.floor(random() * 11) - 1; } while (p === q);
        if ((q > p) !== (want === "up")) { var y = p; p = q; q = y; }
        var up = want === "up";
        return { kind: kind, positions: [p, q], say: want,
          answer: { notes: 2, ok: function (played) { return up ? played[1] > played[0] : played[1] < played[0]; } },
          example: up ? [62, 67] : [67, 62] };
      }
      case "stepskip": {      // want: "step" or "skip"; going up or down
        var gap = want === "step" ? 1 : 2;
        p = Math.floor(random() * (11 - gap)) - 1;
        q = p + gap;
        if (random() < 0.5) { var z = p; p = q; q = z; }
        return { kind: kind, positions: [p, q], answer: want, options: ["step", "skip"] };
      }
      case "playstep": {      // want: "step-up", "step-down", "skip-up" or "skip-down"; the first note is lit
        var size = want.indexOf("skip") === 0 ? 2 : 1, dir = want.indexOf("up") > 0 ? 1 : -1;
        // From middle C (position -2) up to F5 (position 8), on the staff or a ledger line below it.
        do { p = Math.floor(random() * 11) - 2; } while (p + dir * size < -2 || p + dir * size > 8);
        q = p + dir * size;
        start = midiAt(p); target = midiAt(q);
        return { kind: kind, positions: [p, q], lit: [start], say: want, answer: only([target]), example: [target] };
      }
      case "group": {         // want: 2 or 3; tap a black key in a group of that many
        var keys = blacks().filter(function (m) { return groupOf(m) === want; });
        return { kind: kind, say: want, answer: only(keys), example: [keys[0]] };
      }
      case "whichgroup":      // want: 2 or 3; a black key is lit
        start = pick(blacks().filter(function (m) { return groupOf(m) === want; }), random);
        return { kind: kind, lit: [start], answer: want, options: [2, 3] };
      case "findname": {      // want: a note name; any octave
        var all = whites().filter(function (m) { return nameOf(m) === want; });
        return { kind: kind, say: want, answer: only(all), example: [all[0]] };
      }
      case "namekey":         // want: a note name; one of its keys is lit
        start = pick(whites().filter(function (m) { return nameOf(m) === want; }), random);
        return { kind: kind, lit: [start], answer: want, options: names.slice() };
      case "middlec":
        return { kind: kind, answer: only([60]), example: [60] };
      case "halfwhole": {     // want: "half" or "whole"; two keys lit. Half the half steps are E-F or B-C,
        var from;             // the ones with no black key between: the point of the lesson
        if (want === "half") from = random() < 0.5 ? pick([64, 71, 76], random) : LOW + Math.floor(random() * (HIGH - LOW));
        else from = LOW + Math.floor(random() * (HIGH - LOW - 1));
        return { kind: kind, lit: [from, from + (want === "half" ? 1 : 2)], answer: want, options: ["half", "whole"] };
      }
      case "playhalf": {      // want: "half-up", "half-down", "whole-up" or "whole-down"; a key is lit
        var by = (want.indexOf("whole") === 0 ? 2 : 1) * (want.indexOf("up") > 0 ? 1 : -1);
        do { start = LOW + Math.floor(random() * (HIGH - LOW + 1)); } while (start + by < LOW || start + by > HIGH);
        return { kind: kind, lit: [start], say: want, answer: only([start + by]), example: [start + by] };
      }
    }
    throw new Error("not a kind of question: " + kind);
  }

  /** What a deck of answers for a kind holds, so each comes up as often as the others. */
  function wants(kind, names) {
    switch (kind) {
      case "linespace": return ["line", "space"];
      case "whichline": return [0, 1, 2, 3, 4, 5, 6, 7, 8];
      case "higher": return ["higher", "lower"];
      case "direction": return ["up", "down"];
      case "stepskip": return ["step", "skip"];
      case "playstep": return ["step-up", "step-down", "skip-up", "skip-down"];
      case "group": case "whichgroup": return [2, 3];
      case "findname": case "namekey": return names.slice();
      case "middlec": return [60];
      case "halfwhole": return ["half", "whole"];
      case "playhalf": return ["half-up", "half-down", "whole-up", "whole-down"];
    }
    throw new Error("not a kind of question: " + kind);
  }

  /** A button answer is right? */
  function right(question, value) { return String(value) === String(question.answer); }

  var StaffQ = { LOW: LOW, HIGH: HIGH, NAMES: NAMES, make: make, wants: wants, right: right, midiAt: midiAt,
    nameOf: nameOf, isWhite: isWhite, whites: whites, blacks: blacks, groupOf: groupOf };
  if (typeof module !== "undefined" && module.exports) module.exports = StaffQ;
  else root.FlameStaffQ = StaffQ;
})(this);
