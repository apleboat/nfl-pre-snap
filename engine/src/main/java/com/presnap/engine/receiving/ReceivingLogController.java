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
 * GET /api/players/{playerId}/receiving?season=2025
 */
@RestController
class ReceivingLogController {

    private final ReceivingLogService service;

    ReceivingLogController(ReceivingLogService service) {
        this.service = service;
    }

    @GetMapping("/api/players/{playerId}/receiving")
    ReceivingLog receivingLog(
            @PathVariable String playerId,
            @RequestParam(defaultValue = "2025") int season) {
        return service.getLog(playerId, season)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "No receiving games for player " + playerId + " in " + season));
    }
}
