# Current Architecture

As of December 30, 2026.

PRESNAP has three parts:

- `pipeline/` (Python) downloads NFL data and builds a static HTML viewer.
- `engine/` (Java, Spring Boot) is a web server. It serves [pregame statistics and trends](walkthrough.md) from PostgreSQL, plus a research page at `http://localhost:8080/` that shows that data.
- `web/` (Next.js, TypeScript, Tailwind CSS) is the public site. The [homepage](homepage.md) at `/` calls the engine for matchups, signals and stats, and the [playground](playground.md) calls it for player search, matchups, stats, similar matchups, teammate absence, signals and season replays.

Spring connects to PostgreSQL 16 on startup for [Flyway migrations](flyway.md). The pipeline runs separately from the engine and landing page. The engine's sample CSV was cut once from nflverse 2025 weekly player stats; the engine does not read the pipeline's Parquet files.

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
    N --> Catalog["catalog.py"] --> Files["data/catalog (Parquet)"]
    Files --> Import["load_catalog.py"] --> NFL[("PostgreSQL: nfl schema")]
    I1 & I2 & I3 --> R
    R --> B
    B --> H
    H --> W

    subgraph engine["engine/ (Java, Spring Boot), port 8080"]
        A["Actuator<br/>GET /actuator/health"]
        RC["ReceivingLogController<br/>GET /api/v1/players/{id}/stats, teammate-absence"]
        PC["PlayerSearchController<br/>GET /api/v1/players?name="]
        PS[PlayerSearchService]
        UI["static/index.html<br/>research page at /"]
        RS[ReceivingLogService]
        RR[PostgresPlayerRepository]
        CSV[("receiving_2025_sample.csv<br/>bundled resource")]
        RC --> RS --> RR --> NFL
        PC --> PS --> RR
        MC["MatchupController<br/>GET /api/v1/players/{id}/matchup, /similar-matchups and /replay<br/>GET /api/v1/teams/{team}/defense and /players"]
        MC --> MS[MatchupService] --> MR[MatchupRepository] --> NFL
        MS --> RS
        MS --> TPR[TeamPlayerRepository] --> NFL
        SDC["SeasonDirectoryController<br/>GET /api/v1/seasons, /api/v1/seasons/current and /api/v1/seasons/{season}/players"] --> SDS[SeasonDirectoryService] --> TPR
        MS --> SMR[SimilarMatchupRepository] --> NFL
        MS --> SM[SimilarMatchups] --> S
        WC["WeeklySignalController<br/>GET /api/v1/signals"]
        WC --> WS[WeeklySignalService]
        WS & RS --> SR[SignalRepository] --> NFL
        WS & RS --> SB[SignalBoard] --> S[Signal]
        RC & MC & WS -->|after pregame, if requested| RP[ReplayService]
        RP --> RR & MR
        RP --> RPR[ReplayRepository] --> NFL
        RS & RP --> TR[TeammateRepository] --> NFL
        RS --> BW[ByeWeekRepository] --> NFL
        RS --> TA[TeammateAbsence] --> SP[SnapParticipation]
        SB & TR --> SP
        RP --> CMP[ReplayComparison and ReplayOutcomes]
    end

    Boot[Spring Boot startup] --> Flyway --> NFL
    Flyway --> Health[Engine healthy] --> Bootstrap[ingest service]
    Bootstrap --> Catalog
    Bootstrap --> Ledger[public.catalog_imports]
    Script["scripts/refresh-data.sh"] --> Refresh["refresh.py"]
    Scheduler["scheduler service<br/>schedule.py, Eastern time"] --> Refresh
    Refresh -->|download| Catalog
    Refresh -->|one transaction| Import
    Refresh --> Ledger
    Refresh & Bootstrap -->|clear saved answers| CC["CacheController<br/>POST /internal/cache/clear"]
    CSV -->|sample COPY on first startup| DB[("PostgreSQL 16<br/>sample.weekly_receiving")]
    C[curl or browser] -->|HTTP| P & A & RC & PC & MC & WC
    C -->|opens /| UI
    UI -->|fetch JSON| PC & RC & WC
    C -->|opens / or /playground| Web["web/ (Next.js), port 3000"]
    Web -->|browser fetch| PC & RC & MC & WC
