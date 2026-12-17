package com.presnap.engine.receiving;

/**
 * One player's receiving line for one game (one row of the sample CSV).
 *
 * A Java record is an immutable data holder: the compiler writes the constructor,
 * getters, equals, hashCode and toString for us. Jackson turns it into JSON
 * using the component names below as the JSON keys.
 */
public record WeeklyReceiving(
        String playerId,
        String playerName,
        String position,
        String team,
        int season,
        int week,
        String gameId,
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
