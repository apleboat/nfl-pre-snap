# How PRESNAP versions its database

Flyway manages the structure of all 26 historical NFL tables. Python loads data into that structure. The Spring API reads the imported tables on each request.

## 1. Start the stack

Run these commands from the project root. The build flag picks up the new engine image on an existing checkout. Later starts can use `docker compose up`.

```sh
docker compose up --build -d
docker compose logs -f engine
```

When Spring reports that it started, press Ctrl+C to leave the log viewer. Compose waits for PostgreSQL, then Spring connects using the local password file. For host-side Maven runs, start PostgreSQL first and run Maven from `engine/`. Spring uses localhost on the host and the service name `postgres` inside Compose. This setup uses the local administrator role. To host it, use the [deployment accounts](deployment.md), where Flyway runs as `presnap_migrator` before the API starts.

Flyway keeps a ledger in `public.flyway_schema_history`. It checks the recorded file checksums and runs pending SQL files in order. A connection or migration failure stops startup. Keep deployed files unchanged. Add a new version such as `V5__add_stat.sql` for the next change.

## 2. Read the migrations

In [the migration directory](../engine/src/main/resources/db/migration/):

1. V1 defines the tables using the live PostgreSQL 16 schema dump. Existing tables are kept with IF NOT EXISTS. This assumes their columns match the audited schema. It does not repair unrelated schema drift. The Docker first-start script still seeds the separate sample. Flyway can create its table on a bare database without seeding it.
2. V2 adds keys and lookup indexes. The original unique indexes on players and player games become primary keys. A primary key identifies a row. A foreign key requires a matching parent when the reference is present. Deferred checks allow multiple related feeds to arrive in one transaction.
3. V3 creates a view, a saved query named `nfl.player_games`. A full outer join keeps both sides even when the other side is missing. Leave unavailable stats null until a calculation explicitly defines how to treat them.
4. V4 checks additional team references including play defenses and advanced statistics.
5. V5 adds `public.catalog_imports` to record the latest successful load of each dataset separately from the source tables.
6. V6 adds `public.api_keys` and `public.api_key_monthly_usage` for [API keys](api-keys.md).
7. V7 adds two indexes for player requests: one team's passes in a season (`offense_plays`) and one team's weekly roster (`weekly_roster_team`). Without them, PostgreSQL read every team's rows to find one team's.

```mermaid
flowchart LR
  T[teams] -->|home and away| S[schedules]
  S -->|game_id| W[player_week]
  S -->|game_id| A[snaps]
  S -->|game_id| P[plays]
  S -->|game_id| D[team_week]
  G[players] -. GSIS ID .-> W
  G -. PFR ID .-> A
  W --> V[player_games]
  A --> V
```

Dotted lines are lookups with known gaps. One player can have many games. A player ID and game ID together distinguish a box score. For snaps use the PFR player ID and game ID. Players bridge those ID systems with a unique non-null PFR value when available. Use game IDs rather than matching on team names. Relocations and feed disagreements produced 7,664 joined rows with differing team labels. The view prefers box-score team and opponent labels where present. For opponent research join the opposing team's row on both game and team.

```sql
SELECT g.week, g.team, g.opponent_team, g.offense_snaps, g.has_stats,
       g.receiving_yards, d.def_sacks AS opponent_sacks
FROM nfl.player_games g
LEFT JOIN nfl.team_week d ON d.game_id = g.game_id AND d.team = g.opponent_team
WHERE g.player_id = '00-0036963' AND g.season = 2025 AND g.week < 10
ORDER BY g.week;
```

Indexes put the usual equality filters first, such as player or defense, then season and week for ranges. Separate season/week and game/play indexes cover league-wide browsing and play joins. The original plays_game index is retained alongside the new unique primary key on the same columns. This costs extra space and writes.

## 3. Understand the exceptions

The December 26, 2026 audit checked duplicates, nulls and unmatched references before applying constraints. The goal is to keep the historical evidence even when feeds disagree.

- 61 player-game rows across six IDs from 1999–2000 lack a profile. One snap row lacks a matching PFR ID. The view preserves 95,676 snap rows without stats, including 45,333 with offensive snaps.
- The 1999 Week 9 PHI/CAR team record has a null team. UNIQUE NULLS NOT DISTINCT on game and team allows that record while preventing a second identical key.
- Season, week, team and player repeat twice beyond uniqueness in injuries and 17,463 times in weekly rosters. Annual rosters have 53,103 null candidate keys. Combine season and PFR ID has 1,531 null candidates. Game and official ID repeat four times beyond uniqueness. Opportunity has 6,723 null game/player candidates. Depth chart formats vary by year. Contracts and trade components lack reliable unique row IDs. These nine tables keep source multiplicity.
- Participation has 5,396 unmatched game/play pairs, so it references the schedule only. Charting matches plays directly. Historical possession codes on 104 plays fail the team lookup. Roster and draft codes also have historical gaps. Contract teams use a different naming system.
- Other failed player links include 512 contracts and 141 depth chart rows by GSIS ID, plus 215 combine, 16 draft and 1,046 trade rows by PFR ID. No fabricated parents were added.

