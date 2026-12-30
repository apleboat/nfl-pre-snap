package com.presnap.engine;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** The website's footer reads the health check from the browser. */
@SpringBootTest
@AutoConfigureMockMvc
class HealthCorsTests {

    @Autowired
    private MockMvcTester mvc;

    @Test
    void letsOnlyTheWebsiteReadHealthAndHidesDetails() {
        var health = mvc.get().uri("/actuator/health").header("Origin", "http://localhost:3002").exchange();
        assertThat(health).hasStatusOk().hasHeader("Access-Control-Allow-Origin", "http://localhost:3002");
        assertThat(health).bodyJson().extractingPath("$.status").isEqualTo("UP");
        assertThat(health).bodyJson().doesNotHavePath("$.components");

        assertThat(mvc.get().uri("/actuator/health").header("Origin", "https://example.org")).hasStatus(403);
    }
}
