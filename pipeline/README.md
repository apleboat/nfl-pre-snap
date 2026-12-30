# PRESNAP pipeline

Python scripts that download NFL data from [nflverse](https://github.com/nflverse) (through `nflreadpy`), save it as raw Parquet files, and build a self-contained HTML viewer for browsing it. Only regular-season data is kept. See [`../doc/architecture.md`](../doc/architecture.md) for how this fits with the rest of PRESNAP.

## Setup

Requires Python 3.13 and [uv](https://docs.astral.sh/uv/).

```sh
cd pipeline
uv sync
```

Run every command below from `pipeline/`: the scripts read and write `data/` relative to the current directory. `data/` is git-ignored.

## Download data

Each script defaults to the 2025 season. Pass `--season YYYY` for another season, and `--force` to re-download files that already exist (otherwise existing files are reused).

```sh
uv run python -m nfl_pre_snap.ingest_player_stats   # weekly player stats
uv run python -m nfl_pre_snap.ingest_team_data      # weekly team stats + schedule
uv run python -m nfl_pre_snap.ingest_plays_snaps    # play-by-play, snap counts, player id map
```

Every file is read back from disk after it is written and compared with what was downloaded.

| Script | Writes |
| --- | --- |
| `ingest_player_stats` | `data/raw/<season>/player_stats_week_reg_<season>.parquet` (also prints a column and null profile) |
| `ingest_team_data` | `data/raw/<season>/team_stats_week_reg_<season>.parquet`, `data/raw/<season>/schedule_reg_<season>.parquet` |
| `ingest_plays_snaps` | `data/raw/<season>/pbp_reg_<season>.parquet`, `data/raw/<season>/snap_counts_reg_<season>.parquet`, `data/raw/players.parquet` |

`players.parquet` covers all seasons. It maps `pfr_id` (used by snap counts) to `gsis_id` (used by player stats and play-by-play).

## Build the viewer

Needs all of the files above for the season.

```sh
uv run view                 # or: uv run python -m nfl_pre_snap.build_viewer --season 2025
```

This writes `data/view/player_stats_<season>.html` and opens it in your browser. The page has two tabs:

- **Players**: season totals per player, with a per-player game log, snap counts, and every target play by play.
- **Teams & schedule**: record, per-game averages and division, with each team's week-by-week schedule, betting line, and stats.

Snap-count rows whose player can't be mapped to a `gsis_id` are dropped, and the build prints how many.

## Tests

```sh
uv run pytest
```

The tests use small hand-made fixtures (`tests/conftest.py`) shaped like the nflverse files and never touch the network.

## Full historical catalog

The [PostgreSQL walkthrough](../doc/postgres.md#historical-nfl-catalog) covers the independent, all-position catalog. Compose runs the [initial load](../doc/bootstrap.md) automatically. To update the data later, run `scripts/refresh-data.sh` from the repository root. See the [data refresh walkthrough](../doc/data-refresh.md). The same work in two separate steps, for all seasons, from this directory:

```sh
uv run --locked python -m nfl_pre_snap.catalog
uv run --locked python -m nfl_pre_snap.load_catalog
```

The first command downloads local Parquet files. The second updates the existing tables. Tables with a key keep rows missing from newer feeds. The other nine replace the rows of each file. The original viewer still uses `data/raw`. Use `--force` on the first command for fresh results, including the current season. Check the source terms before redistributing data.
