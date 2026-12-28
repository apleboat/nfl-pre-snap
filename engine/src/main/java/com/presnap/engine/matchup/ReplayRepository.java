package com.presnap.engine.matchup;

import java.util.Optional;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Reads the selected game's result. Only {@link ReplayService} may use this. */
@Repository
@Profile("!fixture")
class ReplayRepository {
    /** Participation is known when box scores and snap counts exist and the player has a snap-count ID. */
    record Result(String gameId, String gameday, String opponent, String venue,
                  Integer teamScore, Integer opponentScore, boolean participationKnown) {
    }

    private final JdbcClient jdbc;

    ReplayRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<Result> result(String playerId, String team, int season, int week) {
        return jdbc.sql("""
                SELECT s.game_id, s.gameday,
                       CASE WHEN home THEN s.away_team ELSE s.home_team END AS opponent,
                       CASE WHEN s.location = 'Neutral' THEN 'NEUTRAL' WHEN home THEN 'HOME' ELSE 'AWAY' END AS venue,
                       CASE WHEN home THEN s.home_score ELSE s.away_score END AS team_score,
                       CASE WHEN home THEN s.away_score ELSE s.home_score END AS opponent_score,
                       EXISTS (SELECT 1 FROM nfl.player_week w
                               WHERE w.season = s.season AND w.week = s.week AND w.game_id = s.game_id)
                       AND EXISTS (SELECT 1 FROM nfl.snaps n WHERE n.game_id = s.game_id)
                       AND EXISTS (SELECT 1 FROM nfl.players p
                                   WHERE p.gsis_id = :id AND p.pfr_id IS NOT NULL) AS participation_known
                FROM nfl.schedules s CROSS JOIN LATERAL (SELECT s.home_team IN (:codes) AS home) side
                WHERE s.season = :season AND s.week = :week AND s.game_type = 'REG'
                  AND (s.home_team IN (:codes) OR s.away_team IN (:codes))
                """).param("id", playerId).param("season", season).param("week", week)
                .param("codes", TeamCodes.all(team))
                .query((row, n) -> new Result(row.getString("game_id"), row.getString("gameday"),
                        TeamCodes.current(row.getString("opponent")), row.getString("venue"),
                        row.getObject("team_score", Integer.class),
                        row.getObject("opponent_score", Integer.class),
                        row.getBoolean("participation_known")))
                .optional();
    }

    record Throws(int recorded, int targets, int completions, int yards, boolean incomplete) {}

    Throws throwsTo(String game, String team, String qb, String receiver) {
        return jdbc.sql("""
                SELECT count(*)::int AS recorded,
                       count(*) FILTER (WHERE receiver_player_id=:receiver)::int AS targets,
                       count(*) FILTER (WHERE receiver_player_id=:receiver AND complete_pass=1)::int AS completions,
                       coalesce(sum(receiving_yards) FILTER (WHERE receiver_player_id=:receiver AND complete_pass=1),0)::int AS yards,
                       coalesce(bool_or(complete_pass IS NULL OR (complete_pass=1 AND receiving_yards IS NULL))
                           FILTER (WHERE receiver_player_id=:receiver),false) AS incomplete
                FROM nfl.plays WHERE game_id=:game AND season_type='REG' AND posteam IN (:codes)
                  AND passer_player_id=:qb AND receiver_player_id IS NOT NULL
                  AND play_type IS DISTINCT FROM 'no_play' AND two_point_attempt IS DISTINCT FROM 1
                """).param("game", game).param("codes", TeamCodes.all(team)).param("qb", qb)
                .param("receiver", receiver).query(Throws.class).single();
    }
}
