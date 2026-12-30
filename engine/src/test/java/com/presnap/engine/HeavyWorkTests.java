package com.presnap.engine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import com.presnap.engine.player.PlayerRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** One slow calculation fills the server here, so the next one is refused. */
@SpringBootTest(properties = {"spring.cache.type=caffeine", "PRESNAP_MAX_HEAVY_REQUESTS=1"})
@AutoConfigureMockMvc
class HeavyWorkTests {
    private static final String ID = "00-0036963";
    private static final String STATS = "/api/v1/players/" + ID + "/stats?season=2025&beforeWeek=";

    @Autowired MockMvcTester mvc;
    @MockitoSpyBean PlayerRepository players;

    @Test
    void refusesExtraWorkButStillServesSavedAnswersAndQuickRequests() throws Exception {
        assertThat(mvc.get().uri(STATS + 3)).hasStatusOk();
        var started = new CountDownLatch(1);
        var finish = new CountDownLatch(1);
        doAnswer(call -> {
            started.countDown();
            finish.await(10, TimeUnit.SECONDS);
            return call.callRealMethod();
        }).when(players).gamesBefore(eq(ID), eq(2025), eq(4));

        var slow = CompletableFuture.supplyAsync(() -> mvc.get().uri(STATS + 4).exchange());
        try {
            assertThat(started.await(10, TimeUnit.SECONDS)).isTrue();
            assertThat(mvc.get().uri(STATS + 5)).hasStatus(503).hasHeader("Retry-After", "3")
                    .bodyJson().extractingPath("$.code").isEqualTo("SERVER_BUSY");
            assertThat(mvc.get().uri(STATS + 3)).hasStatusOk();
            assertThat(mvc.get().uri("/api/v1/players?name=amon")).hasStatusOk();
        } finally {
            finish.countDown();
        }
        assertThat(slow.get(10, TimeUnit.SECONDS)).hasStatusOk();
        // The refusal was not saved, and the place is free again.
        assertThat(mvc.get().uri(STATS + 5)).hasStatusOk();
    }

    @Test
    void oneRequestTakesOnePlaceAndGivesItBackAfterAnError() {
        var heavy = new HeavyWork(1);
        assertThat(heavy.<String>run(() -> heavy.run(() -> "stats inside a matchup"))).isEqualTo("stats inside a matchup");
        assertThatThrownBy(() -> heavy.run(() -> { throw new IllegalStateException("failed"); }))
                .isInstanceOf(IllegalStateException.class);
        assertThat(heavy.<String>run(() -> "next")).isEqualTo("next");
    }
}
