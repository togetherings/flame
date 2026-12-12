/* FLAME: Fundamentals of Learning and Applying Musical Elements. Each lesson is a package of its own (its own zip,
   Kolibri resource and scoreboard): EduGame.config.package.config.lesson names it. On the website and in the
   offline copy, the kit's menu (menu.html) lists the lessons.

   A lesson, like LIT's: Learn (short pages, each with an example to listen to), then Try (practice with help,
   not scored), then Check (scored: questions right, and how much of each rhythm was tapped right; 80% passes).
   Two kinds of lesson: rhythm (Learn examples to listen to, rhythms to tap, questions about beats) and notes
   (the staff and the keyboard: a staff above a piano, questions answered with buttons or on the piano).
   js/lessons.js has the lessons, js/rhythm.js makes and judges rhythms, js/staffq.js makes the notes lessons'
   questions, DESIGN.md has the plan. */
(function () {
  "use strict";
  var R = window.FlameRhythm, Tune = window.FlameTune, M = window.FlameMusic, Q = window.FlameStaffQ, Sound = window.FlameSound, t = EduGame.t;
  var LESSONS = window.FlameLessons.LESSONS, find = window.FlameLessons.find;
  var $ = function (id) { return document.getElementById(id); };
  var PASS = 80, KNOWN = 90, TONE = 72;          // the note a tap sounds: C5

  var results = {};                  // board -> the learner's kept result
  var lesson = null, page = 0, phase = null, items = [], n = 0, points = 0, item = null, last = null;
  var delay = 0;                     // the device's delay, measured on each count-in (ms)
  var playing = null;                // the rhythm playing now: {notes, presses, ...}

  var showing = [];                  // Show me's timers, so a new page can stop them

  EduGame.addHelpOption();           // Options: Help - Until I know it / Always / Never
  // Options: the computer keyboard's letters on the piano's keys - once the learner uses the keyboard (any key: kept
  // on this device), always, or never. Until then a line under the piano says its letter keys play it.
  EduGame.addOption({ key: "letters", label: "option.letters", keep: "device", "default": "auto", choices: [
    { value: "auto", label: "option.letters_auto" }, { value: "on", label: "option.letters_on" },
    { value: "off", label: "option.letters_off" }] });
  var KEYBOARD_USED = "flame.keyboard_used";
  var keyboardUsed = false;
  try { keyboardUsed = window.localStorage.getItem(KEYBOARD_USED) === "1"; } catch (e) { /* storage blocked */ }
  function lettersOn() {
    var choice = EduGame.option("letters");
    if (choice === "on") return true;
    if (choice === "off") return false;
    return keyboardUsed;
  }
  // The learner has a keyboard: any key pressed (Tab, an arrow, a letter) shows the piano's letters from now on
  document.addEventListener("keydown", function () {
    if (keyboardUsed) return;
    keyboardUsed = true;
    try { window.localStorage.setItem(KEYBOARD_USED, "1"); } catch (e) { /* storage blocked */ }
    if (piano.active) piano.relabel();
  }, true);

  var piano = window.FlamePiano.create($("piano"), {
    onNote: function (midi, time) { pianoNote(midi, time); },
    onRelease: function (midi, time) { pianoRelease(midi, time); },
    hold: function () { return !!(playing && playing.tune); },   // a tune in time: keys sound while held
    letters: lettersOn,
    hint: function () { return EduGame.option("letters") !== "off"; }
  });
  EduGame.on("optionchange", function (e) { if (e.key === "letters" && piano.active) piano.relabel(); });

  // Questions answered with a note's name: the piano doesn't play from the computer keyboard then, and in a language
  // that names notes with letters (English: C D E F G A B), the key with that letter chooses the name.
  var STEPS = ["C", "D", "E", "F", "G", "A", "B"];
  function byName(q) { return !!q && (q.kind === "namekey" || q.kind === "readname"); }
  /** The letter key for each note name ({C: "c"}), or null in a language whose names aren't single letters (do ré mi). */
  function nameKeys() {
    var keys = {};
    for (var i = 0; i < STEPS.length; i++) {
      var name = t("note." + STEPS[i]);
      if (name.length !== 1 || name.toLowerCase() === name.toUpperCase()) return null;
      keys[STEPS[i]] = name.toLowerCase();
    }
    return keys;
  }
  var RHYTHM_ITEMS = { tap: true, bar: true, value: true };
  function notesLesson() { return !!lesson && lesson.kind === "notes"; }
  function playLesson() { return !!lesson && lesson.kind === "play"; }

  function screen(name) {
    ["learn", "work", "done"].forEach(function (id) { $(id).hidden = id !== name; });
  }
  function passed(id) { return !!(results[id] && results[id].score >= PASS); }
  function helpOn() {
    return phase === "try" || EduGame.helpOn(!!(results[lesson.id] && results[lesson.id].score >= KNOWN));
  }
  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), x = list[i];
      list[i] = list[j]; list[j] = x;
    }
    return list;
  }
  // A balanced deck: each item as often as the others, shuffled, never the same twice in a row.
  function deck(things, count) {
    var list = [];
    while (list.length < count) list = list.concat(shuffle(things.slice()));
    list = list.slice(0, count);
    for (var tries = 0; tries < 50; tries++) {
      var again = false;
      for (var i = 1; i < list.length; i++) if (list[i] === list[i - 1]) again = true;
      if (!again) break;
      shuffle(list);
    }
    return list;
  }
  /** Moves the keyboard to el, but only just after the learner tapped or pressed a key: Kolibri's frame refuses
      focus otherwise (Chromium allows it for a few seconds after one, and reports an error after that). A rhythm
      ends seconds after its Start tap, so if no key was pressed since, the focus stays where it is. */
  function focus(el) {
    if (navigator.userActivation && !navigator.userActivation.isActive) return false;
    el.focus();
    return document.activeElement === el;
  }
  /** Text with **bold**, as nodes: words never go in as HTML. */
  function rich(el, text) {
    el.textContent = "";
    text.split("\n\n").forEach(function (para) {
      var p = document.createElement("p");
      para.split("**").forEach(function (part, i) {
        if (!part) return;
        if (i % 2) { var b = document.createElement("strong"); b.textContent = part; p.appendChild(b); }
        else p.appendChild(document.createTextNode(part));
      });
      el.appendChild(p);
    });
  }
  function beatsText(b) {
    var whole = Math.floor(b), half = b % 1 !== 0;
    return half ? (whole ? whole + "½" : "½") : String(whole);
  }

  // ---- Drawing: ABC notation, drawn by abcjs
  function draw(el, abc, label, width, room) {
    el.textContent = "";
    var holder = document.createElement("div");
    el.appendChild(holder);
    // Laid out narrow and then scaled up to fill the box, so notes are big; busy rhythms get more room.
    var count = (abc.split("\n").slice(-2)[0].match(/[Bz]/g) || []).length;
    function render(top, bottom) {
      holder.textContent = "";
      window.ABCJS.renderAbc(holder, abc, {
        add_classes: true, staffwidth: width || Math.max(230, 30 * count), scale: 1, paddingtop: top, paddingbottom: bottom,
        paddingleft: 0, paddingright: 0, responsive: "resize", selectTypes: false
      });
    }
    render(6, 6);
    // room: the space above and below the staff that the lesson's highest and lowest notes need. Given it, the
    // staff gets that much, so it stays the same height wherever its notes are.
    var now = room && el.getClientRects().length ? staffBox(holder) : null;
    if (now && (now.above < room.above - 0.5 || now.below < room.below - 0.5)) {
      render(6 + Math.max(0, room.above - now.above), 6 + Math.max(0, room.below - now.below));
    }
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", label);
    el.setAttribute("data-abc", abc);
  }
  /** A staff with no clef and notes at staff positions (0 is the bottom line), drawn at the treble clef's notes;
      labels (a word or a number for each note) go above them, as ABC annotations. */
  function drawStaff(el, positions, labels, label) {
    var body = positions.map(function (p, i) {
      var l = labels && labels[i] !== undefined ? labels[i] : null;
      var text = l === null ? "" : '"^' + (String(l).indexOf(".") > 0 ? t(l) : l).replace(/"/g, "") + '"';
      return text + M.abc(M.atPosition(p, "treble"));
    });
    draw(el, "X:1\nM:none\nL:1/1\n%%stretchlast 1\nK:C clef=none\nx " + (body.join(" ") || "x") + " x\n",
      label || t(positions.length === 1 ? "music.staff_one" : positions.length ? "music.staff_notes" : "music.staff"),
      130 + 30 * positions.length);       // narrow, so it scales up: notes on a staff need to be big to read
  }
  /** A staff with a clef and named notes ("G4"), labels above them as in drawStaff. In a clef lesson the staff
      always has room for the lesson's highest and lowest notes, so it doesn't jump as ledger lines come and go;
      width: the same for every question (they have one to three notes), so they're all drawn the same size. */
  function drawClef(el, clefName, notes, labels, label, width) {
    var body = notes.map(function (n, i) {
      var l = labels && labels[i] ? labels[i] : null;
      var text = l === null ? "" : '"^' + (String(l).indexOf(".") > 0 ? t(l) : l).replace(/"/g, "") + '"';
      return text + M.abc(n);
    });
    draw(el, "X:1\nM:none\nL:1/1\n%%stretchlast 1\nK:C clef=" + clefName + "\nx " + (body.join(" ") || "x") + " x\n",
      label || t(clefName === "bass" ? "music.bass" : "music.treble"), width || 150 + 30 * notes.length, roomFor(clefName));
  }
  /** Where the staff sits in a drawing: the room above its top line and below its bottom line, in the drawing's
      own units (abcjs's, as its paddings are). */
  function staffBox(holder) {
    var svg = holder.querySelector("svg"), staff = svg && svg.querySelector(".abcjs-staff");
    if (!staff) return null;
    var r = staff.getBBox();
    return { above: r.y, below: svg.viewBox.baseVal.height - r.y - r.height };
  }
  /** The room a clef lesson's lowest and highest notes need: drawn once, out of sight, and kept. */
  var rooms = {};
  function roomFor(clefName) {
    if (!lesson || !lesson.notes || !lesson.notes.length || lesson.clef !== clefName) return null;
    var key = lesson.id;
    if (rooms[key] !== undefined) return rooms[key];
    var sorted = lesson.notes.slice().sort(function (a, b) { return M.diatonic(M.parse(a)) - M.diatonic(M.parse(b)); });
    var probe = document.createElement("div");
    probe.style.cssText = "position: absolute; left: -9999px; top: 0; width: 400px;";
    document.body.appendChild(probe);
    window.ABCJS.renderAbc(probe, "X:1\nM:none\nL:1/1\nK:C clef=" + clefName + "\nx " + M.abc(sorted[0]) + " " +
      M.abc(sorted[sorted.length - 1]) + " x\n", { add_classes: true, staffwidth: 240, scale: 1, paddingtop: 6,
      paddingbottom: 6, paddingleft: 0, paddingright: 0, responsive: "resize" });
    rooms[key] = staffBox(probe);
    document.body.removeChild(probe);
    return rooms[key];
  }
  /** The note a white key plays, by name ("G4"), or null for a black key. */
  function whiteName(midi) {
    if (!Q.isWhite(midi)) return null;
    return Q.nameOf(midi) + (Math.floor(midi / 12) - 1);
  }
  // The piano for a lesson: its range (clef lessons), or C4 to F5 (the staff and keyboard lessons). Learn pages
  // write the note names taught so far on their keys; Try and Check never do (questions ask for them).
  function showPiano() {
    var r = lesson.range, names = phase === "learn" ? lesson.names : [];
    piano.keys(true);
    if (r) piano.show(r.base, { low: r.low, high: r.high, names: names });
    else piano.show(60, { fixed: true, names: names });
  }
  function noteEls(el) { return el.querySelectorAll(".abcjs-note"); }
  function symbolEls(el) { return el.querySelectorAll(".abcjs-note, .abcjs-rest"); }
  function mark(el, index, cls, on) {
    var s = symbolEls(el)[index];
    if (s) s.classList.toggle(cls, on);
  }

  function open(ls, tapped) {
    lesson = ls;
    $("lesson-title").textContent = t(ls.name);
    if (ls.learn.length) showLearn(0, tapped);
    else startCheck();                   // a review has no Learn pages and no practice: just the check
  }

  // ---- Learn
  // tapped: a tap brought the learner here, so the keyboard may move to the page (never on opening: Kolibri's
  // frame refuses focus without a tap).
  function showLearn(p, tapped) {
    stop();
    phase = "learn";
    page = p;
    var pg = lesson.learn[p];
    $("learn-title").textContent = t(lesson.name);
    $("learn-progress").textContent = t("learn_page", { n: p + 1, total: lesson.learn.length });
    var best = results[lesson.id];
    $("learn-best").textContent = best ? t(passed(lesson.id) ? "best_passed" : "best_short", { score: best.score }) : "";
    rich($("learn-text"), t(pg.text));
    var ex = pg.example;
    $("learn-example").hidden = !ex;
    $("listen").hidden = !(ex && (ex.bars || (ex.tune && !ex.play)));
    $("show-me").hidden = !(ex && (ex.play || ex.show));
    $("learn-count").textContent = "";
    $("learn-music").textContent = "";
    piano.hide();
    if (ex && ex.bars) draw($("learn-music"), R.toAbc(ex.bars, ex.meter), t("music.rhythm"));
    else if (ex && ex.tune) {
      draw($("learn-music"), Tune.toAbc(ex.tune, lesson.clef), t(lesson.clef === "bass" ? "music.tune_bass" : "music.tune_treble"), 290);
      $("learn-piano-slot").appendChild($("piano"));
      showPiano();
    } else if (ex) {
      if (ex.staff) drawStaff($("learn-music"), ex.staff, ex.labels);
      if (ex.notes) drawClef($("learn-music"), lesson.clef, ex.notes, ex.labels);
      if (ex.piano) {
        $("learn-piano-slot").appendChild($("piano"));
        showPiano();
      }
    }
    $("learn-back").hidden = p === 0;
    $("learn-next").textContent = t(p === lesson.learn.length - 1 ? "start_try" : "next_page");
    screen("learn");
    if (tapped) focus($("learn-text"));
  }
  $("learn-back").addEventListener("click", function () { showLearn(page - 1, true); });
  $("learn-next").addEventListener("click", function () {
    if (page < lesson.learn.length - 1) showLearn(page + 1, true); else startTry();
  });
  $("learn-skip").addEventListener("click", startCheck);
  // Show me: plays the staff's notes in turn, each lit on the staff and on the piano, or lights groups of keys.
  $("show-me").addEventListener("click", function () {
    var ex = lesson.learn[page].example, steps = [];
    stopShowing();
    if (ex.play && ex.tune) ex.tune.pitches.forEach(function (n, i) { steps.push({ note: i, keys: [M.midi(n)] }); });
    else if (ex.play && ex.notes) ex.notes.forEach(function (n, i) { steps.push({ note: i, keys: [M.midi(n)] }); });
    else if (ex.play) ex.staff.forEach(function (p, i) { steps.push({ note: i, keys: [Q.midiAt(p)] }); });
    else ex.show.forEach(function (keys) { steps.push({ keys: keys }); });
    // Each note sounds on its own, one after another, never together (that would be a chord): a step with several
    // keys (a half step, a sharp and its white key) plays them in turn, each lit as it sounds and left lit, so the
    // keys can still be compared.
    var at = 0;
    steps.forEach(function (step) {
      showing.push(setTimeout(function () {
        Array.prototype.forEach.call(noteEls($("learn-music")), function (el, i) { el.classList.toggle("now", i === step.note); });
        piano.light([]);
      }, at));
      step.keys.forEach(function (m, j) {
        showing.push(setTimeout(function () {
          piano.light(step.keys.slice(0, j + 1));
          piano.flash(m, 0.5);
        }, at + j * 550));
      });
      at += Math.max(1, step.keys.length) * 550 + 350;
    });
    showing.push(setTimeout(function () {
      Array.prototype.forEach.call(noteEls($("learn-music")), function (el) { el.classList.remove("now"); });
      piano.light([]);
    }, at + 300));
  });
  function stopShowing() {
    showing.forEach(clearTimeout);
    showing = [];
  }

  $("listen").addEventListener("click", function () {
    var ex = lesson.learn[page].example;
    if (ex.tune) return play(ex.tune, $("learn-music"), $("learn-count"), false);
    play({ bars: ex.bars, meter: ex.meter, bpm: ex.bpm, clicksOnly: ex.clicksOnly }, $("learn-music"), $("learn-count"), false);
  });

  // ---- Making Try's and Check's items
  function specFor(i) {
    var s = lesson.rhythm;
    return Array.isArray(s) ? s[i % s.length] : s;
  }
  function tapItem(i) {
    var s = specFor(i);
    return { kind: "tap", bars: R.makeRhythm(s, 2, Math.random), meter: s.meter, bpm: s.tempos ? s.tempos[i % s.tempos.length] : s.bpm };
  }
  // How many beats a bar adds up to: one beat fewer than the time signature, the same, or one more.
  function barItem(i, wanted) {
    var s = specFor(i);
    var groups = s.groups.filter(function (g) { return R.GROUPS[g].length === 1 || g === "ee"; });
    var bar = R.makeBar(groups, wanted, Math.random);
    return { kind: "bar", bars: [bar], answer: wanted, options: [s.beats - 1, s.beats, s.beats + 1, s.beats + 2] };
  }
  // How many beats one note or rest lasts.
  // The bar comes from a rhythm that uses the value (a review mixes rhythms, and not all of them have rests).
  function valueItem(i, value) {
    var made = R.barWith(lesson.rhythm, value, Math.random), bars = made.bars, s = made.spec, where = made.at;
    var b = R.BEATS[value];
    var choices = [0.5, 1, 1.5, 2, 3, 4].filter(function (x) { return knownBeats().indexOf(x) >= 0 || x === b; });
    while (choices.length > 4) {       // keep the answer and the three nearest it
      var far = choices.reduce(function (a, x) { return Math.abs(x - b) > Math.abs(a - b) ? x : a; }, b);
      choices.splice(choices.indexOf(far), 1);
    }
    [1, 2, 4, 0.5].forEach(function (x) { if (choices.length < 3 && choices.indexOf(x) < 0) choices.push(x); });
    choices.sort(function (x, y) { return x - y; });
    return { kind: "value", bars: bars, meter: s.meter, at: where, rest: value.charAt(0) === "r", answer: b, options: choices };
  }
  // The note and rest values this lesson's questions can ask about (no eighths alone, no tied notes).
  function askable() {
    var out = [];
    (Array.isArray(lesson.rhythm) ? lesson.rhythm : [lesson.rhythm]).forEach(function (s) {
      s.groups.forEach(function (g) {
        R.GROUPS[g].forEach(function (v) { if (out.indexOf(v) < 0 && v !== "e") out.push(v); });
      });
    });
    return out;
  }
  function knownBeats() {
    var out = [];
    askable().concat(lesson.counting === "halves" ? ["e"] : []).forEach(function (v) {
      if (out.indexOf(R.BEATS[v]) < 0) out.push(R.BEATS[v]);
    });
    return out;
  }
  function questions(count) {
    var out = [], kinds = deck(lesson.questions, count);
    var values = deck(askable(), count), sizes = deck([-1, 0, 1], count);
    kinds.forEach(function (k, i) {
      out.push(k === "bar" ? barItem(i, specFor(i).beats + sizes[i]) : valueItem(i, values[i]));
    });
    return out;
  }
  // A notes lesson's questions: kinds from a balanced deck, and each kind's answers from a balanced deck too.
  function noteQuestions(count) {
    var kinds = deck(lesson.questions, count), decks = {}, used = {};
    var ctx = lesson.clef ? { clef: lesson.clef, pool: lesson.notes, staff: window.FlameLessons.STAFF[lesson.clef], asks: lesson.asks } : null;
    lesson.questions.forEach(function (k) {
      var names = k === "findname" || k === "namekey" ? (lesson.newNames.length ? lesson.newNames : lesson.names) : lesson.names;
      decks[k] = deck(Q.wants(k, names, ctx), count);
      used[k] = 0;
    });
    return kinds.map(function (k) { return Q.make(k, decks[k][used[k]++], Math.random, lesson.names, ctx); });
  }
  // A Playing lesson's tunes: each made from the lesson's tunes, taken in turn
  function tuneItems(count) {
    var out = [];
    for (var i = 0; i < count; i++) {
      var spec = lesson.tunes[i % lesson.tunes.length], tune = Tune.make(spec, Math.random);
      out.push({ kind: "tune", bars: tune.bars, pitches: tune.pitches, meter: tune.meter, bpm: spec.bpm,
        timed: !!spec.timed, hold: !!spec.hold });
    }
    return out;
  }
  // Questions and tapping in turns: question, tapping, question, tapping...
  function mix(qs, taps) {
    var out = [];
    while (qs.length || taps.length) {
      if (qs.length) out.push(qs.shift());
      if (taps.length) out.push(taps.shift());
    }
    return out;
  }

  // ---- Try and Check
  function startTry() {
    phase = "try";
    if (notesLesson()) return begin(noteQuestions(lesson.practise.questions));
    if (playLesson()) return begin(tuneItems(lesson.practise.tunes));
    var taps = [];
    for (var i = 0; i < lesson.practise.taps; i++) taps.push(tapItem(i));
    begin(mix(questions(lesson.practise.questions), taps));
  }
  function startCheck() {
    stop();
    phase = "check";
    var taps = [], list;
    if (notesLesson()) list = noteQuestions(lesson.check.questions);
    else if (playLesson()) list = tuneItems(lesson.check.tunes);
    else {
      for (var i = 0; i < lesson.check.taps; i++) taps.push(tapItem(i));
      list = mix(questions(lesson.check.questions), taps);
    }
    EduGame.start({ board: lesson.id }).then(function () { begin(list); });
  }
  function begin(list) {
    items = list; n = 0; points = 0;
    $("phase").textContent = t(phase === "try" ? "phase.try" : "phase.check");
    $("phase-about").textContent = t(phase === "try" ? "phase.try_about" : "phase.check_about");
    screen("work");
    next();
  }

  function next() {
    stop();
    item = items[n];
    n += 1;
    $("progress").textContent = t("progress", { n: n, total: items.length });
    $("feedback").textContent = "";
    $("feedback").className = "feedback";
    $("marks").textContent = "";
    $("answers").textContent = "";
    $("count").textContent = "";
    $("after").hidden = true;
    $("tap-box").hidden = item.kind !== "tap" && !(item.kind === "tune" && item.timed);
    $("tap").hidden = item.kind !== "tap";
    // A tune's Start goes above the piano, so the staff, Start and the keys are seen together; a rhythm's Tap box
    // stays below.
    var slot = $("work-piano-slot");
    slot.parentNode.insertBefore($("tap-box"), item.kind === "tune" ? slot : slot.nextSibling);
    if ((notesLesson() || playLesson()) && lesson.piano) {
      $("work-piano-slot").appendChild($("piano"));
      showPiano();
    } else piano.hide();
    if (item.kind === "tap") showTap();
    else if (item.kind === "tune") showTune();
    else if (RHYTHM_ITEMS[item.kind]) showQuestion();
    else showNoteQuestion();
    // Screen readers: the question is read (by the focus moving to it, or else EduGame.prompt), and it describes
    // the buttons and the piano, so their "where am I" key reads it again.
    var moved = focus($("question"));
    var controls = Array.prototype.slice.call($("answers").querySelectorAll("button"));
    if (piano.active) controls.push($("piano").querySelector(".piano-keys"));
    if (item.kind === "tap") controls.push($("tap"));
    if (item.kind === "tune" && item.timed) controls.push($("tap-start"));
    EduGame.prompt($("question"), { controls: controls, text: moved ? "" : null });
  }

  function showQuestion() {
    var q = item;
    if (q.kind === "bar") {
      $("question").textContent = t("q.bar");
      draw($("music"), R.toAbc(q.bars, "none"), t("music.bar"));
    } else {
      $("question").textContent = t(q.rest ? "q.value_rest" : "q.value_note");
      draw($("music"), R.toAbc(q.bars, q.meter, { mark: q.at }), t("music.rhythm_marked"));
      mark($("music"), q.at, "ask", true);
    }
    $("hint").textContent = helpOn() ? t(q.kind === "bar" ? "hint.bar" : "hint.value") : "";
    q.options.forEach(function (o, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "answer";
      b.setAttribute("data-answer", String(o));
      b.setAttribute("data-number", String(i + 1));
      b.textContent = beatsText(o);
      b.addEventListener("click", function () { answer(o, b); });
      $("answers").appendChild(b);
    });
    $("music").setAttribute("data-answer", String(q.answer));   // for the tests
  }
  EduGame.arrowNav($("answers"), "button.answer", { numbers: true });

  function answer(value, button) {
    if (item.done) return;
    var rhythm = !!RHYTHM_ITEMS[item.kind];
    var ok = rhythm ? value === item.answer : Q.right(item, value);
    if (phase === "try" && !ok) {        // Try: say so, and let them try again
      button.disabled = true;
      say(t("try_again", { hint: rhythm ? t(item.kind === "bar" ? "hint.bar" : "hint.value") : hintFor(item) }), "bad");
      return;
    }
    item.done = true;
    if (ok) points += 1;
    say(ok ? t("right") : rhythm ? t("wrong", { answer: beatsText(item.answer) }) : t("wrong_answer", { answer: optionText(item, item.answer) }), ok ? "good" : "bad");
    setTimeout(advance, ok ? 700 : 1800);
  }
  // ---- The notes lessons' questions
  function questionText(q) {
    switch (q.kind) {
      case "whichline": return t(q.say === "line" ? "q.whichline_line" : "q.whichline_space");
      case "group": return t(q.say === 2 ? "q.group_two" : "q.group_three");
      case "findname": return t("q.findname", { name: t("note." + q.say) });
      case "playhalf": return t("q.playhalf." + q.say);
      case "findnote": return t("q.findnote", { name: t("note." + q.say) });
      case "playacc": return t("q.playacc", { name: signedName(q.say) });
      default: return t("q." + q.kind);
    }
  }
  /** A note's name with its sign, from js/staffq.js's ids: "F#" is F♯ (fa♯ in French), "Bb" B♭, "F=" F♮. */
  function signedName(id) { return t("note." + id.charAt(0)) + { "#": "♯", "b": "♭", "=": "♮" }[id.charAt(1)]; }
  function hintFor(q) {
    if (q.kind === "readplay" || q.kind === "readname" || q.kind === "findnote") return t("hint.read_" + q.clef);
    return t("hint." + q.kind);
  }
  function optionText(q, o) {
    if (q.kind === "whichgroup") return t(o === 2 ? "a.two" : "a.three");
    if (q.kind === "namekey" || q.kind === "readname") return t("note." + o);
    if (q.kind === "nameblack") return signedName(o);
    if (q.kind === "findnote") return t(["a.first", "a.second", "a.third"][o - 1]);
    if (typeof o === "number") return String(o);
    return t("a." + o);
  }
  function showNoteQuestion() {
    var q = item;
    q.played = [];
    $("question").textContent = questionText(q);
    if (q.clef) drawClef($("music"), q.clef, q.notes, null, null, 240);
    else if (q.positions) drawStaff($("music"), q.positions);
    else { $("music").textContent = ""; $("music").removeAttribute("data-abc"); }
    piano.clearAll();
    piano.keys(!byName(q));
    piano.light(q.lit || []);
    $("hint").textContent = helpOn() ? hintFor(q) : "";
    (q.options || []).forEach(function (o, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "answer";
      b.setAttribute("data-answer", String(o));
      b.setAttribute("data-number", String(i + 1));
      b.textContent = optionText(q, o);
      b.addEventListener("click", function () { answer(o, b); });
      $("answers").appendChild(b);
    });
    // For the tests: the right button, or keys that answer it.
    if (q.options) { $("music").setAttribute("data-answer", String(q.answer)); $("music").removeAttribute("data-play"); }
    else { $("music").setAttribute("data-play", JSON.stringify(q.example)); $("music").removeAttribute("data-answer"); }
  }

  /** A note played on the piano: shown on the staff on a Learn page that mirrors, a note of a tune, or an answer. */
  function pianoNote(midi, time) {
    if (phase === "learn") {
      var ex = lesson.learn[page].example;
      if (!ex || !ex.mirror) return;
      if (lesson.clef) {                                        // named notes on the clef's staff
        drawClef($("learn-music"), lesson.clef, whiteName(midi) ? [whiteName(midi)] : []);
        return;
      }
      for (var p = -2; p <= 10; p++) if (Q.midiAt(p) === midi) drawStaff($("learn-music"), [p]);
      if (!Q.isWhite(midi)) drawStaff($("learn-music"), []);   // black keys come later (sharps and flats)
      return;
    }
    if (!$("work").hidden && item && item.kind === "tune") return tuneNote(midi, time);
    if ($("work").hidden || !item || item.done || !item.answer || !item.answer.ok) return;
    item.played.push(midi);
    if (item.played.length < item.answer.notes) return;
    var ok = item.answer.ok(item.played);
    item.played = [];
    if (phase === "try" && !ok) {
      say(t("try_again", { hint: hintFor(item) }), "bad");
      return;
    }
    item.done = true;
    if (ok) points += 1;
    else piano.light(item.example, "good");                   // the right key, lit
    say(ok ? t("right") : t("wrong_key"), ok ? "good" : "bad");
    setTimeout(advance, ok ? 700 : 2000);
  }

  // ---- Tunes (the Playing lessons)
  // Untimed (read): the game waits for each right key, lighting the note to play next. A note played right the
  // first time counts; a wrong key is marked, and the right key lights in Try (and in Check with help on).
  // Timed: Start plays a count-in and the metronome (play(), as for rhythms), and the keys played are judged at
  // the end (js/tune.js's judge): each note's own key, on time, held for long notes.
  function showTune() {
    var q = item;
    q.done = false;
    q.at = 0;
    q.hits = 0;
    q.missed = {};
    q.notes = Tune.notes(q);
    $("question").textContent = t(q.timed ? "q.tune_time" : "q.tune_read");
    draw($("music"), Tune.toAbc(q, lesson.clef), t(lesson.clef === "bass" ? "music.tune_bass" : "music.tune_treble"), 290);
    $("music").removeAttribute("data-answer");
    piano.clearAll();
    $("hint").textContent = helpOn() ? t(q.timed ? (q.hold ? "hint.tune_hold" : "hint.tune_time") : "hint.tune_read") : "";
    if (q.timed) {
      $("music").removeAttribute("data-play");
      $("tap-start").hidden = false;
      $("tap-listen").hidden = phase !== "try";
    } else {
      $("music").setAttribute("data-play", JSON.stringify(q.notes.map(function (n) { return n.midi; })));   // for the tests
      mark($("music"), q.notes[0].symbols[0], "now", true);
    }
  }
  function tuneNote(midi, time) {
    var q = item;
    if (q.timed) {
      if (playing && playing.tapping && playing.tune) playing.presses.push({ midi: midi, down: time, up: null });
      return;
    }
    if (q.done) return;
    var want = q.notes[q.at];
    if (midi !== want.midi) {
      q.missed[q.at] = true;
      piano.light([midi], "bad");
      setTimeout(function () { piano.light([], "bad"); }, 400);
      if (phase === "try" || helpOn()) piano.light([want.midi]);
      $("hint").textContent = t("tune.wrong_key");
      EduGame.say(t("tune.wrong_key"));
      return;
    }
    if (!q.missed[q.at]) q.hits += 1;
    mark($("music"), want.symbols[0], "now", false);
    mark($("music"), want.symbols[0], q.missed[q.at] ? "bad" : "good", true);
    piano.light([]);
    q.at += 1;
    if (q.at < q.notes.length) {
      mark($("music"), q.notes[q.at].symbols[0], "now", true);
      return;
    }
    q.done = true;
    var score = q.hits / q.notes.length;
    q.score = score;
    if (phase === "check") points += score;
    $("marks").textContent = q.notes.map(function (n, i) { return q.missed[i] ? "✗" : "✓"; }).join(" ");
    $("hint").textContent = "";
    say(t("tune.first", { hits: q.hits, total: q.notes.length }), score >= 0.8 ? "good" : "bad");
    setTimeout(advance, 2200);
  }
  function pianoRelease(midi, time) {
    if (!playing || !playing.tapping || !playing.tune) return;
    for (var i = playing.presses.length - 1; i >= 0; i--) {
      var p = playing.presses[i];
      if (p.midi === midi && p.up === null) { p.up = time; return; }
    }
  }

  function say(text, kind) {
    $("feedback").textContent = text;
    $("feedback").className = "feedback " + (kind || "");
    EduGame.say(text);
  }

  // Tapping: Start plays a count-in (a bar of clicks), then the rhythm with the metronome.
  function showTap() {
    $("question").textContent = t(lesson.id === "rhythm-1" ? "q.beat" : "q.tap");
    draw($("music"), R.toAbc(item.bars, item.meter), t("music.rhythm"));
    $("music").removeAttribute("data-answer");
    $("hint").textContent = helpOn() ? t("hint.tap") : "";
    $("tap-start").hidden = false;
    $("tap-listen").hidden = phase !== "try";
    $("tap").disabled = true;
  }
  $("tap-start").addEventListener("click", function () {
    $("tap-start").hidden = true;
    $("tap-listen").hidden = true;
    $("tap").disabled = false;
    focus(item.kind === "tune" ? $("piano").querySelector(".piano-keys") : $("tap"));
    play(item, $("music"), $("count"), true);
  });
  $("tap-listen").addEventListener("click", function () { play(item, $("music"), $("count"), false); });

  /** Plays a rhythm: a bar of clicks to count in, then the rhythm with the metronome. With `tapping`, the
      learner's presses are judged at the end; without, the notes sound (Listen). */
  function play(r, musicEl, countEl, tapping) {
    stop();
    if (!Sound.start()) return;
    var beatsPerBar = r.meter === "3/4" ? 3 : 4, ms = 60000 / r.bpm;
    var syms = R.symbols(r.bars), notes = r.pitches ? Tune.notes(r) : R.notes(r.bars);
    var hold = r.pitches ? !!r.hold : !!lesson.hold;
    var total = r.bars.length * beatsPerBar, first = Sound.now() + 0.5;
    var t0 = Sound.toPageTime(first);                 // the first count-in click, on the page's clock
    for (var b = 0; b < beatsPerBar + total; b++) Sound.click(first + b * ms / 1000, b % beatsPerBar === 0);
    var start = t0 + beatsPerBar * ms;                // the rhythm's first beat
    if (!tapping && !r.clicksOnly) {
      notes.forEach(function (nt) {
        var when = first + (beatsPerBar + nt.at) * ms / 1000;
        Sound.note(r.pitches ? nt.midi : TONE, nt.beats * ms / 1000 * 0.9, when);
        if (r.pitches && piano.active) {           // the key lights as its note sounds
          var on = (Sound.toPageTime(when) - performance.now());
          showing.push(setTimeout(function () { piano.light([nt.midi]); }, Math.max(0, on)));
          showing.push(setTimeout(function () { piano.light([]); }, Math.max(0, on + nt.beats * ms * 0.9)));
        }
      });
    }
    playing = {
      tapping: tapping, musicEl: musicEl, countEl: countEl, ms: ms, beatsPerBar: beatsPerBar, syms: syms,
      start: start, end: start + total * ms, countIn: [], presses: [], shown: null, halves: lesson.counting === "halves",
      tune: !!r.pitches,
      notesMs: notes.map(function (nt) {
        var at = start + nt.at * ms;
        return { at: at, end: at + nt.beats * ms, hold: hold && nt.beats >= 2, holdUntil: R.holdUntil(at, nt.beats, ms),
          symbols: nt.symbols, midi: nt.midi };
      })
    };
    for (var c = 0; c < beatsPerBar; c++) playing.countIn.push(t0 + c * ms);
    $("work").setAttribute("data-notes", JSON.stringify(playing.notesMs.map(function (x) {
      return x.midi === undefined ? [Math.round(x.at), Math.round(x.end)] : [Math.round(x.at), Math.round(x.end), x.midi];
    })));                                            // for the tests: when each note starts and ends (and its key)
    $("work").setAttribute("data-base", String(piano.base));
    $("work").setAttribute("data-count-in", playing.countIn.map(Math.round).join(","));
    requestAnimationFrame(frame);
  }

  function stop() {
    stopShowing();
    if (playing && playing.release) playing.release();
    playing = null;
  }

  // Counts as it plays ("1 2 3 4", or "1 and 2 and"), and lights each note as it comes.
  function frame() {
    var p = playing;
    if (!p) return;
    var now = performance.now(), beat = (now - p.start) / p.ms, count = "";
    if (now < p.start) {
      var c = Math.floor((now - p.countIn[0]) / p.ms);
      count = c >= 0 ? String(c + 1) : "";
    } else if (now < p.end && (!p.tapping || phase === "try" || helpOn())) {
      var inBar = beat % p.beatsPerBar;
      count = inBar % 1 >= 0.5 && p.halves ? t("count_and") : String(Math.floor(inBar) + 1);
    }
    if (count !== p.shown) { p.shown = count; p.countEl.textContent = count; }
    p.syms.forEach(function (s) {
      mark(p.musicEl, s.index, "now", now >= p.start && beat >= s.at && beat < s.at + s.beats);
    });
    if (now > p.end + p.ms * 0.5) return finishPlay(p);
    requestAnimationFrame(frame);
  }

  function finishPlay(p) {
    pressUp(performance.now());        // a key still held: let go of it (and its sound)
    playing = null;
    p.syms.forEach(function (s) { mark(p.musicEl, s.index, "now", false); });
    p.countEl.textContent = "";
    if (!p.tapping) return;
    $("tap").disabled = true;
    var split = p.start - p.ms / 2;
    var counted = p.presses.filter(function (x) { return x.down < split; }).map(function (x) { return x.down; });
    if (counted.length >= 2) delay = M.tapDelay(p.countIn, counted, p.ms);
    var later = p.presses.filter(function (x) { return x.down >= split; });
    var r = p.tune ? Tune.judge(p.notesMs, later, delay) : R.judge(p.notesMs, later, delay);
    $("work").setAttribute("data-judged", JSON.stringify({ delay: Math.round(delay), results: r.results,
      notes: p.notesMs.map(function (x) { return [Math.round(x.at), Math.round(x.end), x.hold]; }),
      presses: p.presses.map(function (x) { return [Math.round(x.down), x.up === null ? null : Math.round(x.up)]; }) }));   // for the tests
    r.results.forEach(function (res, i) {
      p.notesMs[i].symbols.forEach(function (s) { mark(p.musicEl, s, res === "ok" ? "good" : "bad", true); });
    });
    $("marks").textContent = r.results.map(function (res) { return res === "ok" ? "✓" : "✗"; }).join(" ");
    var parts = [t(p.tune ? "tune.result" : "tap.result", { hits: r.hits, total: p.notesMs.length })];
    if (r.wrong) parts.push(t("tune.wrong", { n: r.wrong }));
    var short = r.results.filter(function (res) { return res === "short"; }).length;
    if (short) parts.push(t("tap.short", { n: short }));
    if (r.extra) parts.push(t(p.tune ? "tune.extra" : "tap.extra", { n: r.extra }));
    say(parts.join(" "), r.score >= 0.8 ? "good" : "bad");
    item.done = true;
    item.score = r.score;
    if (phase === "check") points += r.score;
    $("after").hidden = false;
    $("again-tap").hidden = phase !== "try";
    focus($("go-on"));
  }

  // Presses: the Tap button, Space, or any letter key of the piano rows; held keys hold the note.
  // A press ends only the way it started: a key press when the key comes up, a tap when the finger or mouse
  // lifts or leaves the button. (Pressing a key shrinks the button a little, which can make the mouse
  // "leave" it: that mustn't end a key press.)
  function pressDown(time, by) {
    if (!playing || !playing.tapping || playing.held) return;
    playing.presses.push({ down: time, up: null });
    playing.held = by;
    playing.release = Sound.hold(TONE);
    $("tap").classList.add("down");
  }
  function pressUp(time, by) {
    if (!playing || !playing.held || (by && playing.held !== by)) return;
    playing.held = false;
    playing.presses[playing.presses.length - 1].up = time;
    if (playing.release) playing.release();
    playing.release = null;
    $("tap").classList.remove("down");
  }
  function tapKey(e) {
    return e.code === "Space" || M.keyNote(e.code, 60) !== null;
  }
  $("tap").addEventListener("pointerdown", function (e) { e.preventDefault(); pressDown(e.timeStamp, "pointer"); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
    $("tap").addEventListener(ev, function (e) { pressUp(e.timeStamp, "pointer"); });
  });
  document.addEventListener("keydown", function (e) {
    if (!playing || !playing.tapping || playing.tune || e.ctrlKey || e.altKey || e.metaKey || !tapKey(e)) return;
    e.preventDefault();
    if (!e.repeat) pressDown(e.timeStamp, "key");
  });
  document.addEventListener("keyup", function (e) {
    if (playing && !playing.tune && tapKey(e)) { e.preventDefault(); pressUp(e.timeStamp, "key"); }
  });
  window.addEventListener("blur", function () { pressUp(performance.now()); });

  $("again-tap").addEventListener("click", function () {
    item.done = false;
    var keep = n - 1;
    n = keep;
    next();
  });
  $("go-on").addEventListener("click", function () {
    if (phase !== "tried") return advance();
    $("go-on").textContent = t("next");
    startCheck();
  });

  function advance() {
    if (n < items.length) return next();
    if (phase === "try") return endTry();
    finish();
  }

  function endTry() {
    stop();
    $("question").textContent = t("try_done");
    $("music").textContent = "";
    $("answers").textContent = "";
    $("tap-box").hidden = true;
    $("hint").textContent = "";
    $("feedback").textContent = "";
    $("marks").textContent = "";
    $("after").hidden = false;
    $("again-tap").hidden = true;
    phase = "tried";
    $("go-on").textContent = t("start_check");
    focus($("go-on"));
  }

  function finish() {
    stop();
    var id = lesson.id, hadOne = !!results[id];
    var score = Math.round(points / items.length * 100), pass = score >= PASS;
    // passed: false keeps a round below the pass mark off the scoreboard, and the platform's status as it was.
    EduGame.finish({ score: score }, { passed: pass }).then(function (r) {
      if (r && r.kept) results[id] = r.kept;
      if (pass) EduGame.complete();
      last = { score: score, passed: pass, newBest: hadOne && !!(r && r.newBest) };
      showDone();
      screen("done");
      focus($(pass ? "next-lesson" : "again"));
    });
  }

  function showDone() {
    if (!last) return;
    $("result").textContent = t("score", { score: last.score });
    $("pass-text").textContent = last.passed ? t("passed") : t("not_passed", { pass: PASS });
    $("new-best").hidden = !last.newBest;
    var nxt = find(lesson.next), site = EduGame.site();
    // On the website, a button to the next lesson; in Kolibri, where a lesson can't open another, its name.
    $("next-lesson").hidden = !(site && site.next);
    $("next-name").textContent = nxt && !(site && site.next) ? t("next_named", { name: t(nxt.name) }) : "";
  }

  $("again").addEventListener("click", startCheck);
  $("relearn").addEventListener("click", function () { open(lesson, true); });
  $("next-lesson").addEventListener("click", function () {
    var site = EduGame.site();
    if (site && site.next) EduGame.goTo(site.next);
  });
  $("quit").addEventListener("click", function () {
    stop();
    if (phase === "check") EduGame.abandon();
    open(lesson, true);
  });

  // The keys, in the list the ⌨ button opens.
  EduGame.addKeys({ id: "tap", title: "keys.tap_title", when: function () { return !$("work").hidden && !!item && item.kind === "tap"; }, keys: [
    { label: "keys.k_tap", does: "keys.t_tap" },
    { label: "keys.k_hold", does: "keys.t_hold" },
    { help: true }
  ] });
  // Answers: 1-7 (EduGame.arrowNav), and a note name's letter when the answer is a name (made again in each language).
  function answerKeys() {
    var letters = nameKeys(), rows = [
      { label: function () { return "1–" + Math.max(2, $("answers").querySelectorAll("button.answer").length); },
        does: "keys.t_answers" }];
    if (letters) {
      rows.push({ keys: STEPS.map(function (s) { return letters[s]; }),
        label: function () { return STEPS.map(function (s) { return t("note." + s); }).join(" "); },
        does: "keys.t_names", when: function () { return byName(item) && !item.done; },
        run: function (e) {
          var key = (e.key || "").toLowerCase();
          Array.prototype.forEach.call($("answers").querySelectorAll("button.answer"), function (b) {
            if (letters[b.getAttribute("data-answer")] === key && !b.disabled) b.click();
          });
        } });
    }
    rows.push({ help: true });
    EduGame.addKeys({ id: "answers", title: "keys.answers_title", when: function () { return !$("work").hidden && !!item && item.kind !== "tap" && item.kind !== "tune"; }, keys: rows });
  }
  answerKeys();
  // The piano's letters play it, except while a question is answered by name
  EduGame.addKeys({ id: "piano", title: "keys.piano", when: function () { return piano.active && piano.keysOn; }, keys: [
    { label: "keys.k_white", does: "keys.t_white" },
    { label: "keys.k_black", does: "keys.t_black" },
    { help: true }
  ] });

  EduGame.ready().then(function (info) {
    answerKeys();                      // in the learner's language, now it's loaded
    results = info.results || {};
    var pkg = EduGame.config.package, id = pkg && pkg.config && pkg.config.lesson;
    open(find(id) || LESSONS[0]);
  });
  // The learner chose another language in Options: redo the words made here.
  EduGame.on("languagechange", function () {
    answerKeys();
    $("lesson-title").textContent = t(lesson.name);
    piano.relabel();
    if (!$("work").hidden && item && !RHYTHM_ITEMS[item.kind] && !item.done) showNoteQuestion();
    if (!$("learn").hidden) return showLearn(page);
    if (!$("done").hidden) return showDone();
    $("phase").textContent = t(phase === "try" ? "phase.try" : "phase.check");
    $("phase-about").textContent = t(phase === "try" ? "phase.try_about" : "phase.check_about");
    $("progress").textContent = t("progress", { n: n, total: items.length });
  });
})();
