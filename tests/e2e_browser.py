"""
The game's browser test: plays it in Chromium on EduGame Kit's test page, which pretends to be a learning
system (Kolibri). The Build workflow runs it (game.yml's "browser-tests" input):

    python -m tests.e2e_browser [--screenshots DIR]

Needs EduGame Kit and Playwright: pip install playwright && python -m playwright install chromium.
It checks every language opens and fits a phone, plays tests/kolibri_play.py (the steps a real Kolibri
plays later), plays every lesson, and fails on any error or warning in the browser.
"""
import argparse
import os
import sys

from playwright.sync_api import sync_playwright

from edugame import project, testing

from tests.kolibri_play import DONE, PLAYING

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = project.load(ROOT)


def shot(page, shots, name):
    if shots:
        page.screenshot(path=os.path.join(shots, name + ".png"))


def check_languages(page, base, shots):
    """Each language opens, the page says which it is, and nothing is wider than a phone."""
    for code in GAME.languages:
        frame = testing.open_game(page, base, lang=code)
        assert frame.evaluate("document.documentElement.lang") == code, code
        shot(page, shots, "lessons-%s" % code)
        page.set_viewport_size({"width": 390, "height": 800})
        assert testing.fits(frame), "%s: the game is wider than a phone" % code
        page.set_viewport_size({"width": 1100, "height": 900})


def wait(frame, expression, what, timeout=10000):
    frame.wait_for_function(expression, timeout=timeout)


def play_staff(frame, page, shots):
    """Lesson 1 with the answer buttons: one wrong answer on purpose, so the score is 90%."""
    frame.click("button.level[data-level=staff]")
    wait(frame, PLAYING, "the round started")
    seen = []
    for i in range(10):
        wait(frame, "document.querySelector('#answers button.answer') !== null", "question %d" % (i + 1))
        want = frame.evaluate("document.getElementById('music').getAttribute('data-answer')")
        seen.append(want)
        abc = frame.evaluate("document.getElementById('music').getAttribute('data-abc')")
        assert "clef=none" in abc, abc                       # no clef yet, so no names
        assert frame.locator("#music svg").count() == 1, "the staff is drawn"
        if i == 0:
            shot(page, shots, "staff-question")
            wrong = "space" if want == "line" else "line" if want == "space" else "lower" if want == "higher" else "higher"
            frame.click("#answers button.answer[data-answer=%s]" % wrong)
            wait(frame, "document.getElementById('feedback').textContent.indexOf('Not quite') === 0", "says it's wrong")
        else:
            frame.click("#answers button.answer[data-answer=%s]" % want)
        frame.wait_for_timeout(1300)
    wait(frame, DONE, "the round finished")
    counts = {a: seen.count(a) for a in ("line", "space", "higher", "lower")}
    assert counts == {"line": 3, "space": 3, "higher": 2, "lower": 2}, "balanced questions: %s" % counts
    result = frame.inner_text("#result")
    assert "9 of 10" in result and "90%" in result, result
    shot(page, shots, "staff-result")
    frame.click("#next-level")


def play_landmarks(frame, page, shots):
    """Lesson 2 on the computer keyboard: each note's key, found by its place (event.code)."""
    keys = {"C": "KeyA", "D": "KeyS", "E": "KeyD", "F": "KeyF", "G": "KeyG", "A": "KeyH", "B": "KeyJ"}
    wait(frame, PLAYING + " && document.querySelector('#answers button.answer') !== null", "lesson 2 started")
    assert frame.is_visible("#piano .piano-keys"), "the piano shows"
    assert frame.inner_text("#piano .key[data-code=KeyD]") == "D", "QWERTY letters on the keys"
    shot(page, shots, "landmarks-question")
    frame.click("#question")          # the learner taps the game, which gives it the keyboard
    tunes = []
    for i in range(10):
        wait(frame, "document.querySelector('#answers button.answer') !== null", "question %d" % (i + 1))
        tunes.append(frame.evaluate("document.getElementById('music').getAttribute('data-abc')"))
        want = frame.evaluate("document.getElementById('music').getAttribute('data-answer')")
        page.keyboard.press(keys[want])
        wait(frame, "document.getElementById('feedback').textContent !== ''", "answered")
        assert frame.inner_text("#feedback") == "Right!", "%s played on %s: %s" % (want, keys[want], frame.inner_text("#feedback"))
        frame.wait_for_timeout(800)
    wait(frame, DONE, "the round finished")
    assert all(tunes[k] != tunes[k - 1] for k in range(1, 10)), "never the same note twice in a row"
    assert all(2 <= tunes.count(x) <= 3 for x in set(tunes)) and len(set(tunes)) == 4, "each landmark 2 or 3 times"
    assert "100%" in frame.inner_text("#result"), frame.inner_text("#result")
    frame.click("#next-level")


