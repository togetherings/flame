"""
The game's browser test: plays it in Chromium on Edugame Kit's test page, which pretends to be a learning
system (Kolibri). The Build workflow runs it (game.yml's "browser-tests" input):

    python -m tests.e2e_browser [--screenshots DIR]

Needs Edugame Kit and Playwright: pip install playwright && python -m playwright install chromium.
Each lesson is a package, so each is served on its own, as a learner gets it. It checks every language
opens and fits a phone, every word can be read in both themes, the play steps in tests/kolibri_play.py
work, and plays lessons through Learn, Try, and Check. It fails on any error or warning in the browser.
"""
import argparse
import json
import os
import sys

from playwright.sync_api import sync_playwright

from edugame import project, testing

from tests import kolibri_play
from tests.kolibri_play import AFTER, DONE, ITEM_READY

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = project.load(ROOT)
LESSONS = [p["id"] for p in GAME.data["packages"]]


def shot(page, shots, name):
    if shots:
        page.screenshot(path=os.path.join(shots, name + ".png"))


class Play:
    """kolibri_play's `game`, on a frame of the test page."""

    def __init__(self, page, frame, package):
        self.page, self.frame, self.package, self.data = page, frame, package, {}

    def js(self, expression):
        return self.frame.evaluate(expression)

    def wait_for(self, expression, timeout=30):
        try:
            self.frame.wait_for_function(expression, timeout=timeout * 1000)
            return True
        except Exception:
            return False

    def click(self, selector):
        self.frame.locator(selector).first.click()

    def text(self, selector):
        return self.frame.locator(selector).first.inner_text()

    def check(self, condition, what):
        assert condition, what


CONTRAST = """() => {
  function rgb(c) { var m = c.match(/[\\d.]+/g).map(Number); return m.length > 3 && m[3] === 0 ? null : m.slice(0, 3); }
  function lum(c) { return c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); })
    .reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  function back(el) { for (; el; el = el.parentElement) { var b = rgb(getComputedStyle(el).backgroundColor); if (b) return b; } return [255, 255, 255]; }
  var bad = [];
  document.querySelectorAll("button, span, p, li, h1, h2, strong").forEach(function (el) {
    var own = Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
    if (!own || !el.offsetParent) return;
    var a = lum(rgb(getComputedStyle(el).color)), b = lum(back(el));
    var ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 4.5) bad.push(el.textContent.trim().slice(0, 30) + " (" + ratio.toFixed(1) + ")");
  });
  return bad;
}"""


def check_languages(page, base, shots):
    """Each language opens on the lesson's first Learn page, the page says which it is, and it fits a phone."""
    for code in GAME.languages:
        frame = testing.open_game(page, base, lang=code)
        frame.wait_for_selector("#learn:not([hidden])")
        assert frame.evaluate("document.documentElement.lang") == code, code
        shot(page, shots, "lessons-%s" % code)
        page.set_viewport_size({"width": 390, "height": 800})
        assert testing.fits(frame), "%s: the game is wider than a phone" % code
        page.set_viewport_size({"width": 1100, "height": 900})


server_for_theme = None


def check_themes(page, base, shots):
    """Every word on a Learn page and on a question stands out from what's behind it (4.5:1), in both themes."""
    for theme in ("light", "dark"):
        frame = testing.open_game(page, base)
        frame.evaluate("document.documentElement.setAttribute('data-theme', %r)" % theme)
        frame.wait_for_selector("#learn:not([hidden])")
        bad = frame.evaluate(CONTRAST)
        shot(page, shots, "learn-%s" % theme)
        frame.click("#learn-skip")
        frame.wait_for_function(ITEM_READY)
        bad += frame.evaluate(CONTRAST)
        shot(page, shots, "check-%s" % theme)
        frame = testing.open_game(page, server_for_theme("staff-7"))
        frame.evaluate("document.documentElement.setAttribute('data-theme', %r)" % theme)
        frame.wait_for_selector("#learn:not([hidden])")
        frame.click("#learn-skip")
        frame.wait_for_function("document.querySelector('#piano .key.lit') !== null")
        bad += frame.evaluate(CONTRAST)
        shot(page, shots, "staff-check-%s" % theme)
        assert not bad, "%s theme: hard to read: %s" % (theme, ", ".join(bad))


