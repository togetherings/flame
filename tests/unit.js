/* Tests of FLAME's music basics (js/music.js) in Node: node tests/unit.js
   The Build workflow runs it (build.yml's "tests" input). */
"use strict";
var assert = require("assert");
var M = require("../js/music.js");
var R = require("../js/rhythm.js");
var L = require("../js/lessons.js");
var Q = require("../js/staffq.js");
var T = require("../js/tune.js");

var passed = 0;
function test(what, fn) { fn(); passed += 1; console.log("ok - " + what); }

test("MIDI numbers: middle C is 60, A4 is 69", function () {
  assert.strictEqual(M.midi("C4"), 60);
  assert.strictEqual(M.midi("A4"), 69);
  assert.strictEqual(M.midi("C-1"), 0);
  assert.strictEqual(M.midi("F#3"), 54);
  assert.strictEqual(M.midi("Bb3"), 58);
  assert.strictEqual(M.midi("B#3"), M.midi("C4"));      // spelled differently, played the same
});

test("names go both ways", function () {
  ["C4", "F#3", "Bb5", "G2", "E-1"].forEach(function (n) { assert.strictEqual(M.name(M.parse(n)), n); });
  assert.strictEqual(M.parse("H4"), null);
  assert.strictEqual(M.parse("C"), null);
});

test("ABC notation for every octave", function () {
  var cases = { C4: "C", B4: "B", C5: "c", B5: "b", C6: "c'", C7: "c''", B3: "B,", C3: "C,", C2: "C,,",
    "F#4": "^F", Bb3: "_B,", "G#5": "^g" };
  Object.keys(cases).forEach(function (n) { assert.strictEqual(M.abc(n), cases[n], n); });
});

test("the treble staff: E4 is the bottom line, F5 the top line, G4 the second line", function () {
  assert.deepStrictEqual(M.staffPlace("E4", "treble"), { position: 0, line: true });
  assert.deepStrictEqual(M.staffPlace("F4", "treble"), { position: 1, line: false });
  assert.deepStrictEqual(M.staffPlace("G4", "treble"), { position: 2, line: true });
  assert.deepStrictEqual(M.staffPlace("F5", "treble"), { position: 8, line: true });
  assert.deepStrictEqual(M.staffPlace("C4", "treble"), { position: -2, line: true });   // a ledger line
});

test("the bass staff: G2 is the bottom line, F3 the fourth line, A3 the top line", function () {
  assert.deepStrictEqual(M.staffPlace("G2", "bass"), { position: 0, line: true });
  assert.deepStrictEqual(M.staffPlace("F3", "bass"), { position: 6, line: true });
  assert.deepStrictEqual(M.staffPlace("A3", "bass"), { position: 8, line: true });
  assert.deepStrictEqual(M.staffPlace("C4", "bass"), { position: 10, line: true });     // a ledger line
});

test("every staff position comes back to the same note", function () {
  ["treble", "bass"].forEach(function (clef) {
    for (var p = -4; p <= 12; p++) assert.strictEqual(M.staffPlace(M.atPosition(p, clef), clef).position, p);
  });
  assert.strictEqual(M.name(M.atPosition(0, "treble")), "E4");
  assert.strictEqual(M.name(M.atPosition(-1, "treble")), "D4");
});

test("the computer keyboard plays like Ableton's: A is C, W is C#, K is the next C, ' is F", function () {
  assert.strictEqual(M.keyNote("KeyA", 60), 60);
  assert.strictEqual(M.keyNote("KeyW", 60), 61);
  assert.strictEqual(M.keyNote("KeyJ", 60), 71);
  assert.strictEqual(M.keyNote("KeyK", 60), 72);
  assert.strictEqual(M.keyNote("KeyP", 60), 75);
  assert.strictEqual(M.keyNote("Semicolon", 60), 76);
  assert.strictEqual(M.keyNote("Quote", 60), 77);
  assert.strictEqual(M.keyNote("KeyQ", 60), null);      // in a gap between black keys
  assert.strictEqual(M.keyNote("KeyR", 60), null);
  assert.strictEqual(M.keyNote("toString", 60), null);  // not fooled by an object's own names
  // White keys are the C major scale, and black keys are sharps.
  ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote"].forEach(function (k) {
    assert.ok([0, 2, 4, 5, 7, 9, 11].indexOf(M.pitchClass(M.keyNote(k, 48))) >= 0, k);
  });
  ["KeyW", "KeyE", "KeyT", "KeyY", "KeyU", "KeyO", "KeyP"].forEach(function (k) {
    assert.ok([1, 3, 6, 8, 10].indexOf(M.pitchClass(M.keyNote(k, 48))) >= 0, k);
  });
});

