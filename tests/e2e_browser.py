"""
The game's browser test: plays it in Chromium on EduGame Kit's test page, which pretends to be a learning
system (Kolibri). The Build workflow runs it (game.yml's "browser-tests" input):

    python -m tests.e2e_browser [--screenshots DIR]

Needs EduGame Kit and Playwright: pip install playwright && python -m playwright install chromium.
Each lesson is a package, so each is served on its own, as a learner gets it. It checks every language
opens and fits a phone, every word can be read in both themes, the play steps in tests/kolibri_play.py
work, and plays lessons through Learn, Try, and Check. It fails on any error or warning in the browser.
"""
import argparse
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
    for _ in range(3):
        said = kolibri_play.do_item(game)
        assert "8 of 8 notes right" in said, said
    assert game.wait_for("document.getElementById('go-on').textContent === 'Start the check'")
    game.click("#go-on")
    game.wait_for(ITEM_READY)
    assert "Check" in game.text("#phase")
    for _ in range(5):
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
            parts = [
                ("languages", lambda: check_languages(page, base, shots)),
                ("themes", lambda: check_themes(page, base, shots)),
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