def open_lesson(page, server_for, lesson, lang=None):
    """A lesson as a learner gets it: its own package, fresh."""
    frame = testing.open_game(page, server_for(lesson), lang=lang)
    return Play(page, frame, lesson)


def learn_and_try(page, server_for, shots):
    """Rhythm 1 the whole way: every Learn page (with Listen), every Try exercise, then the check."""
    game = open_lesson(page, server_for, "rhythm-1")
    game.wait_for("!document.getElementById('learn').hidden")
    pages = 0
    while game.js("!document.getElementById('learn').hidden"):
        pages += 1
        assert game.text("#learn-progress") == "Page %d of 3" % pages, game.text("#learn-progress")
        if game.js("!document.getElementById('learn-example').hidden"):
            assert game.frame.locator("#learn-music svg").count() == 1
            game.click("#listen")
            assert game.wait_for("document.querySelector('#learn-music .now') !== null", 10), "notes light up"
            shot(page, shots, "learn-listen")
        game.click("#learn-next")
    assert pages == 3
    assert "Practise" in game.text("#phase")
    # Try: one exercise not tapped at all, then again, right.
    game.wait_for(ITEM_READY)
    game.click("#tap-start")
    game.wait_for(AFTER, 40)
    assert "0 of 8" in game.text("#feedback"), game.text("#feedback")
    assert game.text("#marks").count("✗") == 8
    shot(page, shots, "try-missed")
    game.click("#again-tap")
    for _ in range(2):                 # Try: two rhythms (the first again, then the second)
        said = kolibri_play.do_item(game)
        assert "8 of 8 notes right" in said, said
    assert game.wait_for("document.getElementById('go-on').textContent === 'Start the check'")
    game.click("#go-on")
    game.wait_for(ITEM_READY)
    assert "Check" in game.text("#phase")
    for _ in range(4):                 # Check: four rhythms
        kolibri_play.do_item(game)
    game.wait_for(DONE)
    assert "100%" in game.text("#result"), game.text("#result")
    assert game.js("document.getElementById('next-lesson').hidden"), "no website here: no Next lesson button"
    assert game.text("#next-name") == "Next lesson: Quarter notes and bars", game.text("#next-name")
    shot(page, shots, "done")
    cmi, record = testing.saved(page, GAME.id)
    assert record["rhythm-1"][0] == 100, record


def check_lessons(page, server_for, shots, lessons):
    """Each lesson's check, done right, scores 100%: its questions and its rhythms (held notes, rests,
    eighth notes, 3/4, dotted notes, and ties)."""
    for lesson in lessons:
        game = open_lesson(page, server_for, lesson)
        kolibri_play.do_check(game)
        game.wait_for(DONE)
        assert "100%" in game.text("#result"), "%s: %s" % (lesson, game.text("#result"))
        shot(page, shots, "done-%s" % lesson)


def staff_lesson(page, server_for, shots):
    """Lines and spaces the whole way: the Learn pages (the piano drawing what's played on the staff), Try (a
    wrong answer, a hint, then the right one), and a check at 100%."""
    game = open_lesson(page, server_for, "staff-1")
    game.wait_for("!document.getElementById('learn').hidden")
    assert game.frame.locator("#learn-music svg").count() == 1, "a staff on the first page"
    while game.js("document.getElementById('learn-next').textContent") != "Practise":
        game.click("#learn-next")
    assert game.js("!document.getElementById('piano').hidden"), "the last page has a piano"
    game.click("#piano .key[data-midi='67']")                       # G4: the second line
    assert "G" in game.js("document.getElementById('learn-music').getAttribute('data-abc')"), "the key shows on the staff"
    game.click("#piano .key[data-midi='61']")                       # a black key: none yet
    shot(page, shots, "staff-mirror")
    game.click("#learn-next")
    game.wait_for(ITEM_READY)
    assert "Practise" in game.text("#phase")
    want = game.js("document.getElementById('music').getAttribute('data-answer')")
    game.click("#answers button.answer:not([data-answer='%s'])" % want)
    game.wait_for("document.getElementById('feedback').textContent.indexOf('Not quite') === 0")
    assert game.js("document.querySelector('#answers button.answer[disabled]') !== null"), "the wrong answer is crossed off"
    game.click("#answers button.answer[data-answer='%s']" % want)
    game.wait_for("document.getElementById('feedback').textContent === 'Right!'")
    game.page.wait_for_timeout(900)
    for _ in range(2):
        kolibri_play.do_item(game)
    assert game.wait_for("document.getElementById('go-on').textContent === 'Start the check'")
    game.click("#go-on")
    for _ in range(6):
        said = kolibri_play.do_item(game)
        assert said == "Right!", said
    game.wait_for(DONE)
    assert "100%" in game.text("#result"), game.text("#result")
    assert game.text("#next-name") == "Next lesson: Up and down", game.text("#next-name")


