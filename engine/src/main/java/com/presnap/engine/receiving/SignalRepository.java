package com.presnap.engine.receiving;

import java.util.List;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Two bounded reads per window. Never fetch the full box-score JSON for a league scan. */
@Repository
@Profile("!fixture")
class SignalRepository {
    private final JdbcClient jdbc;

    SignalRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record Row(String id, String name, String position, String team, String game, int week,
               boolean hasStats, Integer defense, Integer special, Integer snaps, Integer targets, Double targetShare,
               Double snapShare, Integer carries, Integer attempts) {
        boolean played() {
            return hasStats || SnapParticipation.from(snaps, defense, special, hasStats) == SnapParticipation.PLAYED;
        }

        boolean absent() {
            return SnapParticipation.from(snaps, defense, special, hasStats) == SnapParticipation.DID_NOT_PLAY;
        }

        Signal.Usage usage() {
            return new Signal.Usage(week, targets, targetShare, snapShare, carries, attempts);
        }
    }

    List<Row> rows(int season, int cutoff) {
        return jdbc.sql("""
                WITH stats AS (
                    SELECT * FROM nfl.player_week
                    WHERE season=:season AND season_type='REG' AND week>=1 AND week<:cutoff
                ), snaps AS (
                    SELECT s.*, p.gsis_id AS player_id FROM nfl.snaps s
                    JOIN nfl.players p ON p.pfr_id=s.pfr_player_id
                    WHERE s.season=:season AND game_type='REG' AND week>=1 AND week<:cutoff
                )
                SELECT player_id AS id, coalesce(w.player_display_name,s.player,p.display_name,player_id) AS name,
                       coalesce(w.position,s.position,p.position) AS position, coalesce(w.team,s.team) AS team,
                       game_id AS game, coalesce(w.week,s.week) AS week,
                       w.player_id IS NOT NULL AS has_stats,
                       s.defense_snaps::int AS defense, s.st_snaps::int AS special,
                       s.offense_snaps::int AS snaps,
                       CASE WHEN w.player_id IS NULL THEN 0 ELSE w.targets END AS targets,
                       CASE WHEN w.player_id IS NULL THEN 0 ELSE w.target_share END AS target_share,
                       s.offense_pct AS snap_share,
                       CASE WHEN w.player_id IS NULL THEN 0 ELSE w.carries END AS carries,
                       CASE WHEN w.player_id IS NULL THEN 0 ELSE w.attempts END AS attempts
                FROM stats w FULL JOIN snaps s USING(player_id,game_id)
                LEFT JOIN nfl.players p ON p.gsis_id=coalesce(w.player_id,s.player_id)
                ORDER BY week, game, id
                """).param("season", season).param("cutoff", cutoff).query(Row.class).list();
    }

    record Pass(int week, String team, String game, String qb, String receiver, int targets, int catches, int yards,
                boolean incomplete) {}

    List<Pass> passes(int season, int cutoff, String team) {
        return jdbc.sql("""
                SELECT week::int, posteam AS team, game_id AS game, passer_player_id AS qb, receiver_player_id AS receiver,
                       count(*)::int AS targets, count(*) FILTER (WHERE complete_pass=1)::int AS catches,
                       coalesce(sum(receiving_yards) FILTER (WHERE complete_pass=1),0)::int AS yards,
                       bool_or(complete_pass IS NULL OR (complete_pass=1 AND receiving_yards IS NULL)) AS incomplete
                FROM nfl.plays
                WHERE season=:season AND season_type='REG' AND week>=1 AND week<:cutoff
                  AND passer_player_id IS NOT NULL AND receiver_player_id IS NOT NULL
                  AND play_type IS DISTINCT FROM 'no_play' AND two_point_attempt IS DISTINCT FROM 1
                  AND (:team='' OR posteam=:team)
                GROUP BY week,posteam,game_id,passer_player_id,receiver_player_id
                """).param("season", season).param("cutoff", cutoff).param("team", team)
                .query(Pass.class).list();
    }
}
