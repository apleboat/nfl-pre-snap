package com.presnap.engine.receiving;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonRawValue;
import com.fasterxml.jackson.annotation.JsonUnwrapped;

import com.presnap.engine.matchup.TeammateAbsence;

/**
 * The response body for GET /api/v1/players/{playerId}/receiving.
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
        List<Integer> byeWeeks,
        List<String> caveats,
        SeasonTotals totals,
        List<Game> games,
        Trends trends,
        @JsonUnwrapped SignalBoard.Summary signalDetails,
        @JsonUnwrapped TeammateAbsence.Report teammateReport,
        List<String> warnings) {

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

    /** One appearance. Missing snap information and shares stay null. */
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
            Double targetShare,
            Integer offenseSnaps,
            Double offenseSnapShare,
            int carries, int rushingYards, int rushingTds,
            int attempts, int completions, int passingYards, int passingTds, int interceptions,
            boolean hasStats, String playerName, String position,
            Integer defenseSnaps, Integer specialTeamsSnaps,
            // PostgreSQL serializes this weekly row as JSON, including position-specific fields.
            @JsonRawValue String boxScore) {
    }
}
