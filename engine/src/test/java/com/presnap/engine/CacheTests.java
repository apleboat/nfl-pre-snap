package com.presnap.engine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.OptionalInt;
import java.util.stream.IntStream;

import com.github.benmanes.caffeine.cache.Cache;
import com.presnap.engine.access.ApiKey;
import com.presnap.engine.access.ApiKeyRepository;
import com.presnap.engine.player.PlayerRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.cache.CacheManager;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** Saved answers without a database. CacheIT covers the services that need PostgreSQL. */
@SpringBootTest(properties = {"spring.cache.type=caffeine", "PRESNAP_API_KEY_REQUIRED=true",
        "PRESNAP_INTERNAL_SECRET=test-secret"})
@AutoConfigureMockMvc
class CacheTests {
    private static final String ID = "00-0036963";
    private static final String STATS = "/api/v1/players/" + ID + "/stats?season=2025";

    @Autowired MockMvcTester mvc;
    @Autowired CacheManager caches;
    @MockitoSpyBean PlayerRepository players;
    @MockitoBean ApiKeyRepository keys;

    @BeforeEach
    void start() {
        caches.getCacheNames().forEach(name -> caches.getCache(name).clear());
        when(keys.findActive(ApiKey.hash("good"))).thenReturn(Optional.of(new ApiKey(1, "starter", 1000, 5000)));
        when(keys.use(eq(1L), any(), eq(5000))).thenReturn(OptionalInt.of(1), OptionalInt.of(2), OptionalInt.empty());
    }

    @Test
    void aRepeatIsServedFromMemoryButStillNeedsAKeyAndCounts() throws Exception {
        String first = body(send(STATS));
        var second = send(STATS);
        assertThat(body(second)).isEqualTo(first);
        assertThat(second).hasHeader("X-Requests-Remaining", "4998");
        verify(players, times(1)).gamesBefore(ID, 2025, 19);
        verify(keys, times(2)).use(eq(1L), any(), eq(5000));

        assertThat(mvc.get().uri(STATS)).hasStatus(401);
        assertThat(mvc.get().uri(STATS).header("X-API-Key", "bad")).hasStatus(401);
        // The third use is over the monthly quota, even though the answer is in memory.
        assertThat(send(STATS)).hasStatus(429);
    }

    @Test
    void cutoffsAndFullSeasonNeverShareAnAnswer() {
        when(keys.use(eq(1L), any(), anyInt())).thenReturn(OptionalInt.of(1));
        for (int round = 0; round < 2; round++) {
            assertThat(send(STATS + "&beforeWeek=5")).bodyJson().extractingPath("$.sampleSize").isEqualTo(4);
            assertThat(send(STATS + "&beforeWeek=10")).bodyJson().extractingPath("$.sampleSize").isEqualTo(8);
            assertThat(send(STATS + "&fullSeason=true")).bodyJson().extractingPath("$.sampleSize").isEqualTo(17);
        }
        verify(players, times(3)).gamesBefore(eq(ID), eq(2025), anyInt());
    }

    @Test
    void requestsAtTheSameTimeShareOneCalculation() {
        when(keys.use(eq(1L), any(), anyInt())).thenReturn(OptionalInt.of(1));
        doAnswer(call -> {
            Thread.sleep(200);
            return call.callRealMethod();
        }).when(players).gamesBefore(ID, 2025, 7);
        assertThat(IntStream.range(0, 8).parallel().filter(n -> send(STATS + "&beforeWeek=7")
                .getResponse().getStatus() == 200).count()).isEqualTo(8);
        verify(players, times(1)).gamesBefore(ID, 2025, 7);
    }

    @Test
    void clearingNeedsTheSecretAndForgetsEveryAnswer() {
        send(STATS);
        assertThat(mvc.post().uri("/internal/cache/clear")).hasStatus(401);
        assertThat(clear("wrong")).hasStatus(401).bodyJson().extractingPath("$.code").isEqualTo("INVALID_INTERNAL_SECRET");
        send(STATS);
        verify(players, times(1)).gamesBefore(ID, 2025, 19);

        assertThat(clear("test-secret")).hasStatus(200);
        when(keys.use(eq(1L), any(), anyInt())).thenReturn(OptionalInt.of(1));
        send(STATS);
        verify(players, times(2)).gamesBefore(ID, 2025, 19);
    }

    @Test
    void everyCacheHasALimit() {
        assertThat(limit("playerStats")).isEqualTo(1000);
        assertThat(CacheConfiguration.LARGE).allSatisfy(name -> assertThat(limit(name)).isEqualTo(100));
    }

    private long limit(String name) {
        return ((Cache<?, ?>) caches.getCache(name).getNativeCache()).policy().eviction().orElseThrow().getMaximum();
    }

    private MvcTestResult send(String url) {
        return mvc.get().uri(url).header("X-API-Key", "good").exchange();
    }

    private MvcTestResult clear(String secret) {
        return mvc.post().uri("/internal/cache/clear").header("X-Internal-Secret", secret).exchange();
    }

    private static String body(MvcTestResult result) throws Exception {
        assertThat(result).hasStatusOk();
        return result.getResponse().getContentAsString();
    }
}
