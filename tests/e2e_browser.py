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
    for i in range(10):
        wait(frame, "document.querySelector('#answers button.answer') !== null", "question %d" % (i + 1))
        want = frame.evaluate("document.getElementById('music').getAttribute('data-answer')")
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
    for i in range(10):
        wait(frame, "document.querySelector('#answers button.answer') !== null", "question %d" % (i + 1))
        want = frame.evaluate("document.getElementById('music').getAttribute('data-answer')")
        page.keyboard.press(keys[want])
        wait(frame, "document.getElementById('feedback').textContent !== ''", "answered")
        assert frame.inner_text("#feedback") == "Right!", "%s played on %s: %s" % (want, keys[want], frame.inner_text("#feedback"))
        frame.wait_for_timeout(800)
    wait(frame, DONE, "the round finished")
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
