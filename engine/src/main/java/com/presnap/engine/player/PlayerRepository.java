package com.presnap.engine.player;

import java.util.List;
import java.util.Optional;

import com.presnap.engine.receiving.ReceivingLog.Game;

public interface PlayerRepository {
    record Player(String playerId, String playerName, String position, String team) {}

    /** Every player, most recent last season first, then by name. */
    List<Player> players();
    Optional<Player> profile(String playerId);
    default java.util.Map<String, List<Game>> histories(List<String> ids, int season, int cutoff) {
        return ids.stream().collect(java.util.stream.Collectors.toMap(id -> id, id -> gamesBefore(id, season, cutoff)));
    }

    List<Game> gamesBefore(String playerId, int season, int cutoff);
}
