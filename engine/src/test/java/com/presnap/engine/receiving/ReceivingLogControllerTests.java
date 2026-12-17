package com.presnap.engine.receiving;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/**
 * Starts the whole app (with the real bundled CSV) and sends fake HTTP requests
 * through MockMvc, so no real server or port is needed.
 */
@SpringBootTest
@AutoConfigureMockMvc
class ReceivingLogControllerTests {

    // Amon-Ra St. Brown in the nflverse 2025 sample.
    private static final String ST_BROWN = "00-0036963";

    @Autowired
    private MockMvcTester mvc;

    @Test
    void returnsWeeklyLogWithSeasonTotals() {
        assertThat(mvc.get().uri("/api/players/{id}/receiving", ST_BROWN))
                .hasStatusOk()
                .bodyJson()
                .satisfies(json -> {
                    assertThat(json).extractingPath("$.playerName").isEqualTo("Amon-Ra St. Brown");
                    assertThat(json).extractingPath("$.season").isEqualTo(2025);
                    assertThat(json).extractingPath("$.totals.games").isEqualTo(17);
                    assertThat(json).extractingPath("$.totals.receivingYards").isEqualTo(1401);
                    assertThat(json).extractingPath("$.games[0].week").isEqualTo(1);
                    assertThat(json).extractingPath("$.games[0].opponent").isEqualTo("GB");
                    assertThat(json).extractingPath("$.games[0].receivingYards").isEqualTo(45);
                });
    }

    @Test
    void includesSnapShareForEachGame() {
        // Week 13: St. Brown left early and played 6% of offensive snaps.
        assertThat(mvc.get().uri("/api/players/{id}/receiving", ST_BROWN))
                .hasStatusOk()
                .bodyJson()
                .satisfies(json -> {
                    assertThat(json).extractingPath("$.games[?(@.week == 13)].offenseSnapShare")
                            .asArray().containsExactly(0.06);
                    assertThat(json).extractingPath("$.games[0].offenseSnaps").isNotNull();
                });
    }

    @Test
    void unknownPlayerReturns404() {
        assertThat(mvc.get().uri("/api/players/{id}/receiving", "00-0000000"))
                .hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void seasonWithoutSampleDataReturns404() {
        assertThat(mvc.get().uri("/api/players/{id}/receiving?season=2024", ST_BROWN))
                .hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void nonNumericSeasonReturns400() {
        assertThat(mvc.get().uri("/api/players/{id}/receiving?season=abc", ST_BROWN))
                .hasStatus(HttpStatus.BAD_REQUEST);
    }
}
