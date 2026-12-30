package com.presnap.engine;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest(properties = {"PRESNAP_ALLOWED_ORIGINS=*", "PRESNAP_API_KEY_REQUIRED=true"})
@AutoConfigureMockMvc
@ActiveProfiles("fixture")
class OpenCorsTests {
    @Autowired
    MockMvcTester mvc;

    @Test
    void anyWebsiteMayAskToSendItsKey() {
        assertThat(mvc.options().uri("/api/v1/seasons").header("Origin", "https://example.org")
                .header("Access-Control-Request-Method", "GET").header("Access-Control-Request-Headers", "x-api-key"))
                .hasStatusOk()
                .hasHeader("Access-Control-Allow-Origin", "*")
                .hasHeader("Access-Control-Allow-Headers", "x-api-key")
                .doesNotContainHeader("Access-Control-Allow-Credentials");
    }

    @Test
    void anyWebsiteCanReadTheAnswerAndItsLimits() {
        var refused = mvc.get().uri("/api/v1/seasons").header("Origin", "https://example.org").exchange();
        assertThat(refused).hasStatus(401).hasHeader("Access-Control-Allow-Origin", "*");
        assertThat(String.join(",", refused.getResponse().getHeaders("Access-Control-Expose-Headers")))
                .contains("Retry-After", "X-RateLimit-Limit", "X-RateLimit-Remaining", "X-Requests-Remaining");
        assertThat(mvc.get().uri("/actuator/health").header("Origin", "https://example.org"))
                .hasHeader("Access-Control-Allow-Origin", "*");
    }

    @Test
    void otherMethodsStayClosed() {
        assertThat(mvc.options().uri("/api/v1/seasons").header("Origin", "https://example.org")
                .header("Access-Control-Request-Method", "POST")).hasStatus(403);
    }
}
