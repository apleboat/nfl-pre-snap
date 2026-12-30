package com.presnap.engine.matchup;

import java.util.List;
import java.util.Objects;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.presnap.engine.receiving.ReceivingLog.Game;
import com.presnap.engine.receiving.SnapParticipation;

@Repository
@Profile("!fixture")
public class TeammateRepository {
    private final JdbcClient jdbc;

    TeammateRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public record Evidence(String gameId, int week, boolean finished, String id, String name, String position,
                           String team, Integer offense, Integer defense, Integer special, boolean hasStats) {
        SnapParticipation status() {
            var status = SnapParticipation.from(offense, defense, special, hasStats);
            return !finished && status == SnapParticipation.DID_NOT_PLAY
                    ? SnapParticipation.PARTICIPATION_UNKNOWN : status;
        }

        boolean onTeam(String code) {
            return team != null && code != null && TeamCodes.current(code).equals(TeamCodes.current(team));
        }
    }

    // Weekly roster membership can establish a shared team, but never establishes participation.
    // Match an actual game record first so a former team's roster cannot override a trade.
    public List<Evidence> history(int season, List<Game> games) {
        return evidence(season, games.stream().map(Game::gameId).toList(),
                games.stream().map(Game::team).filter(Objects::nonNull).distinct().toList());
    }

    List<Evidence> evidence(int season, List<String> gameIds, List<String> teams) {
        if (gameIds.isEmpty() || teams.isEmpty()) return List.of();
        var codes = teams.stream().flatMap(t -> TeamCodes.all(t).stream()).distinct().toList();
        return jdbc.sql("""
                WITH games AS (
                    SELECT game_id, week, home_score IS NOT NULL AND away_score IS NOT NULL AS finished
                    FROM nfl.schedules WHERE season=:season AND game_type='REG' AND game_id IN (:ids)
                ), snaps AS (
                    SELECT s.game_id, p.gsis_id AS id, s.team, s.player, s.position, s.offense_snaps::int AS offense,
                           s.defense_snaps::int AS defense, s.st_snaps::int AS special
                    FROM games g JOIN nfl.snaps s USING(game_id,week)
                    JOIN nfl.players p ON p.pfr_id=s.pfr_player_id
                    WHERE s.season=:season AND s.game_type='REG'
                ), stats AS (
                    SELECT w.game_id,w.player_id AS id,w.team,w.player_display_name
                    FROM games g JOIN nfl.player_week w USING(game_id,week)
                    WHERE w.season=:season AND w.season_type='REG'
                ), members AS (
                    SELECT game_id,id FROM snaps UNION SELECT game_id,id FROM stats
                    UNION SELECT g.game_id,r.gsis_id FROM games g JOIN nfl.weekly_rosters r USING(week)
                    WHERE r.season=:season AND r.game_type='REG' AND r.gsis_id IS NOT NULL AND r.team IN (:codes)
                      AND coalesce(r.status,'') NOT IN ('CUT','RET')
                )
                SELECT DISTINCT ON (g.game_id,m.id) g.game_id,g.week,g.finished,m.id,
                       coalesce(w.player_display_name,s.player,r.full_name,p.display_name,m.id) AS name,
                       coalesce(w.position,s.position,r.position,p.position) AS position,
                       coalesce(s.team,w.team,r.team) AS team,s.offense,s.defense,s.special,
                       w.player_id IS NOT NULL AS has_stats
                FROM members m JOIN games g ON m.game_id=g.game_id
                LEFT JOIN snaps s ON s.game_id=m.game_id AND s.id=m.id
                LEFT JOIN nfl.player_week w ON w.game_id=m.game_id AND w.player_id=m.id AND w.week=g.week
                  AND w.season=:season AND w.season_type='REG'
                LEFT JOIN nfl.players p ON p.gsis_id=m.id
                LEFT JOIN nfl.weekly_rosters r ON r.gsis_id=m.id AND r.week=g.week AND r.season=:season
                  AND r.game_type='REG' AND coalesce(r.status,'') NOT IN ('CUT','RET')
                ORDER BY g.game_id,m.id,r.team,r.full_name
                """).param("season", season).param("ids", gameIds).param("codes", codes).query(Evidence.class).list();
    }
}
