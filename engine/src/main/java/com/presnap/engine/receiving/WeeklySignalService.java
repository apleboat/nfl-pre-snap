package com.presnap.engine.receiving;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.presnap.engine.HeavyWork;
import com.presnap.engine.matchup.Replay;
import com.presnap.engine.matchup.ReplayService;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

/** Filters, ranks and pages one week's signals for the whole league. */
@Service
@Profile("!fixture")
class WeeklySignalService {
    private final SignalRepository source;
    private final ReplayService replay;
    private final HeavyWork heavy;

    WeeklySignalService(SignalRepository source, ReplayService replay, HeavyWork heavy) {
        this.heavy = heavy;
        this.source = source;
        this.replay = replay;
    }

    record Entry(@JsonUnwrapped SignalBoard.Player player, @JsonUnwrapped SignalBoard.Summary details,
                 double strength) {}
    record Page(int page, int size, int total, String status, List<Replay<Entry>> items) {}

    @Cacheable(cacheNames = "weeklySignals", sync = true)
    public Page weekly(int season, int week, String team, String position, boolean connectionsOnly,
                       boolean includeActual, int page, int size) {
        return heavy.run(() -> rank(season, week, team, position, connectionsOnly, includeActual, page, size));
    }

    private Page rank(int season, int week, String team, String position, boolean connectionsOnly,
                      boolean includeActual, int page, int size) {
        var passes = source.passes(season, week, team);
        var board = new SignalBoard(source.rows(season, week), passes, week, team);
        // Only expand teammate history for the requested page.
        record Ranked(String id, double strength) {}
        var entries = new ArrayList<Ranked>();
        var view = position.equals("QB") ? SignalBoard.View.WEEKLY_QB : SignalBoard.View.WEEKLY;
        for (String id : board.ids()) {
            var player = board.player(id);
            if (!team.isEmpty() && !team.equals(player.team())) continue;
            if (!position.isEmpty() && !position.equals(player.position())) continue;
            var details = board.summary(id, view, false);
            double role = details.signals().stream().mapToDouble(Signal::strength).max().orElse(0);
            double pair = details.connections().stream().mapToDouble(SignalBoard.Connection::strength).max().orElse(0);
            double strength = connectionsOnly ? pair : Math.max(role, pair);
            if (strength > 0) entries.add(new Ranked(id, strength));
        }
        entries.sort(Comparator.comparingDouble(Ranked::strength).reversed().thenComparing(Ranked::id));
        String status = entries.isEmpty() ? "No matching signals." : "Weekly signals";
        if (passes.isEmpty()) status += " Connection data unavailable.";
        var pregame = entries.stream().skip((long) page * size).limit(size)
                .map(e -> new Entry(board.player(e.id()), board.summary(e.id(), view, true), e.strength())).toList();
        var items = replay.attach(season, pregame, includeActual, e -> new ReplayService.Request(
                e.player().playerId(), e.player().playerName(), e.player().position(), week, e.details()));
        return new Page(page, size, entries.size(), status, items);
    }
}
