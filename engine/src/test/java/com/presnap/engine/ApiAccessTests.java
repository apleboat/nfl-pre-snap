package com.presnap.engine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.OptionalInt;

import com.presnap.engine.access.ApiKey;
import com.presnap.engine.access.ApiKeyRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** The request checks without a database. ApiKeyIT repeats the important ones on PostgreSQL. */
@SpringBootTest(properties = {"PRESNAP_API_KEY_REQUIRED=true", "PRESNAP_RATE_LIMIT_PER_MINUTE=2"})
@AutoConfigureMockMvc
class ApiAccessTests {
    private static final String STATS = "/api/v1/players/00-0036963/stats";
    private static final String DISCOVERY = "/api/v1/players?name=amon";

    @Autowired MockMvcTester mvc;
    @MockitoBean ApiKeyRepository keys;

    @Test
    void refusesMissingAndUnknownKeysAndLimitsGuessing() {
        assertError(send(STATS, null, "192.0.2.1"), 401, "MISSING_API_KEY");
        assertError(send(STATS, " ", "192.0.2.1"), 401, "MISSING_API_KEY");
        when(keys.findActive(any())).thenReturn(Optional.empty());
        assertError(send(STATS, "guess-1", "192.0.2.2"), 401, "INVALID_API_KEY");
        assertError(send(DISCOVERY, "guess-2", "192.0.2.2"), 401, "INVALID_API_KEY");
        assertError(send(STATS, "guess-3", "192.0.2.2"), 429, "RATE_LIMIT_EXCEEDED");
        verify(keys, never()).use(anyLong(), any(), anyInt());
    }

    @Test
    void healthNeedsNoKey() {
        assertThat(mvc.get().uri("/actuator/health")).hasStatusOk();
    }

    @Test
    void looksUpTheHashAndSendsTheDocumentedHeaders() {
        key("good", new ApiKey(1, "starter", 60, 5000));
        when(keys.use(eq(1L), any(), eq(5000))).thenReturn(OptionalInt.of(1));
        assertHeaders(send(STATS, "good", "192.0.2.3"), 200, "60", "59", "4999");
    }

    @Test
    void discoveryCountsTowardTheMinuteOnly() {
        key("discovery", new ApiKey(2, "starter", 2, 5000));
        when(keys.used(eq(2L), any())).thenReturn(5000);
        assertHeaders(send(DISCOVERY, "discovery", "192.0.2.4"), 200, "2", "1", "0");
        assertHeaders(send(DISCOVERY, "discovery", "192.0.2.4"), 200, "2", "0", "0");
        // The limit follows the key, not the address.
        var limited = send(DISCOVERY, "discovery", "192.0.2.5");
        assertError(limited, 429, "RATE_LIMIT_EXCEEDED");
        assertThat(limited).containsHeader("Retry-After");
        assertHeaders(limited, 429, "2", "0", "0");
        verify(keys, never()).use(anyLong(), any(), anyInt());
    }

    @Test
    void aSpentMonthHasNoRetryAfter() {
        key("spent", new ApiKey(3, "pro", 300, 10));
        when(keys.use(eq(3L), any(), eq(10))).thenReturn(OptionalInt.empty());
        var spent = send(STATS, "spent", "192.0.2.6");
        assertError(spent, 429, "MONTHLY_QUOTA_EXCEEDED");
        assertHeaders(spent, 429, "300", "299", "0");
        assertThat(spent).doesNotContainHeader("Retry-After");
    }

    private void key(String text, ApiKey key) {
        when(keys.findActive(ApiKey.hash(text))).thenReturn(Optional.of(key));
    }

    private MvcTestResult send(String url, String key, String address) {
        var request = mvc.get().uri(url).with(r -> {
            r.setRemoteAddr(address);
            return r;
        });
        return (key == null ? request : request.header("X-API-Key", key)).exchange();
    }

    private static void assertError(MvcTestResult result, int status, String code) {
        assertThat(result).hasStatus(status).hasContentType("application/problem+json")
                .bodyJson().extractingPath("$.code").isEqualTo(code);
    }

    private static void assertHeaders(MvcTestResult result, int status, String limit, String minute, String month) {
        assertThat(result).hasStatus(status).hasHeader("X-RateLimit-Limit", limit)
                .hasHeader("X-RateLimit-Remaining", minute).hasHeader("X-Requests-Remaining", month);
    }
}
