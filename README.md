![PRESNAP: NFL pregame research API](doc/banner.png)

<h1 align="center">PRESNAP</h1>

<p align="center">
  <a href="https://github.com/apleboat/presnap/actions/workflows/checks.yml"><img src="https://github.com/apleboat/presnap/actions/workflows/checks.yml/badge.svg" alt="Checks"></a>
  <a href="#license"><img src="https://img.shields.io/badge/license-AGPL--3.0%20%2F%20MIT-blue" alt="License: AGPL-3.0 / MIT"></a>
  <a href="https://presnap.dev/docs"><img src="https://img.shields.io/badge/API-v1-brightgreen" alt="API: v1"></a>
</p>

<p align="center">
  <a href="https://presnap.dev">Website</a> ·
  <a href="https://presnap.dev/docs">Docs</a> ·
  <a href="https://presnap.dev/playground">Playground</a> ·
  <a href="https://presnap.dev/get-key">Get a Free API Key</a> ·
  <a href="https://presnap.dev/roadmap">Roadmap</a>
</p>

PRESNAP is a point-in-time NFL pregame research API: query historical player stats, trends, defensive matchups and signals using only information available before kickoff, with zero future-data leakage.

**Two ways to use PRESNAP**

- **Hosted API:** call `https://api.presnap.dev/api/v1` with a [free Starter key](https://presnap.dev/get-key), for personal and non-commercial use.
- **Self-hosting:** run the API, database and data import on your machine with one `docker compose up`. [Set it up](#self-hosting-with-docker).

## Demos

**Make your first API call** (58 seconds, with sound): get a free key, find a player, then ask about a matchup before Week 6.

https://github.com/user-attachments/assets/a7ef6e99-154c-42e8-a589-21bf8fa1e4ab

**Tour the playground** (54 seconds, with sound): try every endpoint in the browser, move the cutoff week and copy the code. No key needed.

https://github.com/user-attachments/assets/fceca0f0-1d71-46cd-9706-63e1f7e98b14

## Quickstart

[Get a free API key](https://presnap.dev/get-key), then ask what was known about Amon-Ra St. Brown before Week 10:

```sh
curl "https://api.presnap.dev/api/v1/players/00-0036963/stats?beforeWeek=10" \
  -H "X-API-Key: ps_live_your_key"
```

<details>
<summary>JavaScript and Python</summary>

**JavaScript**

```js
const res = await fetch(
  "https://api.presnap.dev/api/v1/players/00-0036963/stats?beforeWeek=10",
  { headers: { "X-API-Key": "ps_live_your_key" } }
);
const data = await res.json();
console.log(data.totals.yardsPerGame);
```

**Python**

```python
import requests

res = requests.get(
    "https://api.presnap.dev/api/v1/players/00-0036963/stats",
    params={"beforeWeek": 10},
    headers={"X-API-Key": "ps_live_your_key"},
    timeout=10,
)
data = res.json()
print(data["totals"]["yardsPerGame"])
```

</details>

The response, trimmed:

```json
{
  "playerName": "Amon-Ra St. Brown",
  "season": 2025,
  "cutoffWeek": 10,
  "sampleSize": 8,
  "totals": { "games": 8, "receivingYards": 635, "yardsPerGame": 79.4 },
  "trends": {
    "last3": {
      "sampleSize": 3,
      "weeks": [6, 7, 9],
      "warnings": ["Small sample: fewer than 4 games."]
    }
  },
  "warnings": []
}
```

`beforeWeek=10` comes back as `cutoffWeek` and limits the answer to Weeks 1–9. `season` defaults to 2025.<br>
Detroit had a bye in Week 8, so `sampleSize` is 8, not 9: 635 yards over 8 games is 79.4 per game.

## Why PRESNAP

- **Strict cutoffs.** `beforeWeek=10` reads Weeks 1–9 of that season. Week 10, later games and full-season totals stay out.
- **Real zeros.** A game with snaps and no production counts as zero. A bye or missed game is left out, not averaged in as zero.
- **Visible uncertainty.** Research responses carry `sampleSize` and `warnings`. With no earlier games, averages are `null`, not 0.
- **Research beyond box scores.** Get defensive matchups, rule-based signals, similar-receiver comps and teammate-absence splits. Add `includeActual=true` to compare the pregame view with what happened.
- **Automated refreshes.** A scheduler loads new and corrected [nflverse](https://github.com/nflverse/nflverse-data) data into PostgreSQL after each game window.

## How it works

PRESNAP imports public nflverse data into Postgres and serves pregame research through a Spring Boot API.

```mermaid
flowchart LR
  N["nflverse"] --> P["Python pipeline<br/>import + scheduled refresh"]
  P --> DB[("PostgreSQL 16<br/>Flyway migrations")]
  DB --> API["Spring Boot API · Java 21<br/>API key + rate limit → controller → service + cache"]
  API --> C["Caddy HTTPS<br/>AWS Lightsail"]
  C --> U["api.presnap.dev"]
  W["presnap.dev · Next.js on Vercel<br/>playground uses a server-side key"] --> U
```

The [architecture walkthrough](doc/architecture.md) has the full diagram.

## Key design decisions

1. **Nothing after kickoff leaks in.** `beforeWeek=N` uses only regular-season weeks 1 to N−1. The cutoff is applied before any totals are calculated. Actual results are added separately, only when you ask for them. Tests like `MatchupIT`, `SignalIT`, and `ReplayIT` change future games and check that the pregame answer stays identical.
2. **Fast answers from about 6.9M rows.** Indexes match how people ask questions: player by season and week, defense by opponent, and team by week. Repeated questions come from a 30-minute cache, and identical requests arriving together run the calculation once. The public API can only read NFL data.
3. **Every number shows what it's based on.** Each research answer lists its sample size and the games used. Player stats and team defense warn when fewer than 4 games are available, missing data shows as `null` instead of 0, and snap counts decide whether a player actually played.

## API endpoints

All endpoints are `GET` requests under `https://api.presnap.dev`. The [docs](https://presnap.dev/docs) cover parameters, response fields, [errors](https://presnap.dev/docs/errors) and [rate limits](https://presnap.dev/docs/rate-limits).

| Endpoint | What it returns |
| --- | --- |
| [`/api/v1/players`](https://presnap.dev/docs/api/search-players) | Players matching a name |
| [`/api/v1/players/{playerId}/stats`](https://presnap.dev/docs/api/player-stats) | Game log, totals, and last-3 and last-5 trends |
| [`/api/v1/players/{playerId}/matchup`](https://presnap.dev/docs/api/matchup) | A player against the defense they are scheduled to face |
| [`/api/v1/players/{playerId}/similar-matchups`](https://presnap.dev/docs/api/similar-matchups) | How players with similar workloads did against that defense |
| [`/api/v1/players/{playerId}/teammate-absence`](https://presnap.dev/docs/api/teammate-absence) | Splits with and without a teammate |
| [`/api/v1/players/{playerId}/replay`](https://presnap.dev/docs/api/season-replay) | A season rebuilt week by week from earlier games only |
| [`/api/v1/teams/{team}/defense`](https://presnap.dev/docs/api/team-defense) | What a defense allowed before a given week |
| [`/api/v1/signals`](https://presnap.dev/docs/api/weekly-signals) | Players whose role changed recently, from Week 9 on |
| [`/api/v1/seasons`](https://presnap.dev/docs/api/seasons) | Seasons with data |
| [`/api/v1/seasons/{season}/players`](https://presnap.dev/docs/api/season-players) | Players listed in a season |

## Self-hosting with Docker

### What you need

- [Docker](https://docs.docker.com/get-started/get-docker/) running, with Docker Compose. On Windows, use WSL.
- About 10 GB of free disk space and 4 GB of memory available to Docker.
- An internet connection for the first run.

On Linux, if `id -u` does not print 1000, read [the note on file ownership](doc/deployment.md#step-2-run-the-importer-without-root) first.

### Start

```sh
git clone https://github.com/apleboat/presnap.git
cd presnap
docker compose up
```

The first run builds the images and loads about 6.9 million rows. Results are incomplete until the log shows a line like this:

```text
Catalog ready: 26 datasets in 109.2s
```

Then open the [research page](http://localhost:8080/) or call the API. No key is needed locally.

```sh
curl "http://localhost:8080/api/v1/players/00-0036963/stats?beforeWeek=10"
```

If a port is busy, set another: `PRESNAP_PORT=8081 PRESNAP_DB_PORT=5433 docker compose up`. If the import stops, run `docker compose up` again to resume it. [How the import works](doc/bootstrap.md) covers progress checks and recovery.

### Refresh the data

With the stack running and the first import finished, update the current season:

```sh
scripts/refresh-data.sh
```

Add `--season 2025` for one season, `--all` for every season or `--dry-run` to test without saving. To refresh automatically after each game window, turn on the scheduler:

```sh
docker compose --profile scheduler up --build -d
```

[How the refresh works](doc/data-refresh.md) has the schedule and failure handling.

### Stop

```sh
docker compose down
```

> [!WARNING]
> `docker compose down -v` **deletes the database**. There is no undo, and you would have to import everything again.

To host PRESNAP on a server, follow the [deployment guide](doc/deployment.md). It uses separate database accounts and requires API keys.

## Local development

### Run the web app locally

With the engine running and Node.js 22 installed:

```sh
cd web
npm ci
cp -n .env.example .env.local
npm run dev
```

Open the [homepage](http://localhost:3000/), [playground](http://localhost:3000/playground) or [docs](http://localhost:3000/docs).

To run the engine outside Docker, install JDK 21, stop the `engine` container, then run `docker compose up -d --wait postgres` and `(cd engine && ./mvnw spring-boot:run)`.

### Run tests

From the repository root, with JDK 21, [uv](https://docs.astral.sh/uv/) and Node.js 22:

```sh
(cd engine && ./mvnw test)
(cd pipeline && uv run --locked pytest -q)
(cd web && npm ci && npm run build)
```

If you change the cutoff, add a case to [ReceivingLogControllerTests](engine/src/test/java/com/presnap/engine/receiving/ReceivingLogControllerTests.java).

## Explore the code

| Folder | What it holds |
| --- | --- |
| [`engine/`](engine/src/main/java/com/presnap/engine) | Java 21 and Spring Boot API. Start with the [receiving package](engine/src/main/java/com/presnap/engine/receiving), where one cutoff controls rows, totals and warnings |
| [`pipeline/`](pipeline/README.md) | Python import and scheduled refresh of nflverse data |
| [`database/`](database) | PostgreSQL roles, grants and migration tests |
| [`web/`](web/app) | Next.js homepage, playground, docs and key page |

| Topic | Walkthroughs |
| --- | --- |
| Overview | [Documentation](doc/README.md) · [Architecture](doc/architecture.md) · [Follow a request](doc/walkthrough.md) |
| Research | [Matchups](doc/matchups.md) · [Similar matchups](doc/similar-matchups.md) · [Teammate absence](doc/teammate-absence.md) · [Signals](doc/signals.md) · [Replay](doc/replay.md) |
| API | [Public API and errors](doc/public-api.md) · [API keys and limits](doc/api-keys.md) · [Saved answers](doc/caching.md) |
| Data | [Local PostgreSQL](doc/postgres.md) · [26-table NFL catalog](doc/postgres.md#historical-nfl-catalog) · [First import](doc/bootstrap.md) · [Data refresh](doc/data-refresh.md) · [Flyway migrations](doc/flyway.md) |
| Web | [Homepage](doc/homepage.md) · [Playground](doc/playground.md) · [Docs site](doc/docs-site.md) · [Light mode and footer](doc/light-mode.md) |
| Hosting | [Permissions and deployment](doc/deployment.md) |

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) to report a bug or send a change, and follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems privately, as described in [SECURITY.md](SECURITY.md). [CHANGELOG.md](CHANGELOG.md) lists what changed in each version, and [ROADMAP.md](ROADMAP.md) lists what is planned next.

## License

PRESNAP is open core. The server code is licensed under [AGPL-3.0](LICENSE), and code samples and SDKs under [MIT](LICENSE-MIT). NFL data comes from nflverse under its own licenses. See [DATA_NOTICE.md](DATA_NOTICE.md) for sources and how to credit them.

## Not affiliated with the NFL

PRESNAP is not affiliated with, endorsed by, or sponsored by the National Football League (NFL), any NFL team/club, or nflverse. All league, team and third-party trademarks belong to their respective owners. PRESNAP uses player and team names only to identify them in research data.
