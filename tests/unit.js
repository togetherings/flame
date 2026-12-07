/* Tests of FLAME's music basics (js/music.js) in Node: node tests/unit.js
   The Build workflow runs it (build.yml's "tests" input). */
"use strict";
var assert = require("assert");
var M = require("../js/music.js");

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

test("taps on the beat are hits, after the device's delay", function () {
  var beats = [0, 750, 1500, 2250];
  var r = M.judgeTaps(beats, [90, 860, 1570, 2330], 150, 80);
  assert.strictEqual(r.hits, 4);
  assert.strictEqual(r.score, 4);
  assert.deepStrictEqual(r.offsets, [10, 30, -10, 0]);
});

test("missed beats, late taps, and extra taps", function () {
  var beats = [0, 750, 1500, 2250];
  var late = M.judgeTaps(beats, [0, 950, 1500], 150, 0);
  assert.strictEqual(late.hits, 2);                    // 950 is 200 ms late: a miss, and an extra tap
  assert.strictEqual(late.extra, 1);
  assert.strictEqual(late.score, 1);
  assert.deepStrictEqual(late.offsets, [0, null, 0, null]);
  var mashing = [];
  for (var t = -300; t < 2600; t += 50) mashing.push(t);
  assert.strictEqual(M.judgeTaps(beats, mashing, 150, 0).score, 0);   // tapping all the time doesn't pass
  var one = M.judgeTaps([0, 750], [740], 150, 0);       // one tap can't count for two beats
  assert.strictEqual(one.hits, 1);
});

console.log(passed + " tests passed.");
