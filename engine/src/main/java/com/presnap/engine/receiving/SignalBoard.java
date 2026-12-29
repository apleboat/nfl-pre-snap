package com.presnap.engine.receiving;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import com.presnap.engine.receiving.SignalRepository.Pass;
import com.presnap.engine.receiving.SignalRepository.Row;

/** One pregame window shared by individual reports and the weekly list. */
public class SignalBoard {
    // A weekly pair belongs to one row. Individual reports show either side.
    enum View { INDIVIDUAL, WEEKLY, WEEKLY_QB }

    public record Player(String playerId, String playerName, String team, String position) {}
    public record Teammate(Player player, Signal change) {}
    public record Absence(Player player, List<Integer> earlierWeeks, List<Integer> recentWeeks) {}
    public record Summary(List<Signal> signals, String signalStatus, List<String> missingMetrics,
                   boolean changedTeams, List<Teammate> teammates, List<Absence> absences,
                   String connectionStatus, List<Connection> connections) {}
    public record Period(List<Integer> weeks, List<Integer> targets, int completions, int yards) {
        public double average() { return targets.stream().mapToInt(Integer::intValue).average().orElseThrow(); }
        int total() { return targets.stream().mapToInt(Integer::intValue).sum(); }
    }
    public record Connection(Player quarterback, Player receiver, Period earlier, Period recent,
                      double change, int minimumChange, double strength, int firstObservedWeek,
                      List<Integer> sensitiveWeeks, boolean changedTeams) {}

    private static final int MIN_CHANGE = 7;
    private static final int MIN_TARGETS = 24;
    private final Map<String, List<Row>> games = new LinkedHashMap<>();
    private final Map<String, List<String>> teams = new HashMap<>();
    private final Map<String, Map<String, Row>> records = new HashMap<>();
    private final Map<String, List<Connection>> pairs = new HashMap<>();
    private final Set<String> unavailable = new HashSet<>();
    private final Set<String> checked = new HashSet<>();
    private final int cutoff;

    SignalBoard(List<Row> rows, List<Pass> passes, int cutoff, String team) {
        this.cutoff = cutoff;
        for (Row row : rows) {
            records.computeIfAbsent(row.id(), k -> new HashMap<>()).put(row.game(), row);
            if (row.played()) games.computeIfAbsent(row.id(), k -> new ArrayList<>()).add(row);
        }
        for (String id : games.keySet()) {
            String current = player(id).team();
            if (current != null && (team.isEmpty() || current.equals(team)))
                teams.computeIfAbsent(current, k -> new ArrayList<>()).add(id);
        }
        connect(passes);
    }

    Set<String> ids() { return games.keySet(); }

    Player player(String id) {
        Row last = games.get(id).getLast();
        return new Player(id, last.name(), last.team(), last.position());
    }

    private boolean traded(String id) {
        return games.get(id).stream().map(Row::team).filter(Objects::nonNull).distinct().count() > 1;
    }

    private static List<Integer> weeks(List<Row> games) {
        return games.stream().map(Row::week).toList();
    }

    private Signal.Result evaluate(String id, List<Row> rows) {
        return Signal.evaluate(player(id).position(), rows.stream().map(Row::usage).toList(), cutoff);
    }

    Summary summary(String id, View view, boolean includeContext) {
        var rows = games.get(id);
        var result = evaluate(id, rows);
        var changes = new ArrayList<Teammate>();
        var absences = new ArrayList<Absence>();
        if (includeContext && !result.signals().isEmpty() && player(id).team() != null)
            context(id, rows, changes, absences);
        var connections = pairs.getOrDefault(id, List.of()).stream()
                .filter(c -> switch (view) {
                    case INDIVIDUAL -> true;
                    case WEEKLY -> c.receiver().playerId().equals(id);
                    case WEEKLY_QB -> c.quarterback().playerId().equals(id);
                })
                .sorted(Comparator.comparingDouble(Connection::strength).reversed()).toList();
        String status = unavailable.contains(id) ? "Connection data unavailable for one or more games."
                : pairs.containsKey(id) ? "Connection change observed."
                : checked.contains(id) ? "No notable connection change." : "No eligible shared sample.";
        return new Summary(result.signals(), result.status(), result.missingMetrics(), traded(id),
                changes.stream().sorted(Comparator.comparingDouble((Teammate t) -> t.change().strength())
                        .reversed().thenComparing(t -> t.player().playerId())).limit(3).toList(),
                absences, status, connections);
    }

