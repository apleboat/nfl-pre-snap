![PRESNAP: NFL pregame research API](doc/banner.png)

# PRESNAP

What could you have known about an NFL receiver before kickoff? PRESNAP lets you choose a week and inspect the games behind a player's averages. The Spring Boot API and research page query PostgreSQL for [nflverse](https://github.com/nflverse/nflverse-data) receiving, rushing and passing stats across seasons.

## Start locally with Docker

From the repository root run one command.

```sh
docker compose up
```

Open [the research page](http://localhost:8080/). PostgreSQL listens on localhost port 5432. The setup container exits after preparing the password. The first database startup loads the sample. After Spring runs Flyway, the [historical import](doc/bootstrap.md) automatically loads all 26 NFL tables. Watch for `Catalog ready` before querying the complete history. Completed imports are skipped on restart. Press Ctrl+C to stop the stack and keep the data.

## Try a Week 10 research question

If you already started Compose, skip this step. With an already populated database, to run just the engine with JDK 21, run the Maven wrapper from the repository root. The first run downloads dependencies.

```sh
docker compose up -d --wait postgres
cd engine
./mvnw spring-boot:run
```

Open [the research page](http://localhost:8080/) or run these commands in another terminal.

```sh
curl 'http://localhost:8080/api/players?name=amon%20ra'
curl 'http://localhost:8080/api/players/00-0036963/receiving?beforeWeek=10'
```

The search result includes a `receivingLogUrl`. The second request follows that path with an exclusive cutoff. Amon-Ra St. Brown had **635 receiving yards in eight games** through Week 9, or **79.4 yards per game**. Detroit had a bye in Week 8. Counting nine calendar weeks would understate his average.

Try `beforeWeek=1`. With no earlier games, the API returns a sample size of zero and a null average. This distinguishes missing evidence from a zero-yard performance.

## Explore the code

| Start here | What to look for |
| --- | --- |
| [Java engine](engine/src/main/java/com/presnap/engine/receiving) | How one cutoff controls the weekly rows, totals and warnings |
| [Local PostgreSQL](doc/postgres.md) | Reproduce Week 10 or explore the [26-table NFL catalog](doc/postgres.md#historical-nfl-catalog) |
| [Python pipeline](pipeline/README.md) | How Polars joins schedules, snaps and plays into a standalone HTML viewer |
| [Next.js app](web/app) | How the public sample preview and development API playground work |
| [Request walkthrough](doc/walkthrough.md) | Trace the example above and try the edge cases |
| [Matchup walkthrough](doc/matchups.md) | Compare a player with the opposing defense, using earlier games only |
| [Architecture](doc/architecture.md) · [Product notes](doc/README.md) | Current implementation and longer-term research plans |

The engine requires PostgreSQL at startup for [Flyway migrations](doc/flyway.md). Wait for the initial catalog import before requesting player data. The [stats and trends walkthrough](doc/walkthrough.md) explains how to query any season. The averages describe past games. Predictive projections are still a design goal.

## Run the optional web app

Keep the engine running. From the repository root with Node.js 22 installed, run the following.

```sh
cd web
npm ci
cp -n .env.example .env.local
npm run dev
```

Open [the preview](http://localhost:3000/) or [the development playground](http://localhost:3000/playground). The playground uses `NEXT_PUBLIC_API_URL` and redirects home in production.

## Verify a change

Run the relevant checks from the repository root. The pipeline uses uv and Python 3.13. Its tests use local fixtures.

```sh
(cd engine && ./mvnw test)
(cd pipeline && uv run --locked pytest -q)
(cd web && npm ci && npm run build)
```

For a change to the cutoff, add a case to [ReceivingLogControllerTests](engine/src/test/java/com/presnap/engine/receiving/ReceivingLogControllerTests.java). Include the request and expected result in the change description. Update the architecture guide when component responsibilities change.