test("Z and X move an octave, from C1 to C7 at most", function () {
  assert.strictEqual(M.shiftOctave(60, -1), 48);
  assert.strictEqual(M.shiftOctave(60, 1), 72);
  assert.strictEqual(M.shiftOctave(24, -1), 24);
  assert.strictEqual(M.shiftOctave(96, 1), 96);
});

test("the count-in measures a device's delay", function () {
  var beats = [0, 750, 1500, 2250];
  assert.strictEqual(M.tapDelay(beats, [80, 830, 1590, 2320], 750), 80);
  assert.strictEqual(M.tapDelay(beats, [], 750), 0);                     // no taps: no delay
  assert.strictEqual(M.tapDelay(beats, [600, 1350, 2100], 750), -150);  // early taps
  assert.strictEqual(M.tapDelay(beats, [330, 1080], 750), 250);          // kept within 250 ms
  assert.strictEqual(M.tapDelay(beats, [0], 750), 0);                    // 0 is a value
});

// ---- Rhythms (js/rhythm.js)

test("note and rest lengths in beats", function () {
  assert.strictEqual(R.barBeats(["q", "q", "h"]), 4);
  assert.strictEqual(R.barBeats(["dq", "e", "rh"]), 4);
  assert.strictEqual(R.barBeats(["dh"]), 3);
  assert.strictEqual(R.barBeats(["e", "e", "q", "rq", "q"]), 4);
  assert.throws(function () { R.symbol("x"); });
});

test("rhythms in ABC: lengths, rests, beamed eighth notes, ties, and a marked note", function () {
  var abc = R.toAbc([["q", "e", "e", "h"], ["dq", "e", "q-"], ["q", "rq", "rh"]], "4/4", { mark: 4 });
  assert.ok(abc.indexOf("M:4/4\nL:1/8\n") > 0, abc);
  assert.ok(abc.indexOf("clef=perc stafflines=1") > 0);
  assert.ok(abc.endsWith("B2 BB B4 | \"^▼\"B3B B2- | B2 z2 z4 |]\n"), abc);
});

test("tied notes are one note to tap", function () {
  var bars = [["q", "q", "h-"], ["h", "rq", "q"]];
  var ns = R.notes(bars);
  assert.deepStrictEqual(ns.map(function (x) { return [x.at, x.beats]; }), [[0, 1], [1, 1], [2, 4], [7, 1]]);
  assert.deepStrictEqual(ns[2].symbols, [2, 3]);
  assert.strictEqual(R.symbols(bars).length, 6);
});

test("judging: on time, held long enough, extra taps", function () {
  // Two quarter notes and a held half note, at 60 beats a minute (1000 ms a beat).
  var notes = [{ at: 0, end: 1000, hold: false }, { at: 1000, end: 2000, hold: false }, { at: 2000, end: 4000, hold: true }];
  var r = R.judge(notes, [{ down: 40, up: 200 }, { down: 1100, up: 1300 }, { down: 2060, up: 3700 }], 50);
  assert.deepStrictEqual(r.results, ["ok", "ok", "ok"]);
  assert.strictEqual(r.score, 1);
  var short = R.judge(notes, [{ down: 0, up: 100 }, { down: 1000, up: 1100 }, { down: 2000, up: 2600 }], 0);
  assert.deepStrictEqual(short.results, ["ok", "ok", "short"]);
  var still = R.judge(notes, [{ down: 0, up: 100 }, { down: 1000, up: 1100 }, { down: 2000, up: null }], 0);
  assert.strictEqual(still.hits, 3);                    // held to the end: fine
  var extra = R.judge(notes, [{ down: 0, up: 50 }, { down: 500, up: 550 }, { down: 1000, up: 1050 }, { down: 2000, up: 4000 }], 0);
  assert.strictEqual(extra.extra, 1);
  assert.strictEqual(Math.round(extra.score * 3), 2);   // 3 hits, 1 extra
  var late = R.judge(notes, [{ down: 400, up: 500 }], 0);
  assert.deepStrictEqual(late.results, ["miss", "miss", "miss"]);
});

