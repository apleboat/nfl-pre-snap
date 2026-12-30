package com.presnap.engine.matchup;

import io.swagger.v3.oas.annotations.Operation;
import java.util.List;

import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * GET /api/players/{playerId}/matchup?season=2025&week=10&includeActual=true
 * GET /api/teams/{team}/players?season=2025&week=10
 * GET /api/teams/{team}/defense?season=2025&beforeWeek=10
 */
@RestController
@Profile("!fixture")
class MatchupController {
    private final MatchupService service;
    private final ReplayService replays;

    MatchupController(MatchupService service, ReplayService replays) {
        this.service = service;
        this.replays = replays;
    }

    @Operation(tags = "Matchups", summary = "Preview a player against the scheduled defense")
    @GetMapping("/api/players/{playerId}/matchup")
    Replay<Matchup> matchup(@PathVariable String playerId, @RequestParam int season, @RequestParam int week,
                            @RequestParam(required = false) String without,
                            @RequestParam(defaultValue = "false") boolean includeActual) {
        var pregame = pregame(playerId, season, week, without);
        return new Replay<>(pregame, includeActual
                ? replays.actual(pregame.player()) : null);
    }

    private Matchup pregame(String playerId, int season, int week, String without) {
        requireWeek(season, week);
        return service.matchup(playerId, season, week, without)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Unknown player " + playerId));
    }

    record SimilarReport(String playerId, String playerName, int season, int week, Matchup.Status status,
                         String message, Matchup.Team team, Matchup.Opponent opponent,
                         SimilarMatchups similarMatchups, List<String> warnings) {}

    @Operation(tags = "Matchups", summary = "Find earlier games against similar defenses")
    @GetMapping("/api/players/{playerId}/similar-matchups")
    Replay<SimilarReport> similar(@PathVariable String playerId, @RequestParam int season, @RequestParam int week,
                                  @RequestParam(defaultValue = "false") boolean includeActual) {
        var m = pregame(playerId, season, week, null);
        var report = new SimilarReport(playerId, m.playerName(), season, week, m.status(), m.message(),
                m.team(), m.opponent(), m.similarMatchups(), m.warnings());
        return new Replay<>(report, includeActual ? replays.actual(m.player()) : null);
    }

    record SeasonReplay(String playerId, int season, List<Replay<Matchup>> weeks) {}

    @Operation(tags = "Replay", summary = "Rebuild each week of a season using only earlier games")
    @GetMapping("/api/players/{playerId}/replay")
    SeasonReplay season(@PathVariable String playerId, @RequestParam int season,
                        @RequestParam(defaultValue = "false") boolean includeActual) {
        var weeks = service.season(playerId, season);
        if (weeks.isEmpty()) throw error(HttpStatus.NOT_FOUND, "Unknown player or season");
        return new SeasonReplay(playerId, season, replays.attach(season, weeks, includeActual,
                m -> ReplayService.Request.from(m.player())));
    }

    @Operation(tags = "Players", summary = "List players for a team and season")
    @GetMapping("/api/teams/{team}/players")
    List<TeamPlayerRepository.TeamPlayer> players(@PathVariable String team, @RequestParam int season,
                                                  @RequestParam(required = false) Integer week) {
        requireWeek(season, week == null ? 1 : week);
        return service.teamPlayers(team, season, week)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND,
                        "No " + season + " schedule for team " + team));
    }

    @Operation(tags = "Matchups", summary = "Review defensive results before a given week")
    @GetMapping("/api/teams/{team}/defense")
    DefenseLog defense(@PathVariable String team, @RequestParam int season, @RequestParam int beforeWeek) {
        requireWeek(season, beforeWeek);
        return service.defense(team, season, beforeWeek)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND,
                        "No " + season + " schedule for team " + team));
    }

    private void requireWeek(int season, int week) {
        if (week < 1 || week > 18) throw error(HttpStatus.BAD_REQUEST, "Week must be 1–18");
        // Seasons before 2021 end at week 17. That is not a bye.
        if (!service.weekExists(season, week)) {
            throw error(HttpStatus.NOT_FOUND, "No regular-season schedule for " + season + " week " + week);
        }
    }

    private static ResponseStatusException error(HttpStatus status, String reason) {
        return new ResponseStatusException(status, reason);
    }

    /** Spring hides the reason by default. Return it so callers can tell the cases apart. */
    @ExceptionHandler
    ResponseEntity<ProblemDetail> explain(ResponseStatusException e) {
        return ResponseEntity.of(e.getBody()).build();
    }
}
