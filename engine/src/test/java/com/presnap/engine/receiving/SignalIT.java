package com.presnap.engine.receiving;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/** Run by database/test-migrations.sh on its disposable PostgreSQL database. */
@SpringBootTest(properties = {"spring.profiles.active=integration", "spring.autoconfigure.exclude="})
@AutoConfigureMockMvc
@Transactional
class SignalIT {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;

    /** Weeks 1-3 and 5-8 with a Week 4 bye. Usage rises from Week 6. Weeks 9 and 10 are the future. */
    @BeforeEach
    void seed() {
        db.update("INSERT INTO nfl.players(gsis_id,pfr_id,display_name,position) VALUES ('sig','sig-pfr','Signal Receiver','WR')");
        db.update("INSERT INTO nfl.schedules(game_id) SELECT 'sig-' || n FROM generate_series(1,12) n");
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,position,targets,target_share)
                SELECT 'sig','sig-'||n,2023,n,'REG','WR',
                       CASE WHEN n >= 6 THEN 10 ELSE 5 END, CASE WHEN n >= 6 THEN 0.3 ELSE 0.15 END
                FROM unnest(array[1,2,3,5,6,7,8]) n
                """);
        db.update("""
                INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,offense_snaps,offense_pct)
                SELECT 'sig-'||n,'sig-pfr',2023,n,'REG',50,CASE WHEN n >= 6 THEN 0.9 ELSE 0.6 END
                FROM unnest(array[1,2,3,5,6,7,8]) n
                """);
    }

    private String response(int week) throws Exception {
        return mvc.perform(get("/api/v1/players/sig/stats?season=2023&beforeWeek=" + week))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    @Test
    void comparesTheLastThreeGamesWithEarlierOnesFromPostgres() throws Exception {
        mvc.perform(get("/api/v1/players/sig/stats?season=2023&beforeWeek=9"))
                .andExpect(jsonPath("$.signals[*].metric").value(contains("targets", "targetShare", "offenseSnapShare")))
                .andExpect(jsonPath("$.signals[0].direction").value("up"))
                .andExpect(jsonPath("$.signals[0].recentAverage").value(10.0))
                .andExpect(jsonPath("$.signals[0].earlierAverage").value(5.0))
                .andExpect(jsonPath("$.signals[0].recentWeeks").value(contains(6, 7, 8)))
                .andExpect(jsonPath("$.signals[0].earlierWeeks").value(contains(1, 2, 3, 5)))
                .andExpect(jsonPath("$.signals[1].change").value(0.15))
                .andExpect(jsonPath("$.signals[2].explanation").value(
                        "Offensive snap share is up: 90.0% in the last 3 games (Weeks 6, 7, 8), "
                                + "compared with 60.0% in the 4 earlier games this season."));
    }

    @Test
    void selectedAndLaterGamesCannotChangeSignals() throws Exception {
        String before = response(9);
        assertThat(before).contains("\"metric\":\"targets\"");
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,position,targets,target_share)
                VALUES ('sig','sig-9',2023,9,'REG','QB',0,0), ('sig','sig-10',2023,10,'REG','QB',0,0),
                       ('sig','sig-11',2022,8,'REG','WR',40,0.9), ('sig','sig-12',2023,8,'POST','WR',40,0.9)
                """);
        db.update("""
                INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,offense_snaps,offense_pct)
                VALUES ('sig-9','sig-pfr',2023,9,'REG',1,0.01), ('sig-10','sig-pfr',2023,10,'REG',1,0.01)
                """);
        assertThat(response(9)).isEqualTo(before);
        db.update("UPDATE nfl.player_week SET targets=99, target_share=1 WHERE player_id='sig' AND season=2023 AND week>=9");
        assertThat(response(9)).isEqualTo(before);
        // The added games do count once the cutoff moves past them.
        assertThat(response(11)).isNotEqualTo(before);
    }

    @Test
    void returnsAnEmptyListForTooFewGamesOrNoNotableChange() throws Exception {
        // Five games before Week 7, even though Week 6 already jumped.
        mvc.perform(get("/api/v1/players/sig/stats?season=2023&beforeWeek=7"))
                .andExpect(jsonPath("$.sampleSize").value(5)).andExpect(jsonPath("$.signals").isArray())
                .andExpect(jsonPath("$.signals").isEmpty());
        db.update("UPDATE nfl.player_week SET targets=6, target_share=0.2 WHERE player_id='sig'");
        db.update("UPDATE nfl.snaps SET offense_pct=0.8 WHERE pfr_player_id='sig-pfr'");
        mvc.perform(get("/api/v1/players/sig/stats?season=2023&beforeWeek=9"))
                .andExpect(jsonPath("$.sampleSize").value(7)).andExpect(jsonPath("$.signals").isEmpty());
    }
    private void context() {
        db.update("INSERT INTO nfl.teams(team_abbr) VALUES ('DET'),('GB') ON CONFLICT DO NOTHING");
        db.update("UPDATE nfl.player_week SET team='DET' WHERE player_id='sig'");
        db.update("""
                INSERT INTO nfl.players(gsis_id,pfr_id,display_name,position) VALUES
                ('mate','mate','Other Receiver','WR'),('out','out','Regular','TE'),('qb','qb','Passer','QB')
                """);
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,position,targets,team)
                SELECT id,game_id,season,week,'REG',pos,CASE WHEN week>=6 THEN 1 ELSE 8 END,'DET'
                FROM nfl.player_week CROSS JOIN (VALUES ('mate','WR'),('qb','QB')) p(id,pos)
                WHERE player_id='sig'
                """);
        db.update("""
                INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,team,offense_snaps,defense_snaps,st_snaps)
                SELECT game_id,'out',season,week,'REG','DET',CASE WHEN week>=6 THEN 0 ELSE 25 END,0,0
                FROM nfl.player_week WHERE player_id='sig'
                """);
        db.update("""
                INSERT INTO nfl.plays(game_id,play_id,season,week,season_type,posteam,passer_player_id,
                                      receiver_player_id,complete_pass,receiving_yards)
                SELECT game_id,n,season,week,'REG','DET','qb','sig',1,10
                FROM nfl.player_week CROSS JOIN generate_series(1,10) n
                WHERE player_id='sig' AND (week>=6 OR n<=2)
                """);
    }

    private String weekly(String params) throws Exception {
        return mvc.perform(get("/api/v1/signals?season=2023&week=9" + params))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    @Test
    void reportsSharedGamesAbsenceAndPairOnlyWhenCovered() throws Exception {
        context();
        assertThat(response(8)).contains("Signals start at Week 9.").contains("\"signals\":[]");
        mvc.perform(get("/api/v1/players/sig/stats?season=2023&week=9"))
                .andExpect(jsonPath("$.teammates[0].player.playerId").value("mate"))
                .andExpect(jsonPath("$.teammates[0].change.direction").value("down"))
                .andExpect(jsonPath("$.absences[0].recentWeeks").value(contains(6,7,8)))
                .andExpect(jsonPath("$.connections[0].recent.completions").value(30))
                .andExpect(jsonPath("$.connections[0].recent.yards").value(300))
                .andExpect(jsonPath("$.connections[0].change").value(8));
        db.update("DELETE FROM nfl.snaps WHERE pfr_player_id='out' AND week=7");
        db.update("DELETE FROM nfl.plays WHERE game_id='sig-7'");
        db.update("UPDATE nfl.player_week SET targets=NULL WHERE player_id='sig' AND week=8");
        assertThat(response(9)).contains("\"absences\":[]", "\"connections\":[]", "unavailable",
                "\"missingMetrics\":[\"targets\"]", "\"metric\":\"targetShare\"");
    }

    @Test
    void weeklyFiltersPaginationTradeAndFutureIsolation() throws Exception {
        context();
        assertThat(weekly("&connectionsOnly=true")).contains("\"total\":1", "\"quarterback\"");
        assertThat(weekly("&position=QB&connectionsOnly=true")).contains("\"total\":1");
        assertThat(weekly("&team=GB")).contains("\"total\":0");
        assertThat(weekly("&team=DET&size=1&page=1")).contains("\"total\":2", "\"playerId\":\"sig\"");
        var before = weekly("");
        var stats = response(9);
        db.update("""
                INSERT INTO nfl.plays(game_id,play_id,season,week,season_type,posteam,passer_player_id,receiver_player_id)
                VALUES ('sig-9',1,2023,9,'REG','DET','qb','sig'),('sig-10',1,2023,10,'REG','DET','qb','sig')
                """);
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,team,targets)
                VALUES ('mate','sig-9',2023,9,'REG','GB',99),('sig','sig-10',2023,10,'REG','GB',99)
                """);
        assertThat(weekly("")).isEqualTo(before);
        db.update("UPDATE nfl.plays SET complete_pass=1,receiving_yards=99 WHERE week>=9");
        assertThat(weekly("")).isEqualTo(before);
        assertThat(response(9)).isEqualTo(stats);
        db.update("UPDATE nfl.player_week SET team='GB' WHERE player_id='sig' AND week=6");
        assertThat(response(9)).contains("\"changedTeams\":true", "\"signals\":[{", "\"connections\":[]",
                "\"teammates\":[]", "\"absences\":[]");
    }

    @Test
    void keepsTheOutlierAndUsesOnlySharedTeamGames() throws Exception {
        context();
        db.update("UPDATE nfl.player_week SET targets=CASE WHEN week=8 THEN 14 ELSE 5 END WHERE player_id='sig'");
        db.update("UPDATE nfl.player_week SET team='GB' WHERE player_id='sig' AND week=1");
        mvc.perform(get("/api/v1/players/sig/stats?season=2023&week=9"))
                .andExpect(jsonPath("$.changedTeams").value(true))
                .andExpect(jsonPath("$.signals[0].sensitiveWeeks").value(contains(8)))
                .andExpect(jsonPath("$.signals[0].firstObservedWeek").value(8))
                .andExpect(jsonPath("$.teammates[0].change.earlierWeeks").value(contains(2,3,5)))
                .andExpect(jsonPath("$.connections[0].earlier.weeks").value(contains(2,3,5)));
        db.update("UPDATE nfl.player_week SET team='GB' WHERE player_id='mate' AND week=8");
        assertThat(response(9)).contains("\"teammates\":[]");
        db.update("DELETE FROM nfl.plays WHERE season=2023");
        assertThat(weekly("&connectionsOnly=true")).contains("unavailable", "\"total\":0");
    }

    @Test
    void replayAttachesOnlyAfterRankingAndTracksTeammatesAndConnections() throws Exception {
        context();
        var json = tools.jackson.databind.json.JsonMapper.builder().build();
        String original = weekly("");
        db.update("""
                UPDATE nfl.schedules SET season=2023,week=9,game_type='REG',home_team='DET',
                    away_team='GB',home_score=20,away_score=10 WHERE game_id='sig-9'
                """);
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,position,team,targets)
                VALUES ('sig','sig-9',2023,9,'REG','WR','DET',6),('qb','sig-9',2023,9,'REG','QB','DET',0),
                       ('mate','sig-9',2023,9,'REG','WR','DET',2),('sig','sig-10',2023,10,'REG','WR','DET',99)
                """);
        db.update("""
                INSERT INTO nfl.plays(game_id,play_id,season,week,season_type,posteam,passer_player_id,
                                      receiver_player_id,complete_pass,receiving_yards)
                SELECT 'sig-9',n,2023,9,'REG','DET','qb','sig',1,8 FROM generate_series(1,6) n
                """);
        db.update("INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,team,offense_snaps) VALUES ('sig-9','out',2023,9,'REG','DET',40)");
        assertThat(weekly("&includeActual=false")).isEqualTo(original);
        var page = json.readTree(weekly("&includeActual=true"));
        var items = page.get("items");
        var expected = json.readTree(original).get("items");
        assertThat(items.size()).isEqualTo(expected.size());
        for (int i = 0; i < items.size(); i++) {
            var row = (tools.jackson.databind.node.ObjectNode) items.get(i);
            var actual = row.remove("actual");
            assertThat(actual).isNotNull();
            assertThat(row).isEqualTo(expected.get(i));
        }
        String url = "/api/v1/players/sig/stats?season=2023&week=9&includeActual=true";
        var stats = mvc.perform(get(url))
                .andExpect(jsonPath("$.actual.signalResults[0].continued").value(true))
                .andExpect(jsonPath("$.actual.signalResults[1].continued").doesNotExist())
                .andExpect(jsonPath("$.actual.connectionResults[0].targets").value(6))
                .andExpect(jsonPath("$.actual.connectionResults[0].completions").value(6))
                .andExpect(jsonPath("$.actual.connectionResults[0].yards").value(48))
                .andExpect(jsonPath("$.actual.connectionResults[0].continued").value(true))
                .andExpect(jsonPath("$.actual.teammateResults[0].change.value").value(2))
                .andExpect(jsonPath("$.actual.teammateResults[1].offenseSnaps").value(40))
                .andReturn().getResponse().getContentAsString();
        assertThat(json.readTree(weekly("&connectionsOnly=true&includeActual=true")).get("items").get(0).get("actual"))
                .isEqualTo(json.readTree(stats).get("actual"));
        db.update("UPDATE nfl.player_week SET targets=0 WHERE week>=9");
        db.update("DELETE FROM nfl.plays WHERE week=9");
        assertThat(weekly("")).isEqualTo(original);
        mvc.perform(get(url)).andExpect(jsonPath("$.actual.connectionResults[0].continued").doesNotExist())
                .andExpect(jsonPath("$.actual.signalResults[0].continued").value(false));
    }
}
