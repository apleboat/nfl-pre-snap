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

import com.presnap.engine.matchup.TeamPlayerRepository;

/** Directory metadata only. The game cutoff is applied separately by the stats endpoint. */
@RestController
@Profile("!fixture")
class SeasonDirectoryController {
    /** The schedule lists game days in US Eastern time. */
    private static final ZoneId EASTERN = ZoneId.of("America/New_York");

    private final JdbcClient jdbc;
    private final TeamPlayerRepository directory;

    SeasonDirectoryController(JdbcClient jdbc, TeamPlayerRepository directory) {
        this.directory = directory;
        this.jdbc = jdbc;
    }

    @Operation(tags = "Players", summary = "List seasons with regular-season stats")
    @GetMapping("/api/v1/seasons")
    List<Integer> seasons() {
        return jdbc.sql("""
                SELECT DISTINCT season FROM nfl.player_week
                WHERE season_type = 'REG' AND season IS NOT NULL ORDER BY season DESC
                """).query(Integer.class).list();
    }

    /** Both are null between seasons. */
    record CurrentWeek(Integer season, Integer week) {}

    @Operation(tags = "Players", summary = "Find the current or next regular-season week")
    @GetMapping("/api/v1/seasons/current")
    CurrentWeek current() {
        return current(LocalDate.now(EASTERN));
    }

    /**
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
        // Prefer the last game label over a roster entry after a midseason trade.
        return jdbc.sql("""
                WITH entries AS (
                    SELECT player_id, player_display_name AS name, position, team, week, 2 AS priority
                    FROM nfl.player_week WHERE season = :season AND season_type = 'REG'
                    UNION ALL
                    SELECT p.gsis_id, s.player, s.position, s.team, s.week, 1
                    FROM nfl.snaps s JOIN nfl.players p ON p.pfr_id = s.pfr_player_id
                    WHERE s.season = :season AND s.game_type = 'REG'
                    UNION ALL
                    SELECT gsis_id, full_name, position, team, 0, 0
                    FROM nfl.rosters WHERE season = :season
                )
                SELECT DISTINCT ON (e.player_id) e.player_id, coalesce(e.name,p.display_name) AS player_name,
                       coalesce(e.position,p.position) AS position, e.team
                FROM entries e JOIN nfl.players p ON p.gsis_id = e.player_id
                WHERE coalesce(e.name,p.display_name) IS NOT NULL
                ORDER BY e.player_id, e.week DESC NULLS LAST, e.priority DESC, e.team
                """).param("season", season).query(PlayerRepository.Player.class).list();
    }
}
