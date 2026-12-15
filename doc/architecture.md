# Current Architecture

As of December 14, 2026. This shows what exists today, not what is planned.

PRESNAP is a Python pipeline that produces a static HTML viewer. There is no server, database or API.

```mermaid
flowchart TD
    N[nflverse]

    subgraph pipeline["pipeline/ (Python)"]
        I1[ingest_player_stats]
        I2[ingest_team_data]
        I3[ingest_plays_snaps]
        R[("data/raw<br/>Parquet files")]
        B["build_viewer<br/>joins and reshapes (Polars)"]
        H["data/view<br/>player_stats_SEASON.html"]
    end

    W["Browser<br/>totals, averages, filters, sorting (JavaScript)"]

    N -->|nflreadpy| I1 & I2 & I3
    I1 & I2 & I3 --> R
    R --> B
    B --> H
    H --> W
```

## Components

All modules are in `pipeline/src/nfl_pre_snap/`.

| Module | Reads | Writes (under `pipeline/data/`) |
| --- | --- | --- |
| `ingest_player_stats` | Weekly player stats | `raw/<season>/player_stats_week_reg_<season>.parquet` |
| `ingest_team_data` | Weekly team stats, schedule | `raw/<season>/team_stats_week_reg_<season>.parquet`, `raw/<season>/schedule_reg_<season>.parquet` |
| `ingest_plays_snaps` | Play-by-play, snap counts, players | `raw/<season>/pbp_reg_<season>.parquet`, `raw/<season>/snap_counts_reg_<season>.parquet`, `raw/players.parquet` |
| `build_viewer` | The Parquet files above | `view/player_stats_<season>.html` |

Only regular-season data is kept. `players.parquet` maps snap-count player IDs to the IDs used in player stats.

## Where the logic lives

| Logic | Location |
| --- | --- |
| Download and regular-season filter | Ingest modules |
| Joins between datasets | `build_viewer`, Python |
| Season totals, averages, records | JavaScript inside the HTML page |

## Running it

From `pipeline/`:

```sh
uv run python -m nfl_pre_snap.ingest_player_stats
uv run python -m nfl_pre_snap.ingest_team_data
uv run python -m nfl_pre_snap.ingest_plays_snaps
uv run view
```

Existing files are not downloaded again unless you pass `--force`.

## Stack

Python 3.13+, `uv`, `nflreadpy`, Polars, Parquet, and HTML with inline CSS and vanilla JavaScript.