```

`web/app/playground-client.ts` sends every request from both pages. It handles the timeout, JSON formatting and error messages.

## Pipeline components

All modules are in `pipeline/src/nfl_pre_snap/`. The builder fills the packaged `viewer.html` template with data to produce a standalone page.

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
| `src/main/java/com/presnap/engine/ApiErrorHandler.java`, `ApiException.java` | Give every error one RFC 9457 body with a `code`. See [errors](public-api.md#5-read-an-error) |
| `src/main/java/com/presnap/engine/ApiAccessConfiguration.java`, `MinuteLimiter.java` | Check the key, the minute limit and the monthly quota before a controller runs |
| `src/main/java/com/presnap/engine/CacheConfiguration.java`, `CacheController.java` | Keep finished service answers in memory and clear them after a refresh. See [saved answers](caching.md) |
| `src/test/java/com/presnap/engine/CacheTests.java`, `CacheIT.java` | Check that saved answers match fresh ones, never mix options and still need a key |
| `src/main/java/com/presnap/engine/HeavyWork.java` | Lets 8 slow calculations run at once and refuses more. See [saved answers](caching.md#5-refuse-extra-work-quickly) |
| `src/main/java/com/presnap/engine/access/InternalSecret.java` | Checks `X-Internal-Secret` for the routes under `/internal/` |
| `src/main/java/com/presnap/engine/access/ApiKeyController.java` | `POST /internal/api-keys` creates a starter key for our own server |
| `src/main/java/com/presnap/engine/access/ApiKeyRepository.java`, `ApiKey.java` | Look up keys by hash and count monthly use. The only code that writes to the database |
| `src/test/java/com/presnap/engine/ApiAccessTests.java`, `access/ApiKeyIT.java` | Check keys, limits and headers, then again on PostgreSQL as `presnap_api` |
| `src/main/java/com/presnap/engine/receiving/ReceivingLogController.java` | `GET /api/v1/players/{playerId}/stats?season=2025&beforeWeek=10` with optional week cutoff |
| `src/main/java/com/presnap/engine/receiving/ReceivingLogService.java` | Uses filtered games to calculate totals, averages and caveats |
| `src/main/java/com/presnap/engine/player/PostgresPlayerRepository.java` | Queries the player directory and joins earlier box scores with appearances |
| `src/main/java/com/presnap/engine/receiving/Trends.java` | Calculates season, last-three and last-five windows |
| `src/main/java/com/presnap/engine/receiving/SnapParticipation.java` | Shared snap evidence and regular-use rules for teammate comparisons and signals |
| `src/main/java/com/presnap/engine/matchup/ByeWeekRepository.java` | Reads which teams play each week, so a bye is not mistaken for a missed game |
| `src/main/java/com/presnap/engine/matchup/TeammateRepository.java` | Batch-load membership and snap evidence for a set of regular-season games |
| `src/main/java/com/presnap/engine/matchup/TeammateAbsence.java` | Group shared appearances, compare known stats and rank [teammate suggestions](teammate-absence.md) |
| `src/test/java/com/presnap/engine/matchup/TeammateAbsenceTests.java`, `TeammateAbsenceIT.java` | Verify participation rules, bye weeks, group calculations, trade boundaries and replay isolation |
| `src/main/java/com/presnap/engine/receiving/Signal.java` | Flags notable changes in the last three games with fixed rules. See [player signals](signals.md) |
| `src/main/java/com/presnap/engine/receiving/SignalRepository.java` | Reads regular-season appearances, explicit zero snaps and recorded passing pairs before the cutoff in two bulk queries |
| `src/main/java/com/presnap/engine/receiving/SignalBoard.java` | Matches shared games, checks teammate and quarterback context and produces the same pregame summary for stats and matchups |
| `src/main/java/com/presnap/engine/receiving/WeeklySignalController.java`, `WeeklySignalService.java` | Serve `GET /api/v1/signals`. The service filters, ranks and pages, expanding teammate detail for the requested page |
| `src/main/java/com/presnap/engine/matchup/SimilarMatchupRepository.java` | Bulk read of same-season appearances and schedule opponents before the cutoff |
| `src/main/java/com/presnap/engine/matchup/SimilarMatchups.java` | Ranks comparable workloads and summarizes earlier games against the defense. See [similar matchups](similar-matchups.md) |
| `src/test/java/com/presnap/engine/matchup/SimilarMatchupsTests.java`, `MatchupIT.java` | Check distance, sample counts, trades, missing values and both historical cutoffs |
| `src/main/java/com/presnap/engine/matchup/MatchupController.java` | `GET /api/v1/players/{playerId}/matchup?season=2025&week=10` and `GET /api/v1/teams/{team}/defense?season=2025&beforeWeek=10`. See the [matchup walkthrough](matchups.md) |
| `src/main/java/com/presnap/engine/matchup/MatchupService.java` | Combines the opponent, its defense and the player's stats; handles byes and warnings |
| `src/main/java/com/presnap/engine/matchup/MatchupRepository.java` | Finds the player's team, the scheduled opponent and the defense's earlier games |
| `src/main/java/com/presnap/engine/matchup/TeamPlayerRepository.java` | Puts each player on their latest team before the cutoff and adds up earlier targets. Serves `GET /api/v1/teams/{team}/players?season=2025&week=10` and the single player lookup `GET /api/v1/seasons/{season}/players?playerId=...&week=10`. Without `week`, both cover the whole season |
| `src/main/java/com/presnap/engine/matchup/ReplayService.java`, `ReplayRepository.java` | Look up the selected week's result when `includeActual=true`. Pregame code never calls them. See [replay](replay.md) |
| `src/main/java/com/presnap/engine/matchup/ReplayComparison.java`, `ReplayOutcomes.java` | Compare nullable game values with earlier averages and describe signal, teammate and connection results |
| `src/test/java/com/presnap/engine/matchup/ReplayComparisonTests.java`, `ReplayIT.java` | Test comparison rules, attendance statuses and season replay isolation |
| `src/main/java/com/presnap/engine/matchup/Replay.java`, `ActualResult.java` | Put the finished pregame response and the actual result side by side in the JSON |
| `src/main/java/com/presnap/engine/matchup/TeamCodes.java` | Maps old and alternate team codes to the current one |
| `src/main/java/com/presnap/engine/player/SeasonDirectoryController.java`, `SeasonDirectoryService.java` | `GET /api/v1/seasons` lists the seasons with data, `GET /api/v1/seasons/{season}/players` lists everyone in one, and `GET /api/v1/seasons/current` returns the week being played now, from the dates in `nfl.schedules`. See the [week picker](playground.md#the-week-being-played-now) |
| `src/main/java/com/presnap/engine/player/PlayerSearchController.java` | `GET /api/v1/players?name=amon`; returns matching players, most recent last season first and then by name (empty list if none, every player if no name) |
| `src/main/java/com/presnap/engine/player/PlayerSearchService.java` | Matches names ignoring case, accents, spaces and punctuation; adds each player's receiving-log URL |
| `src/main/java/com/presnap/engine/player/PlayerSummary.java` | Record for one search result |
| `src/main/java/com/presnap/engine/receiving/ReceivingLog.java` | Records for the JSON response |
| `src/main/resources/static/index.html` | [Player research](research-page.md) at `/` shares one player directory and game window across eight tabs. Plain HTML, CSS and JavaScript, no build step |
| `src/main/resources/static/css/tokens.css` | Design tokens: the rose/carbon/paper palette plus semantic names (`--bg`, `--ink`, `--accent`, `--data`); a dark theme is defined but off. Load before `style.css` |
| `src/main/resources/static/css/style.css` | Shared page styles, served at `/css/style.css`; uses only semantic tokens from `tokens.css` |
| `src/main/resources/sample/receiving_2025_sample.csv` | 165 regular-season games for the ten 2025 receiving-yard leaders (nflverse `stats_player_week_2025`, plus snaps from `snap_counts_2025`) |
| `src/main/resources/application.properties` | Settings (only the app name so far) |
| `src/test/java/com/presnap/engine/EngineApplicationTests.java` | Checks that the app starts |
| `src/test/java/com/presnap/engine/receiving/ReceivingLogControllerTests.java` | Calls the receiving endpoint through MockMvc: cutoffs, averages, caveats, 404s and invalid inputs |
| `src/test/java/com/presnap/engine/receiving/SignalTests.java`, `SignalIT.java` | Check signal rules, and that later games never change them on PostgreSQL |
| `src/test/java/com/presnap/engine/ResearchPageTests.java` | Checks the research page is served |
| `src/test/java/com/presnap/engine/player/PlayerSearchControllerTests.java` | Calls player search: partial name, case and punctuation, no match, no name |

Sample player IDs: `00-0038543` Jaxon Smith-Njigba, `00-0039075` Puka Nacua, `00-0037247` George Pickens, `00-0036900` Ja'Marr Chase, `00-0036963` Amon-Ra St. Brown, `00-0037744` Trey McBride, `00-0039064` Zay Flowers, `00-0037239` Chris Olave, `00-0036554` Nico Collins, `00-0037240` Jameson Williams.

### Receiving window walkthrough

The research page can replay what was available before a week. Single-week requests filter in PostgreSQL. Season replay loads the player history and signal sources once and filters each to weeks before each cutoff in Java. The controllers finish every pregame row before requesting any outcomes.

1. Select **Before Week 10** and Amon-Ra St. Brown, or run `curl 'localhost:8080/api/v1/players/00-0036963/stats?beforeWeek=10'`. The controller accepts weeks 1–18. Omitting the parameter gives the full season with `cutoffWeek: null` and `excludedFutureWeeks: []`.
2. The repository selects games from the requested season with week < 10. The response has `cutoffWeek: 10`, `excludedFutureWeeks: [10,11,12,13,14,15,16,17,18]` (calendar weeks regardless of participation) and `sampleSize: 8` because Week 8 was a bye.
3. The eight games total 635 yards. Both `totals.yardsPerGame` and `totals.healthySnapAvg` are 79.4. The latter includes only games with at least 50% offensive snaps. Snap share measures playing time and cannot establish health.
4. Switch to **Full season**. The page displays each message from `caveats`. Week 13 (6% snaps, zero yards) counts toward 82.4 raw yards per game but drops out of the 87.6 high-snap average.
5. Choose **Before Week 1**. Fewer than four played games trigger a small-sample message. With no games, totals are zero, the game list is empty and the page shows a dash for each null average. Each average is null whenever its own sample is empty.

The sample was checked against 2025 PFR snap counts: every regular-season game where one of these players took an offensive snap has a row, so per-game averages count every game played. A game with snaps but no target would appear as a row of zeros (none of these ten had one in 2025). Each row also carries `offense_snaps` and `offense_pct` from snap counts.

Actuator checks PostgreSQL through the existing JDBC data source at `GET /actuator/health`. Only the status is public. The offline fixture has no database.

For `/api/**`, Tomcat resolves the client address, the CORS filter checks browser origins, and `ApiAccessConfiguration` checks the API key, the minute limit and the monthly quota before MVC calls the controller. See [API keys](api-keys.md). Requests without a key share one allowance per IP per engine process. `ApiErrorHandler` writes the error when any of these steps, or the controller, refuses or fails. Health and documentation stay available when the allowance runs out.

`OpenApiConfiguration` adds metadata and examples to springdoc's controller scan. The [Swagger UI page](../engine/src/main/resources/static/swagger-ui.html) loads `/v3/api-docs` from the same server. See the [public API walkthrough](public-api.md) and [deployment settings](deployment.md#public-api-settings).

## Where the logic lives

| Logic | Location |
| --- | --- |
| Download and regular-season filter | Ingest modules |
| Joins between datasets | `build_viewer`, Python |
| Season totals, averages, records | JavaScript inside the HTML page |
| Receiving log season totals | `ReceivingLogService`, Java |
| Role rules, connection thresholds and teammate comparisons | `Signal` and `SignalBoard`, Java |
| Opponent lookup and defense averages | `MatchupService`, Java |
| Actual result of the selected week | `ReplayService`, Java |

## Running it

Pipeline, from `pipeline/`:

```sh
uv run python -m nfl_pre_snap.ingest_player_stats
uv run python -m nfl_pre_snap.ingest_team_data
uv run python -m nfl_pre_snap.ingest_plays_snaps
uv run view
```

Existing files are not downloaded again unless you pass `--force`.

### Local PostgreSQL

The [database walkthrough](postgres.md) covers the default Compose database service, password file and reload command. Compose runs a short-lived `db-init` service before PostgreSQL. It creates a missing local password, copies it to the `credentials` volume and makes the download folder writable. The other containers read the password from that volume and never mount the `database/` folder. The database has its own named volume. The sample script refreshes only the sample table. The [historical catalog](postgres.md#historical-nfl-catalog) also uses this database. Flyway owns all 26 NFL table definitions. The Compose importer validates and commits each table independently. The [data refresh](data-refresh.md) validates all sources and writes one season, or all of them, in one transaction. It runs from `scripts/refresh-data.sh` or the optional `scheduler` service. The Spring API queries the catalog through JDBC. The HTML viewer keeps its own regular-season snapshots.

### Engine with Docker

Run `docker compose up` from the repository root for the engine and PostgreSQL. To rebuild and run in the background instead, use the following commands.

```sh
docker compose up --build -d
docker compose logs -f engine
```

The Dockerfile builds the Spring Boot JAR with the Maven wrapper and runs the Java tests during packaging. The final image runs the JAR on Java 21 and includes the web page and sample CSV. Compose makes the engine available on port 8080 on your machine. After the engine health check succeeds, the [ingest service](bootstrap.md) loads unrecorded datasets, then exits.

The engine and importer run without root, with a read-only filesystem. For hosting, [compose.deploy.yaml](../compose.deploy.yaml) adds separate accounts for migrations, imports and the read-only API. The [deployment walkthrough](deployment.md) explains both.

Once Spring Boot starts, press Ctrl+C to exit the log viewer, then open [the research page](http://localhost:8080/) or check the API.

```sh
curl --fail http://localhost:8080/actuator/health
curl --fail 'http://localhost:8080/api/v1/players?name=amon'
docker compose down
```

If port 8080 is busy, run `PRESNAP_PORT=8081 docker compose up --build -d` and use port 8081 in the browser and curl commands. Rerun the build command after changing engine files.

### Engine with a local JDK

Run the engine and web page together from the repository root with npm and JDK 21. No `npm install` is needed.

```sh
docker compose up -d --wait postgres
npm start
```

Open [the research page](http://localhost:8080/) once Spring Boot starts. The same server handles the API. Press Ctrl+C to stop both.

To test or start the engine directly from `engine/`:

```sh
./mvnw test
./mvnw spring-boot:run
```

With the server running, try these in another terminal.

```sh
open http://localhost:8080/
curl "localhost:8080/api/v1/players?name=amon"
curl localhost:8080/api/v1/players/00-0036963/stats
```

### Public routes

Every page is public, in development and in production.

| Address | File in `web/app/` |
| --- | --- |
| `/` | `page.tsx`, the homepage |
| `/playground` | `playground/page.tsx` |
| `/docs` and every page under it | `docs/[[...slug]]/page.tsx` |
| `/faq`, `/roadmap`, `/terms`, `/privacy`, `/data-credits` | `[slug]/page.tsx` |
| `/get-key` | `get-key/page.tsx` |
| `/dev` | `dev/page.tsx`, which redirects to `/` |
| `/robots.txt`, `/sitemap.xml` | `robots.ts` and `sitemap.ts`, for search engines. The docs pages add themselves to the sitemap; add any other new page to `sitemap.ts` |
| Any other address | `not-found.tsx`, with a 404 status |

Pages load without the engine. The playground, Try it and `/get-key` need the [server variables](api-keys.md#6-how-the-website-uses-keys), on Vercel Preview as well as in production.

### Homepage

The [homepage walkthrough](homepage.md) covers how to run the page, follow a request and edit each part. `web/app/page.tsx` lists the sections in order.

- **Demo card:** `demo-card.tsx` sends one of three preset requests and stores each answer under its request path. Before a request it shows a saved engine response from `examples/`, labeled Example.
- **Top bar:** `site-nav.tsx` has the Research and Resources menus and the full-screen menu for screens up to 960px. The docs have their own header, `docs/docs-header.tsx`. `site-links.ts` lists the playground's endpoints and the pages that the top bar and the footer share.
- **Shared with the playground:** `site-nav.tsx`, `code-tabs.tsx`, `week-bars.tsx`, `replay-bars.ts`, `status-badge.tsx` and `playground-client.ts`, styled by `research.module.css`.
- **On every page:** `site-footer.tsx`, with `footer-links.tsx`, `theme-switch.tsx` and `system-status.tsx`. `scroll-top.tsx` in the root layout starts refreshed pages and followed links at the top. The Back button still returns to the earlier spot. Code licenses, Security and Contributing open docs pages.
- **Text pages:** `[slug]/page.tsx` serves `/faq`, `/roadmap`, `/terms`, `/privacy` and `/data-credits` with the docs blocks. Their words are in `[slug]/content/`. They describe the planned v1 launch. Don't deploy them before the hosted API, keys and plans work.
- **Light and dark:** every color is a variable with two values in `globals.css`. Dark is the default. `theme.ts` applies a different choice before the first paint. The [light mode and footer walkthrough](light-mode.md) explains both parts.
- **Link previews:** the metadata in `layout.tsx` covers every page, and `opengraph-image.png` is the picture shown when someone shares a link.
- **Security headers:** `web/next.config.ts` sends them with every page.
- **Visitor counts:** `<Analytics />` in `layout.tsx` sends page views to Vercel Web Analytics. In development it only logs them to the console.
- **System status:** the footer reads the engine's `/actuator/health` once, when it comes near the screen. The answer includes the database but no details.
- **Artwork:** `illustrations.tsx` has the drawings. `hero-stadium.tsx` places them from 1200px up at a fixed size, and `stadium.tsx` scales them as one picture on smaller screens. Below 1200px, the demo card sits under the players.
- **Page width and type:** The homepage and playground cap content at 1184px. The docs use the full window. All three use the responsive type variables in `globals.css`. The shared width is `--page-width` in `globals.css`, used by the nav, footer, playground and homepage sections. Phone layouts start at 760px.
- **Requests:** `playground-client.ts` calls `/api/playground/...`, a server route that adds the site's API key. `/get-key` creates free keys through `/api/keys`. `api/guards.ts` limits visitors for both. See [how the website uses keys](api-keys.md#6-how-the-website-uses-keys).
- **API address:** `NEXT_PUBLIC_API_URL`, used by those routes and by the footer's status. The deployed engine allows every origin. A local one allows only those in `PRESNAP_ALLOWED_ORIGINS`. An HTTPS page needs an HTTPS API URL.

### Playground

The [playground walkthrough](playground.md) follows a request from the URL to the chart. The code is in `web/app/playground/`. Its season, position, team and player fields share `menu.tsx`, with `dropdown.tsx` for the fixed lists and `team-helmet.tsx` for the team icons.

- **State:** `url-state.ts` keeps the feature and its choices in the URL, so links, reload and Back work.
- **Requests:** `use-request.ts` ties each answer to the request that asked for it, so a slow answer can't replace a newer one. `recall` in `playground-client.ts` reuses answers for five minutes.
- **Results:** `results.tsx` draws all six results. `teams.ts` holds the team colors for the result, its charts and the helmets.
- **Comparisons:** Similar matchups uses the engine’s ordered games and summaries. Teammate absence looks up options before requesting the selected split and a Stats log for the chart. Unknown weeks stay out of both averages.
- **Panels:** `player-picker.tsx` searches and remembers recent players in browser storage. `team-list.tsx` shows the chosen player's team as it was before the picked week. The week controls drive automatic requests after a 300ms pause, and the team list follows after a second. Result and Code share the third panel.
- **Phones:** At 760px and narrower `phone-controls.tsx` replaces the sidebar and the week panel with two rows that stick to the top of the screen. It shares the state and requests of `playground.tsx`. `results.tsx` then shows one part of a result at a time, with `tabs.tsx` to switch. `use-phone.ts` tells the components which layout is on.

### Docs site

The [docs site walkthrough](docs-site.md) follows a page from its address to the screen. The code is in `web/app/docs/`.

- **Words:** one file per page in `content/`, made of blocks. No layout code.
- **Pages:** `nav.ts` is the only list of pages. `[[...slug]]/page.tsx` serves all of them.
- **Drawing:** `blocks.tsx`, `figures.tsx`, `code-block.tsx` and `examples.tsx`. `objects.tsx` draws the rows that open and close on the Objects page.
- **Try it:** `try-it.tsx` sends a real request through `/api/playground/...`. Sample code shows the public `https://api.presnap.dev/api/v1` and an `X-API-Key` header.
- **API address:** the site writes every path as `/api/v1/...`. The browser adds `/api/playground` in front, and the server route swaps that for `NEXT_PUBLIC_API_URL`.
- **Search and copy:** `search-dialog.tsx` and `markdown.ts` read the same content files.

## Stack

Python 3.13+, `uv`, `nflreadpy`, Polars, Parquet, and HTML with inline CSS and vanilla JavaScript. The engine uses Java 21, Spring Boot 4.2.0 and Maven.

## Key decisions

| Decision | Why | Rejected |
| --- | --- | --- |
| Java engine in its own `engine/` folder | Separate language and build from the pipeline | One mixed project |
| Maven | Common and easy to read | Gradle |
| PostgreSQL starts alongside the engine by default | Migrations finish before serving requests | Separate manual schema setup |
| One administrator account locally, three accounts through a second Compose file | Local setup stays one command; a hosted API can only read | Separate accounts everywhere (more setup for each contributor) |
| PostgreSQL queries with bound parameters | One pregame window across participation and recorded statistics | Reading pipeline Parquet files (needs a Parquet library and a shared path) |
| Research page as one static HTML file in Spring Boot | Nothing extra to install or run; same server and port as the API | A separate React app (more setup; worth it once the UI grows) |
| Actual results in a wrapper around the pregame response | Pregame classes have no field for a result, so it cannot leak into them | A result field on the pregame records |
| One CORS filter for the API and the health check | Spring MVC's CORS setting doesn't reach Actuator, and one list can't drift apart | A second list of websites in the Actuator properties |
| Controller, service, repository layers | SQL, football calculations and HTTP handling are isolated | Everything in the controller |

## Glossary

- **Controller:** a class that maps URLs to Java methods.
- **Record:** a short Java class for plain data. Spring returns it as JSON.
- **Service:** a class (`@Service`) that holds the logic between the controller and the data.
- **Repository:** a class (`@Repository`) that fetches data. Here it reads PostgreSQL.
- **Constructor injection:** Spring creates each bean once and passes it into the constructor of the class that needs it.
- **MockMvc:** sends fake HTTP requests to the controllers in a test, without starting a real server.
- **Actuator:** Spring Boot's built-in health and status endpoints.
- **Maven wrapper (`./mvnw`):** runs Maven without installing it.
