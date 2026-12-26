package com.presnap.engine.receiving;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.presnap.engine.receiving.ReceivingLog.Game;

/**
 * A notable change in a player's role: the last three games against the earlier games of the season.
 * Metric names match the game fields. Shares are fractions from 0 to 1.
 */
public record Signal(String metric, String direction, double recentAverage, double earlierAverage,
                     double change, double minimumChange, List<Integer> recentWeeks,
                     List<Integer> earlierWeeks, String explanation) {

    static final int RECENT_GAMES = 3;
    static final int MIN_EARLIER_GAMES = 3;

    /** A null value means the source has no number for that game, which differs from zero. */
    private record Rule(String metric, String label, boolean share, double minimumChange,
                        Function<Game, Number> value) {
    }

    private static final Rule TARGETS = new Rule("targets", "Targets", false, 3, Game::targets);
    // A game with snaps but no box score counts as zero targets, so its share is zero too.
    private static final Rule TARGET_SHARE = new Rule("targetShare", "Target share", true, 0.07,
            game -> game.hasStats() ? game.targetShare() : Double.valueOf(0));
    private static final Rule SNAP_SHARE = new Rule("offenseSnapShare", "Offensive snap share", true, 0.20,
            Game::offenseSnapShare);
    private static final Rule CARRIES = new Rule("carries", "Carries", false, 5, Game::carries);
    private static final Rule QB_CARRIES = new Rule("carries", "Carries", false, 3, Game::carries);
    private static final Rule ATTEMPTS = new Rule("attempts", "Passing attempts", false, 8, Game::attempts);

    private static List<Rule> rules(String position) {
        return switch (position == null ? "" : position) {
            case "QB" -> List.of(ATTEMPTS, QB_CARRIES, SNAP_SHARE);
            case "RB", "FB", "HB" -> List.of(CARRIES, TARGETS, TARGET_SHARE, SNAP_SHARE);
            case "WR", "TE" -> List.of(TARGETS, TARGET_SHARE, SNAP_SHARE);
            default -> List.of();
        };
    }

    /** Expects the same chronologically ordered, pre-cutoff games as the trends. */
    static List<Signal> from(String position, List<Game> games) {
        var signals = new ArrayList<Signal>();
        if (games.size() < RECENT_GAMES + MIN_EARLIER_GAMES) return signals;
        int split = games.size() - RECENT_GAMES;
        var recent = games.subList(split, games.size());
        for (var rule : rules(position)) {
            var earlier = games.subList(0, split).stream()
                    .filter(game -> rule.value().apply(game) != null).toList();
            // Never reach back for an older game when a recent one lacks data.
            if (earlier.size() < MIN_EARLIER_GAMES
                    || recent.stream().anyMatch(game -> rule.value().apply(game) == null)) continue;
            double now = average(rule, recent);
            double before = average(rule, earlier);
            // The tiny allowance keeps an exact threshold from failing on decimal rounding.
            if (Math.abs(now - before) + 1e-9 >= rule.minimumChange()) {
                signals.add(describe(rule, now, before, recent, earlier));
            }
        }
        return signals;
    }

    private static Signal describe(Rule rule, double now, double before, List<Game> recent, List<Game> earlier) {
        String direction = now > before ? "up" : "down";
        var weeks = recent.stream().map(Game::week).toList();
        String verb = rule.label().endsWith("share") ? " is " : " are ";
        String explanation = rule.label() + verb + direction + ": " + format(rule, now)
                + " in the last 3 games (Weeks "
                + weeks.stream().map(String::valueOf).collect(Collectors.joining(", "))
                + "), compared with " + format(rule, before) + " in the " + earlier.size()
                + " earlier games this season.";
        return new Signal(rule.metric(), direction, round(rule, now), round(rule, before),
                round(rule, now - before), rule.minimumChange(), weeks,
                earlier.stream().map(Game::week).toList(), explanation);
    }

    private static double average(Rule rule, List<Game> games) {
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
