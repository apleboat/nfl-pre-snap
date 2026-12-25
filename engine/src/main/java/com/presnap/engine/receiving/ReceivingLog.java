package com.presnap.engine.receiving;

import java.util.List;

/**
 * The response body for GET /api/players/{playerId}/receiving.
 * Player details once at the top, season totals, then one entry per game.
 */
public record ReceivingLog(
        String playerId,
        String playerName,
        String position,
        int season,
        Integer cutoffWeek,
        int sampleSize,
        List<Integer> excludedFutureWeeks,
        List<String> caveats,
        SeasonTotals totals,
        List<Game> games) {

    /** Season totals, added up from the games below. */
    public record SeasonTotals(
            int games,
            int targets,
            int receptions,
            int receivingYards,
            int receivingTds,
            Double yardsPerGame,
            Double healthySnapAvg) {
    }

    /** One game. Player name and position are left out because they sit at the top. */
    public record Game(
            int week,
            String gameId,
            String team,
            String opponent,
            int targets,
            int receptions,
            int receivingYards,
            int receivingTds,
            int airYards,
            int yardsAfterCatch,
            double targetShare,
            int offenseSnaps,
            double offenseSnapShare) {
    }
}
