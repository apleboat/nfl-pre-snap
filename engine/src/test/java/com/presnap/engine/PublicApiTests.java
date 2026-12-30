package com.presnap.engine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = "PRESNAP_RATE_LIMIT_PER_MINUTE=2")
@AutoConfigureMockMvc
class PublicApiTests {
    @Autowired MockMvc mvc;

    @Test
    void sharesQuotaAcrossRoutesIgnoresSpoofedHeadersAndKeepsDocsAvailable() throws Exception {
        mvc.perform(get("/api/v1/players?name=zzz")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/players?name=amon")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/players?name=zzz").header("X-Forwarded-For", "192.0.2.12")
                        .header("Origin", "http://localhost:3000"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:3000"))
                .andExpect(header().string("Retry-After", org.hamcrest.Matchers.matchesPattern("[1-9]|[1-5][0-9]|60")))
                .andExpect(content().contentType("application/problem+json"))
                .andExpect(jsonPath("$.type").value("about:blank"))
                .andExpect(jsonPath("$.title").value("Too Many Requests"))
                .andExpect(jsonPath("$.status").value(429))
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.startsWith("Try again in ")))
                .andExpect(jsonPath("$.instance").value("/api/v1/players"))
                .andExpect(jsonPath("$.code").value("RATE_LIMIT_EXCEEDED"));
        mvc.perform(get("/api/v1/players?name=zzz").with(request -> {
            request.setRemoteAddr("192.0.2.13");
            return request;
        })).andExpect(status().isOk());
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/swagger-ui.html")).andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("/v3/api-docs")));
        mvc.perform(get("/swagger-ui/swagger-ui-bundle.js")).andExpect(status().isOk());
        mvc.perform(get("/swagger-ui/swagger-ui.css")).andExpect(status().isOk());
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
                .andExpect(jsonPath("$.info.title").value("PRESNAP API"))
                .andExpect(jsonPath("$.paths['/api/v1/players'].get.summary").isNotEmpty())
                .andExpect(jsonPath("$.paths['/api/v1/players/{playerId}/stats'].get.tags[0]").value("Stats & Trends"))
                .andExpect(jsonPath("$.paths['/actuator/health'].get.tags[0]").value("Health"));
    }

    @Test
    void resetsTheQuotaAfterOneMinute() {
        var limiter = new MinuteLimiter();
        assertThat(limiter.take("client", 1, 120)).isEqualTo(new MinuteLimiter.Result(0, 0));
        assertThat(limiter.take("client", 1, 170).retryAfter()).isEqualTo(10);
        assertThat(limiter.take("client", 1, 180).retryAfter()).isZero();
    }
}
