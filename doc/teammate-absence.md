# Teammate absence walkthrough

## Big picture

Teammate availability compares one player's earlier games with and without a particular teammate. It shows the game lists, known averages and differences so you can check the evidence yourself. The comparison cannot tell you what caused a change.

## 1. Try a real example

Open [Player research](http://localhost:8080/). Select 2023, search for Michael Pittman and choose **Before Week 12**. In **Teammate availability**, select Gardner Minshew. You can also select any teammate with a documented shared game from the dropdown.

In the local catalog, Minshew played in Weeks 1, 2, 3, 5, 6, 7, 8, 9 and 10. He didn't play in Week 4. The Colts had a bye in Week 11.

| Michael Pittman's per-game stats | Minshew played (9) | Minshew didn't play (1) | Without minus with |
| --- | ---: | ---: | ---: |
| Targets | 10.33 | 5 | −5.33 |
| Target share | 31.7% | 20.8% | −10.9 percentage points |
| Offensive snap share | 97.2% | 95% | −2.22 percentage points |
| Receiving yards | 73.56 | 15 | −58.56 |

The second column of results comes from a single game. The warning matters here. Toggle **Show actual result** to see Week 12 separately. Minshew played that week. The earlier groups stay at nine and one.

## 2. Find shared games

The starting point is the selected player's regular-season game log in that season. The selected week and everything after it are excluded. An appearance requires a box score or positive snaps in at least one phase. A missed game never contributes a zero. The comparison can run before Week 9 because it does not use the signals feature's three-game trend window.

For each appearance, look up teammates by game ID. Use the team in the snap record, then the box score, then the same week's roster if needed. Released and retired roster records cannot establish membership. Team aliases use the matchup rules. Check both sides again each week, so a trade for either player can end or start the shared sample. Today's roster is never a fallback. A game without evidence that they were teammates is outside the comparison.

## 3. Decide who played

The shared `SnapParticipation` code implements the strict [signals](signals.md) rule. The comparison additionally checks that the game is final before recording a missed game.

| Evidence for the teammate | Result |
| --- | --- |
| At least one offensive, defensive or special-teams snap | Played |
| Explicit zero counts in all three phases, no conflicting box score and both final scores loaded | Didn't play |
| Missing report, incomplete zeros, conflicting evidence or unconfirmed zero in an unfinished game | Unknown |

A roster entry alone does not establish participation. `unknownWeeks` stays out of both averages. Missing reports are common and explicit zeros are rare. No medical explanation is inferred from these records.

## 4. Calculate the comparison

- QB uses attempts, carries, passing yards, rushing yards and offensive snap share.
- WR and TE use targets, target share, receiving yards and offensive snap share.
- RB, HB and FB also include carries and rushing yards. Other positions show offensive snap share.
- Any player also gets rushing, receiving or passing yards once an earlier game that season has some, such as a receiver who ran the ball.
- Each group returns `weeks`, `gameCount`, `averages` and a separate `counts` denominator per stat. Shares are fractions in JSON. Every recorded game has equal weight. Missing values drop out only for that metric. A recorded zero counts.
- One known value is enough to show an observed average. Fewer than three games in either group triggers a small-sample warning because one or two games can easily dominate the result. Zero games gets a separate warning. A difference needs a known average on both sides.
- `difference` always means the average when the teammate didn't play minus the average when they played. The UI converts share differences to percentage points.

## 5. Pick teammates to investigate

Without `without`, the response includes `suggestedTeammates` and `teammateOptions`. The first list has at most five entries. The second supplies the manual picker, including teammates with unknown participation. Each teammate has a `position` from their latest shared game, or null when no source lists one.

Require at least one confirmed absence. Apply the existing regular-use test to games in which the teammate was available and played. They need at least 20 offensive snaps in at least three games and in at least half the games they played alongside the selected player. Unknown games never count toward either group.

For each role metric with values on both sides, divide the absolute difference by the [signal threshold](signals.md). Targets use 3, target share 0.07, offensive snap share 0.20, running back carries 5, quarterback carries 3 and attempts 8. Use each teammate's highest ratio, sort descending and break ties by ID. Yards are shown for context only. There is no minimum ratio for a suggestion. The three-game warning still applies to the absence group.

## 6. Trace the request

`ReceivingLogService` builds the player's earlier appearances. `TeammateRepository` reads the relevant schedule, snap, box-score and weekly roster evidence in one query. `TeammateAbsence` groups the games and reuses the nullable numbers read by replay. Season replay loads this evidence once and each week sees only its own earlier game IDs.

The stats and dedicated routes return `teammateAbsence` with a selected teammate. Matchup also exposes the comparison at the top level and preserves the player report. With replay on, `actual.teammateAbsence.status` describes the teammate in the selected game. The player's recorded results are in `actual.game` and `actual.comparisons`. No result is added by default.

An unknown ID returns 404. Selecting yourself or a player with no documented shared team in the eligible games returns 400. The response's `detail` explains the error.

## 7. Check it locally

```sh
base=http://localhost:8080/api/v1/players/00-0036252
curl "$base/stats?season=2023&beforeWeek=12"
curl "$base/stats?season=2023&beforeWeek=12&without=00-0035289"
curl "$base/teammate-absence?season=2023&week=12&without=00-0035289"
curl "$base/matchup?season=2023&week=12&without=00-0035289&includeActual=true"
(cd engine && ./mvnw package)
database/test-migrations.sh
```

The dedicated route requires a season and week. Stats accepts `week` or `beforeWeek` and uses the full regular season when neither is given. Replay requires a specific week. The integration suite creates a disposable PostgreSQL database, mutates selected and later games, and checks that the pregame comparison and suggestions remain identical.
