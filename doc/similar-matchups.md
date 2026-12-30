# Similar matchups walkthrough

## Big picture

Similar matchups show what happened when players with comparable workloads faced the upcoming defense earlier that season. Each game is compared with that player's own earlier average. This gives the matchup page a way to put a result in context without predicting the next game.

## 1. Start with the scheduled opponent

Open [Player research](http://localhost:8080/), choose 2025, search for Amon-Ra St. Brown and select **Before Week 10**. Choose receiving yards in **Similar matchups against WAS**. Expand **How players qualify** to see the pregame workloads and how many games supplied each number.

The feature uses [the existing matchup lookup](matchups.md). A roster entry for the selected week can establish a trade before kickoff. Scores and player stats from that week cannot. The latest earlier game is a fallback for team identity. A bye or unknown team keeps its existing message and a null `similarMatchups`. An unknown player or missing league schedule returns 404. Weeks outside 1–18 return 400.

## 2. Freeze the two histories

- For the selected player, use regular-season appearances in this season strictly before the requested week.
- For each other player who faced this defense earlier, stop before **their** game. To compare a Week 6 performance with research for Week 10, that player's role and averages can use Weeks 1–5 only. Week 6 supplies the performance. Weeks 7–9 cannot change that comparison.
- Use the same position throughout. HB counts as RB. FB stays separate. History follows a player across trades. Show the team represented in the game, and resolve franchise aliases such as OAK and LV through the same team codes as the matchup API.
- A box score or positive offensive, defensive or special-teams snaps identifies an appearance. A zero-snap report without a box score does not count. A snap-only appearance can supply snap share, but absent box-score numbers stay unknown. Real zeros count.

## 3. Compare workload

Use season-to-date per-game means at each cutoff. Each required metric needs at least three recorded values for both players. Shares are averages of game shares. Each game gets equal weight. Missing values drop out of that metric only.

| Position | Maximum difference on each required metric |
| --- | --- |
| WR, TE | 3 targets, 7 percentage points of target share, 20 points of offensive snap share |
| RB, HB, FB | Same as receivers, plus 5 carries |
| QB | 8 passing attempts, 3 carries, 20 points of offensive snap share |

These are the workload thresholds from [signals](signals.md). They give each metric a football unit and keep a large gap on one dimension from disappearing inside an average. The Week 9 gate for signals does not apply here.

Divide each absolute difference by its limit. The largest ratio is the distance. Round it to nine decimal places to keep equivalent averages tied. A distance of 0 means identical averages and 1 is the inclusive limit. A difference of 4 targets alone rules out a receiver even if both shares match. Yards, touchdowns and the performance against this defense cannot improve the ranking.

Keep the eight closest qualifying player-games. Break ties by earlier week, player ID, then game ID. A repeat meeting counts as another game with a newly calculated baseline. Count that player once in `playerCount`. Exclude the selected player.

## 4. Read the result

In the local 2025 catalog, the Week 10 Detroit–Washington comparison for St. Brown yielded two qualifying receivers.

| Receiver | Week | Own prior receiving yards/game | Against WAS | Difference |
| --- | ---: | ---: | ---: | ---: |
| Rome Odunze, CHI | 6 | 74 | 32 | −42 |
| Jaxon Smith-Njigba, SEA | 9 | 117 | 129 | +12 |
| Mean | | 95.5 | 80.5 | −15 |

Only two players qualified. The numbers describe those games and cannot tell us what caused the differences.

- `selectedRole` and each game's `role` show earlier weeks and per-metric averages with counts. Shares are fractions in JSON. The page shows share differences in percentage points.
- `games[].stats` contains each game value, prior average and sample size, and the signed difference (game minus prior). Production averages use all available earlier values, even if only one is known. The three-value minimum applies to role selection.
- `summary` gives each retained player-game equal weight. Each metric uses only pairs with both a game value and an earlier average. Its own `games` count tells you the denominator. An empty pair set yields null averages. With no qualifying games the summary is empty.
- Warnings flag fewer than three distinct peers, fewer than four earlier defense results, incomplete coverage and missing role or performance values. A sparse sample stays sparse. The rule never expands automatically.

## 5. Check how often the rule finds peers

The local historical check used 13,531 eligible player-games in regular-season Weeks 5–18 of 2023–2025. The sample includes actual appearances with a known scheduled opponent and three earlier observations on every required workload metric. It excludes missed games and players without enough history. It measures coverage among eligible appearances, not among all roster entries.

To reproduce the count, read each season with `SimilarMatchupRepository.before(season, 19)` in week order. Build each appearance's role from that player's earlier same-position rows. For each eligible appearance in Weeks 5–18, compare with eligible earlier appearances at that position against that opponent, excluding the player. Sort by distance, keep eight at most and count distinct IDs. Include zero matches in the median.

| Limits relative to the table | Median players | Mean players | No matches | At least three players |
| --- | ---: | ---: | ---: | ---: |
| 75% | 3 | 3.60 | 15.0% | 57.5% |
| 100% | 5 | 4.72 | 8.9% | 71.8% |
| 125% | 7 | 5.41 | 5.7% | 79.0% |

The selected limits found an average of 4.87 games. The narrower rule left more empty samples. The wider rule allowed differences larger than the changes the signals feature calls notable. The median was one player in Weeks 5–8 and seven in Weeks 9–18. By position it was seven for WR, five for RB and TE, two for QB and zero for FB. This is a coverage check only.

## 6. Trace the request and test it

`MatchupController` validates the request. `MatchupService` resolves the team and defense. `SimilarMatchupRepository` reads a narrow set of player, snap and schedule fields in one query. `SimilarMatchups` applies the cutoffs and ranks and summarizes games in Java. Season replay reuses one read across its weekly rows. The controller attaches [replay](replay.md) after the pregame response is complete.

```sh
base=http://localhost:8080/api/v1/players/00-0036963
curl "$base/similar-matchups?season=2025&week=10"
curl "$base/matchup?season=2025&week=10&includeActual=true"
curl "$base/replay?season=2025&includeActual=true"
(cd engine && ./mvnw package)
database/test-migrations.sh
```

Both matchup routes return the same `similarMatchups` field. Replay is off by default. Turning it on adds the selected player's result in a separate `actual` section. The integration suite uses a disposable PostgreSQL database and changes selected and later results to check that earlier research stays fixed.
