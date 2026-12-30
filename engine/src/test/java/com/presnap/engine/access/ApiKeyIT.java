package com.presnap.engine.access;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/**
 * Signs in as presnap_api, the deployed account, so a missing grant or its read-only default fails here first.
 * That account can't delete, so each test uses its own email. The database is thrown away afterwards.
 */
@SpringBootTest(properties = {"spring.profiles.active=integration", "spring.autoconfigure.exclude=",
        "spring.flyway.enabled=false", "spring.datasource.username=presnap_api", "spring.cache.type=caffeine",
        "spring.datasource.password=${PRESNAP_TEST_API_PASSWORD}",
        "PRESNAP_API_KEY_REQUIRED=true", "PRESNAP_INTERNAL_SECRET=test-secret"})
@AutoConfigureMockMvc
class ApiKeyIT {
    private static final String COUNTED = "/api/v1/signals?season=2099&week=1";
    private static final String MONTH = YearMonth.now(ZoneOffset.UTC).toString();

    @Autowired MockMvcTester mvc;
    @Autowired JdbcTemplate db;
    @Autowired ApiKeyRepository keys;
    @Autowired PlatformTransactionManager transactions;
    @Autowired JsonMapper json;

    @Test
    void createsAStarterKeyOnceAndStoresOnlyItsHash() {
        String email = email();
        var created = create("test-secret", " " + email.toUpperCase() + " ");
        assertThat(created).hasStatus(201).hasHeader("Cache-Control", "no-store");
        String key = text(created, "apiKey");
        assertThat(key).matches("ps_live_[0-9a-f]{64}");

        var row = db.queryForMap("SELECT * FROM public.api_keys WHERE owner_email = ?", email);
        assertThat(row).containsEntry("key_prefix", key.substring(0, 12)).containsEntry("key_hash", ApiKey.hash(key))
                .containsEntry("plan", "starter").containsEntry("per_minute_limit", 60)
                .containsEntry("monthly_limit", 5000).containsEntry("active", true);
        assertThat(row.toString()).doesNotContain(key);

        assertError(create("test-secret", email), 409, "EMAIL_ALREADY_REGISTERED");
        assertHeaders(send(COUNTED, key), "60", "59", "4999");

        write("UPDATE public.api_keys SET active = false WHERE owner_email = ?", email);
        assertError(send(COUNTED, key), 401, "INVALID_API_KEY");
        assertThat(create("test-secret", email)).hasStatus(201);
    }

    @Test
    void creationNeedsTheSecretAndARealEmail() {
        assertError(create("wrong", email()), 401, "INVALID_INTERNAL_SECRET");
        assertError(create(null, email()), 401, "INVALID_INTERNAL_SECRET");
        for (String bad : new String[]{"", "nobody", "a@b", "a b@example.com", "x".repeat(250) + "@example.com"}) {
            assertError(create("test-secret", bad), 400, "INVALID_PARAMETER");
        }
    }

    @Test
    void refusesMissingAndUnknownKeys() {
        assertError(mvc.get().uri(COUNTED).exchange(), 401, "MISSING_API_KEY");
        assertError(send(COUNTED, "ps_live_unknown"), 401, "INVALID_API_KEY");
        assertThat(mvc.get().uri("/actuator/health")).hasStatusOk();
    }

