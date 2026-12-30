![PRESNAP: NFL pregame research API](doc/banner.png)

# PRESNAP

[![Checks](https://github.com/apleboat/nfl-pre-snap/actions/workflows/checks.yml/badge.svg)](https://github.com/apleboat/nfl-pre-snap/actions/workflows/checks.yml)

What could you have known about an NFL receiver before kickoff? PRESNAP lets you choose a week and inspect the games behind a player's averages. The Spring Boot API and research page query PostgreSQL for [nflverse](https://github.com/nflverse/nflverse-data) receiving, rushing and passing stats across seasons.

## Start locally with Docker

### What you need

- [Docker](https://docs.docker.com/get-started/get-docker/) running, with Docker Compose. Docker Desktop includes both. On Windows, run the commands in WSL.
- About 6.5 GB of disk space for the database, 500 MB for the downloaded files and 2 GB for the Docker images. Have 10 GB free to be safe.
- At least 4 GB of memory available to Docker. The import uses a little over 2 GB at its peak.
- An internet connection for the first run.

On Linux, if `id -u` does not print 1000, read [the note on file ownership](doc/deployment.md#step-2-run-the-importer-without-root) first.

### Start

From the repository root run one command.

```sh
docker compose up
```

**The first run takes longer.** It builds the images, downloads the NFL data and loads about 6.9 million rows. Loading takes a couple of minutes on a recent laptop. Building and downloading depend on your connection. Later starts skip all of this. If the first run is interrupted, run the same command again and it continues from the first unfinished table.

### Know when the import is finished

The page opens before all the data is ready, so early results can be incomplete. Wait for this line:

```text
Catalog ready: 26 datasets in 109.2s
```

You can also check from another terminal. The import is finished when `ingest` shows `Exited (0)`. Any other exit number means it failed, and `docker compose logs ingest` shows why.

```sh
docker compose ps -a ingest
```

Then open [the research page](http://localhost:8080/). PostgreSQL listens on localhost port 5432. If a port is busy, set another one, for example `PRESNAP_PORT=8081 PRESNAP_DB_PORT=5433 docker compose up`.

### Refresh the data

Restarting does not fetch new stats. With the stack running and the first import finished, run this from the repository root. It updates the current season.

```sh
scripts/refresh-data.sh
```

Add `--season 2025` for another season, `--all` for every season, or `--dry-run` to test the download and load without saving anything to the database. The API serves the old data until the whole refresh succeeds. If a refresh fails, the command exits with a nonzero code and the database keeps its old data.

### Refresh on a schedule

The `scheduler` service runs the same refresh after each game window, in US Eastern time. It is off by default. Turn it on locally with:

```sh
docker compose --profile scheduler up --build -d
docker compose logs -f scheduler
```

The [deployment setup](doc/deployment.md) turns it on automatically. You can still run `scripts/refresh-data.sh` at any time, because a lock prevents two refreshes from overlapping. [How the refresh works](doc/data-refresh.md) has the full schedule and a local test.

### Stop

Press Ctrl+C, or run this from the repository root. Your database and downloads are kept.

```sh
docker compose down
```

> [!WARNING]
> `docker compose down -v` **deletes the database**. The `-v` option removes the Docker volumes where the data lives, and there is no undo. You would have to load everything again. Use it only to start over on purpose.

[How the import works](doc/bootstrap.md) covers progress checks and recovery. To host PRESNAP, use the [separate database accounts](doc/deployment.md).

## Try a Week 10 research question

If you already started Compose, skip this step. With an already populated database, to run just the engine with JDK 21, run the Maven wrapper from the repository root. The first run downloads dependencies.

```sh
docker compose up -d --wait postgres
cd engine
./mvnw spring-boot:run
```

Open [the research page](http://localhost:8080/) or run these commands in another terminal.

```sh
curl 'http://localhost:8080/api/v1/players?name=amon%20ra'
curl 'http://localhost:8080/api/v1/players/00-0036963/stats?beforeWeek=10'
```

The search result includes a `receivingLogUrl`. The second request follows that path with an exclusive cutoff. Amon-Ra St. Brown had **635 receiving yards in eight games** through Week 9, or **79.4 yards per game**. Detroit had a bye in Week 8. Counting nine calendar weeks would understate his average.

Try `beforeWeek=1`. With no earlier games, the API returns a sample size of zero and a null average. This distinguishes missing evidence from a zero-yard performance.

## Explore the code

| Start here | What to look for |
| --- | --- |
| [Java engine](engine/src/main/java/com/presnap/engine/receiving) | How one cutoff controls the weekly rows, totals and warnings |
| [Local PostgreSQL](doc/postgres.md) | Reproduce Week 10 or explore the [26-table NFL catalog](doc/postgres.md#historical-nfl-catalog) |
| [Python pipeline](pipeline/README.md) | How Polars joins schedules, snaps and plays into a standalone HTML viewer |
| [Next.js app](web/app) | How the homepage, API playground, docs site and key page work |
| [Homepage walkthrough](doc/homepage.md) | Run the homepage and follow a demo request to the engine and back |
| [Light mode and footer walkthrough](doc/light-mode.md) | See how the theme, the footer and its status check work |
| [Playground walkthrough](doc/playground.md) | Pick a player and week, then follow the request from the URL to the chart |
| [Data refresh walkthrough](doc/data-refresh.md) | Refresh a season safely, by hand or on a schedule |
| [Request walkthrough](doc/walkthrough.md) | Trace the example above and try the edge cases |
| [Player signals](doc/signals.md) | See when a player's recent role changed, and the exact rules behind it |
| [Replay](doc/replay.md) | Compare the pre-game research with what happened |
| [Matchup walkthrough](doc/matchups.md) | Compare a player with the opposing defense, using earlier games only |
| [Permissions and deployment](doc/deployment.md) | What each container can access, and the three database accounts for hosting |
| [Saved answers](doc/caching.md) | Why repeated requests are fast, and how a data refresh clears them |
| [API keys](doc/api-keys.md) | How keys, minute limits and monthly quotas are checked, and how to create a key |
| [Architecture](doc/architecture.md) · [Documentation overview](doc/README.md) | Current implementation and planned analysis |

The engine requires PostgreSQL at startup for [Flyway migrations](doc/flyway.md). Wait for the initial catalog import before requesting player data. The [stats and trends walkthrough](doc/walkthrough.md) explains how to query any season. The averages describe past games. Predictive projections are still a design goal.

## Run the optional web app

Keep the engine running. From the repository root with Node.js 22 installed, run the following.

```sh
cd web
npm ci
cp -n .env.example .env.local
npm run dev
```

Open [the homepage](http://localhost:3000/), [the playground](http://localhost:3000/playground) or [the docs](http://localhost:3000/docs). The playground reaches the engine at `NEXT_PUBLIC_API_URL` through the site's own server.

## Verify a change

Run the relevant checks from the repository root. The pipeline uses uv and Python 3.13. Its tests use local fixtures.

```sh
(cd engine && ./mvnw test)
(cd pipeline && uv run --locked pytest -q)
(cd web && npm ci && npm run build)
```

For a change to the cutoff, add a case to [ReceivingLogControllerTests](engine/src/test/java/com/presnap/engine/receiving/ReceivingLogControllerTests.java). Include the request and expected result in the change description. Update the architecture guide when component responsibilities change.

## Contributing and licenses

[CONTRIBUTING.md](CONTRIBUTING.md) explains how to report a bug or send a change. Report security problems privately, as described in [SECURITY.md](SECURITY.md). [CHANGELOG.md](CHANGELOG.md) lists what changed in each version.

The server code is licensed under [AGPL-3.0](LICENSE), and code samples and SDKs under [MIT](LICENSE-MIT). The data comes from nflverse and has its own licenses. See [DATA_NOTICE.md](DATA_NOTICE.md) for the sources and how to credit them.

## Not affiliated with the NFL

PRESNAP is not affiliated with, endorsed by, or sponsored by the National Football League (NFL), any NFL team/club, or nflverse. All league, team and third-party trademarks belong to their respective owners. PRESNAP uses player and team names only to identify them in research data.
