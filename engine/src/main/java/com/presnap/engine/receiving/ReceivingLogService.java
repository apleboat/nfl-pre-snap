package com.presnap.engine.receiving;

import java.util.ArrayList;
import java.util.Optional;
import java.util.List;
import java.util.stream.IntStream;

import org.springframework.stereotype.Service;

import com.presnap.engine.player.PlayerRepository;

@Service
public class ReceivingLogService {
    private final PlayerRepository repository;

    private final Optional<SignalRepository> signalRepository;

    public ReceivingLogService(PlayerRepository repository, Optional<SignalRepository> signalRepository) {
        this.signalRepository = signalRepository;
        this.repository = repository;
    }

    public Optional<ReceivingLog> getLog(String playerId, int season, Integer beforeWeek) {
        int cutoff = beforeWeek == null ? 19 : beforeWeek;
        var games = repository.gamesBefore(playerId, season, cutoff);
        var profile = repository.profile(playerId);
        if (games.isEmpty() && profile.isEmpty()) return Optional.empty();

        // Never consult a later game for identity, even before the first appearance.
        var latest = games.isEmpty() ? null : games.getLast();
        String name = latest != null && latest.playerName() != null ? latest.playerName()
                : profile.map(PlayerRepository.Player::playerName).orElse(playerId);
        String position = latest != null && latest.position() != null ? latest.position()
                : profile.map(PlayerRepository.Player::position).orElse(null);

        var trends = Trends.from(games);
        var receiving = trends.season().receiving();
        var caveats = new ArrayList<>(trends.season().warnings());
        int healthyGames = 0;
        int healthyYards = 0;
        for (var game : games) {
            if (game.offenseSnapShare() == null) continue;
            if (game.offenseSnapShare() < 0.5) {
                caveats.add("Week " + game.week() + ": " + Math.round(game.offenseSnapShare() * 100)
                        + "% of offensive snaps. Excluded from the 50%+ average only.");
            } else {
                healthyGames++;
                healthyYards += game.receivingYards();
            }
        }
        var totals = new ReceivingLog.SeasonTotals(games.size(), receiving.targets(),
                receiving.receptions(), receiving.yards(), receiving.touchdowns(),
                receiving.yardsPerGame(), Trends.average(healthyYards, healthyGames));
        return Optional.of(new ReceivingLog(playerId, name, position, season, beforeWeek, games.size(),
                IntStream.rangeClosed(cutoff, 18).boxed().toList(), caveats, totals, games,
                trends, signals(playerId, position, season, cutoff, games), trends.season().warnings()));
    }

    private SignalBoard.Summary signals(String id, String position, int season, int cutoff,
                                        List<ReceivingLog.Game> games) {
        if (cutoff >= 9 && games.size() >= 6 && Signal.supported(position) && signalRepository.isPresent()) {
            var source = signalRepository.get();
            String team = games.getLast().team();
            var board = new SignalBoard(source.rows(season, cutoff),
                    team == null ? List.of() : source.passes(season, cutoff, team),
                    cutoff, team == null ? "" : team);
            if (board.ids().contains(id)) return board.summary(id, SignalBoard.View.INDIVIDUAL, true);
        }
        var result = Signal.evaluate(position, Signal.usage(games), cutoff);
        return new SignalBoard.Summary(result.signals(), result.status(), result.missingMetrics(), false,
                List.of(), List.of(), "No eligible shared sample.", List.of());
    }
}
