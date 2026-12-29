package com.presnap.engine.matchup;

import java.util.List;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** One narrow read for the entire comparison, including snap-only appearances. */
@Repository
@Profile("!fixture")
class SimilarMatchupRepository {
    private final JdbcClient jdbc;

    SimilarMatchupRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record Appearance(String id, String name, String position, String team, int week, String gameId,
                      String home, String away, Integer targets, Double targetShare, Double offenseSnapShare,
                      Integer carries, Integer attempts, Integer receptions, Integer receivingYards,
                      Integer receivingTds, Integer rushingYards, Integer rushingTds, Integer completions,
                      Integer passingYards, Integer passingTds, Integer interceptions) {
        String opponent() {
            if (team == null || home == null || away == null) return null;
            String code = TeamCodes.current(team);
            if (code.equals(TeamCodes.current(home))) return TeamCodes.current(away);
            if (code.equals(TeamCodes.current(away))) return TeamCodes.current(home);
            return null;
        }

        Number value(String metric) {
            return switch (metric) {
                case "targets" -> targets;
                case "targetShare" -> targetShare;
                case "offenseSnapShare" -> offenseSnapShare;
                case "carries" -> carries;
                case "attempts" -> attempts;
                case "receptions" -> receptions;
                case "receivingYards" -> receivingYards;
                case "receivingTds" -> receivingTds;
                case "rushingYards" -> rushingYards;
                case "rushingTds" -> rushingTds;
                case "completions" -> completions;
                case "passingYards" -> passingYards;
                case "passingTds" -> passingTds;
                case "interceptions" -> interceptions;
                default -> throw new IllegalArgumentException(metric);
            };
        }
    }

    List<Appearance> before(int season, int cutoff) {
        return before(season, cutoff, List.of("QB", "RB", "HB", "FB", "WR", "TE"));
    }

    List<Appearance> forPosition(int season, int cutoff, String position) {
        if (position == null || cutoff <= 1) return List.of();
        var positions = "RB".equals(SimilarMatchups.normalize(position)) ? List.of("RB", "HB") : List.of(position);
        return before(season, cutoff, positions);
    }

    private List<Appearance> before(int season, int cutoff, List<String> positions) {
        return jdbc.sql("""
                WITH stats AS (
                    SELECT * FROM nfl.player_week
                    WHERE season=:season AND season_type='REG' AND week>=1 AND week<:cutoff
                ), snaps AS (
                    SELECT s.*, p.gsis_id AS player_id
                    FROM nfl.snaps s JOIN nfl.players p ON p.pfr_id=s.pfr_player_id
                    WHERE s.season=:season AND s.game_type='REG' AND s.week>=1 AND s.week<:cutoff
                      AND greatest(s.offense_snaps,s.defense_snaps,s.st_snaps)>0
                )
                SELECT coalesce(w.player_id,s.player_id) AS id,
                       coalesce(w.player_display_name,s.player,p.display_name,w.player_id,s.player_id) AS name,
                       coalesce(w.position,s.position,p.position) AS position,
                       coalesce(w.team,s.team) AS team, coalesce(w.week,s.week) AS week,
                       coalesce(w.game_id,s.game_id) AS game_id, g.home_team AS home, g.away_team AS away,
                       w.targets,w.target_share,s.offense_pct AS offense_snap_share,w.carries,w.attempts,
                       w.receptions,w.receiving_yards,w.receiving_tds,w.rushing_yards,w.rushing_tds,
                       w.completions,w.passing_yards,w.passing_tds,w.passing_interceptions AS interceptions
                FROM stats w FULL JOIN snaps s USING (player_id,game_id)
                LEFT JOIN nfl.players p ON p.gsis_id=coalesce(w.player_id,s.player_id)
                LEFT JOIN nfl.schedules g ON g.game_id=coalesce(w.game_id,s.game_id)
                  AND g.season=:season AND g.game_type='REG' AND g.week=coalesce(w.week,s.week)
                WHERE coalesce(w.position,s.position,p.position) IN (:positions)
                ORDER BY week, game_id, id
                """).param("season", season).param("cutoff", cutoff).param("positions", positions)
                .query(Appearance.class).list();
    }
}
