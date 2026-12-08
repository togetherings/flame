/* Rhythms: making them, writing them as ABC notation, timing them, and judging a learner's taps.
   No page in sight, so tests/unit.js runs it in Node.

   A rhythm is a list of bars; a bar is a list of written notes and rests, each one of these codes (code, not a
   file format: what learners see is always ABC):
     "w" whole  "h" half  "dh" dotted half  "q" quarter  "dq" dotted quarter  "e" eighth
     "rw" whole rest  "rh" half rest  "rq" quarter rest
   and a note ending in "-" ("q-") is tied to the next one, as in ABC. */
(function (root) {
  "use strict";

  var BEATS = { w: 4, h: 2, dh: 3, q: 1, dq: 1.5, e: 0.5, rw: 4, rh: 2, rq: 1 };
  var ABC = { w: "B8", h: "B4", dh: "B6", q: "B2", dq: "B3", e: "B", rw: "z8", rh: "z4", rq: "z2" };

  /** A code as {value, beats, rest, tie}. */
  function symbol(code) {
    var tie = code.charAt(code.length - 1) === "-", v = tie ? code.slice(0, -1) : code;
    if (!Object.prototype.hasOwnProperty.call(BEATS, v)) throw new Error("not a note or rest: " + code);
    return { value: v, beats: BEATS[v], rest: v.charAt(0) === "r", tie: tie };
  }

  function barBeats(bar) {
    return bar.reduce(function (sum, code) { return sum + symbol(code).beats; }, 0);
  }

  /** The rhythm in ABC notation, on a one-line percussion staff. An eighth note that starts halfway through a
      beat is beamed to the note before it, as music is written. With {mark: i}, the i-th note or rest (counted
      over every bar) gets an arrow above it, an ABC annotation ("^▼"). */
  function toAbc(bars, meter, opts) {
    var k = 0, markAt = opts && opts.mark !== undefined ? opts.mark : -1;
    var body = bars.map(function (bar) {
      var at = 0, out = "";
      bar.forEach(function (code, i) {
        var s = symbol(code), off = at % 1 !== 0;
        out += (i === 0 || (s.value === "e" && off) ? "" : " ") + (k === markAt ? '"^▼"' : "") + ABC[s.value] + (s.tie ? "-" : "");
        k += 1;
        at += s.beats;
      });
      return out;
    }).join(" | ");
    return "X:1\nM:" + meter + "\nL:1/8\n%%stretchlast 1\nK:C clef=perc stafflines=1\n" + body + " |]\n";
  }

  /** Every written note and rest in order, with its start and length in beats from the first bar's start:
      [{index, beats, at, rest, tie, tiedIn}]. tiedIn: the note continues one tied to it (no new tap). */
  function symbols(bars) {
    var list = [], at = 0, tieIn = false;
    bars.forEach(function (bar) {
      bar.forEach(function (code) {
        var s = symbol(code);
        list.push({ index: list.length, value: s.value, beats: s.beats, at: at, rest: s.rest, tie: s.tie, tiedIn: tieIn });
        tieIn = s.tie;
        at += s.beats;
      });
    });
    return list;
  }

  /** The notes to tap: [{at, beats, symbols: [indexes]}], one for each note, with tied notes joined into one. */
  function notes(bars) {
    var out = [];
    symbols(bars).forEach(function (s) {
      if (s.rest) return;
      if (s.tiedIn && out.length) {
        var last = out[out.length - 1];
        last.beats += s.beats;
        last.symbols.push(s.index);
      } else out.push({ at: s.at, beats: s.beats, symbols: [s.index] });
    });
    return out;
  }

  /** How far apart taps should be, at least: the window either side of a note that counts as on time is
      at most `most` ms, and less than half the shortest gap between notes, so a tap can only match one note. */
  function window(notesMs, most) {
    var gap = Infinity;
    for (var i = 1; i < notesMs.length; i++) gap = Math.min(gap, notesMs[i].at - notesMs[i - 1].at);
    return Math.min(most, gap * 0.4);
  }

  /** Judges presses against notes (all in ms, on one clock). notesMs: [{at, end, hold}], where hold says the
      note is long enough that letting go too soon counts (2 beats or more, from the lesson on half notes).
      presses: [{down, up}] (up null if still held). `delay` (the device's, from the count-in) is taken off
      each press.
      Each note takes the nearest press within the window that no note has taken. A held note (hold: true)
      must be held until its holdUntil (see holdUntil below), or 3/4 of its length if none is given. Presses left over are extra, and each takes a note away, so tapping all
      the time doesn't pass (taps during rests are extra too).
      Returns {results: ["ok" | "miss" | "short"], hits, extra, score (0 to 1)}. */
  function judge(notesMs, presses, delay, most) {
    var w = window(notesMs, most === undefined ? 150 : most);
    var used = presses.map(function () { return false; });
    var results = notesMs.map(function (n) {
      var best = -1;
      presses.forEach(function (p, i) {
        if (used[i]) return;
        var d = Math.abs(p.down - delay - n.at);
        if (d <= w && (best < 0 || d < Math.abs(presses[best].down - delay - n.at))) best = i;
      });
      if (best < 0) return "miss";
      used[best] = true;
      var up = presses[best].up;
      var until = n.holdUntil !== undefined ? n.holdUntil : n.at + (n.end - n.at) * 0.75;
      if (n.hold && up !== null && up - delay < until) return "short";
      return "ok";
    });
    var hits = results.filter(function (r) { return r === "ok"; }).length;
    var extra = used.filter(function (u) { return !u; }).length;
    return { results: results, hits: hits, extra: extra,
      score: notesMs.length ? Math.max(0, hits - extra) / notesMs.length : 0 };
  }

  /** How long a long note must be held (ms on the clock its start is on): into its last beat, less `grace` ms,
      since learners let go early to be ready for the next note, and screens and keyboards add delay. A half
      note must be held past its first beat, a whole note past its third. */
  function holdUntil(at, beats, beatMs, grace) {
    return at + (beats - 1) * beatMs - (grace === undefined ? 150 : grace);
  }

  // ---- Making rhythms for a lesson

  /** Groups of notes that go together, by beats: a lesson picks from the ones it has taught. */
  var GROUPS = {
    q: ["q"], h: ["h"], w: ["w"], dh: ["dh"], ee: ["e", "e"], dqe: ["dq", "e"],
    rq: ["rq"], rh: ["rh"], rw: ["rw"]
  };
  function groupBeats(g) { return barBeats(GROUPS[g]); }

  /** One bar of `beats` beats from the groups allowed. Halves and longer start on a strong beat (1 or 3 in 4/4,
      1 in 3/4), as beginners' music is written; dotted quarter and eighth start on a beat. */
  function makeBar(groups, beats, random) {
    for (var tries = 0; tries < 200; tries++) {
      var bar = [], at = 0, ok = true;
      while (at < beats && ok) {
        var fits = groups.filter(function (g) {
          var b = groupBeats(g);
          if (at + b > beats) return false;
          if (b >= 2 && at % 2 !== 0 && !(beats === 3 && b === 2 && at === 1)) return false;
          return true;
        });
        if (!fits.length) { ok = false; break; }
        var g = fits[Math.floor(random() * fits.length)];
        bar = bar.concat(GROUPS[g]);
        at += groupBeats(g);
      }
      if (ok && at === beats) return bar;
    }
    throw new Error("no bar of " + beats + " beats from " + groups.join(" "));
  }

  /** A rhythm of `count` bars for a lesson: {groups, beats, must, tie}. It has at least one of the `must`
      groups (what the lesson teaches), and with `tie`, a note tied over the bar line. It has at least one note,
      unless `silent` (a bar for a question may be a whole rest). */
  function makeRhythm(spec, count, random, silent) {
    for (var tries = 0; tries < 500; tries++) {
      var bars = [];
      for (var i = 0; i < count; i++) bars.push(makeBar(spec.groups, spec.beats, random));
      if (spec.tie && count > 1) {
        var end = bars[0][bars[0].length - 1], start = bars[1][0];
        if (symbol(end).rest || symbol(start).rest || end === "e" || start === "e") continue;
        bars[0][bars[0].length - 1] = end + "-";
      }
      var flat = [].concat.apply([], bars).join(" ");
      var has = !spec.must || spec.must.some(function (g) { return (" " + flat + " ").indexOf(" " + GROUPS[g].join(" ") + " ") >= 0; });
      if (spec.tie) has = has || flat.indexOf("-") >= 0;
      if (has && (silent || notes(bars).length)) return bars;
    }
    throw new Error("no rhythm for " + JSON.stringify(spec));
  }

  /** One bar with `value` in it (a note or rest code), from whichever of `specs` (a lesson's rhythm, or a
      list of them) has a group that uses it: {bars, spec, at (where the value is)}. */
  function barWith(specs, value, random) {
    var list = (Array.isArray(specs) ? specs : [specs]).filter(function (s) {
      return s.groups.some(function (g) { return GROUPS[g].indexOf(value) >= 0; });
    });
    if (!list.length) throw new Error("no rhythm uses " + value);
    var spec = list[Math.floor(random() * list.length)];
    var group = spec.groups.filter(function (g) { return GROUPS[g].indexOf(value) >= 0; })[0];
    var must = {};
    Object.keys(spec).forEach(function (k) { must[k] = spec[k]; });
    must.must = [group];
    must.tie = false;
    var bars = makeRhythm(must, 1, random, true);
    return { bars: bars, spec: spec, at: bars[0].indexOf(value) };
  }

  /** A random number generator from a seed (for tests that need the same rhythms every time). */
  function seeded(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var Rhythm = { BEATS: BEATS, GROUPS: GROUPS, symbol: symbol, barBeats: barBeats, toAbc: toAbc, symbols: symbols,
    notes: notes, window: window, judge: judge, holdUntil: holdUntil, makeBar: makeBar, makeRhythm: makeRhythm,
    barWith: barWith, seeded: seeded };
  if (typeof module !== "undefined" && module.exports) module.exports = Rhythm;
  else root.FlameRhythm = Rhythm;
})(this);
