"""
Play steps for `edugame kolibri-test` (and `edugame games-page-test`, and the browser test): how a learner
plays this game, so the tests can check their best round is kept. (This file is never put in the game's zip.)

`game` can: click(selector), fill(selector, text), text(selector), press(*keys),
hold(key, ms), js(expression), wait_for(expression), check(condition, what), shot(name).
game.data is kept from the first visit to the second. Set game.expect_complete = True when
the first visit should finish the game, to check Kolibri counts it as done. game.where says
where it plays: "kolibri", "games-page" or "test-page".

When the first visit passes a round, Kolibri puts its own "Resource completed" window over
the game: finish the round last, and read what you need before then.
"""

PLAYING = "!document.getElementById('play').hidden"
DONE = "!document.getElementById('done').hidden"


def answer_all(game, count=10):
    """Answers each question right, by the answer the game marks on the music (#music[data-answer])."""
    for i in range(count):
        game.check(game.wait_for("document.querySelector('#answers button.answer') !== null"), "question %d shows" % (i + 1))
        want = game.js("document.getElementById('music').getAttribute('data-answer')")
        game.click("#answers button.answer[data-answer=%s]" % want)
        game.wait_for("document.querySelector('#answers button.answer') === null || "
                      "document.getElementById('music').getAttribute('data-answer') !== %r || %s"
                      % (want, "!document.getElementById('done').hidden"))
        game.page.wait_for_timeout(700)


def first_visit(game):
    # Lesson 1, The staff: ten questions, all right.
    game.click("button.level[data-level=staff]")
    game.check(game.wait_for(PLAYING), "the round started")
    answer_all(game)
    game.check(game.wait_for(DONE), "the round finished")
    result = game.text("#result")
    game.check("10 of 10" in result and "100%" in result, "all right: %s" % result)
    game.expect_complete = True       # a passed round sets the status "passed"


def came_back(game):
    # The learner's best on lesson 1 was kept, and lesson 2 is next.
    game.wait_for("document.querySelector('button.level[data-level=staff] .status') !== null")
    status = game.text("button.level[data-level=staff] .status")
    game.check(status.startswith("Best: 100%"), "came back with: %s" % status)
    game.check(game.js("document.querySelector('button.level.next').getAttribute('data-level')") == "landmarks",
               "lesson 2 is next")