def wrong_key(page, server_for, shots):
    """A question answered on the piano, wrong in the check: the right key is marked ✓."""
    game = open_lesson(page, server_for, "staff-5")
    game.click("#learn-skip")
    game.wait_for(ITEM_READY)
    while not game.js("document.getElementById('music').hasAttribute('data-play')"):
        kolibri_play.do_item(game)
        game.wait_for(ITEM_READY)
    right = json.loads(game.js("document.getElementById('music').getAttribute('data-play')"))[0]
    game.click("#piano .key[data-midi='%d']" % (right + 2 if right < 75 else right - 2))
    game.wait_for("document.getElementById('feedback').textContent !== ''")
    assert game.text("#feedback") == "Not quite. The right key is marked ✓.", game.text("#feedback")
    assert game.js("document.querySelectorAll('#piano .key.good').length") >= 1
    shot(page, shots, "staff-wrong-key")


def show_me(page, server_for, shots):
    """Show me lights the keys, and the staff's notes in turn."""
    game = open_lesson(page, server_for, "staff-7")
    game.wait_for("!document.getElementById('learn').hidden")
    game.js("""(() => { window.heard = []; var note = FlameSound.note;
      FlameSound.note = function (m) { heard.push([m, performance.now()]); return note.apply(this, arguments); }; })()""")
    game.click("#show-me")
    assert game.wait_for("document.querySelectorAll('#piano .key.lit').length === 2", 5), "two keys lit, to compare"
    heard = game.js("heard")
    assert len(heard) == 2 and heard[1][1] - heard[0][1] > 400, "a half step's two notes one after another: %s" % heard
    for _ in range(3):
        game.click("#learn-next")
    game.click("#show-me")
    assert game.wait_for("document.querySelector('#learn-music .abcjs-note.now') !== null", 5), "a staff note lit"
    shot(page, shots, "staff-show-me")


def play_by_keyboard(game, midi):
    """Plays a note with the computer key that plays it (the piano's letters start at its C)."""
    code = game.js("(() => { var p = document.querySelector('#piano .key[data-midi]'), off = %d - 60;"
                   " return Object.keys(FlameMusic.KEYS).filter(c => FlameMusic.KEYS[c] === off)[0]; })()" % midi)
    game.page.keyboard.press(code)


