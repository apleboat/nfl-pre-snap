package com.presnap.engine.matchup;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import com.presnap.engine.matchup.SimilarMatchupRepository.Appearance;
import com.presnap.engine.receiving.Signal;

/** Role eligibility is decided before examining production in the game against the defense. */
public record SimilarMatchups(String position, String defense, Role selectedRole, Map<String, Double> limits,
                              int playerCount, int gameCount, List<Example> games,
                              Map<String, Summary> summary, List<String> warnings) {
    static final int MIN_GAMES = 3;
    static final int MAX_GAMES = 8;

    public record Average(int count, Double value) {}
    public record Role(List<Integer> weeks, Map<String, Average> metrics) {}
    public record Stat(Number value, Average prior, Double difference) {}
    public record Example(String playerId, String playerName, String team, int week, String gameId,
                          Role role, double distance, Map<String, Stat> stats) {}
    public record Summary(int games, Double gameAverage, Double priorAverage, Double difference) {}
    private record Candidate(Appearance game, List<Appearance> prior, Role role, double distance) {}

    static String normalize(String position) {
        return "HB".equals(position) ? "RB" : position;
    }

    private static Average average(List<Appearance> games, String metric) {
        var values = games.stream().map(g -> g.value(metric)).filter(Objects::nonNull)
                .mapToDouble(Number::doubleValue).summaryStatistics();
        return new Average((int) values.getCount(), values.getCount() == 0 ? null : values.getAverage());
    }

    static Role role(List<Appearance> games, Map<String, Double> limits) {
        var metrics = new LinkedHashMap<String, Average>();
        for (String metric : limits.keySet()) metrics.put(metric, average(games, metric));
        return new Role(games.stream().map(Appearance::week).toList(), metrics);
    }

    // The largest normalized gap sets the distance. A close match on one metric cannot hide a large gap.
    static double distance(Role selected, Role peer, Map<String, Double> limits) {
        double largest = 0;
        for (var limit : limits.entrySet()) {
            var a = selected.metrics().get(limit.getKey());
            var b = peer.metrics().get(limit.getKey());
            if (a.count() < MIN_GAMES || b.count() < MIN_GAMES) return Double.POSITIVE_INFINITY;
            largest = Math.max(largest, Math.abs(a.value() - b.value()) / limit.getValue());
        }
        // Equal shares averaged over different sample sizes can differ by a few binary digits.
        return Math.round(largest * 1e9) / 1e9;
    }

    static SimilarMatchups find(String id, String position, int week, DefenseLog defense, List<Appearance> rows) {
        String pos = normalize(position);
        var limits = Signal.roleLimits(pos);
        var warnings = new ArrayList<String>();
        defense.warnings().forEach(w -> warnings.add(defense.team() + " defense · " + w));
        var histories = rows.stream().filter(g -> g.week() < week && Objects.equals(pos, normalize(g.position())))
                .collect(Collectors.groupingBy(Appearance::id));
        var history = limits.isEmpty() ? List.<Appearance>of() : histories.getOrDefault(id, List.of());
        var selected = role(history, limits);
        var candidates = new ArrayList<Candidate>();
        if (limits.isEmpty()) {
            warnings.add("Role comparisons cover QB, RB, HB, FB, WR and TE only.");
        } else if (history.size() < MIN_GAMES) {
            warnings.add("The selected player needs at least three earlier games at this position.");
        } else if (selected.metrics().values().stream().anyMatch(a -> a.count() < MIN_GAMES)) {
            warnings.add("Insufficient role data. Each workload metric needs three recorded values.");
        } else {
            if (partial(selected)) warnings.add("Some earlier workload values are missing. Check the metric counts.");
            int missing = 0;
            for (var entry : histories.entrySet()) {
                if (entry.getKey().equals(id)) continue;
                for (var game : entry.getValue()) {
                    if (!defense.team().equals(game.opponent())) continue;
                    var prior = entry.getValue().stream().filter(g -> g.week() < game.week()).toList();
                    if (prior.size() < MIN_GAMES) continue;
                    var peer = role(prior, limits);
                    double distance = distance(selected, peer, limits);
                    if (!Double.isFinite(distance)) missing++;
                    if (distance <= 1) candidates.add(new Candidate(game, prior, peer, distance));
                }
            }
            if (missing > 0) warnings.add("Insufficient workload data for " + missing + " potential comparisons.");
        }
        var games = candidates.stream().sorted(Comparator.comparingDouble(Candidate::distance)
                        .thenComparingInt(c -> c.game().week()).thenComparing(c -> c.game().id())
                        .thenComparing(c -> c.game().gameId()))
                .limit(MAX_GAMES).map(c -> example(c, pos)).toList();
        int players = (int) games.stream().map(Example::playerId).distinct().count();
        if (players == 0) warnings.add("No qualifying earlier games against this defense.");
        else if (players < 3) warnings.add("Small sample. Fewer than three comparable players.");
        if (games.stream().anyMatch(g -> partial(g.role()) || g.stats().values().stream()
                .anyMatch(s -> s.value() == null || s.prior().count() < g.role().weeks().size())))
            warnings.add("Some game or baseline values are missing. Only complete pairs enter each summary.");
        return new SimilarMatchups(pos, defense.team(), selected, limits, players, games.size(),
                games, summarize(games), warnings);
    }

    private static boolean partial(Role role) {
        return role.metrics().values().stream().anyMatch(a -> a.count() < role.weeks().size());
    }

    private static Example example(Candidate candidate, String position) {
        var metrics = new ArrayList<>(candidate.role().metrics().keySet());
        if ("QB".equals(position)) {
            metrics.addAll(List.of("completions", "passingYards", "passingTds", "interceptions"));
        } else {
            metrics.addAll(List.of("receptions", "receivingYards", "receivingTds"));
        }
        if (metrics.contains("carries")) metrics.addAll(List.of("rushingYards", "rushingTds"));
        var game = candidate.game();
        var stats = new LinkedHashMap<String, Stat>();
        for (String metric : metrics) {
            var prior = average(candidate.prior(), metric);
            var value = game.value(metric);
            stats.put(metric, new Stat(value, prior, value == null || prior.value() == null
                    ? null : value.doubleValue() - prior.value()));
        }
        return new Example(game.id(), game.name(), game.team(), game.week(), game.gameId(),
                candidate.role(), candidate.distance(), stats);
    }

    private static Map<String, Summary> summarize(List<Example> games) {
        var result = new LinkedHashMap<String, Summary>();
        if (games.isEmpty()) return result;
        for (String metric : games.getFirst().stats().keySet()) {
            var pairs = games.stream().map(g -> g.stats().get(metric)).filter(s -> s.difference() != null).toList();
            if (pairs.isEmpty()) result.put(metric, new Summary(0, null, null, null));
            else {
                double observed = pairs.stream().mapToDouble(s -> s.value().doubleValue()).average().orElseThrow();
                double prior = pairs.stream().mapToDouble(s -> s.prior().value()).average().orElseThrow();
                result.put(metric, new Summary(pairs.size(), observed, prior, observed - prior));
            }
        }
        return result;
    }
}
