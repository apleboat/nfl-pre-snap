package com.presnap.engine;

import io.swagger.v3.oas.annotations.Operation;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class PingController {

    record Ping(String app) {}
    @Operation(tags = "Health", summary = "Check that the API process is running")
    @GetMapping("/api/ping")
    Ping ping() {
        return new Ping("presnap-engine");
    }
}
