/* FLAME's music basics, with no page in sight, so tests can run them in Node (tests/unit.js).

   Standards, not formats of our own (DESIGN.md):
   - Music shown to learners is ABC notation (abcnotation.com), drawn by abcjs.
   - A pitch as written is spelled the way MusicXML spells it: step (C to B), alter (-1, 0, 1) and octave,
     in scientific pitch notation (middle C is C4).
   - A pitch as played is a MIDI note number (middle C is 60).
   - Keys on a computer keyboard are W3C KeyboardEvent "code" values, which name a key by where it is,
     whatever letter is printed on it (AZERTY keyboards play the same notes as QWERTY ones).
   - Times are milliseconds. */
(function (root) {
  "use strict";

  var STEPS = ["C", "D", "E", "F", "G", "A", "B"];
  var SEMITONES = [0, 2, 4, 5, 7, 9, 11];

  /** "G4", "F#3", "Bb5" -> {step, alter, octave}, or null. */
  function parse(name) {
    var m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
    if (!m) return null;
    return { step: m[1], alter: m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0, octave: Number(m[3]) };
  }

  /** {step, alter, octave} -> "F#3". */
  function name(p) {
    return p.step + (p.alter === 1 ? "#" : p.alter === -1 ? "b" : "") + p.octave;
  }

  /** The MIDI note number: middle C (C4) is 60. */
  function midi(p) {
    if (typeof p === "string") p = parse(p);
    return (p.octave + 1) * 12 + SEMITONES[STEPS.indexOf(p.step)] + (p.alter || 0);
  }

  /** A note's place on the staff counted in steps (lines and spaces) from C0: C4 is 28, D4 29. */
  function diatonic(p) {
    if (typeof p === "string") p = parse(p);
    return p.octave * 7 + STEPS.indexOf(p.step);
  }

  /** The note at a diatonic number, with no sharp or flat. */
  function fromDiatonic(d) {
    return { step: STEPS[((d % 7) + 7) % 7], alter: 0, octave: Math.floor(d / 7) };
  }

  /** The note in ABC notation: C4 is "C", C5 "c", C3 "C,", C6 "c'", F#4 "^F", Bb3 "_B,". */
  function abc(p) {
    if (typeof p === "string") p = parse(p);
    var s = p.alter === 1 ? "^" : p.alter === -1 ? "_" : "";
    if (p.octave >= 5) return s + p.step.toLowerCase() + new Array(p.octave - 4).join("'");
    return s + p.step + new Array(5 - p.octave).join(",");
  }

  // The bottom line of each staff, as a diatonic number: E4 for the treble clef, G2 for the bass clef.
  var BOTTOM_LINE = { treble: diatonic("E4"), bass: diatonic("G2") };

  /** Where a note sits on a clef's staff: {position, line}. Position 0 is the bottom line, 1 the space above
      it, 8 the top line; below 0 and above 8 need ledger lines. line is true on a line, false in a space. */
  function staffPlace(p, clef) {
    var position = diatonic(p) - BOTTOM_LINE[clef];
    return { position: position, line: position % 2 === 0 };
  }

  /** The note at a staff position on a clef (no sharp or flat). */
  function atPosition(position, clef) {
    return fromDiatonic(BOTTOM_LINE[clef] + position);
  }

  /** A pitch class 0-11 (C is 0) from a MIDI number. */
  function pitchClass(n) { return ((n % 12) + 12) % 12; }

  // ---- The computer keyboard as a piano, like Ableton Live's "Computer MIDI Keyboard": the middle row of
  // letters plays white keys from C, the row above plays the black keys, Z and X move an octave.
  // Each code is a key's place, as a number of semitones from the first C.
  var KEYS = {
    KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11,
    KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16, Quote: 17
  };
  var OCTAVE_KEYS = { KeyZ: -1, KeyX: 1 };
  var LOWEST_C = 24, HIGHEST_C = 96;   // C1 and C7: as far as Z and X go

  /** The MIDI note a key plays when its first C is `c` (60 for middle C), or null for other keys. */
  function keyNote(code, c) {
    return Object.prototype.hasOwnProperty.call(KEYS, code) ? c + KEYS[code] : null;
  }

  /** The first C after Z (-1) or X (+1), kept between C1 and C7. */
  function shiftOctave(c, by) {
    return Math.max(LOWEST_C, Math.min(HIGHEST_C, c + 12 * by));
  }

  // ---- Rhythm

  /** The median of a list of numbers, or 0 for none. */
  function median(list) {
    if (!list.length) return 0;
    var s = list.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  /** How late (+) or early (-) a learner's taps come on the count-in, as a median in ms, to allow for the
      delay of their device's screen, keyboard and speakers. Taps more than half a beat away don't count, and
      the result is kept within `most` ms (250 if not given). */
  function tapDelay(beats, taps, beatMs, most) {
    most = most === undefined ? 250 : most;
    var offsets = [];
    beats.forEach(function (b) {
      var near = null;
      taps.forEach(function (t) { if (near === null || Math.abs(t - b) < Math.abs(near - b)) near = t; });
      if (near !== null && Math.abs(near - b) < beatMs / 2) offsets.push(near - b);
    });
    return Math.max(-most, Math.min(most, median(offsets)));
  }

  /** Judges taps against the beats they should fall on (all in ms), after taking `delay` off each tap.
      Each beat takes the nearest tap within `window` ms that no beat has taken yet. Taps left over are extra,
      and each one takes a hit away, so tapping all the time doesn't pass.
      Returns {hits, extra, score (hits minus extra, at least 0), offsets: per beat, ms or null}. */
  function judgeTaps(beats, taps, window, delay) {
    var used = taps.map(function () { return false; });
    var offsets = beats.map(function (b) {
      var best = -1;
      taps.forEach(function (t, i) {
        if (used[i]) return;
        var d = Math.abs(t - delay - b);
        if (d <= window && (best < 0 || d < Math.abs(taps[best] - delay - b))) best = i;
      });
      if (best < 0) return null;
      used[best] = true;
      return taps[best] - delay - b;
    });
    var hits = offsets.filter(function (o) { return o !== null; }).length;
    var extra = used.filter(function (u) { return !u; }).length;
    return { hits: hits, extra: extra, score: Math.max(0, hits - extra), offsets: offsets };
  }

  var Music = {
    STEPS: STEPS, KEYS: KEYS, OCTAVE_KEYS: OCTAVE_KEYS,
    parse: parse, name: name, midi: midi, diatonic: diatonic, fromDiatonic: fromDiatonic, abc: abc,
    staffPlace: staffPlace, atPosition: atPosition, pitchClass: pitchClass,
    keyNote: keyNote, shiftOctave: shiftOctave,
    median: median, tapDelay: tapDelay, judgeTaps: judgeTaps
  };
  if (typeof module !== "undefined" && module.exports) module.exports = Music;
  else root.FlameMusic = Music;
})(this);
