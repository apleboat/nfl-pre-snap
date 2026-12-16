package com.presnap.engine;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class PingController {

    record Ping(String app) {}
    @GetMapping("/api/ping")
    Ping ping() {
        return new Ping("presnap-engine");
    }
}