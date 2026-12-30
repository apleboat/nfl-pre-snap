package com.presnap.engine.receiving;

import io.swagger.v3.oas.annotations.Operation;
import java.util.List;

import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("!fixture")
class WeeklySignalController {
    private final WeeklySignalService service;

    WeeklySignalController(WeeklySignalService service) {
        this.service = service;
    }

    @Operation(tags = "Signals", summary = "Rank weekly changes in player roles and passing connections starting in Week 9")
    @GetMapping("/api/v1/signals")
    WeeklySignalService.Page weekly(@RequestParam int season, @RequestParam int week,
                @RequestParam(defaultValue = "") String team,
                @RequestParam(defaultValue = "") String position,
                @RequestParam(defaultValue = "false") boolean connectionsOnly,
                @RequestParam(defaultValue = "false") boolean includeActual,
                @RequestParam(defaultValue = "0") int page,
                @RequestParam(defaultValue = "20") int size) {
        if (week < 1 || week > 18 || page < 0 || size < 1 || size > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check week, page and size");
        if (week < 9) return new WeeklySignalService.Page(page, size, 0, "Signals start at Week 9.", List.of());

        return service.weekly(season, week, team, position, connectionsOnly, includeActual, page, size);
    }
}
