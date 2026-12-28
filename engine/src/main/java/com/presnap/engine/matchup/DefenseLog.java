package com.presnap.engine.matchup;

import java.util.List;

/** What one defense allowed in regular-season games before the cutoff week. */
public record DefenseLog(
        String team,
        int season,
        int beforeWeek,
        int sampleSize,
        List<Integer> weeks,
        Allowed passingYardsAllowed,
        Allowed rushingYardsAllowed,
        Allowed pointsAllowed,
        List<Game> games,
        List<String> warnings) {

    /** Each metric counts its own games, so a missing box score never becomes a zero. */
    public record Allowed(int sampleSize, Integer total, Double perGame) {
    }

    /** Null means the source has no value for that game. */
    public record Game(int week, String gameId, String opponent, Integer passingYardsAllowed,
                       Integer rushingYardsAllowed, Integer pointsAllowed) {
        boolean hasData() {
            return passingYardsAllowed != null || rushingYardsAllowed != null || pointsAllowed != null;
        }

        boolean isComplete() {
            return passingYardsAllowed != null && rushingYardsAllowed != null && pointsAllowed != null;
        }
    }
}
