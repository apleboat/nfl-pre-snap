# Saved answers in the engine

**The big picture.** Working out one late-season matchup reads the whole league's season from PostgreSQL and takes about a second on the live server. The answer stays the same until new NFL data is imported, so the engine now keeps finished answers in memory. The first request does the work. Repeats come back in milliseconds, and they no longer compete for the server's two processors.

```mermaid
flowchart LR
  R[Request] --> K["Key, minute and month<br/>ApiAccessConfiguration"] --> C[Controller] --> Q{Saved?}
  Q -->|yes| A[Answer]
  Q -->|no| S[Service and PostgreSQL] -->|save| A
  F["refresh.py, after the commit"] -->|POST /internal/cache/clear| X[Forget everything]
```

## 1. Save what a method returns

`@Cacheable` on a public service method tells Spring to look for a saved answer before running it. The **key** is the label an answer is saved under. By default it is every argument of the method, so Week 9 and Week 10 never mix. Where a method takes a whole object, the key names the parts that matter.

| Cache | Method | Key |
| --- | --- | --- |
| `playerStats` | `ReceivingLogService.getLog` | Player, season, cutoff, `without`. A full season has no cutoff |
| `matchups` | `MatchupService.matchup` | Player, season, week, `without` |
| `actualResults` | `ReplayService.actual` | Player, season, cutoff, teammate comparison. Only used with `includeActual=true` |
| `seasonMatchups`, `seasonReplays` | `MatchupService.season`, `ReplayService.season` | Player, season. The second one adds the results |
| `defenses`, `teamPlayers` | `MatchupService.defense`, `teamPlayers` | Team, season, week |
| `weeklySignals` | `WeeklySignalService.weekly` | Every filter, `includeActual`, page and size |
| `seasons`, `seasonPlayers`, `seasonPlayer`, `weekExists` | `SeasonDirectoryService`, `MatchupService` | Their arguments |

The pregame answer and the actual result are saved separately, so a result can't leak into a pregame answer. Similar matchups and teammate absence reuse the saved matchup and stats.

Three things are not saved: errors, `/api/v1/seasons/current` because it changes with the date, and player name search because people can type endless variations.

Spring does this through a **proxy**, a wrapper around the service. A call from one method to another in the same class skips the wrapper, so it is never cached. The same goes for methods that aren't public.

## 2. Do the work once

With `sync = true`, requests for the same unsaved answer wait for the first one instead of all calculating it. Without it, 50 people opening the same new matchup would start 50 calculations. This is called stampede protection.

## 3. Keep memory small

[Caffeine](https://github.com/ben-manes/caffeine) is the library that holds the answers. Each cache keeps up to 1,000, for at most 30 minutes. When one is full, Caffeine drops the answers it expects to be least useful.

A late-season stats answer uses about 70 KB, but a season replay uses about 440 KB. A thousand of those would fill the memory Java gets on a 2 GB server. So `seasonMatchups`, `seasonReplays` and `weeklySignals` keep up to 100 each, set in [CacheConfiguration.java](../engine/src/main/java/com/presnap/engine/CacheConfiguration.java).

The general limits are in [application.properties](../engine/src/main/resources/application.properties). For a standalone engine, `SPRING_CACHE_CAFFEINE_SPEC=maximumSize=500,expireAfterWrite=10m` changes them, and `SPRING_CACHE_TYPE=none` turns saving off.

## 4. Forget old answers after a refresh

`POST /internal/cache/clear` empties every cache. It needs the same `X-Internal-Secret` as [key creation](api-keys.md). [engine_cache.py](../pipeline/src/nfl_pre_snap/engine_cache.py) calls it after the new data is committed. `refresh.py` and the first import both use it, which covers `scripts/refresh-data.sh` and the scheduler. A dry run doesn't clear anything.

The call goes from container to container, so the public proxy needs no new route. Without `PRESNAP_INTERNAL_SECRET` it is skipped. If the engine is off, the refresh prints a message and still succeeds.

## 5. Refuse extra work quickly

Saved answers don't help when many people ask for different things at once. Each new answer needs its own calculation, and two processors can only do so many. [HeavyWork.java](../engine/src/main/java/com/presnap/engine/HeavyWork.java) lets 8 run at a time. The next one gets 503 `SERVER_BUSY` straight away, with `Retry-After: 3`.

It uses a **semaphore**, a counter of free places. A calculation takes a place when it starts and gives it back when it ends, even if it fails. A matchup also calculates player stats, and that inner step shares the same place.

Eight leaves two of the engine's ten database connections free, so key checks and saved answers keep working while it is busy. `PRESNAP_MAX_HEAVY_REQUESTS` changes the number.

Player stats, matchups, season replays, actual results, signals and team players need a place. Seasons, team defense and player search are quick and don't. A refused request still counts toward the key's minute and month.

## 6. Try it

With the stack running, send the same request twice. The second should take a few milliseconds.

```sh
curl -s -o /dev/null -w '%{time_total}s\n' 'http://localhost:8080/api/v1/players/00-0036963/matchup?season=2026&week=17'
```

Measured on a Mac on December 30, 2026:

| Request | Before | After |
| --- | ---: | ---: |
| The matchup above, repeated | About 200 ms | 3 ms |
| 50 of them at once, nothing saved yet | 950 to 1,740 ms | 170 to 230 ms |
| 50 of them at once, already saved | 950 to 1,740 ms | 1 to 6 ms |

`CacheTests` checks keys, quotas, cutoffs, shared calculations and clearing without a database. `CacheIT` compares saved and fresh answers for every cached route on PostgreSQL.

## Limits

- The first request for each player and week still takes the full time. With many different ones at once, some get `SERVER_BUSY`.
- A restart empties the caches.
- A calculation already running when a refresh clears the caches can save an answer from the old data. It lasts 30 minutes at most.
- After editing NFL tables by hand, clear the caches or wait 30 minutes.
- A second engine would keep its own answers, and a refresh would clear only one of them.
