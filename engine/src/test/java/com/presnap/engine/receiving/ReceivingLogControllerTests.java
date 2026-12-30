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
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats", ST_BROWN))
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
    void beforeWeekTenSkipsTheByeAndHidesAllLaterResultsAndWarnings() {
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats?beforeWeek=10", ST_BROWN))
                .hasStatusOk().bodyJson().satisfies(json -> {
                    assertThat(json).extractingPath("$.cutoffWeek").isEqualTo(10);
                    assertThat(json).extractingPath("$.sampleSize").isEqualTo(8);
                    assertThat(json).extractingPath("$.excludedFutureWeeks").asArray()
                            .containsExactly(10, 11, 12, 13, 14, 15, 16, 17, 18);
                    assertThat(json).extractingPath("$.games[*].week").asArray()
                            .containsExactly(1, 2, 3, 4, 5, 6, 7, 9);
                    assertThat(json).extractingPath("$.totals.games").isEqualTo(8);
                    assertThat(json).extractingPath("$.totals.targets").isEqualTo(74);
                    assertThat(json).extractingPath("$.totals.receptions").isEqualTo(59);
                    assertThat(json).extractingPath("$.totals.receivingYards").isEqualTo(635);
                    assertThat(json).extractingPath("$.totals.receivingTds").isEqualTo(7);
                    assertThat(json).extractingPath("$.totals.yardsPerGame").isEqualTo(79.4);
                    assertThat(json).extractingPath("$.totals.healthySnapAvg").isEqualTo(79.4);
                    assertThat(json).extractingPath("$.caveats").asArray().isEmpty();
                });
    }

    @Test
    void weekOneHasNoGamesOrAverages() {
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats?beforeWeek=1", ST_BROWN))
                .hasStatusOk().bodyJson().satisfies(json -> {
                    assertThat(json).extractingPath("$.sampleSize").isEqualTo(0);
                    assertThat(json).extractingPath("$.games").asArray().isEmpty();
                    assertThat(json).extractingPath("$.totals.yardsPerGame").isNull();
                    assertThat(json).extractingPath("$.totals.healthySnapAvg").isNull();
                    assertThat(json).extractingPath("$.caveats").asArray().hasSize(1);
                });
    }

    @Test
    void smallSampleWarningStopsAtFourGames() {
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats?beforeWeek=4", ST_BROWN))
                .hasStatusOk().bodyJson().extractingPath("$.caveats[0]").asString().contains("Small sample");
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats?beforeWeek=5", ST_BROWN))
                .hasStatusOk().bodyJson().extractingPath("$.caveats").asArray().isEmpty();
    }

    @Test
    void invalidWeekReturns400() {
        for (String week : new String[]{"0", "19", "abc"}) {
            assertThat(mvc.get().uri("/api/v1/players/{id}/stats?beforeWeek={week}", ST_BROWN, week))
                    .hasStatus(HttpStatus.BAD_REQUEST);
        }
    }

    @Test
    void includesSnapShareForEachGame() {
        // Week 13: St. Brown left early and played 6% of offensive snaps.
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats", ST_BROWN))
                .hasStatusOk()
                .bodyJson()
                .satisfies(json -> {
                    assertThat(json).extractingPath("$.cutoffWeek").isNull();
                    assertThat(json).extractingPath("$.excludedFutureWeeks").asArray().isEmpty();
                    assertThat(json).extractingPath("$.totals.yardsPerGame").isEqualTo(82.4);
                    assertThat(json).extractingPath("$.totals.healthySnapAvg").isEqualTo(87.6);
                    assertThat(json).extractingPath("$.caveats[0]").asString().contains("Week 13", "6%");
                    assertThat(json).extractingPath("$.games[?(@.week == 13)].offenseSnapShare")
                            .asArray().containsExactly(0.06);
                    assertThat(json).extractingPath("$.games[0].offenseSnaps").isNotNull();
                });
    }

    @Test
    void actualResultIsAbsentUnlessRequestedAndNeedsAWeek() {
        for (String query : new String[]{"", "?beforeWeek=10", "?beforeWeek=10&includeActual=false"}) {
            assertThat(mvc.get().uri("/api/v1/players/" + ST_BROWN + "/stats" + query))
                    .hasStatusOk().bodyJson().doesNotHavePath("$.actual");
        }
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats?includeActual=true", ST_BROWN))
                .hasStatus(HttpStatus.BAD_REQUEST);
    }

    @Test
    void unknownPlayerReturns404() {
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats", "00-0000000"))
                .hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void knownPlayerWithoutGamesHasAnEmptyWindow() {
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats?season=2024", ST_BROWN))
                .hasStatusOk().bodyJson().extractingPath("$.sampleSize").isEqualTo(0);
    }

    @Test
    void nonNumericSeasonReturns400() {
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats?season=abc", ST_BROWN))
                .hasStatus(HttpStatus.BAD_REQUEST);
    }

    @Test
    void fullSeasonReturnsEveryGameAndRejectsACutoff() {
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats?season=2025&fullSeason=true", ST_BROWN))
                .hasStatusOk().bodyJson().satisfies(json -> {
                    assertThat(json).extractingPath("$.sampleSize").isEqualTo(17);
                    assertThat(json).extractingPath("$.cutoffWeek").isNull();
                    assertThat(json).extractingPath("$.totals.receivingYards").isEqualTo(1401);
                });
        for (String cutoff : new String[]{"beforeWeek=6", "week=6"}) {
            assertThat(mvc.get().uri("/api/v1/players/" + ST_BROWN + "/stats?fullSeason=true&" + cutoff))
                    .hasStatus(HttpStatus.BAD_REQUEST).bodyJson().extractingPath("$.code").isEqualTo("INVALID_PARAMETER");
        }
        assertThat(mvc.get().uri("/api/v1/players/{id}/stats?fullSeason=false&beforeWeek=6", ST_BROWN))
                .hasStatusOk().bodyJson().extractingPath("$.sampleSize").isEqualTo(5);
    }
}
