package com.presnap.engine.receiving;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.IntStream;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.presnap.engine.ApiException;
import com.presnap.engine.HeavyWork;
import com.presnap.engine.matchup.ByeWeekRepository;
import com.presnap.engine.matchup.TeammateAbsence;
import com.presnap.engine.matchup.TeammateRepository;
import com.presnap.engine.player.PlayerRepository;

@Service
public class ReceivingLogService {
    private final PlayerRepository repository;

    private final Optional<SignalRepository> signalRepository;

    private final Optional<TeammateRepository> teammates;

    private final Optional<ByeWeekRepository> schedule;

    private final HeavyWork heavy;

    public ReceivingLogService(PlayerRepository repository, Optional<SignalRepository> signalRepository,
                               Optional<TeammateRepository> teammates, Optional<ByeWeekRepository> schedule,
                               HeavyWork heavy) {
        this.schedule = schedule;
        this.heavy = heavy;
        this.teammates = teammates;
        this.signalRepository = signalRepository;
        this.repository = repository;
    }

    @Cacheable(cacheNames = "playerStats", sync = true)
    public Optional<ReceivingLog> getLog(String playerId, int season, Integer beforeWeek, String without) {
        return heavy.run(() -> readLog(playerId, season, beforeWeek, without));
    }

    private Optional<ReceivingLog> readLog(String playerId, int season, Integer beforeWeek, String without) {
        int cutoff = beforeWeek == null ? 19 : beforeWeek;
        var games = repository.gamesBefore(playerId, season, cutoff);
        var profile = repository.profile(playerId);
        if (games.isEmpty() && profile.isEmpty()) return Optional.empty();
        if (playerId.equals(without))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a different player as the teammate.");
        if (without != null && repository.profile(without).isEmpty())
            throw new ApiException(HttpStatus.NOT_FOUND, "PLAYER_NOT_FOUND", "Unknown teammate " + without);
        var evidence = teammates.map(t -> t.history(season, games)).orElse(List.of());
        var playing = schedule.map(s -> s.teamsByWeek(season, cutoff)).orElse(Map.of());
        return Optional.of(build(playerId, season, beforeWeek, games, profile, null, evidence, playing, without));
    }

    // Load the two league-wide inputs once. Each board only receives its own prefix.
    private record SeasonData(List<SignalRepository.Row> rows, List<SignalRepository.Pass> passes) {}

    public List<ReceivingLog> seasonLogs(String id, int season, int lastWeek) {
        var profile = repository.profile(id);
        var games = repository.gamesBefore(id, season, lastWeek);
        if (profile.isEmpty() && games.isEmpty()) return List.of();
        var source = signalRepository.orElseThrow();
        var data = lastWeek <= 9 ? null : new SeasonData(source.rows(season, lastWeek),
                source.passes(season, lastWeek, ""));
        var evidence = teammates.orElseThrow().history(season, games);
        var playing = schedule.orElseThrow().teamsByWeek(season, lastWeek);
        return IntStream.rangeClosed(1, lastWeek).mapToObj(week ->
                build(id, season, week, games.stream().filter(g -> g.week() < week).toList(), profile, data, evidence,
                        playing, null))
                .toList();
    }

    private ReceivingLog build(String playerId, int season, Integer beforeWeek, List<ReceivingLog.Game> games,
                               Optional<PlayerRepository.Player> profile, SeasonData data,
                               List<TeammateRepository.Evidence> evidence,
                               Map<Integer, Set<String>> playing, String without) {
        int cutoff = beforeWeek == null ? 19 : beforeWeek;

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
        return new ReceivingLog(playerId, name, position, season, beforeWeek, games.size(),
                IntStream.rangeClosed(cutoff, 18).boxed().toList(),
                ByeWeekRepository.byes(games, playing, cutoff), caveats, totals, games,
                trends, signals(playerId, position, season, cutoff, games, data),
                TeammateAbsence.report(playerId, position, games, evidence, without), trends.season().warnings());
    }

    private SignalBoard.Summary signals(String id, String position, int season, int cutoff,
                                        List<ReceivingLog.Game> games, SeasonData data) {
        if (cutoff >= 9 && games.size() >= 6 && Signal.supported(position) && signalRepository.isPresent()) {
            var source = signalRepository.get();
            String team = games.getLast().team();
            var rows = data == null ? source.rows(season, cutoff)
                    : data.rows().stream().filter(r -> r.week() < cutoff).toList();
            List<SignalRepository.Pass> passes = team == null ? List.of()
                    : data == null ? source.passes(season, cutoff, team)
                    : data.passes().stream().filter(p -> p.week() < cutoff && team.equals(p.team())).toList();
            var board = new SignalBoard(rows, passes, cutoff, team == null ? "" : team);
            if (board.ids().contains(id)) return board.summary(id, SignalBoard.View.INDIVIDUAL, true);
        }
        var result = Signal.evaluate(position, Signal.usage(games), cutoff);
        return new SignalBoard.Summary(result.signals(), result.status(), result.missingMetrics(), false,
                List.of(), List.of(), "No eligible shared sample.", List.of());
    }
}
