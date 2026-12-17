package com.presnap.engine.receiving;

import java.util.List;
import java.util.Optional;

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
    public Optional<ReceivingLog> getLog(String playerId, int season) {
        List<WeeklyReceiving> rows = repository.findByPlayerAndSeason(playerId, season);
        if (rows.isEmpty()) {
            return Optional.empty();
        }

        List<ReceivingLog.Game> games = rows.stream()
                .map(r -> new ReceivingLog.Game(
                        r.week(), r.gameId(), r.team(), r.opponent(),
                        r.targets(), r.receptions(), r.receivingYards(), r.receivingTds(),
                        r.airYards(), r.yardsAfterCatch(), r.targetShare(),
                        r.offenseSnaps(), r.offenseSnapShare()))
                .toList();

        int yards = rows.stream().mapToInt(WeeklyReceiving::receivingYards).sum();
        var totals = new ReceivingLog.SeasonTotals(
                rows.size(),
                rows.stream().mapToInt(WeeklyReceiving::targets).sum(),
                rows.stream().mapToInt(WeeklyReceiving::receptions).sum(),
                yards,
                rows.stream().mapToInt(WeeklyReceiving::receivingTds).sum(),
                Math.round(yards * 10.0 / rows.size()) / 10.0); // one decimal place

        // Name and position come from the latest game, in case they ever change mid-season.
        WeeklyReceiving latest = rows.getLast();
        return Optional.of(new ReceivingLog(
                playerId, latest.playerName(), latest.position(), season, totals, games));
    }
}
