# Current Architecture

As of December 16, 2026. This shows what exists today, not what is planned.

PRESNAP has two separate parts:

- `pipeline/` (Python) downloads NFL data and builds a static HTML viewer.
- `engine/` (Java, Spring Boot) is a web server. So far it has one endpoint and does not read any NFL data.

There is no database yet, and the two parts are not connected.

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

    subgraph engine["engine/ (Java, Spring Boot), port 8080"]
        P["PingController<br/>GET /api/ping"]
        A["Actuator<br/>GET /actuator/health"]
    end

    C[curl or browser] -->|HTTP| P & A
```

## Pipeline components

All modules are in `pipeline/src/nfl_pre_snap/`.

| Module | Reads | Writes (under `pipeline/data/`) |
| --- | --- | --- |
| `ingest_player_stats` | Weekly player stats | `raw/<season>/player_stats_week_reg_<season>.parquet` |
| `ingest_team_data` | Weekly team stats, schedule | `raw/<season>/team_stats_week_reg_<season>.parquet`, `raw/<season>/schedule_reg_<season>.parquet` |
| `ingest_plays_snaps` | Play-by-play, snap counts, players | `raw/<season>/pbp_reg_<season>.parquet`, `raw/<season>/snap_counts_reg_<season>.parquet`, `raw/players.parquet` |
| `build_viewer` | The Parquet files above | `view/player_stats_<season>.html` |

Only regular-season data is kept. `players.parquet` maps snap-count player IDs to the IDs used in player stats.

## Engine components

| File (under `engine/`) | Job |
| --- | --- |
| `pom.xml` | Dependencies and build (Maven) |
| `src/main/java/com/presnap/engine/EngineApplication.java` | Starts the server |
| `src/main/java/com/presnap/engine/PingController.java` | `GET /api/ping` returns `{"app":"presnap-engine"}` |
| `src/main/resources/application.properties` | Settings (only the app name so far) |
| `src/test/java/com/presnap/engine/EngineApplicationTests.java` | Checks that the app starts |

Actuator provides `GET /actuator/health`.

## Where the logic lives

| Logic | Location |
| --- | --- |
| Download and regular-season filter | Ingest modules |
| Joins between datasets | `build_viewer`, Python |
| Season totals, averages, records | JavaScript inside the HTML page |

## Running it

Pipeline, from `pipeline/`:

```sh
uv run python -m nfl_pre_snap.ingest_player_stats
uv run python -m nfl_pre_snap.ingest_team_data
uv run python -m nfl_pre_snap.ingest_plays_snaps
uv run view
```

Existing files are not downloaded again unless you pass `--force`.

Engine, from `engine/`:

```sh
./mvnw test
./mvnw spring-boot:run
```

## Stack

Python 3.13+, `uv`, `nflreadpy`, Polars, Parquet, and HTML with inline CSS and vanilla JavaScript. The engine uses Java 25, Spring Boot 4.2.0 and Maven.

## Key decisions

| Decision | Why | Rejected |
| --- | --- | --- |
| Java engine in its own `engine/` folder | Separate language and build from the pipeline | One mixed project |
| Maven | Common and easy to read | Gradle |
| No database dependency yet | The app would not start without a configured database | Adding PostgreSQL now |

## Glossary

- **Controller:** a class that maps URLs to Java methods.
- **Record:** a short Java class for plain data. Spring returns it as JSON.
- **Actuator:** Spring Boot's built-in health and status endpoints.
- **Maven wrapper (`./mvnw`):** runs Maven without installing it.
