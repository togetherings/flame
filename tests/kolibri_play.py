"""
Play steps for `edugame kolibri-test` (and `edugame games-page-test`, and the browser test): how a learner
plays this game, so the tests can check their best round is kept. (This file is never put in the game's zip.)

`game` can: click(selector), fill(selector, text), text(selector), press(*keys),
hold(key, ms), js(expression), wait_for(expression), check(condition, what), shot(name).
game.data is kept from the first visit to the second. Set game.expect_complete = True when
the first visit should finish the game, to check Kolibri counts it as done. game.where says
where it plays: "kolibri", "games-page" or "test-page". game.package is the package being
played (each lesson is one).

When the first visit passes a round, Kolibri puts its own "Resource completed" window over
the game: finish the round last, and read what you need before then.
"""

import json

# Taps a rhythm perfectly: Space on each count-in click and on each note, held to just before the note ends.
# A tune (notes with a third number, its MIDI note) is played on its own keys instead: the computer key that plays
# each note (from #work's data-base, the piano's lowest letter), with no taps on the count-in.
# It reads when each note is due from #work's data-notes and data-count-in, which the game writes when a
# rhythm starts. Key events made here have the time they're made as their timeStamp, as real ones do.
AUTOPLAY = """(() => {
  var w = document.getElementById('work');
  var notes = JSON.parse(w.getAttribute('data-notes'));
  var countIn = w.getAttribute('data-count-in').split(',').map(Number);
  var base = Number(w.getAttribute('data-base'));
  function at(time, fn) { setTimeout(fn, Math.max(0, time - performance.now())); }
  function key(type, code) {
    document.dispatchEvent(new KeyboardEvent(type, { code: code || 'Space', key: code ? code.slice(-1).toLowerCase() : ' ', bubbles: true }));
  }
  function codeFor(midi) {
    return Object.keys(FlameMusic.KEYS).filter(function (c) { return FlameMusic.KEYS[c] === midi - base; })[0];
  }
  var tune = notes.length && notes[0].length > 2;
  if (!tune) countIn.forEach(function (time) { at(time, function () { key('keydown'); }); at(time + 80, function () { key('keyup'); }); });
  notes.forEach(function (n) {
    var code = tune ? codeFor(n[2]) : null;
    at(n[0], function () { key('keydown', code); });
    at(n[1] - 60, function () { key('keyup', code); });
  });
  return notes.length;
})()"""

ITEM_READY = ("!document.getElementById('work').hidden && document.getElementById('feedback').textContent === '' && ("
              "document.querySelector('#answers button.answer:not([disabled])') !== null || "
              "document.getElementById('music').hasAttribute('data-play') || "
              "!document.getElementById('tap-start').hidden)")
AFTER = "!document.getElementById('after').hidden"
DONE = "!document.getElementById('done').hidden"


def do_item(game):
    """One item of Try or Check, done right: the right answer, or the rhythm tapped on time."""
    game.check(game.wait_for(ITEM_READY), "an item shows")
    if game.js("!document.getElementById('tap-box').hidden"):     # a rhythm to tap, or a tune to play in time
        game.click("#tap-start")
        game.wait_for("document.getElementById('work').hasAttribute('data-notes')")
        game.js(AUTOPLAY)
        game.check(game.wait_for(AFTER, timeout=40), "the rhythm finished")
        said = game.text("#feedback")
        game.js("document.getElementById('work').removeAttribute('data-notes')")
        game.click("#go-on")
        return said
    keys = game.js("document.getElementById('music').getAttribute('data-play')")
    if keys:                          # a question answered on the piano, or a tune read: tap the keys in turn
        for midi in json.loads(keys):
            game.click("#piano .key[data-midi='%d']" % midi)
    else:
        want = game.js("document.getElementById('music').getAttribute('data-answer')")
        game.click("#answers button.answer[data-answer='%s']" % want)
    game.wait_for("document.getElementById('feedback').textContent !== ''")
    said = game.text("#feedback")
    game.page.wait_for_timeout(900)
    return said


def do_check(game):
    """Skips to the check from the lesson's first page, and does every item right."""
    game.check(game.wait_for("!document.getElementById('learn').hidden || !document.getElementById('work').hidden"),
               "the lesson opened")
    if game.js("!document.getElementById('learn').hidden"):
        game.click("#learn-skip")
    total = None
    while not game.js(DONE):
        game.wait_for(ITEM_READY + " || " + DONE)
        if game.js(DONE):
            break
        progress = game.text("#progress")
        said = do_item(game)
        game.check("Not quite" not in said and "✗" not in game.text("#marks"), "%s: %s" % (progress, said))
        total = progress
    return total


def first_visit(game):
    game.data["lesson"] = game.package
    do_check(game)
    game.check(game.wait_for(DONE), "the check finished")
    result = game.text("#result")
    game.check("100%" in result, "all right: %s" % result)
    game.expect_complete = True       # a passed check sets the status "passed"


def came_back(game):
    # The lesson opens on its first Learn page, which shows the learner's best.
    game.wait_for("document.getElementById('learn-best').textContent !== ''")
    best = game.text("#learn-best")
    game.check(best.startswith("Your best: 100%"), "came back with: %s" % best)
