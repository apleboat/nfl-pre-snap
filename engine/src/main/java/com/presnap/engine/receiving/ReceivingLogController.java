package com.presnap.engine.receiving;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * HTTP layer: maps a URL to a method, reads the inputs, returns JSON.
 *
 * GET /api/players/{playerId}/receiving?season=2025&beforeWeek=10
 */
@RestController
class ReceivingLogController {

    private final ReceivingLogService service;

    ReceivingLogController(ReceivingLogService service) {
        this.service = service;
    }

    @GetMapping({"/api/players/{playerId}/receiving", "/api/players/{playerId}/stats",
            "/api/players/{playerId}/trends"})
    ReceivingLog receivingLog(
            @PathVariable String playerId,
            @RequestParam(defaultValue = "2025") int season,
            @RequestParam(required = false) Integer beforeWeek,
            @RequestParam(required = false) Integer week) {
        if (week != null && beforeWeek != null && !week.equals(beforeWeek)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "week and beforeWeek disagree");
        }
        if (week != null) beforeWeek = week;
        if (beforeWeek != null && (beforeWeek < 1 || beforeWeek > 18)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "beforeWeek must be 1–18");
        }
        return service.getLog(playerId, season, beforeWeek)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Unknown player " + playerId));
    }
}
