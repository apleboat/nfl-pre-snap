# Trace a receiving log

PRESNAP separates data loading, football calculations and presentation so you can trace a pregame answer back to its source and change one part independently.

## 1. Load the sample once

Start the engine using the [quickstart](../README.md). Spring creates a repository at startup. Its constructor calls [ReceivingSampleReader](../engine/src/main/java/com/presnap/engine/receiving/ReceivingSampleReader.java), which converts each CSV row into a WeeklyReceiving record. A record holds named values that stay fixed after creation. The reader assumes the bundled column order and unquoted fields.

[ReceivingLogRepository](../engine/src/main/java/com/presnap/engine/receiving/ReceivingLogRepository.java) sorts games and groups them by player ID. This lets search take the latest row for each player and lets the log look up one season without reopening the file.

## 2. Find a player

Request [players matching amon](http://localhost:8080/api/players?name=amon). The search controller passes the name to the search service. The result includes a stable ID and a path to the receiving log, so a client can follow the path even if the display name changes.

## 3. Apply the cutoff

Open [the Week 10 log](http://localhost:8080/api/players/00-0036963/receiving?beforeWeek=10). The controller validates the range from 1 through 18. Spring supplies the service through the controller constructor. This is dependency injection, which lets the controller use the service without creating it.

[ReceivingLogService](../engine/src/main/java/com/presnap/engine/receiving/ReceivingLogService.java) keeps games with week numbers below 10 before calculating totals and caveats. Look for weeks 1 through 7 and 9. A game with zero targets still counts if the player took an offensive snap. A bye has no row.

## 4. Check the edges

Change the cutoff to 1 to see an empty history for a known player. Try 19 for HTTP 400 or replace the ID with unknown for HTTP 404. Run `./mvnw test` inside engine. The controller tests use MockMvc to exercise HTTP handling inside Spring without opening a network port.

## 5. Follow the two presentation paths

In the [development playground](http://localhost:3000/playground), click **Run request**. The client fetches the response and formats JSON. The component controls the selected tab, loading indicator and errors.

For the independent [Python workflow](../pipeline/README.md), run `uv run --locked pytest -q tests/test_build_viewer.py` inside pipeline. The tests build a viewer from small local datasets. Python fills placeholders in [viewer.html](../pipeline/src/nfl_pre_snap/viewer.html) so the generated file can be opened without Spring.
