# Ballpark Diary

[Find a game](https://coolcode.ca/ballparkdiary/) · By Jeffrey Dyer

Search Toronto Blue Jays and Montréal Expos regular-season games from 1990 through 1999. Look for opposing clubs, a starter, a final score, the day of the week or a ballpark. Use the arrows to flip between matches. Open a lineup, check the original box score, print a souvenir, or follow a game's date into Canada's RPM music charts.

> The information used here was obtained free of charge from and is copyrighted by Retrosheet. Interested parties may contact Retrosheet at "www.retrosheet.org".

<!-- coolcode:guide -->
Choose Jays vs Expos to revisit the 2–1 Canada Day game at SkyDome in 1997. Go forward one game to see Toronto win 7–6 in 13 innings. Try Larry Walker to find starts in either lineup. Mid-game substitutes appear in the linked box scores.
<!-- /coolcode:guide -->

## What to try

- [July 1, 1997](https://coolcode.ca/ballparkdiary/#game=TOR199707010) drew 50,436. Click **Jays vs Expos** for all 13 regular-season meetings in this decade. Pick **Next** for [July 2](https://coolcode.ca/ballparkdiary/#game=TOR199707020).
- [April 1, 1996](https://coolcode.ca/ballparkdiary/#game=OAK199604010) was an Oakland home game in Las Vegas. The location filter checks the actual park ID rather than inferring a city from the home team.
- [May 28, 1993](https://coolcode.ca/ballparkdiary/#game=CHN199305280) was a 2–2 tie through five innings. Choose **Clear filters** and select **Tie** under **Score, opponent & more** for both ties. A single score can match either club. Enter both scores in either order.
- A phone opens on the scorecard. Expand **Search by date, park, player or score** to narrow the list. Saved games can be filtered in the same way.
- Use **Copy game link** to share the selected game. **Print souvenir** includes the box score address, data credit and inning totals. The chart link passes the game's start date to [Chart Time Machine](https://coolcode.ca/charttimemachine/#date=1997-07-01), which uses the most recent listed issue on or before that date.

## Source, coverage and interpretation

This is an intentionally fixed historical selection retrieved December 18, 2026. Sources are [Retrosheet game logs](https://www.retrosheet.org/gamelogs/index.html), the [1990s archive](https://www.retrosheet.org/gamelogs/gl1990_99.zip), the [ballpark directory](https://www.retrosheet.org/ballparks.zip), [field definitions](https://www.retrosheet.org/gamelogs/glfields.txt) and [terms](https://www.retrosheet.org/notice.txt). Retrosheet may correct historical records. No live calls to a sports service, keys, workflows for collection or scheduled updates are required.

The edition includes 1,556 Toronto games and 1,554 Montréal games. Subtract the 13 head-to-head games once for 3,097 distinct dates, home teams and game numbers at 38 venues. Exhibition and postseason games are excluded. The year files cover different season lengths. One suspended game uses May 3, 1996 as its start and May 4 as its completion. Doubleheaders retain their two game numbers. Attendance is the reported value, which can cover a pair of games. Zero appears as unavailable.

To check a source row for TOR199707010, open gl1997.txt and find home team TOR in field 7, start date 19970701 in field 1 and single-game code 0 in field 2. Visitor MON is in field 4. The parser uses fields 10–11 for runs, 13–14 for day/night and completion, 17–19 for park ID, attendance and minutes, 20–21 for inning scores, 23/51 for hits and 46/74 for errors. Starting pitcher names are 103/105. Starting batters start at 107/134 and repeat every third field. The directory names are labels for park IDs. Some changed over time. The Canadian entries use SkyDome and Olympic Stadium.

A parenthesized number in a line score is a single inning and x is an unplayed last half. The lead note follows the eventual winner's margin after each half-inning and finds the final transition from tied or behind to ahead. The largest deficit is the absolute value of the lowest negative margin at those points. Name matching ignores punctuation, accents and case. Starts only, no claim of a unique player identity.

## Privacy and storage

Every browser downloads the same static game archive. Filters are local. **Save game** writes only public game IDs to localStorage under coolcode:ballparkdiary:games. Choose **Remove saved game** to forget a game. Removing the last one removes the key. Other scripts on the same origin and other users of this browser profile can access saved IDs. Storage failures leave the list available in memory for that tab only. The shared CoolCode counter measures aggregate opens and excludes search inputs. Following a link opens its stated destination.

## Expand or customize

Edit web/settings.mjs to change the opening game, positive page size, example game links or team display names. Add an example such as {label: 'Game two', id: 'TOR199707020'} to the examples array. Use the ID on a game card. Invalid examples are skipped. Every included game is searchable regardless of the examples. Counts, filter choices for dates, ballparks, teams and scores come from the archive. The page has no fixed limit on returned matches.

For content or design changes, rerun the checks below and publish normally. Rebuild the data only to review a source correction. Each approved ZIP has an exact SHA-256 digest in scripts/edition.json. Year checks there record all rows, Toronto rows, Montréal rows and distinct qualifying rows in order. The importer rechecks coverage, field counts, game IDs, dates, venues, starters, score totals and line shapes before atomically replacing web/games.json. No private source files are needed.

1. Download both archives from the linked sources. Use sha256sum to compare their hashes with scripts/edition.json. If they differ, keep the current edition until the differences are understood. Review changed rows against the corresponding linked box scores. Record the new hashes and actual retrieval date, adjusting reviewed per-year totals only after confirming legitimate changes.
2. Run the import and repeat with --check to verify the local data. Without the two file options the importer downloads both ZIPs. A mismatch stops before writing. The offline build never downloads them.

~~~sh
python3 scripts/import_games.py --logs /path/to/gl1990_99.zip --parks /path/to/ballparks.zip
python3 scripts/import_games.py --logs /path/to/gl1990_99.zip --parks /path/to/ballparks.zip --check
~~~

3. Review the diff, test a single game, a tie and a doubleheader. Update the README, dated claims, tests, settings, source metadata and hub notes for any change in scope. Preserve earlier editions in Git history. Never infer a new retrieval date from build time.

## Check and publish

~~~sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
~~~

Use the built site on localhost. CoolCode supplies /assets/tool-metrics.js on the public host. Keep dist and browser-checks out of Git. Use the existing Pages GitHub Actions source. Pull requests run checks. A tested main push or a manual run on main publishes the static build. Verify a dated link on desktop and phone, then reconcile tool.json, the marked guide, historical edition review, inventory, search, sitemap and service registration using the [CoolCode release checklist](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md). No watchdog job or schedule guard is needed for this edition.