def playing(page, server_for, shots):
    """Playing: the hand's five keys and a tune shown note by note (Show me) on the Learn pages; in Try, a tune read
    at the learner's pace (a wrong key is marked and the right one lights, and the note counts as missed); then a
    tune in time with a wrong key and a long note let go too soon, judged as such."""
    game = open_lesson(page, server_for, "play-t1")
    game.wait_for("!document.getElementById('learn').hidden")
    assert game.js("!document.getElementById('show-me').hidden"), "Show me on the hand's page"
    assert game.text("#piano .key[data-midi='60']") == "C", "the keys' names on a Learn page"
    game.click("#learn-next")
    assert "clef=treble" in game.js("document.getElementById('learn-music').getAttribute('data-abc')")
    game.click("#show-me")
    game.wait_for("document.querySelector('#learn-music .abcjs-note.now') !== null")
    game.wait_for("document.querySelector('#piano .key.lit[data-midi=\"60\"]') !== null")
    shot(page, shots, "play-learn")
    game.click("#learn-next")                                       # Try: one tune read at your own pace
    game.wait_for(ITEM_READY)
    keys = json.loads(game.js("document.getElementById('music').getAttribute('data-play')"))
    assert len(keys) == 8 and game.js("document.querySelectorAll('#music .abcjs-note.now').length") == 1
    wrong = 62 if keys[0] != 62 else 64
    game.click("#piano .key[data-midi='%d']" % wrong)
    assert game.text("#hint") == "Not that key. Read the lit note again."
    assert game.js("document.querySelector('#piano .key.lit[data-midi=\"%d\"]') !== null" % keys[0]), "the right key lit"
    shot(page, shots, "play-wrong-key")
    for midi in keys:
        game.click("#piano .key[data-midi='%d']" % midi)
    game.wait_for("document.getElementById('feedback').textContent !== ''")
    assert game.text("#feedback") == "7 of 8 notes right the first time.", game.text("#feedback")
    assert game.text("#marks").startswith("✗ ✓"), game.text("#marks")

    # A tune in time: a note on the wrong key, and a long note let go after a beat
    game = open_lesson(page, server_for, "play-b3")
    game.wait_for("!document.getElementById('learn').hidden")
    game.click("#learn-skip")
    game.wait_for(ITEM_READY)
    assert game.js("document.getElementById('tap').hidden"), "no Tap button: the piano plays"
    game.click("#tap-start")
    game.wait_for("document.getElementById('work').hasAttribute('data-notes')")
    notes = json.loads(game.js("document.getElementById('work').getAttribute('data-notes')"))
    long_note = next(i for i, n in enumerate(notes) if n[1] - n[0] > 1200)
    wrong_note = 0 if long_note else 1
    game.js("""(() => {
      var w = document.getElementById('work'), base = Number(w.getAttribute('data-base'));
      var notes = JSON.parse(w.getAttribute('data-notes'));
      function code(midi) { return Object.keys(FlameMusic.KEYS).filter(c => FlameMusic.KEYS[c] === midi - base)[0]; }
      function at(time, fn) { setTimeout(fn, Math.max(0, time - performance.now())); }
      function key(type, c) { document.dispatchEvent(new KeyboardEvent(type, { code: c, bubbles: true })); }
      notes.forEach(function (n, i) {
        var c = code(i === %d ? (n[2] === 52 ? 50 : 52) : n[2]);     // one note: D3 or E3, whichever it isn't
        var up = i === %d ? n[0] + (n[1] - n[0]) / 4 : n[1] - 60;       // the long note: let go after a beat
        at(n[0], function () { key('keydown', c); });
        at(up, function () { key('keyup', c); });
      });
    })()""" % (wrong_note, long_note))
    game.wait_for(AFTER, timeout=40)
    said = game.text("#feedback")
    total = len(notes)
    assert said == "%d of %d notes right and on time. 1 on the wrong key. 1 note let go too soon." % (total - 2, total), said
    shot(page, shots, "play-in-time")


def steady(page, server_for):
    """In a lesson with ledger lines, every question's staff has room for the lesson's highest and lowest notes, and
    the answers go below the piano: the piano stays put from question to question, buttons or not."""
    for lesson in ("treble-7", "bass-7"):
        game = open_lesson(page, server_for, lesson)
        game.wait_for("!document.getElementById('learn').hidden")
        game.click("#learn-skip")
        tops, notes = set(), set()
        for _ in range(6):
            game.wait_for(ITEM_READY)
            tops.add(round(game.js("document.getElementById('piano').getBoundingClientRect().top"
                                   " - document.getElementById('work').getBoundingClientRect().top")))   # (not scrolling)
            notes.add(game.js("document.getElementById('music').getAttribute('data-abc')"))
            kolibri_play.do_item(game)
        assert len(notes) > 2 and len(tops) == 1, (lesson, tops)


