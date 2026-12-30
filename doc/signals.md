# Player signals walkthrough

## Big picture

Signals show how a player’s usage changed, when the change first showed up and what teammates did in the same games. They give you specific games to review before a matchup. They cannot explain why a change happened or predict the next game.

## 1. Pick a cutoff

Open [Player research](http://localhost:8080/), select 2024 and **Before Week 18**, then open **Weekly signals**. Select a name to expand the evidence. Team and position use the same filters as the player directory. The search box filters the directory only.

Week 9 is the first eligible cutoff. Week 9 sees Weeks 1–8. The engine reads only the selected season’s regular-season games before the cutoff, even in replay. The full-season player view uses a cutoff of 19. The weekly list requires a specific week.

Use the last three appearances and at least three earlier ones. A box score or positive snaps in any phase counts as an appearance. Byes and missed games do not move the window. Six appearances give both sides at least three games.

## 2. Compare game averages

Average each metric separately. Flag increases and decreases at or above these existing thresholds.

| Metric | Positions | Minimum change | How often it appears |
| --- | --- | --- | --- |
| Targets | WR, TE, RB, FB | 3 per game | WR 12%, TE 7%, RB 3% |
| Target share | WR, TE, RB, FB | 7 percentage points | WR 20%, TE 12%, RB 7% |
| Offensive snap share | QB, WR, TE, RB, FB | 20 percentage points | WR 18%, QB 12%, TE 12%, RB 11% |
| Carries | RB, FB | 5 per game | RB 17% |
| Carries | QB | 3 per game | QB 7% |
| Passing attempts | QB | 8 per game | QB 21% |

A percentage point is the plain difference between two percentages. Going from 60% to 80% is 20 points. Other positions get no signals. HB is treated as RB.

The frequency column comes from the original 2022–2025 role study before the Week 9 cutoff. Each game has equal weight. The engine checks unrounded numbers, then rounds the display. Target count and share stay separate in JSON and appear together on screen.

A null metric in a box score stays unknown. An unknown recent value blocks the metric. Unknown earlier values are skipped and at least three known earlier values must remain. The existing snap-only convention still counts an appearance without a box score as zero targets, target share, carries and attempts. A missing snap report never counts as zero snaps.

Read `signalStatus` for the Week 9 gate, unsupported positions, too few appearances, missing data, no notable change or a flagged change. `missingMetrics` lists metrics that could not be checked even when another triggered.

## 3. Check whether one game mattered

Suppose the earlier average was 4 targets and the last three games were 4, 13 and 4. Their average is 7, exactly 3 higher. The middle game is the first observed change. Without it the average falls to 4, so the warning stays beside the signal.

- `recentValues` follows `recentWeeks` in order. `earlierWeeks` shows the actual baseline.
- `firstObservedWeek` is the first recent game crossing the minimum from the earlier average in the same direction. The actual change could have started earlier.
- `sensitiveWeeks` lists each game whose removal alone would leave the remaining two below the minimum in that direction. More than one can qualify.

## 4. Check teammates and team changes

The player’s own role comparison spans trades. `changedTeams` warns about multiple known teams. Current team means the team in the last pre-cutoff appearance. A later roster cannot change the comparison.

Match the same game IDs on that team. For teammate role changes require all three recent games and at least three shared earlier games. Show the exact weeks used. Keep each teammate’s strongest change and show up to three, sorted by absolute change divided by that metric’s minimum. A change of 6 targets scores 2×. These changes happened together. One need not explain the other.

A separate absence note requires at least 20 offensive snaps in at least three earlier games and at least half the earlier current-team games. This identifies repeated participation. All three recent games must explicitly record zero offensive, defensive and special-teams snaps with no box score. Missing reports leave the answer unknown. Explicit zeros are rare in this catalog. The [teammate absence comparison](teammate-absence.md) uses this evidence across the season and requires a final score before counting a missed game.

## 5. Inspect quarterback connections

Use **Connections only**. Before Week 18 of 2024, Matthew Stafford targeted Cooper Kupp 3 times in each of Weeks 15–17, down from about 10.1 per shared earlier game.

Count recorded passer and receiver IDs in `nfl.plays` for the same offense, excluding nullified plays and two-point attempts. Anchor each pair to the receiver’s last three games. Both players must appear for the current team in those games and at least three earlier shared games. Require 24 combined targets, averaging four per game at the minimum sample. Flag an increase or decrease of at least **7 targets per game**. Completions and receiving yards are period totals for context only.

Require a recorded target by this passer to someone in each shared game. Without that evidence, or with missing completion results or yards on a completion for the pair, suppress the comparison and mark it unavailable. A game with recorded throws to others can count as zero targets for this receiver. Partial feeds can still miss individual plays.

The threshold comparison used Weeks 9–18 in 2023–2025 on the local catalog. A pair can appear again at a later cutoff.

| Minimum absolute targets/game change | Pair flags | Weeks with no flags league-wide |
| --- | ---: | ---: |
| 5 | 66 | 3 of 30 |
| 6 | 26 | 13 of 30 |
| 7 | 10 | 21 of 30 |

Seven was the smallest tested change that left most weeks quiet. This measures frequency only.

## 6. Follow the request

`SignalRepository` reads appearances and passing pairs in two bulk queries. `Signal` checks role rules. `SignalBoard` matches team games and produces the context. `ReceivingLogService` includes that summary in player stats and matchup.player. Replay adds the selected week separately. `WeeklySignalController` ranks the league by each player’s strongest qualifying change, breaks ties by player ID and expands teammate details only for the requested page. No schema change is needed.

Weekly results list each pair once under the receiver, or under the passer with `position=QB`. Individual reports show either end. `connectionsOnly=true` filters and ranks by pairs while keeping role fields available. Pages start at 0 with 20 entries by default and a maximum of 100.

## 7. Try it

```sh
docker compose up -d --build --wait engine
curl 'http://localhost:8080/api/v1/signals?season=2024&week=18&team=LA&position=WR&connectionsOnly=true&page=0&size=10'
curl 'http://localhost:8080/api/v1/players/00-0033555/stats?season=2025&beforeWeek=13'
curl 'http://localhost:8080/api/v1/players/00-0033555/matchup?season=2025&week=13&includeActual=true'
(cd engine && ./mvnw package)
database/test-migrations.sh
```

Try Week 8 and Week 9 to see the gate. Toggle replay and verify the signals stay fixed. The integration suite starts a disposable PostgreSQL container, changes future games and checks that earlier responses stay identical.
