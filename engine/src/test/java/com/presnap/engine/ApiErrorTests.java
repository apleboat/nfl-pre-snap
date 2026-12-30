package com.presnap.engine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.presnap.engine.player.PlayerSearchService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** Every error has the same fields, whoever raised it: a controller, Spring or a filter. */
@SpringBootTest
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class ApiErrorTests {
    private static final String STATS = "/api/v1/players/00-0036963/stats";

    @Autowired MockMvcTester mvc;
    @MockitoBean PlayerSearchService search;

    @Test
    void controllerErrorsKeepTheirDetail() {
        expect(mvc.get().uri(STATS + "?beforeWeek=19").exchange(), 400, "Bad Request", "INVALID_PARAMETER",
                "beforeWeek must be 1–18", STATS);
        expect(mvc.get().uri("/api/v1/players/00-0000000/stats").exchange(), 404, "Not Found", "PLAYER_NOT_FOUND",
                "Unknown player 00-0000000", "/api/v1/players/00-0000000/stats");
    }

    @Test
    void springErrorsNameTheParameter() {
        expect(mvc.get().uri(STATS + "?season=abc").exchange(), 400, "Bad Request", "INVALID_PARAMETER", "season", STATS);
        String absence = "/api/v1/players/00-0036963/teammate-absence";
        expect(mvc.get().uri(absence).exchange(), 400, "Bad Request", "INVALID_PARAMETER", "season", absence);
        expect(mvc.post().uri(STATS).exchange(), 405, "Method Not Allowed", "METHOD_NOT_ALLOWED", "POST", STATS);
    }

    @Test
    void removedRoutesAnswer404() {
        for (String path : new String[]{"/api/ping", "/api/players", "/api/players/00-0036963/stats",
                "/api/v1/ping", "/api/v1/players/00-0036963/receiving", "/api/v1/players/00-0036963/trends"}) {
            expect(mvc.get().uri(path).exchange(), 404, "Not Found", "NOT_FOUND", "", path);
        }
    }

    @Test
    void unlistedWebsitesGetTheSameShape() {
        expect(mvc.get().uri(STATS).header("Origin", "https://example.org").exchange(), 403, "Forbidden",
                "ORIGIN_NOT_ALLOWED", "website", STATS);
    }

    @Test
    void crashesHideTheCauseButLogIt(CapturedOutput output) {
        when(search.search(any())).thenThrow(new IllegalStateException("password for db-host"));
        expect(mvc.get().uri("/api/v1/players").exchange(), 500, "Internal Server Error", "INTERNAL_ERROR",
                "The request could not be completed.", "/api/v1/players");
        assertThat(output).contains("password for db-host");
    }

    private void expect(MvcTestResult result, int status, String title, String code, String detail, String path) {
        assertThat(result).hasStatus(status).hasContentType("application/problem+json").bodyJson().satisfies(json -> {
            assertThat(json).extractingPath("$.type").isEqualTo("about:blank");
            assertThat(json).extractingPath("$.title").isEqualTo(title);
            assertThat(json).extractingPath("$.status").isEqualTo(status);
            assertThat(json).extractingPath("$.detail").asString().contains(detail).doesNotContain("password");
            assertThat(json).extractingPath("$.instance").isEqualTo(path);
            assertThat(json).extractingPath("$.code").isEqualTo(code);
        });
    }
}
