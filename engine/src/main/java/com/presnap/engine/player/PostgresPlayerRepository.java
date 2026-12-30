package com.presnap.engine.player;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.jdbc.core.SimplePropertyRowMapper;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.presnap.engine.receiving.ReceivingLog.Game;

@Repository
@Profile("!fixture")
class PostgresPlayerRepository implements PlayerRepository {
    private final JdbcClient jdbc;

    PostgresPlayerRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private static final String DIRECTORY = """
            SELECT gsis_id AS player_id, coalesce(display_name, gsis_id) AS player_name,
                   position, latest_team AS team
            FROM nfl.players
            """;

    public List<Player> players() {
        return jdbc.sql(DIRECTORY + """
                ORDER BY last_season DESC NULLS LAST, coalesce(display_name, gsis_id) COLLATE "C"
                """).query(Player.class).list();
    }

    public Optional<Player> profile(String playerId) {
        return jdbc.sql(DIRECTORY + " WHERE gsis_id = :id")
                .param("id", playerId).query(Player.class).optional();
    }

    // Restrict both inputs before joining. A later box score cannot hide an earlier
    // appearance, and a missing snap report cannot erase an older box score.
    public List<Game> gamesBefore(String playerId, int season, int cutoff) {
        return histories(List.of(playerId), season, cutoff).get(playerId);
    }

    public Map<String, List<Game>> histories(List<String> ids, int season, int cutoff) {
        Map<String, List<Game>> histories = new HashMap<>();
        ids.forEach(id -> histories.put(id, new ArrayList<>()));
        if (ids.isEmpty()) return histories;
        var mapper = new SimplePropertyRowMapper<>(Game.class);
        jdbc.sql("""
                WITH stats AS (
                    SELECT * FROM nfl.player_week
                    WHERE player_id IN (:ids) AND season = :season AND season_type = 'REG'
                      AND week >= 1 AND week < :cutoff
                ), snaps AS (
                    SELECT s.*, p.gsis_id AS player_id FROM nfl.snaps s
                    JOIN nfl.players p ON p.pfr_id = s.pfr_player_id
                    WHERE p.gsis_id IN (:ids) AND s.season = :season AND s.game_type = 'REG'
                      AND s.week >= 1 AND s.week < :cutoff
                      AND greatest(s.offense_snaps, s.defense_snaps, s.st_snaps) > 0
                )
                SELECT player_id, coalesce(w.week,s.week) AS week, game_id,
                       coalesce(w.team,s.team) AS team, coalesce(w.opponent_team,s.opponent) AS opponent,
                       coalesce(w.targets,0) AS targets, coalesce(w.receptions,0) AS receptions,
                       coalesce(w.receiving_yards,0) AS receiving_yards,
                       coalesce(w.receiving_tds,0) AS receiving_tds,
                       coalesce(w.receiving_air_yards,0) AS air_yards,
                       coalesce(w.receiving_yards_after_catch,0) AS yards_after_catch,
                       w.target_share, s.offense_snaps::integer, s.offense_pct AS offense_snap_share,
                       coalesce(w.carries,0) AS carries, coalesce(w.rushing_yards,0) AS rushing_yards,
                       coalesce(w.rushing_tds,0) AS rushing_tds, coalesce(w.attempts,0) AS attempts,
                       coalesce(w.completions,0) AS completions, coalesce(w.passing_yards,0) AS passing_yards,
                       coalesce(w.passing_tds,0) AS passing_tds,
                       coalesce(w.passing_interceptions,0) AS interceptions,
                       w.game_id IS NOT NULL AS has_stats,
                       coalesce(w.player_display_name,s.player) AS player_name,
                       coalesce(w.position,s.position) AS position,
                       s.defense_snaps::integer, s.st_snaps::integer AS special_teams_snaps,
                       (coalesce(to_jsonb(w), '{}'::jsonb)
                            - ARRAY['player_id','player_name','player_display_name','position','position_group',
                                    'headshot_url','season','week','season_type','game_id','team','opponent_team',
                                    'source_season']
                            || jsonb_build_object('offense_snaps',s.offense_snaps,'defense_snaps',s.defense_snaps,
                               'st_snaps',s.st_snaps,'offense_pct',s.offense_pct,'defense_pct',s.defense_pct,
                               'st_pct',s.st_pct))::text AS box_score
                FROM stats w FULL JOIN snaps s USING (player_id,game_id)
                ORDER BY week, game_id
                """).param("ids", ids).param("season", season).param("cutoff", cutoff)
                .query((rs, n) -> {
                    var game = mapper.mapRow(rs, n);
                    histories.get(rs.getString("player_id")).add(game);
                    return game;
                }).list();
        return histories;
    }
}