test("a long note counts once held into its last beat, with 150 ms to spare", function () {
  // A half note at 80 beats a minute (750 ms a beat) must be held past 750 - 150 = 600 ms; a whole note past 2100 ms.
  assert.strictEqual(R.holdUntil(0, 2, 750), 600);
  assert.strictEqual(R.holdUntil(1000, 4, 750), 3100);
  var half = [{ at: 0, end: 1500, hold: true, holdUntil: R.holdUntil(0, 2, 750) }];
  assert.deepStrictEqual(R.judge(half, [{ down: 0, up: 650 }], 0).results, ["ok"]);    // let go well before the end
  assert.deepStrictEqual(R.judge(half, [{ down: 0, up: 500 }], 0).results, ["short"]);  // still in the first beat
  assert.deepStrictEqual(R.judge(half, [{ down: 100, up: 750 }], 100).results, ["ok"]); // the device's delay is taken off too
});

test("a question about a note or rest gets a bar that has it, even in the review's mix of rhythms", function () {
  var random = R.seeded(3);
  L.LESSONS.filter(function (l) { return l.rhythm; }).forEach(function (lesson) {
    var specs = Array.isArray(lesson.rhythm) ? lesson.rhythm : [lesson.rhythm];
    var values = [];
    specs.forEach(function (s) { s.groups.forEach(function (g) { R.GROUPS[g].forEach(function (v) { if (values.indexOf(v) < 0 && v !== "e") values.push(v); }); }); });
    values.forEach(function (v) {
      for (var k = 0; k < 20; k++) {
        var made = R.barWith(lesson.rhythm, v, random);
        assert.ok(made.at >= 0 && made.bars[0][made.at] === v, lesson.id + ": " + v + " in " + made.bars[0].join(" "));
        assert.strictEqual(R.barBeats(made.bars[0]), made.spec.beats);
      }
    });
  });
});

test("the window for eighth notes is narrower, so one tap can't count for two notes", function () {
  var eighths = [{ at: 0 }, { at: 455 }, { at: 910 }];
  assert.strictEqual(R.window(eighths, 150), 150);
  var fast = [{ at: 0 }, { at: 200 }];
  assert.strictEqual(R.window(fast, 150), 80);
});

test("every lesson makes bars that add up, with what it teaches", function () {
  var random = R.seeded(7);
  L.LESSONS.filter(function (l) { return l.rhythm; }).forEach(function (lesson) {
    (Array.isArray(lesson.rhythm) ? lesson.rhythm : [lesson.rhythm]).forEach(function (spec) {
      for (var k = 0; k < 40; k++) {
        var bars = R.makeRhythm(spec, 2, random);
        bars.forEach(function (bar) { assert.strictEqual(R.barBeats(bar), spec.beats, lesson.id + " " + bar.join(" ")); });
        assert.ok(R.notes(bars).length > 0, lesson.id + ": a rhythm with notes");
        var flat = " " + [].concat.apply([], bars).join(" ") + " ";
        if (spec.must) assert.ok(spec.must.some(function (g) { return flat.indexOf(" " + R.GROUPS[g].join(" ") + " ") >= 0; }) ||
          (spec.tie && flat.indexOf("-") >= 0), lesson.id + " has what it teaches: " + flat);
        bars.forEach(function (bar) {                    // halves and longer start on a strong beat
          var at = 0;
          bar.forEach(function (code) {
            var b = R.symbol(code).beats;
            if (b >= 2 && spec.beats === 4) assert.ok(at % 2 === 0, lesson.id + ": " + bar.join(" "));
            at += b;
          });
        });
      }
    });
  });
});

test("every lesson's Learn examples add up to whole bars", function () {
  L.LESSONS.forEach(function (lesson) {
    lesson.learn.forEach(function (page) {
      if (!page.example || !page.example.bars) return;
      var beats = page.example.meter === "3/4" ? 3 : 4;
      page.example.bars.forEach(function (bar) { assert.strictEqual(R.barBeats(bar), beats, lesson.id + " " + bar.join(" ")); });
    });
  });
});

test("every lesson's next lesson exists, or is a lesson still to build", function () {
  L.LESSONS.forEach(function (lesson) {
    assert.ok(L.find(lesson.next) || lesson.next === "keys-1", lesson.id + " -> " + lesson.next);
  });
});

// ---- The staff and the keyboard (js/staffq.js)

