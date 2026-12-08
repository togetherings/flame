/* FLAME's lessons. Each is a package of its own (edugame.json "packages"), so its own zip, Kolibri resource and
   scoreboard; the package's config names the lesson ({"lesson": "rhythm-3"}). DESIGN.md has the whole plan.

   A lesson:
     id         its scoreboard: never change it after a release
     name       the word for its title
     next       the lesson that follows it in its path (named on the result screen)
     learn      its Learn pages: [{text: word, example: {bars, meter, bpm}}]. A page's text is a word in
                lang/*.json; **bold** works. An example is drawn and can be played ("Listen").
     rhythm     what its rhythms are made of: {groups, must, beats (in a bar), meter, bpm, tie}
     hold       letting go of a long note (2 beats or more) too soon counts
     counting   what the counting shows as it plays: "beats" (1 2 3 4) or "halves" (1 and 2 and)
     questions  the kinds of question in Try and Check, besides tapping: "bar" (how many beats in this bar),
                "value" (how many beats does this note or rest last)
     practise   how many questions and rhythms to tap Try has (a review has none: it goes straight to its check)
     check      how many questions and rhythms to tap Check has */
(function (root) {
  "use strict";

  var FOUR = { beats: 4, meter: "4/4" }, THREE = { beats: 3, meter: "3/4" };
  function spec(base, more) {
    var out = {};
    [base, more].forEach(function (o) { Object.keys(o).forEach(function (k) { out[k] = o[k]; }); });
    return out;
  }

  var LESSONS = [
    { id: "rhythm-1", name: "lesson.rhythm-1", next: "rhythm-2", counting: "beats", questions: [],
      practise: { questions: 0, taps: 2 }, check: { questions: 0, taps: 4 },
      rhythm: spec(FOUR, { groups: ["q"], bpm: 80, tempos: [70, 80, 90, 100, 76] }),
      learn: [
        { text: "learn.rhythm-1.1", example: { bars: [["q", "q", "q", "q"], ["q", "q", "q", "q"]], meter: "4/4", bpm: 80, clicksOnly: true } },
        { text: "learn.rhythm-1.2" },
        { text: "learn.tapping" }
      ] },
    { id: "rhythm-2", name: "lesson.rhythm-2", next: "rhythm-3", counting: "beats", questions: ["bar"],
      practise: { questions: 1, taps: 1 }, check: { questions: 2, taps: 3 },
      rhythm: spec(FOUR, { groups: ["q"], bpm: 80 }),
      learn: [
        { text: "learn.rhythm-2.1", example: { bars: [["q", "q", "q", "q"]], meter: "4/4", bpm: 80 } },
        { text: "learn.rhythm-2.2", example: { bars: [["q", "q", "q", "q"], ["q", "q", "q", "q"]], meter: "4/4", bpm: 80 } },
        { text: "learn.rhythm-2.3" }
      ] },
    { id: "rhythm-3", name: "lesson.rhythm-3", next: "rhythm-4", counting: "beats", hold: true, questions: ["value", "bar"],
      practise: { questions: 1, taps: 1 }, check: { questions: 2, taps: 3 },
      rhythm: spec(FOUR, { groups: ["q", "h"], must: ["h"], bpm: 80 }),
      learn: [
        { text: "learn.rhythm-3.1", example: { bars: [["h", "h"]], meter: "4/4", bpm: 80 } },
        { text: "learn.rhythm-3.2", example: { bars: [["q", "q", "h"], ["h", "q", "q"]], meter: "4/4", bpm: 80 } },
        { text: "learn.holding" }
      ] },
    { id: "rhythm-4", name: "lesson.rhythm-4", next: "rhythm-5", counting: "beats", hold: true, questions: ["value", "bar"],
      practise: { questions: 1, taps: 1 }, check: { questions: 2, taps: 3 },
      rhythm: spec(FOUR, { groups: ["q", "h", "w"], must: ["w"], bpm: 80 }),
      learn: [
        { text: "learn.rhythm-4.1", example: { bars: [["w"], ["h", "h"]], meter: "4/4", bpm: 80 } },
        { text: "learn.rhythm-4.2", example: { bars: [["h", "q", "q"], ["w"]], meter: "4/4", bpm: 80 } }
      ] },
    { id: "rhythm-5", name: "lesson.rhythm-5", next: "rhythm-6", counting: "beats", hold: true, questions: ["value", "bar"],
      practise: { questions: 1, taps: 1 }, check: { questions: 2, taps: 3 },
      rhythm: spec(FOUR, { groups: ["q", "h", "rq", "rh", "rw"], must: ["rq", "rh"], bpm: 80 }),
      learn: [
        { text: "learn.rhythm-5.1", example: { bars: [["q", "rq", "q", "rq"], ["q", "q", "rh"]], meter: "4/4", bpm: 80 } },
        { text: "learn.rhythm-5.2", example: { bars: [["h", "q", "q"], ["rw"]], meter: "4/4", bpm: 80 } }
      ] },
    { id: "rhythm-6", name: "lesson.rhythm-6", next: "rhythm-7", counting: "halves", hold: true, questions: ["value", "bar"],
      practise: { questions: 1, taps: 1 }, check: { questions: 2, taps: 3 },
      rhythm: spec(FOUR, { groups: ["q", "ee", "h", "rq"], must: ["ee"], bpm: 66 }),
      learn: [
        { text: "learn.rhythm-6.1", example: { bars: [["e", "e", "e", "e", "e", "e", "e", "e"]], meter: "4/4", bpm: 66 } },
        { text: "learn.rhythm-6.2", example: { bars: [["q", "e", "e", "q", "e", "e"], ["e", "e", "q", "h"]], meter: "4/4", bpm: 66 } }
      ] },
    { id: "rhythm-7", name: "lesson.rhythm-7", next: "rhythm-8", counting: "halves", hold: true, questions: ["value", "bar"],
      practise: { questions: 1, taps: 1 }, check: { questions: 2, taps: 3 },
      rhythm: spec(THREE, { groups: ["q", "h", "dh", "ee", "rq"], must: ["dh", "h"], bpm: 80 }),
      learn: [
        { text: "learn.rhythm-7.1", example: { bars: [["q", "q", "q"], ["q", "q", "q"]], meter: "3/4", bpm: 80 } },
        { text: "learn.rhythm-7.2", example: { bars: [["dh"], ["h", "q"]], meter: "3/4", bpm: 80 } }
      ] },
    { id: "rhythm-8", name: "lesson.rhythm-8", next: "rhythm-r", counting: "halves", hold: true, questions: ["value", "bar"],
      practise: { questions: 1, taps: 1 }, check: { questions: 2, taps: 3 },
      rhythm: spec(FOUR, { groups: ["q", "h", "ee", "dqe"], must: ["dqe"], tie: true, bpm: 66 }),
      learn: [
        { text: "learn.rhythm-8.1", example: { bars: [["dq", "e", "q", "q"], ["dq", "e", "h"]], meter: "4/4", bpm: 66 } },
        { text: "learn.rhythm-8.2", example: { bars: [["q", "q", "h-"], ["h", "q", "q"]], meter: "4/4", bpm: 66 } }
      ] },
    { id: "rhythm-r", name: "lesson.rhythm-r", next: "staff-1", counting: "halves", hold: true, review: true, questions: ["value", "bar"],
      check: { questions: 4, taps: 6 },
      rhythm: [
        spec(FOUR, { groups: ["q", "h", "w", "rq", "rh"], bpm: 80 }),
        spec(FOUR, { groups: ["q", "ee", "h", "rq"], must: ["ee"], bpm: 66 }),
        spec(THREE, { groups: ["q", "h", "dh", "ee", "rq"], bpm: 80 }),
        spec(FOUR, { groups: ["q", "h", "ee", "dqe"], must: ["dqe"], tie: true, bpm: 66 })
      ],
      learn: [] }
  ];

  // ---- The staff and the keyboard: no clef yet. A Learn example here is {staff: [positions], labels, piano,
  // mirror (keys played show on the staff), play (Show me plays the staff's notes in turn), show (Show me lights
  // these groups of keys in turn)}. "notes" lessons ask questions from js/staffq.js; piano: the piano shows in
  // Try and Check. names: the note names taught so far; newNames: the ones this lesson asks most about.
  function notes(id, name, next, questions, learn, more) {
    var lesson = { id: id, name: name, next: next, kind: "notes", questions: questions, learn: learn,
      practise: { questions: 3 }, check: { questions: 6 }, piano: true, names: [], newNames: [] };
    Object.keys(more || {}).forEach(function (k) { lesson[k] = more[k]; });
    return lesson;
  }
  var CDE = ["C", "D", "E"], ALL = ["C", "D", "E", "F", "G", "A", "B"];
  LESSONS.push(
    notes("staff-1", "lesson.staff-1", "staff-2", ["linespace", "whichline"], [
      { text: "learn.staff-1.1", example: { staff: [0, 2, 4, 6, 8], labels: ["1", "2", "3", "4", "5"] } },
      { text: "learn.staff-1.2", example: { staff: [1, 3, 5, 7], labels: ["1", "2", "3", "4"] } },
      { text: "learn.staff-1.3", example: { staff: [2, 5], labels: ["learn.on_line", "learn.in_space"] } },
      { text: "learn.mirror", example: { staff: [], piano: true, mirror: true } }
    ], { piano: false }),
    notes("staff-2", "lesson.staff-2", "staff-3", ["higher", "direction"], [
      { text: "learn.staff-2.1", example: { staff: [0, 2, 4, 6, 8], play: true, piano: true } },
      { text: "learn.staff-2.2", example: { staff: [8, 6, 4, 2, 0], play: true, piano: true } },
      { text: "learn.staff-2.3", example: { staff: [], piano: true, mirror: true } }
    ]),
    notes("staff-3", "lesson.staff-3", "staff-4", ["stepskip", "playstep"], [
      { text: "learn.staff-3.1", example: { staff: [0, 1, 2, 3, 4], play: true, piano: true } },
      { text: "learn.staff-3.2", example: { staff: [0, 2, 4, 6, 8], play: true, piano: true } },
      { text: "learn.staff-3.3", example: { staff: [2, 3, 2, 4], play: true, piano: true } }
    ]),
    notes("staff-4", "lesson.staff-4", "staff-5", ["group", "whichgroup"], [
      { text: "learn.staff-4.1", example: { piano: true, show: [[61, 63], [66, 68, 70], [73, 75]] } },
      { text: "learn.staff-4.2", example: { piano: true, mirror: false } }
    ]),
    notes("staff-5", "lesson.staff-5", "staff-6", ["findname", "namekey", "middlec"], [
      { text: "learn.staff-5.1", example: { piano: true, show: [[60], [72]] } },
      { text: "learn.staff-5.2", example: { piano: true, show: [[60]] } },
      { text: "learn.staff-5.3", example: { piano: true, show: [[60], [62], [64], [72], [74], [76]] } }
    ], { names: CDE, newNames: CDE }),
    notes("staff-6", "lesson.staff-6", "staff-7", ["findname", "namekey"], [
      { text: "learn.staff-6.1", example: { piano: true, show: [[65], [67], [69], [71]] } },
      { text: "learn.staff-6.2", example: { piano: true, show: [[60], [62], [64], [65], [67], [69], [71], [72]] } }
    ], { names: ALL, newNames: ["F", "G", "A", "B", "F", "G", "A", "B", "C", "D", "E"] }),
    notes("staff-7", "lesson.staff-7", "staff-r", ["halfwhole", "playhalf"], [
      { text: "learn.staff-7.1", example: { piano: true, show: [[60, 61], [61, 62], [64, 65]] } },
      { text: "learn.staff-7.2", example: { piano: true, show: [[60, 62], [62, 64], [65, 67]] } },
      { text: "learn.staff-7.3", example: { piano: true, show: [[64, 65], [71, 72]] } },
      { text: "learn.staff-7.4", example: { staff: [-1, 0, 1], play: true, piano: true } },
      { text: "learn.paths" }
    ], { names: ALL }),
    notes("staff-r", "lesson.staff-r", "treble-1", ["linespace", "whichline", "higher", "stepskip", "playstep",
      "whichgroup", "findname", "namekey", "halfwhole", "playhalf"], [], {
      review: true, practise: { questions: 0 }, check: { questions: 10 }, names: ALL, newNames: ALL })
  );

  function find(id) {
    for (var i = 0; i < LESSONS.length; i++) if (LESSONS[i].id === id) return LESSONS[i];
    return null;
  }

  var Lessons = { LESSONS: LESSONS, find: find };
  if (typeof module !== "undefined" && module.exports) module.exports = Lessons;
  else root.FlameLessons = Lessons;
})(this);