def clef_letters(page, server_for, shots):
    """The treble clef's ledger lines: a wider piano, and X moves the letter keys up an octave to reach C6. Learn
    pages show the note names on the keys; the computer's letters show once a key has been pressed (until then, a
    line under the piano says they play it), and in Try and Check, which notes they reach."""
    game = open_lesson(page, server_for, "treble-7")
    game.wait_for("!document.getElementById('learn').hidden")
    for _ in range(2):
        game.click("#learn-next")
    assert game.js("document.querySelector('.piano-top').hidden"), "no letters, so no letter range, on a Learn page"
    assert game.text("#piano .key[data-midi='60']") == "C", game.text("#piano .key[data-midi='60']")
    assert game.js("!document.querySelector('.piano-hint').hidden"), "the line saying the letter keys play it"
    game.click("#learn-text")                                       # the learner taps the game
    page.keyboard.press("KeyX")
    page.keyboard.press("KeyK")                                     # K is the C an octave above A's
    assert "c'" in game.js("document.getElementById('learn-music').getAttribute('data-abc')"), "C6 on the staff"
    assert game.js("document.querySelector(\"#piano .key[data-midi='72']\").textContent") == "CA", "the name, then the letter"
    assert game.js("document.querySelector('.piano-hint').hidden"), "no need for the line now"
    shot(page, shots, "treble-ledger")
    game.click("#learn-skip")
    while True:                                                     # a question played on the piano
        game.wait_for(ITEM_READY)
        if game.js("document.getElementById('music').hasAttribute('data-play')"):
            break
        kolibri_play.do_item(game)
    assert game.text(".piano-range") == "Letter keys: C4 to F5", game.text(".piano-range")
    assert game.text("#piano .key[data-midi='60']") == "A", "the letters, once the keyboard has played"
    assert not game.js("document.querySelector('#piano .key-name')"), "no names in a question"


def name_keys(page, server_for, shots):
    """Questions answered with a name: the letter key chooses it (English names notes with letters), and the piano
    doesn't play from the keyboard meanwhile. Its letters stay off the keys until a key has been pressed."""
    game = open_lesson(page, server_for, "treble-3")
    game.wait_for("!document.getElementById('learn').hidden")
    assert game.text("#piano .key[data-midi='60']") == "C", "the names taught, on a Learn page"
    game.click("#learn-skip")
    named = played = 0
    pressed = False                                                 # no key pressed yet: no letters on the piano
    while True:
        game.wait_for(ITEM_READY + " || " + DONE)
        if game.js(DONE):
            break
        want = game.js("document.getElementById('music').getAttribute('data-answer')")
        keys = game.js("document.getElementById('music').getAttribute('data-play')")
        if want in ("C", "D", "E", "F", "G", "A", "B"):
            assert game.js("document.querySelector('#piano .piano-keys').getAttribute('role')") == "group"
            if not named:
                rows = testing.check_keys_list(page, where=game.frame)
                assert ("C D E F G A B", "Choose the note with that name") in rows, rows
                assert not [r for r in rows if r[1] == "Play the white keys"], "the piano's keys aren't in use"
            pressed = True
            page.keyboard.press(want.lower())
            named += 1
        elif keys:
            assert game.js("document.querySelector('#piano .piano-keys').getAttribute('role')") == "application"
            letter = game.text("#piano .key[data-midi='60']")
            assert letter == ("A" if pressed else ""), (pressed, letter)
            assert game.js("document.querySelector('.piano-hint').hidden") == pressed
            pressed = True
            play_by_keyboard(game, json.loads(keys)[0])
            played += 1
        else:
            kolibri_play.do_item(game)
            continue
        game.wait_for("document.getElementById('feedback').textContent !== ''")
        said = game.text("#feedback")
        assert "Not quite" not in said, said
    assert named and played > 1, (named, played)
    shot(page, shots, "name-keys")


