package com.presnap.engine.player;

import io.swagger.v3.oas.annotations.Operation;
import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET /api/v1/players?name=amon
 *
 * Returns a JSON list of matching players. No match is an empty list, not a
 * 404: a search that finds nothing is still a successful search.
 */
@RestController
class PlayerSearchController {

    private final PlayerSearchService service;

    PlayerSearchController(PlayerSearchService service) {
        this.service = service;
    }

    @Operation(tags = "Players", summary = "Search players by name")
    @GetMapping("/api/v1/players")
    List<PlayerSummary> search(@RequestParam(required = false) String name) {
        return service.search(name);
    }
}
