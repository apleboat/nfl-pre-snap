# Player signals

## Big picture

Averages can hide a change. A receiver who saw 3 targets a game all season and 7 a game lately still shows a modest season average. Signals point out that kind of shift so you know where to look before a game.

A signal is a fixed rule, not a prediction. It says that a player's role changed, shows the numbers, and leaves the reason to you. Signals appear in the player API and on [the research page](http://localhost:8080/). Later research features can build on the same list.

## Step 1: Pick the games

The signals reuse the games already selected for the [player request](walkthrough.md), so they follow the same cutoff. With `beforeWeek=13`, only regular-season games in Weeks 1–12 of that season count. The selected week and later weeks are never read from the database.

Those games are split in two:

- **Recent:** the player's last 3 games. Byes and missed games are skipped, so these may not be the last 3 calendar weeks.
- **Earlier:** every game before those 3.

Both groups need at least 3 games with data, so a player needs 6 games. With fewer, the list is empty.

## Step 2: Apply the rules

Each metric is averaged per game in both groups. A signal appears when the averages differ by at least the minimum change, up or down.

| Metric | Positions | Minimum change | How often it appears |
| --- | --- | --- | --- |
| Targets | WR, TE, RB, FB | 3 per game | WR 12%, TE 7%, RB 3% |
| Target share | WR, TE, RB, FB | 7 percentage points | WR 20%, TE 12%, RB 7% |
| Offensive snap share | QB, WR, TE, RB, FB | 20 percentage points | WR 18%, QB 12%, TE 12%, RB 11% |
| Carries | RB, FB | 5 per game | RB 17% |
| Carries | QB | 3 per game | QB 7% |
| Passing attempts | QB | 8 per game | QB 21% |

A percentage point is the plain difference between two percentages. Going from 60% to 80% is 20 points. Other positions get no signals. HB is treated as RB.

**Why these numbers:** the last column is the share of player-weeks with enough games that would trigger the rule, measured on the 2022–2025 seasons. The minimums were chosen as simple values that keep most weeks quiet. They are a judgment about what is notable. They have not been tested as predictors of future results.

**Why volume and not yards:** targets, carries and snaps show how a team uses a player. Yards swing on a single long play.

## Step 3: Handle missing data

- A missing snap count or target share is unknown, not zero. If one of the last 3 games lacks the number, that metric gives no signal. The code does not swap in an older game.
- An earlier game without the number is left out of the earlier average.
- A game with snaps but no box score counts as zero targets, carries and attempts, as in the existing trends.

## Step 4: Read the response

```sh
curl 'http://localhost:8080/api/players/00-0033555/stats?season=2025&beforeWeek=13'
```

The `signals` field is always a list. This is the first entry:

```json
{
  "metric": "targets",
  "direction": "up",
  "recentAverage": 7.0,
  "earlierAverage": 2.6,
  "change": 4.4,
  "minimumChange": 3.0,
  "recentWeeks": [10, 11, 12],
  "earlierWeeks": [1, 2, 3, 4, 5, 6, 7, 8, 9],
  "explanation": "Targets are up: 7.0 per game in the last 3 games (Weeks 10, 11, 12), compared with 2.6 per game in the 9 earlier games this season."
}
```

Shares are fractions, so `0.07` means 7 points. The rule uses exact averages. The response rounds them, so the displayed change can differ slightly from subtracting the displayed averages. The [matchup endpoint](matchups.md) includes the same signals inside `player`.

## Step 5: Follow the code

1. `ReceivingLogController` reads the season and week.
2. `PostgresPlayerRepository` returns only games before that week.
3. `ReceivingLogService` passes those games and the player's position to `Signal.from`.
4. [Signal](../engine/src/main/java/com/presnap/engine/receiving/Signal.java) holds every rule in one place and returns the list. It has no database access, so it cannot look at a later game.
5. `research.js` shows each explanation.

To change a minimum, edit the `Rule` constants at the top of `Signal`, then update the table above.

## Step 6: Test it

```sh
(cd engine && ./mvnw package)
database/test-migrations.sh
```

`SignalTests` checks the rules without a database. `SignalIT` runs on a disposable PostgreSQL database. It adds and changes games in the selected week, later weeks, another season and the postseason, then checks that the whole response stays identical.

## Limits

- A signal does not know why something changed. Leaving a game early with an injury lowers the averages, and so does a blowout.
- One extreme game can move a 3-game average. Check the game log.
- Target share and snap share are averages of each game's share, so every game has equal weight.
