# Start PRESNAP with the complete NFL catalog

Compose builds the historical database on first use. Each table and its completion record commit together. Restarting resumes at the first unfinished table, so an interruption does not require downloading or importing everything again.

## 1. Start the services

From the repository root with Docker running and [enough free disk space](../README.md#what-you-need), run:

```sh
docker compose up
```

On an older checkout with previously built images, use `docker compose up --build` once to pick up changes. For background operation use `docker compose up -d`, then `docker compose wait ingest` to wait for the importer to exit. The API may be available before the catalog is ready. Wait for completion to avoid incomplete player results.

1. The `db-init` setup prepares the password and the download folder, then PostgreSQL starts. The sample is seeded on first database initialization.
2. Spring Boot runs Flyway, including V5 which creates `public.catalog_imports`. Compose checks the engine's Actuator health endpoint before starting Python.
3. The one-shot `ingest` container uses the locked Python environment and the same [dataset list](../pipeline/src/nfl_pre_snap/catalog.py) as the manual loader. Teams precede schedules, schedules precede officials and games, and plays precede charting. No position, season or team filter is applied. It runs [without root](deployment.md#step-2-run-the-importer-without-root) and can write only to the download folder and temporary memory.
4. Python skips completed datasets before inspecting any files. For each remaining dataset it reuses `pipeline/data/catalog/` on the host, downloading missing files with up to four workers. Each missing file gets three attempts with one- and two-second delays. The downloader verifies the saved data before replacing the cache entry.
5. The loader checks source columns against Flyway and inserts rows into an empty table. A database lock serializes imports with the manual refresh. A table becomes visible together with its row count and timestamp. Other tables may still be loading.

## 2. Check progress and completeness

```sh
docker compose ps -a
docker compose logs --tail 20 ingest
docker compose exec -T postgres psql -U postgres presnap -c 'SELECT dataset,row_count,method,completed_at FROM public.catalog_imports ORDER BY completed_at'
docker compose exec -T postgres psql -U postgres presnap -c 'SELECT count(*) AS datasets,sum(row_count) AS rows FROM public.catalog_imports'
docker compose exec -T postgres psql -U postgres presnap < database/explore.sql
```

Look for `Catalog ready` and an exit code of zero for `ingest`. The completion table tracks the latest successful state of each dataset. It is separate from Flyway's migration history. Recorded counts describe the most recent import. For current row counts and fingerprints run:

```sh
docker compose exec -T postgres psql -qAt -U postgres presnap < database/verify.sql
```

## 3. Resume or refresh

After an error, inspect `docker compose logs ingest` for the table, file or PostgreSQL error. Correct the cause and run `docker compose up` again. For a damaged cached file, move only the affected file aside first. A new upstream column needs a reviewed migration. Failed imports exit with a nonzero code and leave earlier committed tables intact.

Completion records assume the underlying data remains intact. Restarting does not poll for updated stats or repair manually edited tables. Use the [manual refresh](postgres.md#historical-nfl-catalog) for new weeks or seasons. It updates completion records as part of the refresh transaction.

A database populated before V5 may contain rows without completion records. The importer stops rather than assuming a partial table is complete. Run the manual refresh for such a database, or compare it with an independent fresh import using `database/verify.sql` before recording matching tables as `verified-existing`. Never mark an incomplete table as complete.

## 4. Stop safely

Press Ctrl+C or run `docker compose down`. The first stops the containers and the second also removes them. Both keep the database, which lives in the `postgres_data` volume, and the downloads in `pipeline/data/catalog/`. PostgreSQL gets up to a minute to finish writing.

> [!WARNING]
> Do not add `-v`. `docker compose down -v` deletes the database volume permanently. `docker volume rm` and `docker volume prune --all` can delete it too.

## 5. Fresh database test on December 26, 2026

An isolated Compose project created a new PostgreSQL 16 volume. Spring migrated it before the importer ran. The import reused 357 local snapshots and took 108.8 seconds. Elapsed time from the Compose build/start command through importer exit was 119 seconds with cached image layers. Internet download time for an empty cache is additional. A later test on Linux started with no password, database or downloads. It downloaded and loaded all 26 tables in 148 seconds on a fast connection, with the images already built. The importer peaked at 2.2 GB of memory.

All table counts and order-independent row fingerprints from `database/verify.sql` matched. The fresh database and original both skipped 26 tables on subsequent startup. The original was marked `verified-existing` only after the comparison. These counts are a point-in-time check, not minimums for future seasons.

| Table | Existing | Fresh |
| --- | ---: | ---: |
| `nfl.charting` | 223,072 | 223,072 |
| `nfl.combine` | 8,968 | 8,968 |
| `nfl.contracts` | 54,330 | 54,330 |
| `nfl.depth_charts` | 2,385,796 | 2,385,796 |
| `nfl.draft` | 12,927 | 12,927 |
| `nfl.injuries` | 95,957 | 95,957 |
| `nfl.ngs_passing` | 6,430 | 6,430 |
| `nfl.ngs_receiving` | 15,900 | 15,900 |
| `nfl.ngs_rushing` | 6,572 | 6,572 |
| `nfl.officials` | 55,327 | 55,327 |
| `nfl.opportunity` | 117,040 | 117,040 |
| `nfl.participation` | 478,989 | 478,989 |
| `nfl.pfr_def` | 68,682 | 68,682 |
| `nfl.pfr_pass` | 5,955 | 5,955 |
| `nfl.pfr_rec` | 39,304 | 39,304 |
| `nfl.pfr_rush` | 20,255 | 20,255 |
| `nfl.player_week` | 491,408 | 491,408 |
| `nfl.players` | 26,514 | 26,514 |
| `nfl.plays` | 1,319,308 | 1,319,308 |
| `nfl.rosters` | 142,794 | 142,794 |
| `nfl.schedules` | 7,548 | 7,548 |
| `nfl.snaps` | 345,900 | 345,900 |
| `nfl.team_week` | 15,003 | 15,003 |
| `nfl.teams` | 36 | 36 |
| `nfl.trades` | 4,975 | 4,975 |
| `nfl.weekly_rosters` | 945,615 | 945,615 |
| `sample.weekly_receiving` | 165 | 165 |
