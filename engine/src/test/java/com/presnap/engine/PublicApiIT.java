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
        spec.andExpect(jsonPath("$.paths['/api/v1/players/{playerId}/matchup'].get.parameters[*].example")
                .value(org.hamcrest.Matchers.hasItems("00-0036963", 2025, 10)));
        for (String path : new String[]{"/api/v1/players", "/api/v1/seasons", "/api/v1/seasons/current",
                "/api/v1/seasons/{season}/players", "/api/v1/teams/{team}/players", "/api/v1/teams/{team}/defense",
                "/api/v1/signals", "/api/v1/players/{playerId}/stats",
                "/api/v1/players/{playerId}/teammate-absence",
                "/api/v1/players/{playerId}/matchup", "/api/v1/players/{playerId}/similar-matchups",
                "/api/v1/players/{playerId}/replay"}) {
            spec.andExpect(jsonPath("$.paths['" + path + "'].get.summary").isNotEmpty());
        }
    }
}
