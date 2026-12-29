package com.presnap.engine.matchup;

import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.annotation.JsonInclude;

import com.presnap.engine.receiving.Signal;
import com.presnap.engine.receiving.SignalBoard.Player;

/** All postgame evidence stays under actual, including unavailable comparisons. */
public record ReplayOutcomes(Map<String, ReplayComparison> comparisons,
                             List<Change> signalResults, List<Pair> connectionResults,
                             List<Teammate> teammateResults, Map<String, ReplayComparison> defense,
                             @JsonInclude(JsonInclude.Include.NON_NULL)
                             TeammateAbsence.Outcome teammateAbsence) {
    public record Change(String metric, String direction, double earlierAverage, Double value, Boolean continued) {}
    public record Pair(Player quarterback, Player receiver, Integer targets, Integer completions,
                       Integer yards, Boolean continued, String message) {}
    public record Teammate(Player player, ActualResult.Status status, Change change, Integer offenseSnaps) {}

    static Boolean continued(boolean up, double earlier, Double value) {
        if (value == null) return null;
        return up ? value > earlier : value < earlier;
    }

    static Change outcome(Signal signal, Double value) {
        return new Change(signal.metric(), signal.direction(), signal.earlierAverage(), value,
                continued(signal.direction().equals("up"), signal.earlierAverage(), value));
    }
}
