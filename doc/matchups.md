# Trace a matchup request

A receiver's average means more next to the defense on the other side. The matchup endpoint puts both in one answer, using only games played before the week you pick. It builds on the [player stats request](walkthrough.md) and gives later projection work its opponent inputs.

## 1. Ask for a matchup

Start the stack with `docker compose up --build -d`, then run these.

```sh
curl 'http://localhost:8080/api/v1/players/00-0036963/matchup?season=2025&week=10'
curl 'http://localhost:8080/api/v1/teams/WAS/defense?season=2025&beforeWeek=10'
```

The first returns the opponent, the opposing defense, the player's existing stats and trends, and [similar matchups](similar-matchups.md). The second returns the defense alone. Both require the season and week. The first also accepts `includeActual=true` to add [the actual result](replay.md) in a separate section.

Expect Detroit at Washington. In nine earlier games Washington allowed 268.6 passing yards, 124.8 rushing yards and 26.2 points per game. Amon-Ra St. Brown has eight earlier games at 79.4 receiving yards per game.

## 2. Find the player's team

[MatchupRepository](../engine/src/main/java/com/presnap/engine/matchup/MatchupRepository.java) takes the latest entry from two sources:

- Weekly rosters up to and including the selected week. A roster is known before kickoff, so a player traded that week is matched to the new team.
- Box scores from earlier weeks. These cover 1999–2001, before weekly rosters begin.

The player profile also has a `latest_team`, but that is today's team. Using it for an old week would leak the future.

`team.asOfWeek` and `team.source` show which record was used. A warning appears when it is older than the selected week.

## 3. Find the opponent

The schedule supplies the opponent, date and venue. The query for the selected game does not read its score.

| Case | Response |
| --- | --- |
| Game scheduled | 200, `status: SCHEDULED` |
| No game that week | 200, `status: BYE`, player stats included, `opponent` and `defense` null |
| No earlier record of a team | 200, `status: TEAM_UNKNOWN`, `opponent` and `defense` null |
| Unknown player, team or schedule week | 404 with the reason in `detail` |
| Week outside 1–18 | 400 |

Buffalo and Cincinnati also show `BYE` for Week 17 of 2022. Their game was cancelled and is not in the schedule source.

## 4. Measure the defense

A defense's yards allowed are the yards its opponents gained. The query starts from the defense's earlier scheduled games, then joins the opponent's row in `nfl.team_week`.

- **Passing yards** are gross. Sack yardage is not subtracted, so the number matches player passing totals and is higher than the net figure on many stat sites.
- **Points** are the opponent's final score, including points scored by its defense and special teams.
- **Team codes** differ by source. Older schedules use `OAK` while box scores use `LV`. [TeamCodes](../engine/src/main/java/com/presnap/engine/matchup/TeamCodes.java) treats them as one team. Responses use the current code.

Each metric has its own `sampleSize`, `total` and `perGame`. A missing value is skipped instead of counted as zero.

## 5. Read the warnings

The top-level `warnings` list collects everything, prefixed with `Player:` or `Defense:` where it applies. Warnings cover fewer than four games, no games, earlier games without imported results and an outdated team record.

Try `season=2026&week=17`. If the catalog was loaded partway through Week 16, the response names the missing week.

## 6. Prove later results stay out

```sh
(cd engine && ./mvnw package)
database/test-migrations.sh
```

The script starts a disposable PostgreSQL container and never touches your data. [MatchupIT](../engine/src/test/java/com/presnap/engine/matchup/MatchupIT.java) saves a Week 6 response, changes and then deletes every result from Week 6 onward, and checks that the JSON stays identical. It then changes an earlier game to confirm the response can change.

To check the Washington numbers yourself, add them up from individual plays.

```sh
docker compose exec -T postgres psql -U postgres -d presnap -c "
SELECT sum(yards_gained) FILTER (WHERE complete_pass = 1) AS passing, sum(rushing_yards) AS rushing
FROM nfl.plays WHERE season = 2025 AND season_type = 'REG' AND week < 10 AND defteam = 'WAS'"
```

Expect 2417 and 1123, the same totals as the API.

## Limits

The cutoff applies to games, not to historical versions of the source files. Later stat corrections are included. No index was added: the existing season, player and game indexes already answer each lookup in about a millisecond or less.