def check_menu(page, shots):
    """The website's menu: a card for each unit, numbered from 1, and a review alone in its row takes the row."""
    import functools
    import http.server
    import subprocess
    import tempfile
    import threading
    site = tempfile.mkdtemp()
    subprocess.run(["edugame", "pages", ROOT, "-o", site], check=True, stdout=subprocess.DEVNULL)
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    handler = functools.partial(Quiet, directory=site)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        page.goto("http://127.0.0.1:%d/en/" % server.server_port)
        page.wait_for_selector(".eg-menu-card h2")
        cards = page.eval_on_selector_all(".eg-menu-card h2", "hs => hs.map(h => h.textContent)")
        assert cards == ["Rhythm", "The staff and the keyboard", "Treble clef", "Bass clef", "Playing: treble clef",
                         "Playing: bass clef"], cards
        numbers = page.eval_on_selector_all(".eg-menu-card:nth-child(2) .eg-menu-mark", "ms => ms.map(m => m.textContent)")
        assert numbers[0] == "1" and numbers[-1] == "★", numbers
        wide = page.eval_on_selector_all("li[data-review]", "ls => ls.map(l => l.className === 'wide')")
        assert wide == [True] * 6, "every review takes the whole row: %s" % wide
        # A Playing lesson's short name on the menu: its card already says which clef
        names = page.eval_on_selector_all(".eg-menu-card:nth-child(5) .eg-menu-item .eg-menu-name",
                                          "ts => ts.map(t => t.firstChild.textContent)")     # (without "Next")
        assert names[:2] == ["Play what you see", "Play in time"], names
        # The staff unit has 7 lessons: lesson 7 keeps its row, with the space beside it empty, and the review
        # goes on the next row.
        staff = page.locator(".eg-menu-card").nth(1)
        last, review = staff.locator("li:not([data-review])").last.bounding_box(), staff.locator("li[data-review]").bounding_box()
        assert review["y"] > last["y"] + last["height"] - 1 and review["width"] > last["width"] * 1.8, (last, review)
        if shots:
            page.screenshot(path=os.path.join(shots, "menu.png"), full_page=True)
    finally:
        server.shutdown()


def check_mouse_on_button(page, server_for):
    """Long notes held with a key while the mouse rests on the Tap button's edge: pressing shrinks the button,
    which moves its edge from under the mouse. That mustn't let go of the note (it used to)."""
    game = open_lesson(page, server_for, "rhythm-4")
    game.click("#learn-skip")
    while True:
        game.wait_for(ITEM_READY)
        if game.js("!document.getElementById('tap-box').hidden"):
            break
        kolibri_play.do_item(game)
    game.click("#tap-start")
    box = game.frame.locator("#tap").bounding_box()
    page.mouse.move(box["x"] + 2, box["y"] + box["height"] / 2)
    game.wait_for("document.getElementById('work').hasAttribute('data-notes')")
    game.js(kolibri_play.AUTOPLAY)
    game.wait_for(AFTER, 40)
    said = game.text("#feedback")
    assert "too soon" not in said and "✗" not in game.text("#marks"), said


def check_wrong(page, server_for):
    """A check done badly: rhythms not tapped, and wrong answers. It doesn't pass."""
    game = open_lesson(page, server_for, "rhythm-3")
    game.click("#learn-skip")
    while True:
        game.wait_for(ITEM_READY + " || " + DONE)
        if game.js(DONE):
            break
        if game.js("!document.getElementById('tap-box').hidden"):
            game.click("#tap-start")
            game.wait_for(AFTER, 40)
            game.click("#go-on")
        else:
            want = game.js("document.getElementById('music').getAttribute('data-answer')")
            game.click("#answers button.answer:not([data-answer='%s'])" % want)
            game.wait_for("document.getElementById('feedback').textContent.indexOf('Not quite') === 0")
            game.page.wait_for_timeout(1900)
    assert "0%" in game.text("#result"), game.text("#result")
    assert "Practise, then try again" in game.text("#pass-text")


