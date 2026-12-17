package com.presnap.engine.player;

/**
 * One search result: enough to recognise the player and a ready-made link
 * to their receiving log, so callers never have to build URLs from raw IDs.
 */
public record PlayerSummary(
        String playerId,
        String name,
        String position,
        String team,
        String receivingLogUrl) {
}
