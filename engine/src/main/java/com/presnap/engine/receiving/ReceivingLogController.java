package com.presnap.engine.receiving;

import io.swagger.v3.oas.annotations.Operation;
import com.fasterxml.jackson.annotation.JsonUnwrapped;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.presnap.engine.ApiException;
import com.presnap.engine.matchup.Replay;
import com.presnap.engine.matchup.ReplayService;
import com.presnap.engine.matchup.TeammateAbsence;

/**
 * HTTP layer: maps a URL to a method, reads the inputs, returns JSON.
 *
 * GET /api/v1/players/{playerId}/stats?season=2025&beforeWeek=10
 */
@RestController
class ReceivingLogController {

    private final ReceivingLogService service;
    // Looked up only on request. The offline test profile has no database to replay from.
    private final ObjectProvider<ReplayService> replays;

    ReceivingLogController(ReceivingLogService service, ObjectProvider<ReplayService> replays) {
        this.service = service;
        this.replays = replays;
    }

    @Operation(tags = "Stats & Trends", summary = "Get game logs and trends up to the pre-game cutoff")
    @GetMapping("/api/v1/players/{playerId}/stats")
    Replay<ReceivingLog> receivingLog(
            @PathVariable String playerId,
            @RequestParam(defaultValue = "2025") int season,
            @RequestParam(required = false) Integer beforeWeek,
            @RequestParam(required = false) Integer week,
            @RequestParam(defaultValue = "false") boolean fullSeason,
            @RequestParam(required = false) String without,
            @RequestParam(defaultValue = "false") boolean includeActual) {
        if (fullSeason && (week != null || beforeWeek != null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use fullSeason or beforeWeek, not both");
        }
        if (week != null && beforeWeek != null && !week.equals(beforeWeek)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "week and beforeWeek disagree");
        }
        if (week != null) beforeWeek = week;
        if (beforeWeek != null && (beforeWeek < 1 || beforeWeek > 18)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "beforeWeek must be 1–18");
        }
        if (includeActual && beforeWeek == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "includeActual needs week or beforeWeek");
        }
        var pregame = service.getLog(playerId, season, beforeWeek, without)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "PLAYER_NOT_FOUND",
                        "Unknown player " + playerId));
        return new Replay<>(pregame, includeActual
                ? replays.getObject().actual(pregame) : null);
    }

    record AbsenceReport(String playerId, String playerName, int season, Integer cutoffWeek,
                         @JsonUnwrapped TeammateAbsence.Report report) {}

    @Operation(tags = "Stats & Trends", summary = "Compare games with and without a teammate")
    @GetMapping("/api/v1/players/{playerId}/teammate-absence")
    Replay<AbsenceReport> absence(@PathVariable String playerId, @RequestParam int season,
                                  @RequestParam int week, @RequestParam(required = false) String without,
                                  @RequestParam(defaultValue = "false") boolean includeActual) {
        var response = receivingLog(playerId, season, null, week, false, without, includeActual);
        var log = response.pregame();
        return new Replay<>(new AbsenceReport(playerId, log.playerName(), season, week, log.teammateReport()),
                response.actual());
    }
}