def check_french(page, server_for, shots):
    game = open_lesson(page, server_for, "rhythm-6", lang="fr")
    game.wait_for("!document.getElementById('learn').hidden")
    assert "croche" in game.text("#learn-text"), game.text("#learn-text")
    shot(page, shots, "learn-fr")
    game = open_lesson(page, server_for, "staff-6", lang="fr")
    game.wait_for("!document.getElementById('learn').hidden")
    assert game.text("#piano .key[data-midi='60']") == "do", "the names taught on the keys, in French"
    game.click("#learn-skip")
    named = played = 0
    while not (named and played > 1):  # a question that names a key, and two played on the piano
        game.wait_for(ITEM_READY)
        keys = game.js("document.getElementById('music').getAttribute('data-play')")
        if game.js("document.querySelector('#answers button.answer') !== null"):
            names = game.frame.eval_on_selector_all("#answers button.answer", "bs => bs.map(b => b.textContent)")
            assert names == ["do", "ré", "mi", "fa", "sol", "la", "si"], names
            rows = testing.check_keys_list(page, where=game.frame)
            assert not [r for r in rows if r[1] == "Choisir la note qui porte ce nom"], "do ré mi: no letter keys"
            named += 1
            kolibri_play.do_item(game)
        elif keys:
            if played:
                assert game.text("#piano .key[data-midi='60']") == "Q", "AZERTY letters on the piano"
            play_by_keyboard(game, json.loads(keys)[0])
            played += 1
            game.wait_for("document.getElementById('feedback').textContent !== ''")
        else:
            kolibri_play.do_item(game)
    shot(page, shots, "staff-fr")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--screenshots", help="a folder for screenshots")
    parser.add_argument("--only", help="run only these parts, by name, separated by commas (for working on it)")
    args = parser.parse_args()
    if args.screenshots:
        os.makedirs(args.screenshots, exist_ok=True)
    servers = {}

    def server_for(package):
        if package not in servers:
            servers[package] = testing.serve(ROOT, package=package)
        return servers[package][1]

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
            context = browser.new_context(viewport={"width": 1100, "height": 900})
            errors = testing.watch(context)
            page = context.new_page()
            base, shots = server_for("rhythm-3"), args.screenshots
            global server_for_theme
            server_for_theme = server_for
            parts = [
                ("languages", lambda: check_languages(page, base, shots)),
                ("themes", lambda: check_themes(page, base, shots)),
                ("staff", lambda: staff_lesson(page, server_for, shots)),
                ("wrong-key", lambda: wrong_key(page, server_for, shots)),
                ("show-me", lambda: show_me(page, server_for, shots)),
                ("staff-checks", lambda: check_lessons(page, server_for, shots,
                                                       ["staff-2", "staff-3", "staff-4", "staff-5", "staff-6", "staff-7", "staff-8", "staff-r"])),
                ("clef-checks", lambda: check_lessons(page, server_for, shots,
                                                      ["treble-%s" % i for i in "1234567r"] + ["bass-%s" % i for i in "1234567r"])),
                ("play-checks", lambda: check_lessons(page, server_for, shots,
                                                      ["play-t%s" % i for i in "1234r"] + ["play-b%s" % i for i in "1234r"])),
                ("playing", lambda: playing(page, server_for, shots)),
                ("clef-letters", lambda: clef_letters(page, server_for, shots)),
                ("steady", lambda: steady(page, server_for)),
                ("name-keys", lambda: name_keys(page, server_for, shots)),
                ("menu", lambda: check_menu(page, shots)),
                ("play-steps", lambda: testing.play_steps(page, server_for("rhythm-2"), ROOT, shots=shots)),
                ("learn-and-try", lambda: learn_and_try(page, server_for, shots)),
                ("lessons", lambda: check_lessons(page, server_for, shots,
                                                  ["rhythm-3", "rhythm-5", "rhythm-6", "rhythm-7", "rhythm-8", "rhythm-r"])),
                ("mouse-on-button", lambda: check_mouse_on_button(page, server_for)),
                ("wrong", lambda: check_wrong(page, server_for)),
                ("french", lambda: check_french(page, server_for, shots)),
            ]
            for name, run in parts:
                if not args.only or name in args.only.split(","):
                    run()
                    print("ok   " + name)
            browser.close()
    finally:
        for server, _ in servers.values():
            server.shutdown()
    if errors:
        sys.exit("Problems in the browser:\n  " + "\n  ".join(errors))
    print("%s: the browser test passed." % GAME.title)


if __name__ == "__main__":
    main()
