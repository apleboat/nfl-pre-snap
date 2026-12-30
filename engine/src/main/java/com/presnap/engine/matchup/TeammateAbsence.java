package com.presnap.engine.matchup;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import com.fasterxml.jackson.annotation.JsonInclude;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.presnap.engine.matchup.TeammateRepository.Evidence;
import com.presnap.engine.receiving.ReceivingLog.Game;
import com.presnap.engine.receiving.Signal;
import com.presnap.engine.receiving.SnapParticipation;

/** The same player's appearances, split only by documented participation on the same team. */
public record TeammateAbsence(Teammate teammate, Group played, Group didNotPlay, List<Integer> unknownWeeks,
                              Map<String, Double> difference, List<String> warnings) {
    public record Teammate(String playerId, String playerName, String position) {}
    public record Group(int gameCount, List<Integer> weeks, Map<String, Double> averages, Map<String, Integer> counts) {}
    public record Suggestion(Teammate teammate, String metric, double change, double strength,
                             List<Integer> missedWeeks) {}
    public record Report(@JsonInclude(JsonInclude.Include.NON_NULL) TeammateAbsence teammateAbsence,
                         List<Suggestion> suggestedTeammates, List<Teammate> teammateOptions) {}
    public record Outcome(Teammate teammate, SnapParticipation status) {}

    public static Report report(String playerId, String position, List<Game> games, List<Evidence> rows, String without) {
        var appearances = games.stream().collect(Collectors.toMap(Game::gameId, g -> g));
        var peers = rows.stream().filter(r -> !playerId.equals(r.id()) && appearances.containsKey(r.gameId()))
                .filter(r -> r.onTeam(appearances.get(r.gameId()).team()))
                .sorted(Comparator.comparingInt(Evidence::week).thenComparing(Evidence::gameId))
                .collect(Collectors.groupingBy(Evidence::id));
        var options = peers.values().stream().map(group -> group.getLast())
                .map(r -> new Teammate(r.id(), r.name(), r.position()))
                .sorted(Comparator.comparing(Teammate::playerName).thenComparing(Teammate::playerId)).toList();
        var limits = Signal.roleLimits(position);
        var metrics = new LinkedHashSet<>(limits.keySet());
        if ("QB".equals(position)) metrics.addAll(List.of("passingYards", "rushingYards"));
        else if (!limits.isEmpty()) {
            metrics.add("receivingYards");
            if (limits.containsKey("carries")) metrics.add("rushingYards");
        } else metrics.add("offenseSnapShare");
        // Anyone else's yards count too once they have some, such as a receiver who runs the ball.
        if (games.stream().anyMatch(g -> g.carries() > 0 || g.rushingYards() != 0)) metrics.add("rushingYards");
        if (games.stream().anyMatch(g -> g.targets() > 0 || g.receivingYards() != 0)) metrics.add("receivingYards");
        if (games.stream().anyMatch(g -> g.attempts() > 0 || g.passingYards() != 0)) metrics.add("passingYards");

        if (without != null) {
            var peer = options.stream().filter(t -> t.playerId().equals(without)).findFirst()
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "No shared team in the player's earlier appearances for teammate " + without));
            return new Report(compare(peer, peers.get(without), appearances, metrics), List.of(), options);
        }

        var suggestions = new ArrayList<Suggestion>();
        for (var peer : options) {
            var shared = peers.get(peer.playerId());
            if (shared.stream().noneMatch(r -> r.status() == SnapParticipation.DID_NOT_PLAY)) continue;
            var played = shared.stream().filter(r -> r.status() == SnapParticipation.PLAYED).toList();
            int regular = (int) played.stream().filter(r -> SnapParticipation.regularGame(r.offense())).count();
            if (!SnapParticipation.regular(regular, played.size())) continue;
            var comparison = compare(peer, shared, appearances, metrics);
            Suggestion best = null;
            for (var limit : limits.entrySet()) {
                Double change = comparison.difference().get(limit.getKey());
                if (change == null) continue;
                double strength = Math.abs(change) / limit.getValue();
                if (best == null || strength > best.strength())
                    best = new Suggestion(peer, limit.getKey(), change, strength, comparison.didNotPlay().weeks());
            }
            if (best != null) suggestions.add(best);
        }
        return new Report(null, suggestions.stream().sorted(Comparator.comparingDouble(Suggestion::strength)
                .reversed().thenComparing(s -> s.teammate().playerId())).limit(5).toList(), options);
    }

    private static TeammateAbsence compare(Teammate teammate, List<Evidence> shared,
                                            Map<String, Game> games, Collection<String> metrics) {
        var with = new ArrayList<Game>();
        var without = new ArrayList<Game>();
        var unknown = new ArrayList<Integer>();
        for (var row : shared) {
            switch (row.status()) {
                case PLAYED -> with.add(games.get(row.gameId()));
                case DID_NOT_PLAY -> without.add(games.get(row.gameId()));
                case PARTICIPATION_UNKNOWN -> unknown.add(row.week());
            }
        }
        var warnings = new ArrayList<String>();
        var played = group(with, metrics, "Teammate played", warnings);
        var missed = group(without, metrics, "Teammate didn't play", warnings);
        if (!unknown.isEmpty()) warnings.add("Unconfirmed participation excluded in weeks " + unknown + ".");
        var difference = new LinkedHashMap<String, Double>();
        for (String metric : metrics) {
            Double a = played.averages().get(metric);
            Double b = missed.averages().get(metric);
            difference.put(metric, a == null || b == null ? null : b - a);
        }
        return new TeammateAbsence(teammate, played, missed, unknown, difference, warnings);
    }

    private static Group group(List<Game> games, Collection<String> metrics, String label, List<String> warnings) {
        var averages = new LinkedHashMap<String, Double>();
        var counts = new LinkedHashMap<String, Integer>();
        var boxes = games.stream().map(ReplayComparison::box).toList();
        for (String metric : metrics) {
            var values = boxes.stream().map(b -> ReplayComparison.value(b, metric))
                    .filter(Objects::nonNull).mapToDouble(Double::doubleValue).summaryStatistics();
            counts.put(metric, (int) values.getCount());
            averages.put(metric, values.getCount() == 0 ? null : values.getAverage());
        }
        if (games.isEmpty()) warnings.add(label + " — no confirmed games.");
        else if (games.size() < 3) warnings.add(label + " — small sample (fewer than 3 games).");
        if (counts.values().stream().anyMatch(n -> n < games.size()))
            warnings.add(label + " — missing stats. Each average uses only its recorded values.");
        return new Group(games.size(), games.stream().map(Game::week).toList(), averages, counts);
    }
}
