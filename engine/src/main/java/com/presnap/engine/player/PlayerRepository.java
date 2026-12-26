package com.presnap.engine.player;

import java.util.List;
import java.util.Optional;

import com.presnap.engine.receiving.ReceivingLog.Game;

public interface PlayerRepository {
    record Player(String playerId, String playerName, String position, String team) {}

    List<Player> players();
    Optional<Player> profile(String playerId);
    List<Game> gamesBefore(String playerId, int season, int cutoff);
}
