# Peak Who: project guide

For anyone changing the game, people and AI assistants alike. The README says what the game is.

## The rules that matter most

1. **`main` is live.** GitHub Pages publishes it within minutes. Work on a branch, open a pull request, and merge only when the checks are green and someone has looked.
2. **Don't upload a whole `index.html` over the top.** Styles and code now live in their own files, and an older copy would undo other people's work.
3. **Run `npm run stamp` after changing anything in `css/` or `js/`.** It updates the `?v=` codes in `index.html`, so browsers never mix old and new files. The checks fail if you forget.
4. **`database.rules.json` is a copy.** Merging it doesn't change Firebase. Paste it into Firebase, Realtime Database, Rules, then Publish. Never edit the rules only in Firebase.
5. **Everything here is public**, including Git history. No passwords, keys or private staff details.

## Where things are

| File | What it does |
|---|---|
| `index.html` | The page's structure and text |
| `css/styles.css` | How it looks |
| `js/clues.js` | The rules: clues, levels, school regions, the calendar. Never touches the page |
| `js/game.js` | Everything on screen, saving, and the leaderboard |
| `roster.json`, `faces.jpg` | People, photos and the answer schedule. Written by the weekly check |
| `database.rules.json` | Who can write what to the leaderboard |
| `tools/update_roster.py` | The weekly roster check |
| `tools/dev-server.mjs` | Runs a test copy with a pretend leaderboard |
| `test/` | The checks |

There is no build step and the live game has no dependencies. Keep it that way unless there's a strong reason.

## Running it

Needs Node 22 or newer.

    npm install          # once
    npm start            # test copy at http://localhost:8000
    npm test             # clues, calendar, roster, and real games on desktop and phone
    npm run test:rules   # tries to cheat the leaderboard. Needs Java
    npm run test:roster  # the weekly check. Needs the Python packages in checks.yml

If `npm test` says a browser is missing, run `npx playwright install chromium`.

Only `peak-who-game.github.io` uses the real leaderboard. Every other copy uses the pretend one. If the game moves to a new address, change `LIVE` in `js/game.js`.

## Easy to get wrong

- **Day 1 is written in three places:** `js/clues.js`, `tools/update_roster.py` and `database.rules.json`. The checks compare them.
- **Days change at midnight in Toronto**, not in the player's time zone.
- **People are identified by a hash of their name.** Changing how a name is written changes who a scheduled day points to.
- **Progress is saved in players' browsers** under `peakwho.v1`, `peakwho.past`, `peakwho.practice` and `peakwho.me`. Renaming these or changing their shape wipes streaks.
- **The weekly check commits straight to `main`.** Protecting `main` without an exception for it will stop roster updates.
- **A new school** needs a province or country in `REGIONS` in `js/clues.js`, or its yellow clue won't work. `npm test` lists any that are missing.

## Known limits

- The answer schedule is in a public file, and scores come from the player's browser, so both can be cheated. Fixing that needs sign-in and a server.
- Anyone with the link can read a day's leaderboard.