test("staff places sound as the treble clef's notes, and the piano's keys line up", function () {
  assert.strictEqual(Q.midiAt(0), 64);    // the bottom line: E4
  assert.strictEqual(Q.midiAt(-2), 60);   // a ledger line below: middle C
  assert.strictEqual(Q.midiAt(8), 77);    // the top line: F5, the piano's last key
  assert.deepStrictEqual(Q.blacks(), [61, 63, 66, 68, 70, 73, 75]);
  assert.strictEqual(Q.nameOf(65), "F");
  assert.strictEqual(Q.groupOf(63), 2);
  assert.strictEqual(Q.groupOf(70), 3);
});

test("every kind of question, made 50 times for each answer, is right about its own answer", function () {
  var random = R.seeded(11), names = ["C", "D", "E", "F", "G", "A", "B"];
  function onPiano(m) { return m >= Q.LOW && m <= Q.HIGH; }
  ["linespace", "whichline", "higher", "direction", "stepskip", "playstep", "group", "whichgroup", "findname",
   "namekey", "middlec", "halfwhole", "playhalf", "playacc", "nameblack"].forEach(function (kind) {
    Q.wants(kind, names).forEach(function (want) {
      for (var k = 0; k < 50; k++) {
        var q = Q.make(kind, want, random, names), what = kind + " " + want + " " + JSON.stringify(q);
        (q.lit || []).forEach(function (m) { assert.ok(onPiano(m), "lit on the piano: " + what); });
        if (q.example) {
          q.example.forEach(function (m) { assert.ok(onPiano(m), "answer on the piano: " + what); });
          assert.ok(q.answer.ok(q.example), "its example answers it: " + what);
        }
        if (q.options) assert.ok(q.options.map(String).indexOf(String(q.answer)) >= 0, "its answer is a choice: " + what);
        var p = q.positions;
        switch (kind) {
          case "linespace":
            assert.ok(p[0] >= 0 && p[0] <= 8 && (p[0] % 2 === 0 ? "line" : "space") === q.answer, what); break;
          case "whichline":
            assert.strictEqual(q.answer, Math.floor(p[0] / 2) + 1, what); break;
          case "higher":
            assert.strictEqual(q.answer, p[1] > p[0] ? "higher" : "lower", what); break;
          case "direction":
            assert.strictEqual(want === "up", p[1] > p[0], what);
            assert.ok(!q.answer.ok([q.example[1], q.example[0]]), "the other way is wrong: " + what);
            assert.ok(!q.answer.ok([65, 65]), "the same key twice is wrong: " + what); break;
          case "stepskip":
            assert.strictEqual(Math.abs(p[1] - p[0]), q.answer === "step" ? 1 : 2, what); break;
          case "playstep":
            assert.strictEqual(q.lit[0], Q.midiAt(p[0]), what);
            assert.strictEqual(q.example[0], Q.midiAt(p[1]), what);
            assert.ok(Q.isWhite(q.example[0]), what);
            assert.ok(!q.answer.ok([q.lit[0]]), "the lit key isn't the answer: " + what); break;
          case "group":
            assert.ok(!Q.isWhite(q.example[0]) && Q.groupOf(q.example[0]) === want, what);
            assert.ok(!q.answer.ok([60]), "a white key is wrong: " + what); break;
          case "whichgroup":
            assert.strictEqual(Q.groupOf(q.lit[0]), q.answer, what); break;
          case "findname":
            assert.strictEqual(Q.nameOf(q.example[0]), want, what);
            Q.whites().forEach(function (m) { assert.strictEqual(q.answer.ok([m]), Q.nameOf(m) === want, what); }); break;
          case "namekey":
            assert.strictEqual(Q.nameOf(q.lit[0]), q.answer, what); break;
          case "middlec":
            assert.ok(q.answer.ok([60]) && !q.answer.ok([72]), what); break;
          case "halfwhole":
            assert.strictEqual(q.lit[1] - q.lit[0], q.answer === "half" ? 1 : 2, what); break;
          case "playhalf":
            assert.strictEqual(q.example[0] - q.lit[0], (want.indexOf("whole") === 0 ? 2 : 1) * (want.indexOf("up") > 0 ? 1 : -1), what); break;
          case "playacc":
            var base = Q.whites().filter(function (m) { return Q.nameOf(m) === q.say.charAt(0); })[0];
            var by = { "#": 1, "b": -1, "=": 0 }[q.say.charAt(1)];
            assert.strictEqual(((q.example[0] - by) % 12 + 12) % 12, base % 12, "the white key moved by its sign: " + what);
            assert.strictEqual(Q.isWhite(q.example[0]), want === "natural", what);
            assert.ok(q.answer.ok([q.example[0] + 12 <= Q.HIGH ? q.example[0] + 12 : q.example[0]]), "any octave: " + what);
            assert.ok(!q.answer.ok([q.example[0] + 1]) && !q.answer.ok([q.example[0] - 1]), "a key either side is wrong: " + what); break;
          case "nameblack":
            assert.ok(!Q.isWhite(q.lit[0]), what);
            assert.strictEqual(q.answer, Q.blackName(q.lit[0], want), what);
            assert.strictEqual(q.options.length, 3, what);
            q.options.forEach(function (o) {
              assert.strictEqual(o.charAt(1), want === "sharp" ? "#" : "b", "every choice the same sign: " + what);
              var key = Q.blacks().filter(function (m) { return Q.blackName(m, want) === o; });
              assert.strictEqual(key.length > 0, true, "a real black key's name: " + what);
              if (o !== q.answer) assert.ok(key.indexOf(q.lit[0]) < 0, "the others name other keys: " + what);
            }); break;
        }
      }
    });
  });
});

