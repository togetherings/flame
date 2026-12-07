/* FLAME: Fundamentals of Learning and Applying Musical Elements. A Scored Game: each lesson is a scoreboard of
   its own (its id is the board), and a total board counts the lessons passed. A round's score is a percentage
   (questions right, or beats on time); EduGame times it, keeps the learner's best on that lesson, and reports
   it to the platform. DESIGN.md has the whole plan: lessons, the standards used, and the keyboard.

   Lessons so far:
   - staff:      the staff without names. Is the note on a line or in a space? Is the second note higher or lower?
   - landmarks:  treble G, middle C (in both clefs), and bass F, named with buttons or played on the piano.
   - beat:       tap along with a metronome, after a count-in that measures the device's delay.

   Help that steps back: a hint until the learner knows a lesson (a best of 90%), or as they choose in
   Options (EduGame.addHelpOption). */
(function () {
  "use strict";
  var M = window.FlameMusic, Sound = window.FlameSound, t = EduGame.t;
  var $ = function (id) { return document.getElementById(id); };

  // A lesson's id is its scoreboard: never change one once learners have played.
  var LESSONS = [
    { id: "staff", name: "lesson.staff", kind: "questions", make: staffQuestions },
    { id: "landmarks", name: "lesson.landmarks", kind: "questions", make: landmarkQuestions, piano: true },
    { id: "beat", name: "lesson.beat", kind: "beat" }
  ];
  var QUESTIONS = 10, PASS = 80, KNOWN = 90;
  var BEAT = { bpm: 80, countIn: 4, beats: 8, window: 150 };   // ms either side of a beat that counts as on time

  var results = {};          // board -> the learner's kept result: {score, time, plays}
  var lesson = null, questions = [], n = 0, right = 0, question = null, last = null, waiting = false;

  EduGame.addHelpOption();   // Options: Help - Until I know it / Always / Never

  var piano = window.FlamePiano.create($("piano"), { onNote: function (midi) { pianoNote(midi); } });

  function screen(name) {
    ["levels", "play", "done"].forEach(function (id) { $(id).hidden = id !== name; });
  }
  function passed(id) { return !!(results[id] && results[id].score >= PASS); }
  function following(ls) { return LESSONS[LESSONS.indexOf(ls) + 1] || null; }
  function helpOn() { return EduGame.helpOn(!!(results[lesson.id] && results[lesson.id].score >= KNOWN)); }
  function clock(seconds) {
    var s = Math.round(seconds || 0);
    return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
  }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), x = list[i];
      list[i] = list[j]; list[j] = x;
    }
    return list;
  }

  // ---- Drawing music: ABC notation, drawn by abcjs
  function draw(abc, label) {
    var el = $("music");
    el.textContent = "";
    var holder = document.createElement("div");
    el.appendChild(holder);
    window.ABCJS.renderAbc(holder, abc, {
      add_classes: true, staffwidth: 150, scale: 1, paddingtop: 8, paddingbottom: 8, paddingleft: 0,
      paddingright: 0, responsive: "resize", selectTypes: false
    });
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", label);
    el.setAttribute("data-abc", abc);
  }
  // A tune stretched across the box. Questions put invisible rests (x) round their notes to space them out,
  // and have no bar line.
  function tune(clef, body, meter) {
    return "X:1\n" + (meter ? "M:" + meter + "\n" : "M:none\n") + "L:1/1\n%%stretchlast 1\nK:C clef=" + clef + "\n" +
      (meter ? body + "|]" : "x " + body + " x") + "\n";
  }

  // ---- The lessons' questions
  // Questions come from a balanced deck: each answer as often as the others, shuffled, and never the same
  // question twice in a row.
  function deck(items, count) {
    var list = [];
    while (list.length < count) list = list.concat(shuffle(items.slice()));
    list = list.slice(0, count);
    for (var tries = 0; tries < 50 && repeats(list); tries++) shuffle(list);
    return list;
  }
  function repeats(list) {
    for (var i = 1; i < list.length; i++) if (list[i] === list[i - 1]) return true;
    return false;
  }
  function position(line) {             // a staff position from -1 to 9 on a line (even) or in a space (odd)
    var p;
    do { p = -1 + Math.floor(Math.random() * 11); } while ((p % 2 === 0) !== line);
    return p;
  }

  // The staff: notes on the staff and next to it (positions -1 to 9), drawn with no clef, so no names.
  // 6 line-or-space questions (3 of each) and 4 higher-or-lower ones (2 of each).
  function staffQuestions() {
    var list = deck(["line", "space"], 6).map(function (a) { return { kind: "line", notes: [position(a === "line")] }; });
    deck(["higher", "lower"], 4).forEach(function (a) {
      var p, q;
      do { p = -1 + Math.floor(Math.random() * 11); q = -1 + Math.floor(Math.random() * 11); } while (p === q);
      if ((q > p) !== (a === "higher")) { var x = p; p = q; q = x; }
      list.push({ kind: "higher", notes: [p, q] });
    });
    return shuffle(list);
  }

  // Landmark notes: each has a hint for while the learner learns them. Each comes up 2 or 3 times in 10.
  var LANDMARKS = [
    { clef: "treble", note: "G4", hint: "hint.treble_g" },
    { clef: "treble", note: "C4", hint: "hint.treble_c" },
    { clef: "bass", note: "C4", hint: "hint.bass_c" },
    { clef: "bass", note: "F3", hint: "hint.bass_f" }
  ];
  function landmarkQuestions() {
    return deck(LANDMARKS, QUESTIONS).map(function (lm) { return { kind: "name", landmark: lm }; });
  }

  // ---- The lessons list
  function showLevels(focusId) {
    piano.hide();
    var list = $("level-list"), next = null;
    LESSONS.forEach(function (ls) { if (!next && !passed(ls.id)) next = ls.id; });
    list.textContent = "";
    LESSONS.forEach(function (ls, i) {
      var r = results[ls.id], b = document.createElement("button");
      b.type = "button";
      b.className = "level" + (passed(ls.id) ? " passed" : "") + (ls.id === next ? " next" : "");
      b.setAttribute("data-level", ls.id);
      b.setAttribute("data-number", String(i + 1));
      [["num", String(i + 1)], ["name", t(ls.name)],
       ["status", r ? t("best", { score: r.score, time: clock(r.time) }) : t("not_played")],
       passed(ls.id) ? ["badge done", t("passed_badge")] : ls.id === next ? ["badge", t("next_badge")] : null
      ].forEach(function (part) {
        if (!part) return;
        var s = document.createElement("span");
        s.className = part[0];
        s.textContent = part[1];
        b.appendChild(s);
      });
      b.addEventListener("click", function () { startLesson(ls); });
      var li = document.createElement("li");
      li.appendChild(b);
      list.appendChild(li);
    });
    screen("levels");
    var f = focusId && list.querySelector('[data-level="' + focusId + '"]');
    if (f) f.focus();
  }
  EduGame.arrowNav($("level-list"), "button.level", { numbers: true });

  // ---- A round
  function startLesson(ls) {
    lesson = ls; n = 0; right = 0; last = null;
    Sound.start();                          // a tap started the lesson, so sound may start
    $("feedback").textContent = "";
    $("answers").textContent = "";
    $("hint").textContent = "";
    $("beat").hidden = ls.kind !== "beat";
    EduGame.start({ board: ls.id }).then(function () {
      screen("play");
      if (ls.kind === "beat") return beatReady();
      questions = ls.make();
      if (ls.piano) piano.show(60); else piano.hide();
      next();
    });
  }

  function next() {
    question = questions[n];
    n += 1;
    waiting = false;
    $("progress").textContent = t("progress", { n: n, total: QUESTIONS });
    showQuestion();
    $("question").focus();
  }

  function showQuestion() {
    var q = question, help = helpOn();
    $("answers").textContent = "";
    if (q.kind === "line") {
      var note = M.atPosition(q.notes[0], "treble");
      $("question").textContent = t("q.line");
      draw(tune("none", M.abc(note)), t("music.one_note"));
      answers([["line", "a.line"], ["space", "a.space"]]);
      $("hint").textContent = help ? t("hint.line") : "";
    } else if (q.kind === "higher") {
      $("question").textContent = t("q.higher");
      draw(tune("none", M.abc(M.atPosition(q.notes[0], "treble")) + " x " + M.abc(M.atPosition(q.notes[1], "treble"))),
        t("music.two_notes"));
      answers([["higher", "a.higher"], ["lower", "a.lower"]]);
      $("hint").textContent = help ? t("hint.higher") : "";
    } else {
      var lm = q.landmark;
      $("question").textContent = t("q.name");
      draw(tune(lm.clef, M.abc(lm.note)), t(lm.clef === "treble" ? "music.treble_note" : "music.bass_note"));
      answers(M.STEPS.map(function (s) { return [s, "note." + s]; }));
      $("hint").textContent = help ? t(lm.hint) + " " + t("hint.piano") : t("hint.piano");
    }
    $("music").setAttribute("data-answer", answerOf(q));   // for the tests: what a right answer is
  }

  function answerOf(q) {
    if (q.kind === "line") return M.staffPlace(M.atPosition(q.notes[0], "treble"), "treble").line ? "line" : "space";
    if (q.kind === "higher") return q.notes[1] > q.notes[0] ? "higher" : "lower";
    return M.parse(q.landmark.note).step;
  }

  function answers(list) {
    var box = $("answers");
    list.forEach(function (a, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "answer";
      b.setAttribute("data-answer", a[0]);
      b.setAttribute("data-number", String(i + 1));
      b.textContent = t(a[1]);
      b.addEventListener("click", function () { answer(a[0]); });
      box.appendChild(b);
    });
  }
  EduGame.arrowNav($("answers"), "button.answer", { numbers: true });

  // A note played on the piano answers a "name the note" question, in any octave.
  function pianoNote(midi) {
    if ($("play").hidden || !question || question.kind !== "name" || waiting) return;
    var pc = M.pitchClass(midi), step = null;
    M.STEPS.forEach(function (s) { if (M.pitchClass(M.midi(s + "4")) === pc) step = s; });
    answer(step || "sharp");
  }

  function answer(value) {
    if (waiting) return;
    waiting = true;
    var want = answerOf(question), ok = value === want;
    if (ok) right += 1;
    var said = question.kind === "name" ? t("note." + want) : t("a." + want);
    $("feedback").textContent = ok ? t("right") : t("wrong", { answer: said });
    $("feedback").className = "feedback " + (ok ? "good" : "bad");
    EduGame.say($("feedback").textContent);
    if (n < QUESTIONS) return setTimeout(next, ok ? 500 : 1200);
    var got = right;
    setTimeout(function () { finish(Math.round(got / QUESTIONS * 100), function () { return t("result", { right: got, total: QUESTIONS }); }); }, 600);
  }

  function finish(score, resultText, marks) {
    var id = lesson.id, hadOne = !!results[id], pass = score >= PASS;
    piano.hide();
    // passed: false keeps a round below the pass mark off the scoreboard, and the platform's status as it was.
    EduGame.finish({ score: score }, { passed: pass }).then(function (r) {
      if (r && r.kept) results[id] = r.kept;
      last = { score: score, text: resultText, marks: marks || "", seconds: r ? r.seconds : 0, passed: pass,
        newBest: hadOne && !!(r && r.newBest) };
      showDone();
      screen("done");
      $(pass && following(lesson) ? "next-level" : "again").focus();
      $("feedback").textContent = "";
    });
  }

  // ---- Keep the beat: a count-in of 4 clicks, then 8 beats to tap on, all at 80 beats a minute.
  var beat = null;
  function beatReady() {
    piano.hide();
    $("progress").textContent = "";
    $("question").textContent = t("q.beat");
    draw(tune("perc", "B/4 B/4 B/4 B/4 | B/4 B/4 B/4 B/4 ", "4/4"), t("music.beats"));
    $("count").textContent = "";
    $("hint").textContent = helpOn() ? t("hint.beat") : "";
    $("beat-start").hidden = false;
    $("tap").disabled = true;
    $("beat-start").focus();
  }

  function beatStart() {
    if (!Sound.start()) return;
    var ms = 60000 / BEAT.bpm, first = Sound.now() + 0.6, pageTimes = [];
    for (var i = 0; i < BEAT.countIn + BEAT.beats; i++) {
      var when = first + i * ms / 1000;
      Sound.click(when, i % 4 === 0);
      pageTimes.push(Sound.toPageTime(when));
    }
    beat = { ms: ms, times: pageTimes, taps: [], shown: -1 };
    $("play").setAttribute("data-beats", pageTimes.map(Math.round).join(","));   // for the tests
    $("beat-start").hidden = true;
    $("tap").disabled = false;
    $("tap").focus();
    requestAnimationFrame(beatFrame);
  }

  // Counts "1 2 3 4" on the count-in, then marks each note as its beat comes.
  function beatFrame() {
    if (!beat) return;
    var now = performance.now(), i = -1;
    beat.times.forEach(function (time, k) { if (now >= time - 40) i = k; });
    if (i !== beat.shown) {
      beat.shown = i;
      $("count").textContent = i >= 0 && i < BEAT.countIn ? String(i + 1) : "";
      var notes = $("music").querySelectorAll(".abcjs-note");
      Array.prototype.forEach.call(notes, function (el, k) { el.classList.toggle("now", k === i - BEAT.countIn); });
    }
    if (now > beat.times[beat.times.length - 1] + beat.ms) return beatDone();
    requestAnimationFrame(beatFrame);
  }

  function beatTap(time) {
    if (!beat || (beat.taps.length && time - beat.taps[beat.taps.length - 1] < 60)) return;   // one press, once
    beat.taps.push(time);
    $("tap").classList.add("down");
    setTimeout(function () { $("tap").classList.remove("down"); }, 100);
  }
  $("tap").addEventListener("pointerdown", function (e) { e.preventDefault(); beatTap(e.timeStamp); });
  $("tap").addEventListener("click", function (e) { if (e.detail === 0) beatTap(e.timeStamp); });   // Enter on the button
  document.addEventListener("keydown", function (e) {
    if (!beat || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === "Space" || M.keyNote(e.code, 60) !== null) { e.preventDefault(); beatTap(e.timeStamp); }
  });

  function beatDone() {
    var b = beat;
    beat = null;
    $("tap").disabled = true;
    var countIn = b.times.slice(0, BEAT.countIn), beats = b.times.slice(BEAT.countIn);
    var split = countIn[countIn.length - 1] + b.ms / 2;
    var delay = M.tapDelay(countIn, b.taps.filter(function (x) { return x < split; }), b.ms);
    var judged = M.judgeTaps(beats, b.taps.filter(function (x) { return x >= split; }), BEAT.window, delay);
    var score = Math.round(judged.score / BEAT.beats * 100);
    var marks = judged.offsets.map(function (o) { return o === null ? "✗" : "✓"; }).join(" ");
    finish(score, function () {
      return t("beat.result", { hits: judged.hits, total: BEAT.beats }) + (judged.extra > 0 ? " " + t("beat.extra", { n: judged.extra }) : "");
    }, marks);
  }
  $("beat-start").addEventListener("click", beatStart);

  // ---- The result
  function showDone() {
    if (!last) return;
    $("result").textContent = last.text() + " " + t("score", { score: last.score });
    $("marks").textContent = last.marks;
    $("marks").hidden = !last.marks;
    $("pass-text").textContent = last.passed ? t("passed") : t("not_passed", { pass: PASS });
    $("new-best").hidden = !last.newBest;           // only when it beat an earlier result
    $("next-level").hidden = !(last.passed && following(lesson));
  }

  $("next-level").addEventListener("click", function () { startLesson(following(lesson)); });
  $("again").addEventListener("click", function () { startLesson(lesson); });
  $("to-levels").addEventListener("click", function () { showLevels(lesson.id); });
  $("quit").addEventListener("click", function () { beat = null; EduGame.abandon(); showLevels(lesson.id); });

  // The keys, in the list the ⌨ button opens (lang/*.json writes the letters each language's keyboards show).
  EduGame.addKeys({ id: "piano", title: "keys.piano", when: function () { return piano.active; }, keys: [
    { label: "keys.k_white", does: "keys.t_white" },
    { label: "keys.k_black", does: "keys.t_black" },
    { label: "keys.k_octave", does: "keys.t_octave" },
    { label: "keys.k_buttons", does: "keys.t_buttons" },
    { help: true }
  ] });
  EduGame.addKeys({ id: "beat", title: "keys.beat", when: function () { return !!lesson && lesson.kind === "beat" && !$("play").hidden; }, keys: [
    { label: "keys.k_tap", does: "keys.t_tap" },
    { help: true }
  ] });

  EduGame.ready().then(function (info) {
    results = info.results || {};
    showLevels();
  });
  // The learner chose another language in Options: redo the words made here.
  EduGame.on("languagechange", function () {
    piano.relabel();
    if (!$("levels").hidden) showLevels();
    else if (!$("done").hidden) showDone();
    else if (lesson.kind === "beat") $("question").textContent = t("q.beat");
    else {
      $("progress").textContent = t("progress", { n: n, total: QUESTIONS });
      showQuestion();
    }
  });
  EduGame.on("optionchange", function (e) {
    if (e.key === "help" && !$("play").hidden && lesson.kind !== "beat" && question) showQuestion();
  });
})();
