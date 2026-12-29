package com.presnap.engine.receiving;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.presnap.engine.receiving.ReceivingLog.Game;

/**
 * A notable change in a player's role: the last three games against the earlier games of the season.
 * Metric names match the game fields. Shares are fractions from 0 to 1.
 */
public record Signal(String metric, String direction, double recentAverage, double earlierAverage,
                     double change, double minimumChange, List<Integer> recentWeeks,
                     List<Integer> earlierWeeks, String explanation, List<Double> recentValues,
                     int firstObservedWeek, List<Integer> sensitiveWeeks, double strength) {

    static final int RECENT_GAMES = 3;
    static final int MIN_EARLIER_GAMES = 3;

    record Usage(int week, Integer targets, Double targetShare, Double offenseSnapShare,
                 Integer carries, Integer attempts) {}

    record Result(List<Signal> signals, String status, List<String> missingMetrics) {}

    /** A null value means the source has no number for that game, which differs from zero. */
    private record Rule(String metric, String label, boolean share, double minimumChange,
                        Function<Usage, Number> value) {
    }

    private static final Rule TARGETS = new Rule("targets", "Targets", false, 3, Usage::targets);
    private static final Rule TARGET_SHARE = new Rule("targetShare", "Target share", true, 0.07,
            Usage::targetShare);
    private static final Rule SNAP_SHARE = new Rule("offenseSnapShare", "Offensive snap share", true, 0.20,
            Usage::offenseSnapShare);
    private static final Rule CARRIES = new Rule("carries", "Carries", false, 5, Usage::carries);
    private static final Rule QB_CARRIES = new Rule("carries", "Carries", false, 3, Usage::carries);
    private static final Rule ATTEMPTS = new Rule("attempts", "Passing attempts", false, 8, Usage::attempts);

    private static List<Rule> rules(String position) {
        return switch (position == null ? "" : position) {
            case "QB" -> List.of(ATTEMPTS, QB_CARRIES, SNAP_SHARE);
            case "RB", "FB", "HB" -> List.of(CARRIES, TARGETS, TARGET_SHARE, SNAP_SHARE);
            case "WR", "TE" -> List.of(TARGETS, TARGET_SHARE, SNAP_SHARE);
            default -> List.of();
        };
    }

    /** Similar roles use the same units as a notable change in usage. */
    public static Map<String, Double> roleLimits(String position) {
        var limits = new LinkedHashMap<String, Double>();
        for (var rule : rules(position)) limits.put(rule.metric(), rule.minimumChange());
        return limits;
    }

    static boolean supported(String position) {
        return !rules(position).isEmpty();
    }

    /** Expects the same chronologically ordered, pre-cutoff games as the trends. */
    static List<Signal> from(String position, List<Game> games) {
        return evaluate(position, usage(games), 19).signals();
    }

    static List<Usage> usage(List<Game> games) {
        return games.stream().map(g -> new Usage(g.week(), g.targets(),
                g.hasStats() ? g.targetShare() : Double.valueOf(0), g.offenseSnapShare(),
                g.carries(), g.attempts())).toList();
    }

    static Result evaluate(String position, List<Usage> games, int cutoff) {
        var signals = new ArrayList<Signal>();
        var missing = new ArrayList<String>();
        if (cutoff < 9) return new Result(signals, "Signals start at Week 9.", missing);
        if (rules(position).isEmpty()) return new Result(signals, "Unsupported position.", missing);
        if (games.size() < RECENT_GAMES + MIN_EARLIER_GAMES)
            return new Result(signals, "Not enough games. At least 6 appearances required.", missing);
        int split = games.size() - RECENT_GAMES;
        var recent = games.subList(split, games.size());
        for (var rule : rules(position)) {
            var earlier = games.subList(0, split).stream()
                    .filter(game -> rule.value().apply(game) != null).toList();
            // Never reach back for an older game when a recent one lacks data.
            if (earlier.size() < MIN_EARLIER_GAMES
                    || recent.stream().anyMatch(game -> rule.value().apply(game) == null)) {
                missing.add(rule.metric());
                continue;
            }
            double now = average(rule, recent);
            double before = average(rule, earlier);
            // The tiny allowance keeps an exact threshold from failing on decimal rounding.
            if (Math.abs(now - before) + 1e-9 >= rule.minimumChange()) {
                signals.add(describe(rule, now, before, recent, earlier));
            }
        }
        return new Result(signals, !signals.isEmpty() ? "Notable role changes."
                : missing.isEmpty() ? "Nothing notable changed." : "Missing data for some or all metrics.", missing);
    }

    private static Signal describe(Rule rule, double now, double before, List<Usage> recent, List<Usage> earlier) {
        String direction = now > before ? "up" : "down";
        var weeks = recent.stream().map(Usage::week).toList();
        String verb = rule.label().endsWith("share") ? " is " : " are ";
        String explanation = rule.label() + verb + direction + ": " + format(rule, now)
                + " in the last 3 games (Weeks "
                + weeks.stream().map(String::valueOf).collect(Collectors.joining(", "))
                + "), compared with " + format(rule, before) + " in the " + earlier.size()
                + " earlier games this season.";
        var values = recent.stream().map(g -> rule.value().apply(g).doubleValue()).toList();
        var timing = timing(weeks, values, now, before, rule.minimumChange());
        return new Signal(rule.metric(), direction, round(rule, now), round(rule, before),
                round(rule, now - before), rule.minimumChange(), weeks,
                earlier.stream().map(Usage::week).toList(), explanation, values, timing.firstObservedWeek(), timing.sensitiveWeeks(),
                Math.abs(now - before) / rule.minimumChange());
    }

    record Timing(int firstObservedWeek, List<Integer> sensitiveWeeks) {}

    static Timing timing(List<Integer> weeks, List<? extends Number> values, double now,
                         double before, double minimum) {
        double sign = Math.signum(now - before);
        int first = 0;
        var sensitive = new ArrayList<Integer>();
        for (int i = 0; i < values.size(); i++) {
            if (first == 0 && sign * (values.get(i).doubleValue() - before) + 1e-9 >= minimum)
                first = weeks.get(i);
            double remaining = (now * RECENT_GAMES - values.get(i).doubleValue()) / (RECENT_GAMES - 1);
            if (sign * (remaining - before) + 1e-9 < minimum) sensitive.add(weeks.get(i));
        }
        return new Timing(first, sensitive);
    }

    private static double average(Rule rule, List<Usage> games) {
        return games.stream().mapToDouble(game -> rule.value().apply(game).doubleValue()).average().orElseThrow();
    }

    private static double round(Rule rule, double value) {
        double scale = rule.share() ? 1000 : 10;
        return Math.round(value * scale) / scale;
    }

    private static String format(Rule rule, double value) {
        return rule.share() ? Math.round(value * 1000) / 10.0 + "%" : round(rule, value) + " per game";
    }
}
