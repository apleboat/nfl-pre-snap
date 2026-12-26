package com.presnap.engine.receiving;

import java.util.ArrayList;
import java.util.List;
import java.util.function.ToIntFunction;

import com.presnap.engine.receiving.ReceivingLog.Game;

/** All windows use the same chronologically ordered, pre-cutoff appearances. */
public record Trends(Window season, Window last3, Window last5) {
    public record Receiving(int targets, int receptions, int yards, int touchdowns, Double yardsPerGame) {}
    public record Rushing(int carries, int yards, int touchdowns, Double yardsPerGame) {}
    public record Passing(int attempts, int completions, int yards, int touchdowns,
                          int interceptions, Double yardsPerGame) {}
    public record Window(int sampleSize, List<Integer> weeks, Receiving receiving,
                         Rushing rushing, Passing passing, List<String> warnings) {}

    static Trends from(List<Game> games) {
        return new Trends(window(games, games.size()), window(games, 3), window(games, 5));
    }

    private static Window window(List<Game> games, int limit) {
        var rows = games.subList(Math.max(0, games.size() - limit), games.size());
        int n = rows.size();
        var warnings = new ArrayList<String>();
        if (n == 0) warnings.add("No eligible games. Per-game averages are unavailable.");
        else if (n < 4) warnings.add("Small sample: fewer than 4 games.");
        if (n < limit) warnings.add("Only " + n + " of " + limit + " games available.");
        if (rows.stream().anyMatch(g -> !g.hasStats())) {
            warnings.add("Snap-only games count toward sample size with zero recorded production.");
        }
        if (rows.stream().anyMatch(g -> g.offenseSnapShare() == null)) {
            warnings.add("Missing snap data. Games without recorded stats may be absent.");
        }
        int rec = sum(rows, Game::receivingYards);
        int rush = sum(rows, Game::rushingYards);
        int pass = sum(rows, Game::passingYards);
        return new Window(n, rows.stream().map(Game::week).toList(),
                new Receiving(sum(rows, Game::targets), sum(rows, Game::receptions), rec,
                        sum(rows, Game::receivingTds), average(rec, n)),
                new Rushing(sum(rows, Game::carries), rush, sum(rows, Game::rushingTds), average(rush, n)),
                new Passing(sum(rows, Game::attempts), sum(rows, Game::completions), pass,
                        sum(rows, Game::passingTds), sum(rows, Game::interceptions), average(pass, n)),
                List.copyOf(warnings));
    }

    private static int sum(List<Game> games, ToIntFunction<Game> metric) {
        return games.stream().mapToInt(metric).sum();
    }

    public static Double average(int yards, int games) {
        return games == 0 ? null : Math.round(yards * 10.0 / games) / 10.0;
    }
}
