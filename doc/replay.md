# Replay a game

## Big picture

PRESNAP shows what you could have known before a game. Replay adds what happened next, so you can judge whether the research pointed the right way. It is off by default, and turning it on never changes the research.

That separation is the point. If a result slipped into an average, the research would look smarter than it was, and every lesson drawn from it would be wrong. Later work on scoring research can use replay as its answer sheet.

## Step 1: Ask for the result

```sh
curl 'http://localhost:8080/api/players/00-0033555/stats?season=2025&beforeWeek=13&includeActual=true'
curl 'http://localhost:8080/api/players/00-0033555/matchup?season=2025&week=13&includeActual=true'
```

Both responses are the normal pre-game response with one extra section, `actual`, at the end. Without the parameter, or with `includeActual=false`, the section is absent. The `/receiving` and `/trends` routes share the stats response, so they accept it too. The stats routes need `week` or `beforeWeek` for a replay and return 400 without one.

```json
"actual": {
  "status": "PLAYED",
  "message": "Mack Hollins played. Final score: NE 33, NYG 15.",
  "week": 13, "team": "NE", "opponent": "NYG", "venue": "HOME",
  "teamScore": 33, "opponentScore": 15,
  "game": { "targets": 4, "receivingYards": 23 }
}
```

This example is shortened. `game` has the same fields as each entry in `games`.

## Step 2: Read the status

| Status | Meaning |
| --- | --- |
| `PLAYED` | The player has a box score or at least one snap. `game` holds the stats |
| `DID_NOT_PLAY` | The game is final, and snap counts show the player was not in it |
| `NOT_PLAYED_YET` | No final score is loaded for the scheduled game |
| `BYE` | The team has no game that week |
| `PARTICIPATION_UNKNOWN` | The game is final, but the data cannot show whether the player took part |
| `TEAM_UNKNOWN` | No record shows the player's team by that week |
| `NO_SUCH_WEEK` | No schedule is loaded for that week. The matchup endpoint returns 404 instead |

`game` is null unless the status is `PLAYED`. `message` explains each case in a sentence.

**Why "unknown" exists:** a player can take part without recording a stat. Only snap counts can prove someone was absent, and those start in 2013. Older roster statuses are not reliable enough: many players listed as reserve before 2015 have a box score that same week.

## Step 3: Use the replay view

On [the research page](http://localhost:8080/), choose a week under **Game window** and select **Show actual result**. A table puts the season and last-three averages next to the actual game. The button is off for a full season because there is no single game to replay.

The signals, summary, chart and game log below still use only earlier games.

## Step 4: See how the separation works

1. The controller builds the complete pre-game response first, exactly as it does without replay.
2. Only if you asked, it calls [ReplayService](../engine/src/main/java/com/presnap/engine/matchup/ReplayService.java), which looks up the selected week.
3. [Replay](../engine/src/main/java/com/presnap/engine/matchup/Replay.java) puts the two side by side in the JSON.

The pre-game classes have no field for a result and never call the replay code. The result arrives after their work is finished, so it cannot affect them.

`@JsonUnwrapped` writes the pre-game fields at the top level instead of nesting them. That is why existing API users see no difference.

## Step 5: Test it

```sh
(cd engine && ./mvnw package)
database/test-migrations.sh
```

[ReplayIT](../engine/src/test/java/com/presnap/engine/matchup/ReplayIT.java) runs on a disposable PostgreSQL database. For nine weeks on both endpoints, it checks that the replay response is the exact pre-game text plus the `actual` section. It then changes the selected game's stats, score, snaps and defense numbers, and checks that only `actual` changes.

## Limits

- A cancelled game that is missing from the schedule shows as a bye.
- Results are as current as the last import.
- The page does not show the opposing defense. The matchup endpoint returns it.
