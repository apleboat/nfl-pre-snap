package com.presnap.engine.player;

import java.util.List;

import com.presnap.engine.matchup.TeamPlayerRepository;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/** Season and player lists, kept until the next data refresh. */
@Service
@Profile("!fixture")
class SeasonDirectoryService {
    private final JdbcClient jdbc;
    private final TeamPlayerRepository directory;

    SeasonDirectoryService(JdbcClient jdbc, TeamPlayerRepository directory) {
        this.jdbc = jdbc;
        this.directory = directory;
    }

    @Cacheable(cacheNames = "seasons", sync = true)
    public List<Integer> seasons() {
        return jdbc.sql("""
                SELECT DISTINCT season FROM nfl.player_week
                WHERE season_type = 'REG' AND season IS NOT NULL ORDER BY season DESC
                """).query(Integer.class).list();
    }

    @Cacheable(cacheNames = "seasonPlayer", sync = true)
    public List<PlayerRepository.Player> player(String playerId, int season, Integer week) {
        return directory.player(playerId, season, week);
    }

    @Cacheable(cacheNames = "seasonPlayers", sync = true)
    public List<PlayerRepository.Player> players(int season) {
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
