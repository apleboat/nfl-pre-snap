# Refresh NFL data safely

**The big picture.** The first `docker compose up` loads every table once, then skips them on later starts. Games keep happening, so the database falls behind. A refresh downloads the newest nflverse files and updates PostgreSQL while the API keeps running. You can run it by hand or let the `scheduler` service run it after each game window.

```mermaid
flowchart LR
  You["scripts/refresh-data.sh"] --> R["refresh.py"]
  S["scheduler service<br/>schedule.py"] --> R
  R -->|1. take lock| L[(PostgreSQL)]
  R -->|2. download| F["data/catalog<br/>Parquet files"]
  F -->|3. one transaction| L
  L --> A[API]
```

## 1. Run it

Start the stack and wait for `Catalog ready` in the ingest logs. Then, from the repository root:

| Command | What it does |
| --- | --- |
| `scripts/refresh-data.sh` | Refresh the current season |
| `scripts/refresh-data.sh --season 2025` | Refresh one season |
| `scripts/refresh-data.sh --all` | Refresh every season. Needs a few GB of extra disk space |
| `scripts/refresh-data.sh --dry-run` | Download and load everything, then undo the database changes. Combines with the options above |

Every refresh includes the files that cover all seasons, such as players, schedules and contracts. The script builds the current pipeline code and runs it in a temporary container on the Compose network. It never restarts the engine or the database.

## 2. What happens during a refresh

1. **Take a lock.** A PostgreSQL *advisory lock* is a flag that only one connection can hold. The refresh takes it before downloading. A second refresh stops at once with an error. The first import uses the same lock. PostgreSQL releases it when the connection closes, even after a crash.
2. **Download.** Each file is downloaded, checked and saved to `pipeline/data/catalog/`, with three attempts. Files are downloaded again even if you already have them. Early in Week 1, some feeds have no file for the new season yet. Those are skipped with a message, but only while the database has no rows for that season.
3. **Check columns.** An unknown column stops the refresh, because it needs a Flyway migration first.
4. **Write in one transaction.** A *transaction* is a group of changes that become visible together. Until it commits, the API keeps reading the old rows.
   - **17 tables have a key**, such as player and game. Rows are inserted, or updated if they changed. PostgreSQL calls this an *upsert*.
   - **9 tables have no reliable key**: `rosters`, `weekly_rosters`, `injuries`, `depth_charts`, `officials`, `opportunity`, `combine`, `contracts` and `trades`. The refresh deletes the rows that came from the same file, then loads the new file. It stops if the new file has fewer than half as many rows, which suggests a broken download.
5. **Record it.** Each refreshed table's row in `public.catalog_imports` gets `method = 'refresh'`, the table's total row count and the time. These records commit with the data.
6. **Clear saved answers.** If `PRESNAP_INTERNAL_SECRET` is set, the refresh tells the engine to [forget its saved answers](caching.md). A failure here prints a message and doesn't undo the refresh.

If any step fails, PostgreSQL undoes every change and the command exits with code 1. The downloaded files stay, so they can be newer than the database until the next successful refresh.

## 3. Read the summary

```text
dataset            in source     written    kept   table total
schedules              7,548           3       0         7,548
rosters                3,109       3,109       0       142,796
Refresh committed: season 2026, 25 datasets, 1,159,939 rows written in 22.0s
```

- **written** counts new or changed rows. For the nine tables without a key it counts the whole file.
- **kept** counts rows in a keyed table that the source no longer has. A refresh never deletes these. A number above zero can mean that nflverse removed or renamed a record, so look into it.

`catalog_imports` has one row per table and shows its latest import. It does not keep a history. Use the scheduler logs for that.

## 4. Test it locally

A dry run is the safest first check. Compare the records before and after. They should not change.

```sh
docker compose exec -T postgres psql -U postgres presnap -c 'SELECT * FROM public.catalog_imports ORDER BY completed_at DESC'
scripts/refresh-data.sh --dry-run
echo $?
```

Then run it for real and repeat the query. The refreshed tables show `refresh` and a new time.

```sh
scripts/refresh-data.sh
```

To see the lock work, start a second refresh in another terminal while the first is running. It prints `another import or refresh is already running` and exits with code 1.

The automated tests cover rollback, dry runs, the lock and the schedule. The second command needs Docker and a packaged engine.

```sh
(cd pipeline && uv run --locked pytest -q)
database/test-migrations.sh
```

## 5. Run it on a schedule

The times are in [schedule.py](../pipeline/src/nfl_pre_snap/schedule.py), in US Eastern time. Daylight saving changes need no edits.

| Day | September to February | March to August |
| --- | --- | --- |
| Monday | 1:00 AM, 11:30 PM | |
| Tuesday | 1:00 AM | |
| Wednesday | 6:00 AM | 6:00 AM |
| Thursday | 11:30 PM | |
| Friday | 1:00 AM | |
| Saturday | 4:30 PM, 8:00 PM, 11:30 PM | |
| Sunday | 1:00 AM, 4:30 PM, 8:00 PM, 11:30 PM | |

Compose starts a service with a *profile* only when you ask for that profile, so a plain `docker compose up` never refreshes in the background.

```sh
docker compose --profile scheduler up --build -d
docker compose logs -f scheduler
```

[compose.deploy.yaml](../compose.deploy.yaml) removes the profile, so the scheduler always runs when [deployed](deployment.md). Each run logs its start, exit code and duration around the refresh summary:

```text
[scheduler] next refresh at Wed 2026-12-30 06:00:00 EST
[scheduler] refresh started at Wed 2026-12-30 06:00:00 EST
[scheduler] refresh finished: exit code 0, duration 24.1s
```

The scheduler runs `refresh.py` directly instead of the shell script. The script needs control of Docker, and giving a container that control would let it take over the host.

A failed run waits for the next scheduled time. So does a run missed while the container was stopped.

To turn off only the scheduler, run `docker compose stop scheduler`. To remove the whole stack while the scheduler is on, include the profile. A plain `docker compose down` leaves the scheduler behind.

```sh
docker compose --profile scheduler down
```
