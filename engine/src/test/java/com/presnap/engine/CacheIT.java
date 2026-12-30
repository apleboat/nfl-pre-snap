package com.presnap.engine;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.HashSet;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.cache.CacheManager;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.transaction.annotation.Transactional;

/** Every cached route on PostgreSQL. Run by database/test-migrations.sh. */
@SpringBootTest(properties = {"spring.profiles.active=integration", "spring.autoconfigure.exclude=",
        "spring.cache.type=caffeine", "PRESNAP_INTERNAL_SECRET=test-secret"})
@AutoConfigureMockMvc
@Transactional
class CacheIT {
    private static final String PLAYER = "/api/v1/players/saved/";
    // Each pair of neighbours differs in one option only.
    private static final String[] URLS = {
            PLAYER + "matchup?season=2018&week=9", PLAYER + "matchup?season=2018&week=9&includeActual=true",
            PLAYER + "matchup?season=2018&week=10", PLAYER + "matchup?season=2018&week=10&includeActual=true",
            PLAYER + "matchup?season=2018&week=10&without=peer",
            PLAYER + "matchup?season=2018&week=10&without=peer&includeActual=true",
            PLAYER + "stats?season=2018&beforeWeek=10", PLAYER + "stats?season=2018&beforeWeek=10&includeActual=true",
            PLAYER + "stats?season=2018&fullSeason=true",
            PLAYER + "similar-matchups?season=2018&week=10", PLAYER + "teammate-absence?season=2018&week=10&without=peer",
            PLAYER + "replay?season=2018", PLAYER + "replay?season=2018&includeActual=true",
            "/api/v1/teams/GB/defense?season=2018&beforeWeek=9", "/api/v1/teams/GB/defense?season=2018&beforeWeek=10",
            "/api/v1/teams/DET/defense?season=2018&beforeWeek=10",
            "/api/v1/teams/DET/players?season=2018&week=9", "/api/v1/teams/DET/players?season=2018&week=10",
            "/api/v1/signals?season=2018&week=10", "/api/v1/signals?season=2018&week=10&includeActual=true",
            "/api/v1/signals?season=2018&week=10&size=5", "/api/v1/signals?season=2018&week=10&page=1",
            "/api/v1/seasons", "/api/v1/seasons/2018/players"};

    @Autowired MockMvcTester mvc;
    @Autowired JdbcTemplate db;
    @Autowired CacheManager caches;

    @BeforeEach
    void seed() {
        clear();
        db.update("""
                INSERT INTO nfl.players(gsis_id,pfr_id,display_name,position)
                VALUES ('saved','saved','Saved Receiver','WR'),('peer','peer','Teammate','TE')
                """);
        db.update("""
                INSERT INTO nfl.schedules(game_id,season,week,game_type,home_team,away_team,home_score,away_score)
                SELECT 'saved-'||n,2018,n,'REG','DET','GB',20+n,10+n FROM generate_series(1,11) n
                """);
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,team,position,player_display_name,
                                            targets,target_share,receiving_yards)
                SELECT id,'saved-'||n,2018,n,'REG','DET',CASE id WHEN 'saved' THEN 'WR' ELSE 'TE' END,id,
                       CASE WHEN n>=7 THEN 14 ELSE 2 END,CASE WHEN n>=7 THEN .4 ELSE .1 END,10*n
                FROM generate_series(1,11) n CROSS JOIN (VALUES ('saved'),('peer')) p(id) WHERE id='saved' OR n<>4
                """);
    }

    @Test
    void savedAnswersMatchFreshOnesAndLastUntilCleared() throws Exception {
        var fresh = new HashMap<String, String>();
        for (String url : URLS) {
            clear();
            fresh.put(url, body(url));
        }
        assertThat(new HashSet<>(fresh.values())).hasSameSizeAs(URLS);

        // Fill every cache together, so options that shared a key would now return each other's answer.
        clear();
        for (int round = 0; round < 2; round++) {
            for (String url : URLS) assertThat(body(url)).as(url).isEqualTo(fresh.get(url));
        }

        db.update("UPDATE nfl.player_week SET targets=50,receiving_yards=500 WHERE season=2018");
        db.update("UPDATE nfl.schedules SET home_score=99,away_score=98 WHERE season=2018");
        for (String url : URLS) assertThat(body(url)).as(url).isEqualTo(fresh.get(url));

        assertThat(mvc.post().uri("/internal/cache/clear").header("X-Internal-Secret", "test-secret")).hasStatus(200);
        for (String url : new String[]{URLS[0], URLS[1], URLS[6], URLS[12], URLS[13], URLS[16]}) {
            assertThat(body(url)).as(url).isNotEqualTo(fresh.get(url));
        }
    }

    private void clear() {
        caches.getCacheNames().forEach(name -> caches.getCache(name).clear());
    }

    private String body(String url) throws Exception {
        var result = mvc.get().uri(url).exchange();
        assertThat(result).as(url).hasStatusOk();
        return result.getResponse().getContentAsString();
    }
}
