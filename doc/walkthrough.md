# Trace a pregame player request

PRESNAP reads player profiles, statistics and participation from PostgreSQL. A single list of earlier games drives every total, trend and warning. That lets you audit a pregame answer by checking the games behind it.

## 1. Start the stack

Run `docker compose up --build` at the repository root and wait for `Catalog ready`. Open [the research page](http://localhost:8080/), type a name, choose a season and select a cutoff. The engine can start before the first import finishes. During ingestion, missing tables of data can mean incomplete results.

## 2. Find a player

```sh
curl 'http://localhost:8080/api/players?name=amon%20ra'
```

Search uses the PostgreSQL player directory. Take the GSIS player ID from the result. Names can repeat. The directory shows the latest listed team. Game history uses the team recorded for each game.

## 3. Request the games and trends

```sh
curl 'http://localhost:8080/api/players/00-0036963/stats?season=2025&week=10'
curl 'http://localhost:8080/api/players/00-0033873/trends?season=2024&beforeWeek=10'
```

The routes `/stats`, `/trends` and the existing `/receiving` share a response. The first two names make the broader data discoverable. The existing receiving cards use `totals` and `caveats`. Use `games` for individual appearances and `trends.season`, `trends.last3` and `trends.last5` for receiving, rushing and passing totals and yards per game. Use `signals` for [notable changes in the last three games](signals.md). Add `includeActual=true` to [see what happened that week](replay.md) in a separate section.

The season defaults to 2025. Omit both week parameters for the entire regular season. Week numbers 1–18 are exclusive cutoffs. Conflicting parameters and invalid weeks return HTTP 400. Unknown IDs without matching earlier stats return 404. A known player with no eligible games returns 200, zero games, null averages and a warning.

## 4. Follow the data

[PostgresPlayerRepository](../engine/src/main/java/com/presnap/engine/player/PostgresPlayerRepository.java) binds the ID, season and cutoff as JDBC query parameters. PostgreSQL filters each source to the requested player and regular season with `week < cutoff` before combining the results. This lets the query use the existing player indexes and the full stat columns without changing the general-purpose view.

- Box scores come from `nfl.player_week`. The snap feed uses a different player identifier. The repository maps it through `nfl.players.pfr_id`.
- A full outer join on game ID keeps games found on either side. An appearance requires a box score or a positive offensive, defensive or special-teams snap count. Byes and zero-snap rows without stats are absent.
- A snap-only appearance has `hasStats=false`. Its recorded production counts as zero. A missing snap report stays null and is excluded from the 50%+ workload average. Missing snap coverage can hide appearances, especially before 2013. A snap without a mapped GSIS identity cannot safely be assigned to a profile.
- The cutoff applies to games, not historical versions of the source files. Player directory metadata and later statistical corrections are not reconstructed as of a particular date.

## 5. Check the arithmetic

[Trends](../engine/src/main/java/com/presnap/engine/receiving/Trends.java) takes the final three or five rows of the sorted games. Each window reports its own weeks, sample size and warnings. Yards per game uses the actual number of appearances, rounded to one decimal. Fewer than four games triggers a small-sample caution. The last-three window therefore always carries a caution when populated.

For Amon-Ra St. Brown before Week 10 of 2025, the eight games total 635 receiving yards. Week 8 was a bye. The last three games are Weeks 6, 7 and 9 with 228 yards, or 76.0 per game. The last five total 398 yards, or 79.6 per game.

## 6. Prove later results stay out

```sh
(cd engine && ./mvnw package)
database/test-migrations.sh
```

The first command runs offline tests with a test-only CSV fixture. The script starts disposable PostgreSQL, migrates it and runs [PlayerStatsIT](../engine/src/test/java/com/presnap/engine/player/PlayerStatsIT.java) through Spring MVC. Tests insert and change excluded games and compare the complete JSON before and after. They also check a bye, a snap-only appearance, missing snap data, early weeks, another season and a postseason row.
