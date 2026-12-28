package com.presnap.engine.receiving;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

import com.presnap.engine.receiving.ReceivingLog.Game;

class SignalTests {
    private static Game game(int week, int targets, Double targetShare, Double snapShare,
                             int carries, int attempts, boolean hasStats) {
        return new Game(week, "g" + week, "DET", "GB", targets, 0, 0, 0, 0, 0, targetShare, 50, snapShare,
                carries, 0, 0, attempts, 0, 0, 0, 0, hasStats, "Test", "WR", null, null, "{}");
    }

    private static List<Game> targets(int... values) {
        return IntStream.range(0, values.length)
                .mapToObj(i -> game(i + 1, values[i], 0.2, 0.8, 0, 0, true)).toList();
    }

    private static List<Game> snapShares(Double... values) {
        return IntStream.range(0, values.length)
                .mapToObj(i -> game(i + 1, 5, 0.2, values[i], 0, 0, true)).toList();
    }

    private static List<Game> volume(int carriesBefore, int carriesNow, int attemptsBefore, int attemptsNow) {
        return IntStream.rangeClosed(1, 6).mapToObj(w -> game(w, 0, 0.0, 0.8,
                w > 3 ? carriesNow : carriesBefore, w > 3 ? attemptsNow : attemptsBefore, true)).toList();
    }

    @Test
    void reportsTheNumbersWeeksAndExplanation() {
        assertThat(Signal.from("WR", targets(5, 6, 7, 6, 9, 10, 11))).containsExactly(
                new Signal("targets", "up", 10.0, 6.0, 4.0, 3, List.of(5, 6, 7), List.of(1, 2, 3, 4),
                        "Targets are up: 10.0 per game in the last 3 games (Weeks 5, 6, 7), "
                                + "compared with 6.0 per game in the 4 earlier games this season.", List.of(9.0, 10.0, 11.0), 5, List.of(), 4.0 / 3));
    }

    @Test
    void thresholdIsInclusiveInBothDirections() {
        assertThat(Signal.from("WR", targets(5, 5, 5, 8, 8, 8))).hasSize(1);
        assertThat(Signal.from("WR", targets(8, 8, 8, 5, 5, 5))).singleElement()
                .satisfies(s -> {
                    assertThat(s.direction()).isEqualTo("down");
                    assertThat(s.change()).isEqualTo(-3.0);
                });
        assertThat(Signal.from("WR", targets(5, 5, 5, 8, 8, 7))).isEmpty();
        // 0.8 - 0.6 is slightly under 0.2 in binary arithmetic.
        assertThat(Signal.from("WR", snapShares(0.6, 0.6, 0.6, 0.8, 0.8, 0.8))).singleElement()
                .satisfies(s -> assertThat(s.explanation()).contains("80.0%", "60.0%"));
    }

    @Test
    void needsThreeRecentAndThreeEarlierGames() {
        assertThat(Signal.from("WR", List.of())).isEmpty();
        assertThat(Signal.from("WR", targets(1, 1, 12, 12, 12))).isEmpty();
        assertThat(Signal.from("WR", targets(1, 1, 1, 12, 12, 12))).hasSize(1);
    }

    @Test
    void missingSnapDataIsNeitherZeroNorReplacedByAnOlderGame() {
        assertThat(Signal.from("WR", snapShares(0.9, 0.9, 0.9, 0.3, 0.3, null))).isEmpty();
        assertThat(Signal.from("WR", snapShares(null, 0.9, 0.9, 0.3, 0.3, 0.3))).isEmpty();
        assertThat(Signal.from("WR", snapShares(null, 0.9, 0.9, 0.9, 0.3, 0.3, 0.3))).singleElement()
                .satisfies(s -> assertThat(s.earlierWeeks()).containsExactly(2, 3, 4));
    }

    @Test
    void snapOnlyGameCountsAsZeroTargetShareButMissingShareDoesNot() {
        var games = new java.util.ArrayList<>(targets(5, 5, 5, 5, 5));
        games.add(game(6, 5, null, 0.8, 0, 0, true));
        assertThat(Signal.from("WR", games)).isEmpty();
        for (int week = 4; week <= 6; week++) games.set(week - 1, game(week, 5, null, 0.8, 0, 0, false));
        assertThat(Signal.from("WR", games)).extracting(Signal::metric).containsExactly("targetShare");
    }

    @Test
    void positionDecidesWhichMetricsAndMinimumsApply() {
        var games = volume(2, 6, 20, 30);
        assertThat(Signal.from("QB", games)).extracting(Signal::metric).containsExactly("attempts", "carries");
        assertThat(Signal.from("RB", games)).isEmpty();
        assertThat(Signal.from("RB", volume(10, 15, 0, 0))).extracting(Signal::metric).containsExactly("carries");
        assertThat(Signal.from("WR", games)).isEmpty();
        assertThat(Signal.from("CB", games)).isEmpty();
        assertThat(Signal.from(null, games)).isEmpty();
    }

    @Test
    void isolatesOneUnusualGameAndHonorsTheWeekBoundary() {
        var rows = Signal.usage(targets(4, 4, 4, 4, 13, 4));
        assertThat(Signal.evaluate("WR", rows, 8).signals()).isEmpty();
        var signal = Signal.evaluate("WR", rows, 9).signals().getFirst();
        assertThat(signal.recentValues()).containsExactly(4.0, 13.0, 4.0);
        assertThat(signal.firstObservedWeek()).isEqualTo(5);
        assertThat(signal.sensitiveWeeks()).containsExactly(5);
        assertThat(Signal.evaluate("CB", rows, 9).status()).contains("Unsupported");
        assertThat(Signal.evaluate("WR", rows.subList(1, 6), 9).status()).contains("Not enough");
    }
}