def play_beat(frame, page, shots):
    """Lesson 3: Space on each click of the count-in and on each beat."""
    wait(frame, PLAYING + " && !document.getElementById('beat').hidden", "lesson 3 started")
    shot(page, shots, "beat-ready")
    frame.click("#beat-start")
    wait(frame, "document.getElementById('play').hasAttribute('data-beats')", "the beats are set")
    times = [int(x) for x in frame.evaluate("document.getElementById('play').getAttribute('data-beats')").split(",")]
    assert len(times) == 12, times
    for i, at in enumerate(times):
        frame.evaluate("(at) => new Promise(function (r) { setTimeout(r, Math.max(0, at - performance.now() - 5)); })", at)
        page.keyboard.press("Space")
        if i == 6:
            shot(page, shots, "beat-playing")
    wait(frame, DONE, "the round finished")
    result = frame.inner_text("#result")
    marks = frame.inner_text("#marks")
    shot(page, shots, "beat-result")
    assert "8 of 8 beats on time" in result, result + " " + marks
    assert "You passed" in frame.inner_text("#pass-text")


CONTRAST = """() => {
  function rgb(c) { var m = c.match(/[\\d.]+/g).map(Number); return m.length > 3 && m[3] === 0 ? null : m.slice(0, 3); }
  function lum(c) { return c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); })
    .reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  function back(el) { for (; el; el = el.parentElement) { var b = rgb(getComputedStyle(el).backgroundColor); if (b) return b; } return [255, 255, 255]; }
  var bad = [];
  document.querySelectorAll("button, span, p, li, h1, h2").forEach(function (el) {
    var own = Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
    if (!own || !el.offsetParent) return;
    var a = lum(rgb(getComputedStyle(el).color)), b = lum(back(el));
    var ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 4.5) bad.push(el.textContent.trim().slice(0, 30) + " (" + ratio.toFixed(1) + ")");
  });
  return bad;
}"""


def check_themes(page, base, shots):
    """Every word on the lessons list and in a round stands out from what's behind it (4.5:1, WCAG AA), in
    the light and the dark theme."""
    for theme in ("light", "dark"):
        frame = testing.open_game(page, base)
        frame.evaluate("document.documentElement.setAttribute('data-theme', %r)" % theme)
        bad = frame.evaluate(CONTRAST)
        frame.click("button.level[data-level=landmarks]")
        wait(frame, "document.querySelector('#answers button.answer') !== null", "lesson 2 started")
        bad += frame.evaluate(CONTRAST)
        shot(page, shots, "landmarks-%s" % theme)
        assert not bad, "%s theme: hard to read: %s" % (theme, ", ".join(bad))


def check_kept(page):
    cmi, record = testing.saved(page, GAME.id)
    assert record["staff"][0] == 90, record
    assert record["landmarks"][0] == 100, record
    assert record["beat"][0] == 100, record


def check_french(page, base, shots):
    """In French: do ré mi names, and the AZERTY letters on the piano's keys."""
    frame = testing.open_game(page, base, lang="fr")
    frame.click("button.level[data-level=landmarks]")
    wait(frame, "document.querySelector('#answers button.answer') !== null", "lesson 2 in French")
    names = frame.eval_on_selector_all("#answers button.answer", "bs => bs.map(b => b.textContent)")
    assert names == ["do", "ré", "mi", "fa", "sol", "la", "si"], names
    assert frame.inner_text("#piano .key[data-code=KeyA]") == "Q", "AZERTY letters on the keys"
    shot(page, shots, "landmarks-fr")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--screenshots", help="a folder for screenshots")
    args = parser.parse_args()
    if args.screenshots:
        os.makedirs(args.screenshots, exist_ok=True)
    server, base = testing.serve(ROOT)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
            context = browser.new_context(viewport={"width": 1100, "height": 900})
            errors = testing.watch(context)
            page = context.new_page()
            check_languages(page, base, args.screenshots)
            check_themes(page, base, args.screenshots)
            testing.play_steps(page, base, ROOT, shots=args.screenshots)
            frame = testing.open_game(page, base)
            play_staff(frame, page, args.screenshots)
            play_landmarks(frame, page, args.screenshots)
            play_beat(frame, page, args.screenshots)
            check_kept(page)
            check_french(page, base, args.screenshots)
            browser.close()
    finally:
        server.shutdown()
    if errors:
        sys.exit("Problems in the browser:\n  " + "\n  ".join(errors))
    print("%s: the browser test passed." % GAME.title)


if __name__ == "__main__":
    main()