    private void context(String id, List<Row> rows, List<Teammate> changes, List<Absence> absences) {
        String team = player(id).team();
        int split = rows.size() - 3;
        var recent = rows.subList(split, rows.size());
        if (recent.stream().anyMatch(r -> !team.equals(r.team()))) return;
        for (String other : teams.get(team)) {
            if (other.equals(id)) continue;
            var byGame = records.get(other);
            var now = recent.stream().map(r -> byGame.get(r.game())).toList();
            if (now.stream().anyMatch(r -> r == null || !team.equals(r.team()))) continue;
            var earlier = rows.subList(0, split).stream().filter(r -> team.equals(r.team())).toList();
            var prior = earlier.stream().map(r -> byGame.get(r.game())).filter(Objects::nonNull)
                    .filter(r -> team.equals(r.team()) && r.played()).toList();
            if (prior.size() < 3) continue;
            if (now.stream().allMatch(Row::absent)) {
                var regular = prior.stream().filter(r -> SnapParticipation.regularGame(r.snaps())).toList();
                if (SnapParticipation.regular(regular.size(), earlier.size()))
                    absences.add(new Absence(player(other), weeks(regular), weeks(now)));
            } else if (now.stream().allMatch(Row::played)) {
                var shared = new ArrayList<>(prior);
                shared.addAll(now);
                evaluate(other, shared).signals().stream().max(Comparator.comparingDouble(Signal::strength))
                        .ifPresent(s -> changes.add(new Teammate(player(other), s)));
            }
        }
    }

    private record Key(String team, String game, String qb, String receiver) {}

    private void connect(List<Pass> passes) {
        Map<Key, Pass> byPair = new HashMap<>();
        Set<Key> coverage = new HashSet<>();
        Set<String> coveredTeams = new HashSet<>();
        for (Pass p : passes) {
            coveredTeams.add(p.team());
            byPair.put(new Key(p.team(), p.game(), p.qb(), p.receiver()), p);
            coverage.add(new Key(p.team(), p.game(), p.qb(), null));
        }
        for (var members : teams.values()) {
            if (!coveredTeams.contains(player(members.getFirst()).team())) {
                unavailable.addAll(members);
                continue;
            }
            for (String qb : members) {
                if (!"QB".equals(player(qb).position())) continue;
                for (String receiver : members) {
                    if (!Signal.supported(player(receiver).position()) || "QB".equals(player(receiver).position()))
                        continue;
                    compare(qb, receiver, coverage, byPair);
                }
            }
        }
    }

    // Anchor each pair to the receiver's last three appearances so both reports agree.
    private void compare(String qb, String receiver, Set<Key> coverage, Map<Key, Pass> byPair) {
        var history = games.get(receiver);
        if (history.size() < 6) return;
        String team = player(qb).team();
        var shared = new ArrayList<Row>();
        var values = new ArrayList<Pass>();
        boolean missing = false;
        for (Row r : history) {
            Row q = records.get(qb).get(r.game());
            if (!team.equals(r.team()) || q == null || !q.played() || !team.equals(q.team())) {
                if (r.week() >= history.get(history.size() - 3).week()) return;
                continue;
            }
            shared.add(r);
            var pass = byPair.get(new Key(team, r.game(), qb, receiver));
            if (!coverage.contains(new Key(team, r.game(), qb, null)) || pass != null && pass.incomplete())
                missing = true;
            values.add(pass);
        }
        if (shared.size() < 6) return;
        if (missing) {
            unavailable.add(qb);
            unavailable.add(receiver);
            return;
        }
        int split = shared.size() - 3;
        Period earlier = period(shared.subList(0, split), values.subList(0, split));
        Period recent = period(shared.subList(split, shared.size()), values.subList(split, values.size()));
        if (earlier.total() + recent.total() < MIN_TARGETS) return;
        checked.add(qb);
        checked.add(receiver);
        double delta = recent.average() - earlier.average();
        if (Math.abs(delta) + 1e-9 < MIN_CHANGE) return;
        var timing = Signal.timing(recent.weeks(), recent.targets(), recent.average(), earlier.average(), MIN_CHANGE);
        var connection = new Connection(player(qb), player(receiver), earlier, recent, delta, MIN_CHANGE,
                Math.abs(delta)/MIN_CHANGE, timing.firstObservedWeek(), timing.sensitiveWeeks(), traded(qb) || traded(receiver));
        for (String id : List.of(qb, receiver))
            pairs.computeIfAbsent(id, k -> new ArrayList<>()).add(connection);
    }

    private static Period period(List<Row> rows, List<Pass> passes) {
        return new Period(weeks(rows), passes.stream().map(p -> p == null ? 0 : p.targets()).toList(),
                passes.stream().filter(Objects::nonNull).mapToInt(Pass::catches).sum(),
                passes.stream().filter(Objects::nonNull).mapToInt(Pass::yards).sum());
    }
}
