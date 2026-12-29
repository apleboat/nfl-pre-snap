# Replay walkthrough

## Big picture

Replay compares a game with the research available before kickoff. You can see how a player’s workload, teammates and opposing defense changed without treating a signal as a prediction. The same comparison works for one game, a player’s season and the weekly signals list.

## 1. Step through a game

Open [Player research](http://localhost:8080/). Choose 2024, find Cooper Kupp and select **Before Week 17**. Read the signals, then turn on **Show actual result**. His 3 targets were 5.82 below his earlier season average of 8.82 and 1.67 below his last-three average of 4.67.

Choose **Next week**. Kupp missed Week 18. The page shows the score and the opposing defense, but leaves his game values blank. Use **Previous week** to go back. Expand **Weekly signals** to compare other players on the same page. Turn off replay to hide the results again.

## 2. Read the comparison

For each metric, read `actual.comparisons.<metric>.value`. Both `season` and `last3` contain a sample size, average, signed difference and description.

- Season uses every known value for that metric in earlier regular-season appearances. Missing values do not enter the denominator.
- Last three takes exactly the last three appearances. If fewer than three exist or any of the three values is missing, it explains why the average is unavailable. This prevents a missing game from silently shifting the window.
- Difference is actual minus the unrounded average. Positive means above, negative means below and zero means the same. Averages and differences are rounded to four decimal places in JSON. Shares are fractions. The page displays share differences in percentage points.
- A real zero counts. A missing number or a game without a box score cannot supply a receiving, rushing or passing value. Replay reads the original nullable box score because legacy game fields can default to zero. A snap-only appearance can still provide snap share.
- Quarterbacks get passing and rushing metrics. Backs and receivers get rushing and receiving metrics. All positions include offensive snap share. Completion percentage is averaged across games with attempts. The replay table follows position while the chart and log follow the selected stat group.

The opposing defense has its own earlier games. `actual.defense` compares passing yards, rushing yards and points allowed with its season and last-three averages. Yards come from the opposing offense’s team box score. Points use the full team score, including special teams and defensive scores. As in the matchup report, a scheduled game without any result data is excluded. Missing individual numbers stay unknown. A bye has no opposing defense.

## 3. Follow the pregame signals

The original [signals](signals.md) are unchanged. These additional lists belong to `actual`.

- `signalResults` shows each metric, direction, earlier average, game value and `continued`. For an increase the game must be strictly above the signal’s published earlier average. For a decrease it must be strictly below. Equality gives false. Missing data gives null. This tests direction only. A single game does not need to repeat the full three-game threshold.
- `connectionResults` uses the pair’s earlier shared targets per game and the same direction rule. Both players must appear for the same team in this game. Count recorded passes from that quarterback to that receiver, excluding nullified plays and two-point attempts. Show targets, completions and receiving yards. Throws to others can establish zero targets for this pair. Without any documented target by this passer or with incomplete outcomes for the pair, the comparison is unavailable.
- `teammateResults` follows the teammates mentioned in the role and absence notes. Each has a participation status, available offensive snaps and, for a role change, the corresponding metric. A different team’s game cannot stand in for this matchup.

## 4. Understand participation

| Status | Meaning |
| --- | --- |
| `PLAYED` | The player has a box score or at least one snap. `game` holds the stats |
| `DID_NOT_PLAY` | The game is final, and snap counts show the player was not in it |
| `NOT_PLAYED_YET` | No final score is loaded for the scheduled game |
| `BYE` | The team has no game that week |
| `PARTICIPATION_UNKNOWN` | The game is final, but the data cannot show whether the player took part |
| `TEAM_UNKNOWN` | No record shows the player's team by that week |
| `NO_SUCH_WEEK` | No schedule is loaded for that week. The matchup endpoint returns 404 instead |

`game` is null unless the status is `PLAYED`. `message` explains each case in a sentence.

A box score or positive snap count confirms participation. To infer a missed final game from absence, the existing replay rule requires box-score and snap coverage for the game and a snap ID for the player. An incomplete feed can still miss appearances. This inference applies to the selected player. Teammate follow-ups and the [teammate absence comparison](teammate-absence.md) require explicit zero snaps in a final game to report that a teammate didn’t play.

## 5. Try the API

```sh
base=http://localhost:8080/api
curl "$base/players/00-0033908/stats?season=2024&beforeWeek=17&includeActual=true"
curl "$base/players/00-0033908/matchup?season=2024&week=17&includeActual=true"
curl "$base/players/00-0033908/replay?season=2024&includeActual=true"
curl "$base/signals?season=2024&week=18&connectionsOnly=true&includeActual=true"
```

Omit `includeActual` or set it to false to get only pregame research. The stats aliases `/receiving` and `/trends` accept the same flag. They require a specific week for replay.

Season replay returns `weeks` from Week 1 through the last loaded regular-season schedule week. Each row has the matchup fields and, when requested, its own `actual`. A gap in the league schedule gives `NO_SUCH_WEEK` in replay. No season schedule returns 404. Weekly signals keep their existing filters, ranking and page, with optional results inside each `items` entry.

## 6. Trace the separation

1. The controllers first finish the pregame report or every pregame row. Season research loads the player and league signal inputs once, slicing them to weeks strictly before each cutoff. The selected week’s roster and scheduled opponent are known before kickoff. Scores and performances from that week cannot enter research.
2. Only when requested, `ReplayService` batches histories for the players and teammates involved. It reuses defense histories within the request. Each comparison selects the exact game and its own earlier window.
3. `ReplayComparison` computes differences. `ReplayOutcomes` holds the follow-ups. The existing `Replay` wrapper keeps the research fields at the top level and appends `actual`. The weekly list is already sorted and paginated at this point.

## 7. Verify it locally

```sh
(cd engine && ./mvnw package)
database/test-migrations.sh
docker compose up -d --build --no-deps --wait engine
```

The last command assumes PostgreSQL is running. The integration script uses a disposable PostgreSQL instance. Tests compare individual weeks with season rows, check every participation status, change selected and later performances, and strip weekly results to verify the original players, order and signals remain intact.
