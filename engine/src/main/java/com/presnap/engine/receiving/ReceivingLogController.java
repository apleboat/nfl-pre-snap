package com.presnap.engine.receiving;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.presnap.engine.matchup.Replay;
import com.presnap.engine.matchup.ReplayService;

/**
 * HTTP layer: maps a URL to a method, reads the inputs, returns JSON.
 *
 * GET /api/players/{playerId}/receiving?season=2025&beforeWeek=10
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

    @GetMapping({"/api/players/{playerId}/receiving", "/api/players/{playerId}/stats",
            "/api/players/{playerId}/trends"})
    Replay<ReceivingLog> receivingLog(
            @PathVariable String playerId,
            @RequestParam(defaultValue = "2025") int season,
            @RequestParam(required = false) Integer beforeWeek,
            @RequestParam(required = false) Integer week,
            @RequestParam(defaultValue = "false") boolean includeActual) {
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
        var pregame = service.getLog(playerId, season, beforeWeek)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Unknown player " + playerId));
        return new Replay<>(pregame, includeActual
                ? replays.getObject().actual(playerId, pregame.playerName(), season, beforeWeek) : null);
    }
}
