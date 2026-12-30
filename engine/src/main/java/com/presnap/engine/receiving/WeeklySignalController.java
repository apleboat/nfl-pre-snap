package com.presnap.engine.receiving;

import io.swagger.v3.oas.annotations.Operation;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import com.presnap.engine.matchup.Replay;
import com.presnap.engine.matchup.ReplayService;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("!fixture")
class WeeklySignalController {
    private final SignalRepository source;

    private final ReplayService replay;

    WeeklySignalController(SignalRepository source, ReplayService replay) {
        this.replay = replay;
        this.source = source;
    }

    record Entry(@JsonUnwrapped SignalBoard.Player player, @JsonUnwrapped SignalBoard.Summary details,
                 double strength) {}
    record Page(int page, int size, int total, String status, List<Replay<Entry>> items) {}

    @Operation(tags = "Signals", summary = "Rank weekly changes in player roles and passing connections starting in Week 9")
    @GetMapping("/api/v1/signals")
    Page weekly(@RequestParam int season, @RequestParam int week,
                @RequestParam(defaultValue = "") String team,
                @RequestParam(defaultValue = "") String position,
                @RequestParam(defaultValue = "false") boolean connectionsOnly,
                @RequestParam(defaultValue = "false") boolean includeActual,
                @RequestParam(defaultValue = "0") int page,
                @RequestParam(defaultValue = "20") int size) {
        if (week < 1 || week > 18 || page < 0 || size < 1 || size > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check week, page and size");
        if (week < 9) return new Page(page, size, 0, "Signals start at Week 9.", List.of());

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
