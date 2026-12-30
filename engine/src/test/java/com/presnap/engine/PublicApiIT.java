package com.presnap.engine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.health.DataSourceHealthIndicator;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = {"spring.profiles.active=integration", "spring.autoconfigure.exclude="})
@AutoConfigureMockMvc
class PublicApiIT {
    @Autowired MockMvc mvc;

    @Test
    void checksPostgresWithoutPublishingConnectionDetails(@Autowired DataSourceHealthIndicator db) throws Exception {
        assertThat(db.health().getDetails()).containsEntry("database", "PostgreSQL");
        mvc.perform(get("/actuator/health")).andExpect(status().isOk())
                .andExpect(content().string("{\"status\":\"UP\"}"));
    }

    @Test
    void documentsProductionRoutes() throws Exception {
        var spec = mvc.perform(get("/v3/api-docs")).andExpect(status().isOk());
        spec.andExpect(jsonPath("$.paths['/api/players/{playerId}/matchup'].get.parameters[*].example")
                .value(org.hamcrest.Matchers.hasItems("00-0036963", 2025, 10)));
        for (String path : new String[]{"/api/ping", "/api/players", "/api/seasons", "/api/seasons/current",
                "/api/seasons/{season}/players", "/api/teams/{team}/players", "/api/teams/{team}/defense",
                "/api/signals", "/api/players/{playerId}/stats", "/api/players/{playerId}/receiving",
                "/api/players/{playerId}/trends", "/api/players/{playerId}/teammate-absence",
                "/api/players/{playerId}/matchup", "/api/players/{playerId}/similar-matchups",
                "/api/players/{playerId}/replay"}) {
            spec.andExpect(jsonPath("$.paths['" + path + "'].get.summary").isNotEmpty());
        }
    }
}
