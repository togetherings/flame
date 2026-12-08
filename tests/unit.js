/* Tests of FLAME's music basics (js/music.js) in Node: node tests/unit.js
   The Build workflow runs it (build.yml's "tests" input). */
"use strict";
var assert = require("assert");
var M = require("../js/music.js");
var R = require("../js/rhythm.js");
var L = require("../js/lessons.js");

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

test("the window for eighth notes is narrower, so one tap can't count for two notes", function () {
  var eighths = [{ at: 0 }, { at: 455 }, { at: 910 }];
  assert.strictEqual(R.window(eighths, 150), 150);
  var fast = [{ at: 0 }, { at: 200 }];
  assert.strictEqual(R.window(fast, 150), 80);
});

test("every lesson makes bars that add up, with what it teaches", function () {
  var random = R.seeded(7);
  L.LESSONS.forEach(function (lesson) {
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
      if (!page.example) return;
      var beats = page.example.meter === "3/4" ? 3 : 4;
      page.example.bars.forEach(function (bar) { assert.strictEqual(R.barBeats(bar), beats, lesson.id + " " + bar.join(" ")); });
    });
  });
});

test("every lesson's next lesson exists, or is a lesson still to build", function () {
  L.LESSONS.forEach(function (lesson) {
    assert.ok(L.find(lesson.next) || lesson.next === "staff-1", lesson.id + " -> " + lesson.next);
  });
});

console.log(passed + " tests passed.");
