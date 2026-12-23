# Peak Who

A daily guessing game about the Peakhill team. Eight guesses, one mystery teammate a day.

## Files

- `index.html`, `css/`, `js/`: the game
- `roster.json`: everyone in the game, plus the schedule of daily teammates
- `faces.jpg`: the headshot sheet shown when a round ends
- `tools/update_roster.py`: the weekly roster check
- `database.rules.json`: a copy of the leaderboard's rules in Firebase
- `test/` and `.github/workflows/checks.yml`: automatic checks on every change
- `.github/workflows/roster.yml`: runs the check every Monday just after midnight, Toronto time

## Changing the game

Read [CLAUDE.md](CLAUDE.md) first. In short: `main` is live, so work on a branch and open a pull request.

## The weekly check

It reads the public Peakhill team page, adds new people, removes people who have left (and wipes their photo), and picks up changes to titles, teams and photos. Days already played, and today's teammate, never change. If the page looks broken, it stops without changing anything.

To run it now: **Actions**, **Weekly roster check**, **Run workflow**.

New people's level, studies and school are worked out from their title and bio. To correct one, edit that person in `roster.json`. Corrections are kept until their title or team changes.

## Good to know

- Scores, streaks and the practice limit are saved in each player's browser.
- Answers can be found by anyone who reads the files here.
- Leaderboard times come from the player's browser, so treat it as friendly competition.
