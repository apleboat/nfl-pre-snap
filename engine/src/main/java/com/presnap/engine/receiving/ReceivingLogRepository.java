package com.presnap.engine.receiving;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.stereotype.Repository;

/** Indexes games by player, including games with offensive snaps but zero targets. */
@Repository
public class ReceivingLogRepository {

    /** All rows, grouped by player id, each list sorted by season then week. */
    private final Map<String, List<WeeklyReceiving>> rowsByPlayer;

    public ReceivingLogRepository() {
        this.rowsByPlayer = ReceivingSampleReader.load().stream()
                .sorted(Comparator.comparingInt(WeeklyReceiving::season)
                        .thenComparingInt(WeeklyReceiving::week))
                .collect(Collectors.groupingBy(WeeklyReceiving::playerId, Collectors.toUnmodifiableList()));
    }

    /** Every game for one player and season, in week order. Empty if none. */
    public List<WeeklyReceiving> findByPlayerAndSeason(String playerId, int season) {
        return rowsByPlayer.getOrDefault(playerId, List.of()).stream()
                .filter(row -> row.season() == season)
                .toList();
    }

    /**
     * The most recent row for every player in the data, one per player.
     * Used by player search to get each player's name, position and current team.
     */
    public List<WeeklyReceiving> findLatestRowPerPlayer() {
        return rowsByPlayer.values().stream()
                .map(List::getLast)
                .toList();
    }
}