    @Test
    void discoveryStaysFreeAfterTheMonthIsSpent() {
        String key = text(create("test-secret", email()), "apiKey");
        long id = id(key);
        write("INSERT INTO public.api_key_monthly_usage VALUES (?, ?, 4999)", id, MONTH);
        // Last month's total must not count.
        write("INSERT INTO public.api_key_monthly_usage VALUES (?, '2020-01', 5000)", id);

        for (String free : new String[]{"/api/v1/players?name=zzz", "/api/v1/seasons", "/api/v1/seasons/current"}) {
            assertThat(send(free, key)).hasStatusOk().hasHeader("X-Requests-Remaining", "1");
        }
        assertThat(send("/api/v1/teams/DET/players?season=2099", key)).hasStatus(404)
                .hasHeader("X-Requests-Remaining", "1");
        assertHeaders(send("/api/v1/seasons/2099/players", key), "60", "55", "0");

        var spent = send(COUNTED, key);
        assertError(spent, 429, "MONTHLY_QUOTA_EXCEEDED");
        assertThat(spent).hasHeader("X-Requests-Remaining", "0").doesNotContainHeader("Retry-After");
        assertThat(send("/api/v1/seasons", key)).hasStatusOk();
        assertThat(keys.used(id, MONTH)).isEqualTo(5000);
    }

    @Test
    void minuteLimitComesFromTheKeyAndSparesTheMonth() {
        String key = text(create("test-secret", email()), "apiKey");
        write("UPDATE public.api_keys SET per_minute_limit = 1 WHERE id = ?", id(key));
        assertHeaders(send(COUNTED, key), "1", "0", "4999");
        var limited = send(COUNTED, key);
        assertError(limited, 429, "RATE_LIMIT_EXCEEDED");
        assertThat(limited).containsHeader("Retry-After").hasHeader("X-Requests-Remaining", "4999");
        assertThat(keys.used(id(key), MONTH)).isEqualTo(1);
    }

    @Test
    void savedAnswersStillCountAndNeedAKey() {
        String saved = "/api/v1/signals?season=2099&week=10";
        String key = text(create("test-secret", email()), "apiKey");
        assertHeaders(send(saved, key), "60", "59", "4999");
        assertHeaders(send(saved, key), "60", "58", "4998");
        assertThat(keys.used(id(key), MONTH)).isEqualTo(2);
        assertError(mvc.get().uri(saved).exchange(), 401, "MISSING_API_KEY");
    }

    @Test
    void parallelRequestsCannotPassTheMonthlyLimit() {
        long id = id(text(create("test-secret", email()), "apiKey"));
        long allowed = IntStream.range(0, 40).parallel().filter(n -> keys.use(id, MONTH, 10).isPresent()).count();
        assertThat(allowed).isEqualTo(10);
        assertThat(keys.used(id, MONTH)).isEqualTo(10);
    }

    @Test
    void theApiAccountStillCannotChangeNflData() {
        assertThatThrownBy(() -> write("UPDATE nfl.schedules SET week = 1")).hasStackTraceContaining("permission denied");
    }

    private void write(String sql, Object... values) {
        new TransactionTemplate(transactions).executeWithoutResult(status -> {
            db.execute("SET TRANSACTION READ WRITE");
            db.update(sql, values);
        });
    }

    private long id(String key) {
        return keys.findActive(ApiKey.hash(key)).orElseThrow().id();
    }

    private static String email() {
        return UUID.randomUUID() + "@example.com";
    }

    private MvcTestResult create(String secret, String email) {
        var request = mvc.post().uri("/internal/api-keys").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\"}");
        return (secret == null ? request : request.header("X-Internal-Secret", secret)).exchange();
    }

    private MvcTestResult send(String url, String key) {
        return mvc.get().uri(url).header("X-API-Key", key).exchange();
    }

    private String text(MvcTestResult result, String field) {
        try {
            return json.readTree(result.getResponse().getContentAsString()).get(field).asString();
        } catch (java.io.UnsupportedEncodingException e) {
            throw new AssertionError(e);
        }
    }

    private static void assertError(MvcTestResult result, int status, String code) {
        assertThat(result).hasStatus(status).hasContentType("application/problem+json")
                .bodyJson().extractingPath("$.code").isEqualTo(code);
    }

    private static void assertHeaders(MvcTestResult result, String limit, String minute, String month) {
        assertThat(result).hasStatusOk().hasHeader("X-RateLimit-Limit", limit)
                .hasHeader("X-RateLimit-Remaining", minute).hasHeader("X-Requests-Remaining", month);
    }
}
