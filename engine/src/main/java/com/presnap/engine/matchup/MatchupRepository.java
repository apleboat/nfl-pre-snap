package com.presnap.engine.matchup;

import java.util.List;
import java.util.Optional;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@Profile("!fixture")
class MatchupRepository {
    record TeamEntry(String team, int week, String source, boolean released) {}

    private final JdbcClient jdbc;

    MatchupRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    int lastWeek(int season) {
        return jdbc.sql("""
                SELECT coalesce(max(week),0) FROM nfl.schedules
                WHERE season=:season AND game_type='REG' AND week BETWEEN 1 AND 18
                """).param("season", season).query(Integer.class).single();
    }

    boolean weekExists(int season, int week) {
        return jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM nfl.schedules
                               WHERE season = :season AND week = :week AND game_type = 'REG')
                """).param("season", season).param("week", week).query(Boolean.class).single();
    }

    boolean teamPlaysIn(String team, int season) {
        return jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM nfl.schedules
                               WHERE season = :season AND game_type = 'REG'
                                 AND (home_team IN (:codes) OR away_team IN (:codes)))
                """).param("season", season).param("codes", TeamCodes.all(team))
                .query(Boolean.class).single();
    }

    /**
     * The selected week's roster is pregame information and catches midseason trades.
     * Box scores from that week are not, so they stop one week earlier.
     */
    Optional<TeamEntry> teamAsOf(String playerId, int season, int week) {
        return jdbc.sql("""
                SELECT team, week, source, released FROM (
                    SELECT team, week, 'weekly_roster' AS source,
                           coalesce(status IN ('CUT','RET'), false) AS released, 1 AS priority
                    FROM nfl.weekly_rosters
                    WHERE gsis_id = :id AND season = :season AND game_type = 'REG' AND week <= :week
                    UNION ALL
                    SELECT team, week, 'previous_game', false, 2
                    FROM nfl.player_week
                    WHERE player_id = :id AND season = :season AND season_type = 'REG' AND week < :week
                ) entries WHERE team IS NOT NULL
                ORDER BY week DESC, priority LIMIT 1
                """).param("id", playerId).param("season", season).param("week", week)
                .query((row, n) -> new TeamEntry(TeamCodes.current(row.getString("team")),
                        row.getInt("week"), row.getString("source"), row.getBoolean("released")))
                .optional();
    }

    /** Reads only who, when and where. The selected game's score is never fetched. */
    Optional<Matchup.Opponent> opponent(String team, int season, int week) {
        return jdbc.sql("""
                SELECT game_id, gameday,
                       CASE WHEN home_team IN (:codes) THEN away_team ELSE home_team END AS opponent,
                       CASE WHEN location = 'Neutral' THEN 'NEUTRAL'
                            WHEN home_team IN (:codes) THEN 'HOME' ELSE 'AWAY' END AS venue
                FROM nfl.schedules
                WHERE season = :season AND week = :week AND game_type = 'REG'
                  AND (home_team IN (:codes) OR away_team IN (:codes))
                """).param("season", season).param("week", week).param("codes", TeamCodes.all(team))
                .query((row, n) -> new Matchup.Opponent(TeamCodes.current(row.getString("opponent")),
                        row.getString("game_id"), row.getString("gameday"), row.getString("venue")))
                .optional();
    }

    /**
     * Starts from the schedule so a game with no imported result still appears, with nulls.
     * The defense's yards allowed are the yards its opponent gained in the same game.
     */
    List<DefenseLog.Game> defenseGamesBefore(String team, int season, int week) {
        return jdbc.sql("""
                SELECT s.week, s.game_id,
                       CASE WHEN s.home_team IN (:codes) THEN s.away_team ELSE s.home_team END AS opponent,
                       CASE WHEN s.home_team IN (:codes) THEN s.away_score ELSE s.home_score END AS points,
                       t.passing_yards, t.rushing_yards
                FROM nfl.schedules s
                LEFT JOIN nfl.team_week t ON t.game_id = s.game_id AND t.opponent_team IN (:codes)
                WHERE s.season = :season AND s.game_type = 'REG' AND s.week >= 1 AND s.week < :week
                  AND (s.home_team IN (:codes) OR s.away_team IN (:codes))
                ORDER BY s.week, s.game_id
                """).param("season", season).param("week", week).param("codes", TeamCodes.all(team))
                .query((row, n) -> new DefenseLog.Game(row.getInt("week"), row.getString("game_id"),
                        TeamCodes.current(row.getString("opponent")),
                        row.getObject("passing_yards", Integer.class),
                        row.getObject("rushing_yards", Integer.class),
                        row.getObject("points", Integer.class)))
                .list();
    }
}