## 4. Load or refresh data

[Compose ingestion](bootstrap.md) loads fresh tables in dependency order and commits each table with its completion record. See the [data refresh](data-refresh.md) for updating it.

Python checks the combined column names for every dataset before writing. Historical gaps within one season are filled with nulls. COPY inserts into empty tables. Subsequent runs update changed keyed rows or insert new ones. Keyed rows that disappear from the source are kept. For the nine tables without stable keys, the loader deletes the rows that came from the same source file and loads the new file in their place. It stops if the new file has fewer than half as many rows. A refresh commits all tables together.

## 5. Verify the result

```sh
docker compose exec -T postgres psql -U postgres presnap -c 'SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank'
docker compose exec -T postgres psql -qAt -U postgres presnap < database/verify.sql
docker compose exec -T postgres psql -U postgres presnap < database/explore.sql
curl 'http://localhost:8080/api/v1/players/00-0036963/stats?beforeWeek=10'
(cd engine && ./mvnw package)
(cd pipeline && uv run --locked pytest -q)
database/test-migrations.sh
```

The shell test creates its own empty PostgreSQL 16 container, starts the packaged application twice, checks constraints and joins, and stops only that disposable container. With the pipeline environment installed, it also tests loader updates and duplicate preservation as `presnap_importer`. It checks what each [deployment account](deployment.md) may and may not do. Ordinary MVC tests use the CSV without a database.

### Local adoption audit

Before and after, each table had the same row count and sum of PostgreSQL row hashes. The hash uses all columns and ignores row ordering. This is a change detector, not a backup. Compare with the recorded values below on PostgreSQL 16 before importing new data. The historical total was 6,894,605 on both runs, plus the sample.

| Table | Before | After | Fingerprint on both runs |
| --- | ---: | ---: | ---: |
| `nfl.charting` | 223,072 | 223,072 | `41229450214113901452` |
| `nfl.combine` | 8,968 | 8,968 | `68200069263710886720` |
| `nfl.contracts` | 54,330 | 54,330 | `-1613063816186296015754` |
| `nfl.depth_charts` | 2,385,796 | 2,385,796 | `4937334159544638953067` |
| `nfl.draft` | 12,927 | 12,927 | `820619236558652817079` |
| `nfl.injuries` | 95,957 | 95,957 | `2351591765286299687006` |
| `nfl.ngs_passing` | 6,430 | 6,430 | `643486248781961546435` |
| `nfl.ngs_receiving` | 15,900 | 15,900 | `-235599509251138295832` |
| `nfl.ngs_rushing` | 6,572 | 6,572 | `-44959087912503455682` |
| `nfl.officials` | 55,327 | 55,327 | `-566799022061597637990` |
| `nfl.opportunity` | 117,040 | 117,040 | `430670373112490053464` |
| `nfl.participation` | 478,989 | 478,989 | `-4963701479596194466797` |
| `nfl.pfr_def` | 68,682 | 68,682 | `-339170153993584208473` |
| `nfl.pfr_pass` | 5,955 | 5,955 | `-289669994161015156017` |
| `nfl.pfr_rec` | 39,304 | 39,304 | `-1018918334275188311767` |
| `nfl.pfr_rush` | 20,255 | 20,255 | `-447404177905960891294` |
| `nfl.player_week` | 491,408 | 491,408 | `3693600447833115991355` |
| `nfl.players` | 26,514 | 26,514 | `-164978547917315547580` |
| `nfl.plays` | 1,319,308 | 1,319,308 | `2906577564327936219720` |
| `nfl.rosters` | 142,794 | 142,794 | `1952149592113277032211` |
| `nfl.schedules` | 7,548 | 7,548 | `-216286968475094202165` |
| `nfl.snaps` | 345,900 | 345,900 | `-1074567271165490474331` |
| `nfl.team_week` | 15,003 | 15,003 | `111834433392902400843` |
| `nfl.teams` | 36 | 36 | `-27650310668304095342` |
| `nfl.trades` | 4,975 | 4,975 | `-163493563783047480236` |
| `nfl.weekly_rosters` | 945,615 | 945,615 | `4057990849719922039801` |
| `sample.weekly_receiving` | 165 | 165 | `64214907522245570110` |