test("every notes lesson asks only kinds of question that exist, about names it has taught", function () {
  L.LESSONS.filter(function (l) { return l.kind === "notes" && !l.clef; }).forEach(function (lesson) {
    lesson.questions.forEach(function (k) { Q.wants(k, lesson.names); });
    lesson.newNames.forEach(function (n) { assert.ok(lesson.names.indexOf(n) >= 0, lesson.id + ": " + n); });
    if (lesson.questions.indexOf("namekey") >= 0 || lesson.questions.indexOf("findname") >= 0) assert.ok(lesson.names.length, lesson.id);
    lesson.learn.forEach(function (page) {
      var ex = page.example;
      if (!ex) return;
      (ex.staff || []).forEach(function (p) { var m = Q.midiAt(p); assert.ok(m >= Q.LOW && m <= Q.HIGH, lesson.id + ": staff note on the piano"); });
      (ex.show || []).forEach(function (keys) { keys.forEach(function (m) { assert.ok(m >= Q.LOW && m <= Q.HIGH, lesson.id); }); });
      if (ex.play) assert.ok(ex.staff && ex.staff.length && ex.piano, lesson.id + ": Show me plays staff notes on the piano");
    });
  });
});

// ---- The treble and bass clefs

test("the clefs' staves: treble E4 to F5, bass G2 to A3, and middle C between them", function () {
  assert.deepStrictEqual(L.STAFF.treble, ["E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5", "F5"]);
  assert.deepStrictEqual(L.STAFF.bass, ["G2", "A2", "B2", "C3", "D3", "E3", "F3", "G3", "A3"]);
  assert.strictEqual(M.staffPlace("G4", "treble").position, 2);   // the treble clef's line
  assert.strictEqual(M.staffPlace("F3", "bass").position, 6);     // the bass clef's line
});

test("the treble and bass paths go side by side: same number of lessons, same kinds of question", function () {
  for (var i = 1; i <= 7; i++) {
    var tr = L.find("treble-" + i), ba = L.find("bass-" + i);
    assert.deepStrictEqual(tr.questions, ba.questions, "lesson " + i);
    assert.strictEqual(tr.learn.length, ba.learn.length, "lesson " + i + "'s Learn pages");
  }
  assert.ok(L.find("treble-r").review && L.find("bass-r").review);
});

