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
     check      how many questions and how many tapping exercises Check has */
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
      check: { questions: 0, taps: 5 },
      rhythm: spec(FOUR, { groups: ["q"], bpm: 80, tempos: [70, 80, 90, 100, 76] }),
      learn: [
        { text: "learn.rhythm-1.1", example: { bars: [["q", "q", "q", "q"], ["q", "q", "q", "q"]], meter: "4/4", bpm: 80, clicksOnly: true } },
        { text: "learn.rhythm-1.2" },
        { text: "learn.tapping" }
      ] },
    { id: "rhythm-2", name: "lesson.rhythm-2", next: "rhythm-3", counting: "beats", questions: ["bar"],
      check: { questions: 4, taps: 4 },
      rhythm: spec(FOUR, { groups: ["q"], bpm: 80 }),
      learn: [
        { text: "learn.rhythm-2.1", example: { bars: [["q", "q", "q", "q"]], meter: "4/4", bpm: 80 } },
        { text: "learn.rhythm-2.2", example: { bars: [["q", "q", "q", "q"], ["q", "q", "q", "q"]], meter: "4/4", bpm: 80 } },
        { text: "learn.rhythm-2.3" }
      ] },
    { id: "rhythm-3", name: "lesson.rhythm-3", next: "rhythm-4", counting: "beats", hold: true, questions: ["value", "bar"],
      check: { questions: 4, taps: 4 },
      rhythm: spec(FOUR, { groups: ["q", "h"], must: ["h"], bpm: 80 }),
      learn: [
        { text: "learn.rhythm-3.1", example: { bars: [["h", "h"]], meter: "4/4", bpm: 80 } },
        { text: "learn.rhythm-3.2", example: { bars: [["q", "q", "h"], ["h", "q", "q"]], meter: "4/4", bpm: 80 } },
        { text: "learn.holding" }
      ] },
    { id: "rhythm-4", name: "lesson.rhythm-4", next: "rhythm-5", counting: "beats", hold: true, questions: ["value", "bar"],
      check: { questions: 4, taps: 4 },
      rhythm: spec(FOUR, { groups: ["q", "h", "w"], must: ["w"], bpm: 80 }),
      learn: [
        { text: "learn.rhythm-4.1", example: { bars: [["w"], ["h", "h"]], meter: "4/4", bpm: 80 } },
        { text: "learn.rhythm-4.2", example: { bars: [["h", "q", "q"], ["w"]], meter: "4/4", bpm: 80 } }
      ] },
    { id: "rhythm-5", name: "lesson.rhythm-5", next: "rhythm-6", counting: "beats", hold: true, questions: ["value", "bar"],
      check: { questions: 4, taps: 4 },
      rhythm: spec(FOUR, { groups: ["q", "h", "rq", "rh", "rw"], must: ["rq", "rh"], bpm: 80 }),
      learn: [
        { text: "learn.rhythm-5.1", example: { bars: [["q", "rq", "q", "rq"], ["q", "q", "rh"]], meter: "4/4", bpm: 80 } },
        { text: "learn.rhythm-5.2", example: { bars: [["h", "q", "q"], ["rw"]], meter: "4/4", bpm: 80 } }
      ] },
    { id: "rhythm-6", name: "lesson.rhythm-6", next: "rhythm-7", counting: "halves", hold: true, questions: ["value", "bar"],
      check: { questions: 4, taps: 4 },
      rhythm: spec(FOUR, { groups: ["q", "ee", "h", "rq"], must: ["ee"], bpm: 66 }),
      learn: [
        { text: "learn.rhythm-6.1", example: { bars: [["e", "e", "e", "e", "e", "e", "e", "e"]], meter: "4/4", bpm: 66 } },
        { text: "learn.rhythm-6.2", example: { bars: [["q", "e", "e", "q", "e", "e"], ["e", "e", "q", "h"]], meter: "4/4", bpm: 66 } }
      ] },
    { id: "rhythm-7", name: "lesson.rhythm-7", next: "rhythm-8", counting: "halves", hold: true, questions: ["value", "bar"],
      check: { questions: 4, taps: 4 },
      rhythm: spec(THREE, { groups: ["q", "h", "dh", "ee", "rq"], must: ["dh", "h"], bpm: 80 }),
      learn: [
        { text: "learn.rhythm-7.1", example: { bars: [["q", "q", "q"], ["q", "q", "q"]], meter: "3/4", bpm: 80 } },
        { text: "learn.rhythm-7.2", example: { bars: [["dh"], ["h", "q"]], meter: "3/4", bpm: 80 } }
      ] },
    { id: "rhythm-8", name: "lesson.rhythm-8", next: "rhythm-r", counting: "halves", hold: true, questions: ["value", "bar"],
      check: { questions: 4, taps: 4 },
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

  function find(id) {
    for (var i = 0; i < LESSONS.length; i++) if (LESSONS[i].id === id) return LESSONS[i];
    return null;
  }

  var Lessons = { LESSONS: LESSONS, find: find };
  if (typeof module !== "undefined" && module.exports) module.exports = Lessons;
  else root.FlameLessons = Lessons;
})(this);
