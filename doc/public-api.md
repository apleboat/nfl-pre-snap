# Public API walkthrough

## Big picture

PRESNAP now lets visitors explore the API, limits how often one IP can call it, and gives Lightsail a way to check PostgreSQL. You can change the website origins and proxy settings without rebuilding Java.

## 1. Start the engine

From the repository root, run `docker compose up --build -d engine`. This starts the engine and its database dependencies. A fresh database needs the [data import](bootstrap.md) for real player results.

## 2. Explore the routes

Open [Swagger UI](http://localhost:8080/swagger-ui.html). Expand Players, choose the player search, click **Try it out**, enter `Amon` and click **Execute**. The page sends a real request. You can inspect its URL, HTTP status and JSON.

Spring reads each controller's route and Java parameters. The `@Operation` annotations supply short summaries and section names. Springdoc turns this information into [OpenAPI JSON](http://localhost:8080/v3/api-docs), a machine-readable description. Swagger UI reads the JSON to build its forms.

Try [Week 10 stats](http://localhost:8080/api/players/00-0036963/stats?season=2025&week=10). Week 10 and later games stay out of the pre-game stats. Adding `&includeActual=true` requests the result separately.

## 3. Follow a browser request

Tomcat identifies the caller. By default it ignores forwarded headers. The CORS filter checks which website made a cross-origin request. The MVC interceptor then checks the IP's count before the controller can start work. A permitted player search reaches the search service and repository.

```sh
curl -i -H 'Origin: http://localhost:3000' http://localhost:8080/api/ping
curl -i -H 'Origin: https://example.org' http://localhost:8080/api/ping
```

With local defaults expect 200 with an allowed-origin header, then 403. See [deployment settings](deployment.md#public-api-settings) to change the list.

## 4. Check the limit

```sh
for i in $(seq 1 61); do curl -si http://localhost:8080/api/ping; done
```

In one fresh window, the first 60 calls succeed. Call 61 returns 429 with a JSON explanation. Wait the number of seconds in `Retry-After`. Calls from Swagger UI also count. The page, its assets, the spec and Actuator health stay available.

All counters reset together every 60 seconds during traffic. Bursts can straddle the reset. The engine keeps at most 50,000 addresses and rejects new ones until reset if full. Restarts clear the counters and separate servers have separate counts. A shared network can put several people under one IP.

## 5. Check the database

Run `curl -i http://localhost:8080/actuator/health`. Spring Boot Actuator checks the configured database connection and returns 200 with `{"status":"UP"}` when healthy. A failed database check produces 503 without exposing credentials or database details. The lighter [ping route](http://localhost:8080/api/ping) only confirms that the process answers.

## 6. Run the tests

```sh
(cd engine && ./mvnw test)
(cd engine && ./mvnw -DskipTests package)
./database/test-migrations.sh
```

The first command uses sample data and includes a real local Tomcat proxy test. Packaging supplies the JAR required by the last command. The migration script creates a disposable PostgreSQL container and checks the full route list, database health, permissions and existing football calculations.