test("every clef lesson's questions, made 30 times for each note it asks about, are right, on its piano", function () {
  var random = R.seeded(5);
  L.LESSONS.filter(function (l) { return l.clef && l.kind === "notes"; }).forEach(function (lesson) {
    var ctx = { clef: lesson.clef, pool: lesson.notes, staff: L.STAFF[lesson.clef], asks: lesson.asks };
    function onPiano(m) { return m >= lesson.range.low && m <= lesson.range.high; }
    lesson.asks.forEach(function (n) { assert.ok(lesson.notes.indexOf(n) >= 0, lesson.id + " asks about " + n + ", which it taught"); });
    lesson.notes.forEach(function (n) { assert.ok(onPiano(M.midi(n)), lesson.id + ": " + n + " on its piano"); });
    lesson.learn.forEach(function (page) {
      (page.example && page.example.notes || []).forEach(function (n) { assert.ok(onPiano(M.midi(n)), lesson.id + ": " + n); });
    });
    assert.strictEqual(lesson.range.base % 12, 0, lesson.id + ": the letter keys start on a C");
    lesson.questions.forEach(function (kind) {
      Q.wants(kind, lesson.names, ctx).forEach(function (want) {
        for (var k = 0; k < 30; k++) {
          var q = Q.make(kind, want, random, lesson.names, ctx), what = lesson.id + " " + kind + " " + JSON.stringify(q);
          assert.strictEqual(q.clef, lesson.clef, what);
          if (q.example) {
            q.example.forEach(function (m) { assert.ok(onPiano(m), "on the piano: " + what); });
            assert.ok(q.answer.ok(q.example), what);
            assert.ok(!q.answer.ok([q.example[0] + 12]) && !q.answer.ok([q.example[0] + 1]), "only its own key: " + what);
          }
          if (q.options) assert.ok(q.options.map(String).indexOf(String(q.answer)) >= 0, what);
          if (kind === "readplay") assert.strictEqual(q.example[0], M.midi(q.notes[0]), what);
          if (kind === "readname") assert.strictEqual(q.answer, M.parse(q.notes[0]).step, what);
          if (kind === "findnote") {
            assert.strictEqual(M.parse(q.notes[q.answer - 1]).step, q.say, what);
            assert.strictEqual(q.notes.filter(function (n) { return M.parse(n).step === q.say; }).length, 1, "one note by that name: " + what);
          }
          if (kind === "staffhalf") {
            var lo = Math.min(M.midi(q.notes[0]), M.midi(q.notes[1])), hi = Math.max(M.midi(q.notes[0]), M.midi(q.notes[1]));
            assert.strictEqual(Math.abs(M.diatonic(q.notes[0]) - M.diatonic(q.notes[1])), 1, "a step: " + what);
            assert.strictEqual(hi - lo === 1 ? "half" : "whole", q.answer, what);
            q.notes.forEach(function (n) { assert.ok(lesson.notes.indexOf(n) >= 0, "taught: " + what); });
          }
        }
      });
    });
  });
});

test("the clef lessons 1 to 4 bring two new notes each, and never a note again as if it were new", function () {
  ["treble", "bass"].forEach(function (c) {
    var known = [];
    [1, 2, 3, 4].forEach(function (n, i) {
      var lesson = L.find(c + "-" + n), asks = lesson.asks.filter(function (a, k) { return lesson.asks.indexOf(a) === k; });
      var fresh = asks.filter(function (a) { return known.indexOf(a) < 0; });
      assert.strictEqual(fresh.length, 2, lesson.id + " " + fresh);
      assert.strictEqual(fresh.length, asks.length, lesson.id + " asks about a note an earlier lesson taught: " + asks);
      assert.ok(lesson.notes.length >= 2, lesson.id);
      known = known.concat(fresh);
    });
  });
});

test("Playing: every lesson's tunes stay in the hand, start on C, E or G, end on C, and move by steps and skips", function () {
  var random = R.seeded(7);
  L.LESSONS.filter(function (l) { return l.kind === "play"; }).forEach(function (lesson) {
    assert.strictEqual(lesson.hand.length, 5, lesson.id);
    lesson.tunes.forEach(function (spec) {
      for (var k = 0; k < 40; k++) {
        var tune = T.make(spec, random), what = lesson.id + " " + JSON.stringify(tune);
        assert.strictEqual(tune.pitches.length, R.notes(tune.bars).length, "a pitch for each note: " + what);
        tune.pitches.forEach(function (p) { assert.ok(lesson.hand.indexOf(p) >= 0, "in the hand: " + what); });
        assert.ok(["C", "E", "G"].indexOf(tune.pitches[0].charAt(0)) >= 0, "starts on C, E or G: " + what);
        assert.strictEqual(tune.pitches[tune.pitches.length - 1], lesson.hand[0], "ends on C: " + what);
        for (var i = 1; i < tune.pitches.length; i++) {
          assert.ok(Math.abs(M.diatonic(tune.pitches[i]) - M.diatonic(tune.pitches[i - 1])) <= 2, "a step or a skip: " + what);
        }
        assert.strictEqual(tune.bars.length, spec.bars, what);
        tune.bars.forEach(function (bar) {
          assert.strictEqual(R.barBeats(bar), 4, what);
          assert.ok(bar.some(function (code) { return !R.symbol(code).rest; }), "a note in every bar: " + what);
        });
        T.notes(tune).forEach(function (n) {
          assert.ok(n.midi >= lesson.range.low && n.midi <= lesson.range.high, "on the piano: " + what);
          assert.ok(n.midi - lesson.range.base >= 0 && n.midi - lesson.range.base <= 7, "the first letter keys play it: " + what);
        });
      }
    });
    assert.ok(L.find(lesson.next) || lesson.next === "keys-1", lesson.id + "'s next lesson exists");
  });
});

