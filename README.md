# Peak Who

A daily guessing game about the Peakhill team. Eight guesses, one mystery teammate a day.

## Files

- `index.html`: the whole game (layout, roster, clues and logic)
- `faces.jpg`: the headshot sheet shown when a round ends

Keep both files in the same folder. There is nothing to install or build.

## Updating the roster

People are listed near the top of the script in `index.html`, one per line:

    Name|Title|level 1-9|focus

Schools are in the `SCHOOLS` list below that. Adding or removing people changes the order of future (and past) daily puzzles. Photos follow the order of the `SIL` list, 14 across in `faces.jpg`.

## Good to know

- Scores and the practice limit are saved in each player's browser.
- Answers can be found by anyone who reads the source code.
- Roster, titles, schools and photos come from the Peakhill team page, December 22, 2026.
