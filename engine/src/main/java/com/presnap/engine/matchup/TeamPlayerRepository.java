package com.presnap.engine.matchup;

import java.util.List;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.presnap.engine.player.PlayerRepository.Player;

@Repository
@Profile("!fixture")
public class TeamPlayerRepository {
    record TeamPlayer(String playerId, String name, String position, String team, int targets) {}

    private final JdbcClient jdbc;

    TeamPlayerRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Pick one team per player BEFORE filtering by team. Otherwise a traded player
    // would still appear on the old team. Only Week 1 uses the opening roster.
    private static final String DIRECTORY = """
            WITH entries AS (
                SELECT player_id, player_display_name AS name, position, team, week, 3 AS priority, targets
                FROM nfl.player_week
                WHERE season=:season AND season_type='REG' AND week BETWEEN 1 AND :last
                UNION ALL
                SELECT p.gsis_id, s.player, s.position, s.team, s.week, 2, 0
                FROM nfl.snaps s JOIN nfl.players p ON p.pfr_id=s.pfr_player_id
                WHERE s.season=:season AND s.game_type='REG' AND s.week BETWEEN 1 AND :last
                  AND greatest(s.offense_snaps,s.defense_snaps,s.st_snaps)>0
                UNION ALL
                SELECT gsis_id, full_name, position, team, week, 1, 0
                FROM nfl.weekly_rosters
                WHERE season=:season AND game_type='REG' AND week BETWEEN 1 AND greatest(1,:last)
                UNION ALL
                SELECT gsis_id, full_name, position, team, 0, 0, 0
                FROM nfl.rosters
                WHERE season=:season AND coalesce(week,0)<=greatest(1,:last)
                  AND (game_type IS NULL OR game_type='REG')
            ), directory AS (
                SELECT DISTINCT ON (e.player_id) e.player_id, coalesce(e.name,p.display_name) AS name,
                       coalesce(e.position,p.position) AS position, e.team,
                       coalesce(sum(e.targets) OVER (PARTITION BY e.player_id),0)::integer AS targets
                FROM entries e JOIN nfl.players p ON p.gsis_id=e.player_id
                WHERE e.team IS NOT NULL
                ORDER BY e.player_id, e.week DESC, e.priority DESC, e.team
            )
            """;

    private static int lastWeek(Integer week) {
        return week == null ? 18 : week - 1;
    }

    List<TeamPlayer> players(String team, int season, Integer week) {
        return jdbc.sql(DIRECTORY + """
                SELECT player_id, name, position, :team AS team, targets FROM directory
                WHERE team IN (:codes) AND name IS NOT NULL ORDER BY targets DESC, name, player_id
                """).param("season", season).param("last", lastWeek(week)).param("codes", TeamCodes.all(team))
                .param("team", TeamCodes.current(team)).query(TeamPlayer.class).list();
    }

    // Search knows only the latest franchise. Resolve one ID in the same historical window.
    public List<Player> player(String id, int season, Integer week) {
        return jdbc.sql(DIRECTORY + "SELECT * FROM directory WHERE player_id=:id AND name IS NOT NULL")
                .param("id", id).param("season", season).param("last", lastWeek(week))
                .query((row, n) -> new Player(id, row.getString("name"), row.getString("position"),
                        TeamCodes.current(row.getString("team")))).list();
    }
}