test("Playing: treble and bass go side by side, and every Learn tune is whole bars with a pitch for each note", function () {
  [1, 2, 3, 4, "r"].forEach(function (n) {
    var tr = L.find("play-t" + n), ba = L.find("play-b" + n);
    assert.ok(tr && ba, "play-t" + n + " and play-b" + n);
    assert.strictEqual(tr.learn.length, ba.learn.length, "Learn pages: " + n);
    assert.deepStrictEqual(tr.check, ba.check);
    assert.strictEqual(tr.tunes.length, ba.tunes.length);
    [tr, ba].forEach(function (lesson) {
      lesson.learn.forEach(function (pg) {
        var tune = pg.example && pg.example.tune;
        if (!tune) return;
        tune.bars.forEach(function (bar) { assert.strictEqual(R.barBeats(bar), 4, lesson.id); });
        assert.strictEqual(tune.pitches.length, R.notes(tune.bars).length, lesson.id);
        tune.pitches.forEach(function (p) { assert.ok(lesson.hand.indexOf(p) >= 0, lesson.id + " " + p); });
      });
    });
  });
  assert.strictEqual(L.find("treble-r").next, "play-t1");
  assert.strictEqual(L.find("bass-r").next, "play-b1");
});

test("Playing: a tune's ABC has its clef, its pitches, and its rests", function () {
  var tune = { bars: [["q", "q", "h"], ["rq", "q", "rh"]], meter: "4/4", pitches: ["C4", "D4", "E4", "G4"] };
  assert.strictEqual(T.toAbc(tune, "treble"), "X:1\nM:4/4\nL:1/8\n%%stretchlast 1\n%%staffsep 14\nK:C clef=treble\nC2 D2 E4 | z2 G2 z4 |]\n");
  var bass = { bars: [["w"]], meter: "4/4", pitches: ["C3"] };
  assert.ok(T.toAbc(bass, "bass").indexOf("clef=bass\nC,8 |]") > 0);
  assert.deepStrictEqual(T.notes(tune).map(function (n) { return [n.at, n.beats, n.midi]; }), [[0, 1, 60], [1, 1, 62], [2, 2, 64], [5, 1, 67]]);
});

test("Playing: judging keys played in time", function () {
  var notes = [{ at: 1000, end: 1500, midi: 60 }, { at: 1500, end: 2000, midi: 62 }, { at: 2000, end: 3000, midi: 64, hold: true, holdUntil: 2350 }];
  function press(midi, down, up) { return { midi: midi, down: down, up: up }; }
  var all = T.judge(notes, [press(60, 1010, 1300), press(62, 1490, 1800), press(64, 2020, 2900)], 0);
  assert.deepStrictEqual(all.results, ["ok", "ok", "ok"]);
  assert.strictEqual(all.score, 1);
  // The wrong key on time is "wrong", not a miss; a key let go too soon is "short"; a key nowhere near is extra.
  var some = T.judge(notes, [press(64, 1010, 1300), press(62, 1490, 1800), press(64, 2020, 2100), press(67, 2600, 2700)], 0);
  assert.deepStrictEqual(some.results, ["wrong", "ok", "short"]);
  assert.strictEqual(some.wrong, 1);
  assert.strictEqual(some.extra, 1);
  assert.strictEqual(some.score, 0);
  // The right key a little late, after the device's delay is taken off, is on time.
  assert.deepStrictEqual(T.judge(notes, [press(60, 1100, 1300), press(62, 1600, 1800), press(64, 2100, 2900)], 100).results, ["ok", "ok", "ok"]);
});

console.log(passed + " tests passed.");
