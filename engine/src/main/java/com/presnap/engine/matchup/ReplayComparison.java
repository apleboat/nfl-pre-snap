package com.presnap.engine.matchup;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import com.presnap.engine.receiving.ReceivingLog.Game;

/** Missing values remain unknown. The three-game window never reaches back for a replacement. */
public record ReplayComparison(Double value, Baseline season, Baseline last3) {
    public record Baseline(int sampleSize, Double average, Double difference, String description) {}

    private static final JsonMapper JSON = JsonMapper.builder().build();

    static ReplayComparison compare(Double value, List<Double> prior) {
        return new ReplayComparison(value, baseline(value, prior, false),
                baseline(value, prior.subList(Math.max(0, prior.size() - 3), prior.size()), true));
    }

    private static Baseline baseline(Double value, List<Double> prior, boolean recent) {
        var known = prior.stream().filter(Objects::nonNull).toList();
        int count = known.size();
        if (prior.isEmpty()) return new Baseline(0, null, null, "No earlier games.");
        if (recent && prior.size() < 3) return new Baseline(count, null, null, "Fewer than three earlier games.");
        if (count == 0 || recent && count < 3)
            return new Baseline(count, null, null, "Missing earlier data.");
        double mean = known.stream().mapToDouble(Double::doubleValue).average().orElseThrow();
        if (value == null) return new Baseline(count, rounded(mean), null, "Game value unavailable.");
        double difference = rounded(value - mean);
        return new Baseline(count, rounded(mean), difference,
                difference > 0 ? "above" : difference < 0 ? "below" : "the same");
    }

    private static double rounded(double n) {
        return Math.round(n * 10000) / 10000.0;
    }

    // The legacy Game integer fields default to zero. Read the original nullable numbers instead.
    static JsonNode box(Game game) {
        return game == null || game.boxScore() == null ? null : JSON.readTree(game.boxScore());
    }

    static Double value(JsonNode box, String metric) {
        if (metric.equals("completionPct")) {
            var attempts = value(box, "attempts");
            var completions = value(box, "completions");
            return attempts == null || attempts == 0 || completions == null ? null : completions / attempts;
        }
        String field = switch (metric) {
            case "offenseSnapShare" -> "offense_pct";
            case "interceptions" -> "passing_interceptions";
            case "ptInside20" -> "pt_inside_20";
            default -> metric.replaceAll("([A-Z])", "_$1").toLowerCase(java.util.Locale.ROOT);
        };
        var node = box == null ? null : box.get(field);
        return node == null || !node.isNumber() ? null : node.doubleValue();
    }

    static Map<String, ReplayComparison> player(String position, List<Game> games, Game game) {
        var metrics = new ArrayList<String>();
        switch (Objects.toString(position, "")) {
            case "QB" -> metrics.addAll(List.of("attempts", "completions", "passingYards", "passingTds",
                    "interceptions", "completionPct", "sacksSuffered"));
            case "WR", "TE", "RB", "FB", "HB", "TB" -> metrics.addAll(List.of("targets", "targetShare",
                    "receptions", "receivingYards", "receivingTds", "receivingAirYards", "receivingYardsAfterCatch"));
        }
        if (!metrics.isEmpty()) {
            metrics.addAll(List.of("carries", "rushingYards", "rushingTds", "rushingFirstDowns"));
        } else {
            switch (Objects.toString(position, "")) {
                case "K", "PK" -> metrics.addAll(List.of("fgMade", "fgAtt", "fgLong", "patMade", "patAtt", "fgMissed", "fgBlocked", "fgPct"));
                case "P" -> metrics.addAll(List.of("ptYards", "ptAtt", "ptLong", "ptNetYards", "ptInside20", "ptTouchback", "ptBlocked"));
                case "KR", "PR", "RS" -> metrics.addAll(List.of("puntReturnYards", "puntReturns", "kickoffReturnYards", "kickoffReturns", "specialTeamsTds"));
                case "C", "G", "T", "OL", "OG", "OT", "LG", "RG", "LT", "RT", "LS", "OC", "OLI", "H", "" ->
                        metrics.addAll(List.of("offenseSnaps", "defenseSnaps", "stSnaps", "penalties", "penaltyYards"));
                default -> metrics.addAll(List.of("defTacklesSolo", "defTackleAssists", "defSacks", "defInterceptions",
                        "defQbHits", "defTacklesForLoss", "defPassDefended", "defFumblesForced", "defensePct"));
            }
        }
        metrics.add("offenseSnapShare");
        var earlier = games.stream().map(ReplayComparison::box).toList();
        var selected = box(game);
        var comparisons = new LinkedHashMap<String, ReplayComparison>();
        for (String metric : metrics) {
            comparisons.put(metric, compare(value(selected, metric),
                    earlier.stream().map(b -> value(b, metric)).toList()));
        }
        return comparisons;
    }

    static Map<String, ReplayComparison> defense(List<DefenseLog.Game> games, int week) {
        var comparisons = new LinkedHashMap<String, ReplayComparison>();
        Map<String, Function<DefenseLog.Game, Integer>> metrics = new LinkedHashMap<>();
        metrics.put("passingYardsAllowed", DefenseLog.Game::passingYardsAllowed);
        metrics.put("rushingYardsAllowed", DefenseLog.Game::rushingYardsAllowed);
        metrics.put("pointsAllowed", DefenseLog.Game::pointsAllowed);
        var earlier = games.stream().filter(g -> g.week() < week && g.hasData()).toList();
        var selected = games.stream().filter(g -> g.week() == week).findFirst().orElse(null);
        metrics.forEach((name, metric) -> {
            Function<DefenseLog.Game, Double> number = g ->
                    g == null || metric.apply(g) == null ? null : metric.apply(g).doubleValue();
            comparisons.put(name, compare(number.apply(selected), earlier.stream().map(number).toList()));
        });
        return comparisons;
    }
}
