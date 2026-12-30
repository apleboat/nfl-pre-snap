# Query the receiving sample with PostgreSQL

Spring Boot uses PostgreSQL 16 for [Flyway migrations](flyway.md) and reads player data directly from the NFL catalog. Use the same Week 10 question to compare SQL with Java before designing the full data model.

## 1. Start the database

From the repository root with Docker Desktop running, start both PostgreSQL and the engine.

```sh
docker compose up
```

Use a second terminal for queries. For PostgreSQL alone, run `docker compose up -d --wait postgres`. The one-time setup service `db-init` creates `database/postgres-password` if missing, shares it with the other containers [through a volume](deployment.md#step-1-share-the-password-without-sharing-the-folder) and exits successfully. Keep this Git-ignored file private. On first startup PostgreSQL runs [load-sample.sql](../database/load-sample.sql) against the read-only CSV. A named volume stores the data between restarts. Changing the password file alone does not rotate the password in an existing volume.

## 2. Connect

```sh
docker compose exec postgres psql -U postgres -d presnap
```

For a desktop SQL client, use host `127.0.0.1`, port `5432`, database `presnap`, user `postgres` and the password in `database/postgres-password`. This is a local administrator account. For hosting, use the [restricted accounts](deployment.md). To use a different port, prefix the startup command with `PRESNAP_DB_PORT=5433`.

## 3. Compare the result with the API

Run this inside psql. Each row represents one player in one game. The primary key prevents a duplicate player and game pair.

```sql
SELECT count(*) AS games, sum(receiving_yards) AS yards,
       round(avg(receiving_yards), 1) AS yards_per_game
FROM sample.weekly_receiving
WHERE player_id = '00-0036963' AND season = 2025 AND week < 10;
```

Expect 8 games, 635 yards and 79.4 yards per game. The cutoff excludes Week 10 and later games. Exit with `\q`.

## 4. Refresh or stop

The following refresh replaces all rows in the sample table, including manual edits. A transaction makes the refresh all-or-nothing. An import error preserves the previous rows.

```sh
docker compose exec -T postgres psql -U postgres -d presnap -f /docker-entrypoint-initdb.d/load-sample.sql
```

Stop with `docker compose stop postgres`. Restart with the startup command above. `docker compose down` also keeps your data, but `docker compose down -v` deletes it.

## Historical NFL catalog

The local catalog keeps player biographies, roster membership, box scores and play-level records separate. A roster spot does not guarantee a recorded stat. A missing row alone cannot tell you whether the player took a snap.

Compose runs the [first import](bootstrap.md) automatically. To fetch new stats afterwards, use `scripts/refresh-data.sh`. The [data refresh walkthrough](data-refresh.md) explains it. The commands below do the same work in two separate steps, for all seasons.

1. Start the full Compose stack and wait for `Catalog ready` in the ingest logs. Allow several GB of free disk space for the tables and additional space during a refresh.
2. In `pipeline/`, run `uv run --locked python -m nfl_pre_snap.catalog`. The downloader uses [nflreadpy](https://github.com/nflverse/nflreadpy) and saves source fields under `data/catalog/<table>/`. Each file is read back before replacement. Retry to resume interrupted downloads. Use `--force` to refresh existing files. Resolve download failures before publishing.
3. From the same directory run `uv run --locked python -m nfl_pre_snap.load_catalog`. The loader connects to local PostgreSQL using the Compose password. It verifies required files, aligns fields by name and copies batches in a single transaction. A failed import rolls back. Keyed tables update matching records and keep rows that the source no longer has. Tables without a key replace the rows of each source file. See [refresh behavior](flyway.md#4-load-or-refresh-data).
4. From the repository root run `docker compose exec -T postgres psql -U postgres -d presnap < database/explore.sql` to check source coverage and compare players across positions.

### Table guide

All tables below live in the `nfl` schema. Year ranges describe downloaded partitions as of December 26, 2026. Coverage varies by field. The latest season is incomplete.

| Tables | Contents |
| --- | --- |
| `players`, `teams`, `schedules`, `officials` | Player profiles and cross-source IDs, franchises, matchups, results and officials |
| `rosters`, `weekly_rosters` | Annual rosters from 1920 and weekly rosters from 2002 |
| `player_week`, `team_week`, `plays` | Box scores and play-by-play from 1999, including postseason |
| `snaps`, `injuries`, `depth_charts` | Snap counts from 2013, reports from 2009, depth charts from 2001 |
| `ngs_passing`, `ngs_rushing`, `ngs_receiving` | Next Gen Stats. Separate season summaries (week 0) from weekly results |
| `pfr_pass`, `pfr_rush`, `pfr_rec`, `pfr_def` | Advanced weekly stats from 2018 |
| `participation`, `charting`, `opportunity` | Play participation through 2025, FTN charting from 2022 and fantasy opportunity from 2006 |
| `draft`, `combine`, `contracts`, `trades` | Draft history, testing, contracts and transactions |

Use `player_week.player_id = players.gsis_id` with a left join. Six unmatched IDs account for 61 rows in 1999–2000, including a placeholder ID. For snaps use `snaps.pfr_player_id = players.pfr_id`. Check for multiple rows before joining another table to game stats. Filter on `season_type` and use a week cutoff for pregame research. The 2012 snap feed returned no rows. Coverage in 2026 varies by feed, including a partial Week 16 in player stats.

Annual snapshots add `source_season` for provenance, including depth charts where the source omits season. Fields missing in a release become SQL NULL. Nested contract lists are JSON text. Timestamp fields with changing timezone conventions are stored as text. Changes to the upstream column types or names may require a schema migration before the next import.
