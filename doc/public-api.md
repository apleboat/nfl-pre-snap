# Public API walkthrough

## Big picture

PRESNAP now lets visitors explore the API, limits how often one IP can call it, and gives Lightsail a way to check PostgreSQL. You can change the website origins and proxy settings without rebuilding Java.

## 1. Start the engine

From the repository root, run `docker compose up --build -d engine`. This starts the engine and its database dependencies. A fresh database needs the [data import](bootstrap.md) for real player results.

## 2. Explore the routes

Open [Swagger UI](http://localhost:8080/swagger-ui.html). Expand Players, choose the player search, click **Try it out**, enter `Amon` and click **Execute**. The page sends a real request. You can inspect its URL, HTTP status and JSON.

Spring reads each controller's route and Java parameters. The `@Operation` annotations supply short summaries and section names. Springdoc turns this information into [OpenAPI JSON](http://localhost:8080/v3/api-docs), a machine-readable description. Swagger UI reads the JSON to build its forms.

Try [Week 10 stats](http://localhost:8080/api/v1/players/00-0036963/stats?season=2025&week=10). Week 10 and later games stay out of the pre-game stats. Adding `&includeActual=true` requests the result separately.

## 3. Follow a browser request

Tomcat identifies the caller. By default it ignores forwarded headers. The CORS filter checks which website made a cross-origin request. The MVC interceptor then checks the IP's count before the controller can start work. A permitted player search reaches the search service and repository.

```sh
curl -i -H 'Origin: http://localhost:3000' 'http://localhost:8080/api/v1/players?name=amon'
curl -i -H 'Origin: https://example.org' 'http://localhost:8080/api/v1/players?name=amon'
```

With local defaults expect 200 with an allowed-origin header, then 403. See [deployment settings](deployment.md#public-api-settings) to change the list.

## 4. Check the limit

```sh
for i in $(seq 1 61); do curl -si 'http://localhost:8080/api/v1/players?name=amon'; done
```

In one fresh window, the first 60 calls succeed. Call 61 returns 429 with the error body described below. Wait the number of seconds in `Retry-After`. Calls from Swagger UI also count. The page, its assets, the spec and Actuator health stay available.

All counters reset together every 60 seconds during traffic. Bursts can straddle the reset. The engine keeps at most 50,000 addresses and rejects new ones until reset if full. Restarts clear the counters and separate servers have separate counts. A shared network can put several people under one IP. Requests with an [API key](api-keys.md) use the key's own limits instead.

## 5. Read an error

```sh
curl -i 'http://localhost:8080/api/v1/players/00-0000000/stats'
```

```json
{
  "type": "about:blank",
  "title": "Not Found",
  "status": 404,
  "detail": "Unknown player 00-0000000",
  "instance": "/api/v1/players/00-0000000/stats",
  "code": "PLAYER_NOT_FOUND"
}
```

This is **RFC 9457**, a standard shape for API errors. Spring has a class for it, `ProblemDetail`. People read `detail`. Programs check `code`, because its value stays the same when the wording changes.

| Status | `code` | When |
| --- | --- | --- |
| 400 | `INVALID_PARAMETER` | A value is missing, malformed or out of range |
| 401 | `MISSING_API_KEY`, `INVALID_API_KEY` | A [key](api-keys.md) is required and missing, or the one sent is unknown or inactive |
| 403 | `ORIGIN_NOT_ALLOWED` | A website outside the CORS list called the API |
| 404 | `PLAYER_NOT_FOUND`, `TEAM_NOT_FOUND`, `SEASON_NOT_FOUND`, `WEEK_NOT_FOUND` | The address is right, the thing it names doesn't exist |
| 404 | `NOT_FOUND` | No such address, including the old `/api/...` routes |
| 405 | `METHOD_NOT_ALLOWED` | Anything other than GET |
| 429 | `RATE_LIMIT_EXCEEDED` | Too many requests. `Retry-After` holds the seconds to wait |
| 429 | `MONTHLY_QUOTA_EXCEEDED` | The key has used its month. There is no `Retry-After` |
| 500 | `INTERNAL_ERROR` | A crash. The cause is only in the server log |
| 503 | `SERVER_BUSY` | Too many [slow calculations](caching.md#5-refuse-extra-work-quickly) at once. `Retry-After` holds the seconds to wait. It still counts toward the key's limits |

How an error gets its body:

1. Code throws an exception. A 404 uses [`ApiException`](../engine/src/main/java/com/presnap/engine/ApiException.java) to name its code. A 400 uses Spring's `ResponseStatusException`, and the handler adds the code.
2. Spring looks for a class marked `@RestControllerAdvice`, which handles exceptions for every controller. Ours is [`ApiErrorHandler`](../engine/src/main/java/com/presnap/engine/ApiErrorHandler.java). It extends Spring's own handler, so missing parameters and unknown addresses get the same body.
3. The rate limiter runs just before the controller, so its exception takes the same route. The CORS filter runs before Spring MVC and passes its error to the handler directly.

## 6. Check the database

Run `curl -i http://localhost:8080/actuator/health`. Spring Boot Actuator checks the configured database connection and returns 200 with `{"status":"UP"}` when healthy. A failed database check produces 503 without exposing credentials or database details.

## 7. Run the tests

```sh
(cd engine && ./mvnw test)
(cd engine && ./mvnw -DskipTests package)
./database/test-migrations.sh
```

The first command uses sample data and includes a real local Tomcat proxy test. Packaging supplies the JAR required by the last command. The migration script creates a disposable PostgreSQL container and checks the full route list, database health, permissions and existing football calculations.
