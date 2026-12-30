package com.presnap.engine.matchup;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Stream;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.presnap.engine.receiving.ReceivingLog.Game;

/** Tells a bye from a game the player missed. The schedule is public before the season, so this reveals no results. */
@Repository
@Profile("!fixture")
public class ByeWeekRepository {
    private final JdbcClient jdbc;

    ByeWeekRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private record Row(int week, String team) {}

    /** The teams with a regular-season game in each week before the cutoff. */
    public Map<Integer, Set<String>> teamsByWeek(int season, int cutoff) {
        var weeks = new TreeMap<Integer, Set<String>>();
        jdbc.sql("""
                SELECT s.week, t.team FROM nfl.schedules s CROSS JOIN LATERAL (VALUES (s.home_team), (s.away_team)) t(team)
                WHERE s.season = :season AND s.game_type = 'REG' AND s.week >= 1 AND s.week < :cutoff AND t.team IS NOT NULL
                """).param("season", season).param("cutoff", cutoff).query(Row.class).list()
                .forEach(r -> weeks.computeIfAbsent(r.week(), w -> new HashSet<>()).add(TeamCodes.current(r.team())));
        return weeks;
    }

    /**
     * Weeks before the cutoff without an appearance because the team was off. Games are in week order.
     * Around a trade the team is unclear, so both the old and the new one must be off.
     */
    public static List<Integer> byes(List<Game> games, Map<Integer, Set<String>> teamsByWeek, int cutoff) {
        return teamsByWeek.entrySet().stream().filter(entry -> {
            int week = entry.getKey();
            if (week >= cutoff || games.stream().anyMatch(g -> g.week() == week)) return false;
            var before = games.stream().filter(g -> g.week() < week).reduce((a, b) -> b);
            var after = games.stream().filter(g -> g.week() > week).findFirst();
            var teams = Stream.concat(before.stream(), after.stream()).map(Game::team).toList();
            return !teams.isEmpty() && teams.stream()
                    .allMatch(team -> team != null && !entry.getValue().contains(TeamCodes.current(team)));
        }).map(Map.Entry::getKey).sorted().toList();
    }
}
