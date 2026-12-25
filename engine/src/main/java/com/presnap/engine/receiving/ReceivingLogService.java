package com.presnap.engine.receiving;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;

import org.springframework.stereotype.Service;

/**
 * Business logic: turns raw weekly rows into a receiving log with season totals.
 * It knows nothing about HTTP (that is the controller's job) or about where
 * the rows come from (that is the repository's job).
 */
@Service
public class ReceivingLogService {

    private final ReceivingLogRepository repository;

    // Spring sees this constructor and passes in the ReceivingLogRepository bean
    // ("constructor injection"). No @Autowired is needed with a single constructor.
    public ReceivingLogService(ReceivingLogRepository repository) {
        this.repository = repository;
    }

    /** The player's log for a season, or empty if the sample has no games for them. */
    public Optional<ReceivingLog> getLog(String playerId, int season, Integer beforeWeek) {
        List<WeeklyReceiving> seasonRows = repository.findByPlayerAndSeason(playerId, season);
        if (seasonRows.isEmpty()) {
            return Optional.empty();
        }

        // Filter once so the cards, caveats and game log all use the same sample.
        int cutoff = beforeWeek == null ? 19 : beforeWeek;
        var rows = seasonRows.stream().filter(row -> row.week() < cutoff).toList();
        var excludedWeeks = IntStream.rangeClosed(cutoff, 18).boxed().toList();

        List<ReceivingLog.Game> games = rows.stream()
                .map(r -> new ReceivingLog.Game(
                        r.week(), r.gameId(), r.team(), r.opponent(),
                        r.targets(), r.receptions(), r.receivingYards(), r.receivingTds(),
                        r.airYards(), r.yardsAfterCatch(), r.targetShare(),
                        r.offenseSnaps(), r.offenseSnapShare()))
                .toList();

        int yards = rows.stream().mapToInt(WeeklyReceiving::receivingYards).sum();
        var caveats = new ArrayList<String>();
        if (games.size() < 4) {
            caveats.add("Small sample: fewer than 4 games.");
        }
        int healthyGames = 0;
        int healthyYards = 0;
        for (var game : games) {
            if (game.offenseSnapShare() < 0.5) {
                caveats.add("Week " + game.week() + ": " + Math.round(game.offenseSnapShare() * 100)
                        + "% of offensive snaps. Excluded from the 50%+ average only.");
            } else {
                healthyGames++;
                healthyYards += game.receivingYards();
            }
        }

        var totals = new ReceivingLog.SeasonTotals(
                rows.size(),
                rows.stream().mapToInt(WeeklyReceiving::targets).sum(),
                rows.stream().mapToInt(WeeklyReceiving::receptions).sum(),
                yards,
                rows.stream().mapToInt(WeeklyReceiving::receivingTds).sum(),
                average(yards, games.size()),
                average(healthyYards, healthyGames));

        // Before the first game, use the first season row for identity only.
        WeeklyReceiving identity = rows.isEmpty() ? seasonRows.getFirst() : rows.getLast();
        return Optional.of(new ReceivingLog(
                playerId, identity.playerName(), identity.position(), season,
                beforeWeek, games.size(), excludedWeeks, caveats, totals, games));
    }

    private static Double average(int yards, int games) {
        return games == 0 ? null : Math.round(yards * 10.0 / games) / 10.0;
    }
}
