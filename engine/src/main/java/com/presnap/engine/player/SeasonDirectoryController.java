package com.presnap.engine.player;

import io.swagger.v3.oas.annotations.Operation;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Directory metadata only. The game cutoff is applied separately by the stats endpoint. */
@RestController
@Profile("!fixture")
class SeasonDirectoryController {
    /** The schedule lists game days in US Eastern time. */
    private static final ZoneId EASTERN = ZoneId.of("America/New_York");

    private final JdbcClient jdbc;
    private final SeasonDirectoryService directory;

    SeasonDirectoryController(JdbcClient jdbc, SeasonDirectoryService directory) {
        this.directory = directory;
        this.jdbc = jdbc;
    }

    @Operation(tags = "Players", summary = "List seasons with regular-season stats")
    @GetMapping("/api/v1/seasons")
    List<Integer> seasons() {
        return directory.seasons();
    }

    /** Both are null between seasons. */
    record CurrentWeek(Integer season, Integer week) {}

    @Operation(tags = "Players", summary = "Find the current or next regular-season week")
    @GetMapping("/api/v1/seasons/current")
    CurrentWeek current() {
        return current(LocalDate.now(EASTERN));
    }

    /**
     * Not cached, because the answer also changes with the date.
     *
     * The week of the next regular-season game, counting games on the day itself. A week lasts through its last game day.
     * No two weeks are more than seven days apart, so a longer wait means the season is over or hasn't started.
     */
    CurrentWeek current(LocalDate today) {
        return jdbc.sql("""
                SELECT season, week FROM nfl.schedules
                WHERE game_type = 'REG' AND gameday BETWEEN :today AND :limit
                ORDER BY gameday, week LIMIT 1
                """).param("today", today.toString()).param("limit", today.plusDays(7).toString())
                .query(CurrentWeek.class).optional().orElse(new CurrentWeek(null, null));
    }

    @Operation(tags = "Players", summary = "List players for a season or look up one player")
    @GetMapping(value = "/api/v1/seasons/{season}/players", params = "playerId")
    List<PlayerRepository.Player> player(@PathVariable int season, @RequestParam String playerId,
                                         @RequestParam(required = false) Integer week) {
        return directory.player(playerId, season, week);
    }

    @Operation(tags = "Players", summary = "List players for a season or look up one player")
    @GetMapping("/api/v1/seasons/{season}/players")
    List<PlayerRepository.Player> players(@PathVariable int season) {
        return directory.players(season);
    }
}
