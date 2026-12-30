package com.presnap.engine.player;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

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
class PlayerStatsIT {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired SeasonDirectoryController seasons;

    @BeforeEach
    void seed() {
        db.update("INSERT INTO nfl.players(gsis_id,pfr_id,display_name,position) VALUES ('stats-test','pfr-test','Test Runner','QB')");
        db.update("INSERT INTO nfl.schedules(game_id) SELECT 'test-' || n FROM generate_series(1,12) n");
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,player_display_name,
                    targets,receptions,receiving_yards,receiving_tds,carries,rushing_yards,rushing_tds,
                    attempts,completions,passing_yards,passing_tds,passing_interceptions)
                SELECT 'stats-test','test-'||n,2023,n,'REG','Test Runner',
                    2,1,n,1,3,10*n,1,20,12,100*n,2,1 FROM unnest(array[1,2,4,5,7]) n
                """);
        db.update("""
                INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,offense_snaps,offense_pct)
                SELECT 'test-'||n,'pfr-test',2023,n,'REG',20,0.8 FROM unnest(array[1,2,4,5,6,7]) n
                """);
    }

    @Test
    void countsAppearancesIncludingZeroProductionAndSkipsByes() throws Exception {
        mvc.perform(get("/api/v1/players?name=testrunner")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].playerId").value("stats-test"));
        mvc.perform(get("/api/v1/players/stats-test/stats?season=2023&week=8"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sampleSize").value(6))
                .andExpect(jsonPath("$.games[4].week").value(6))
                .andExpect(jsonPath("$.games[4].hasStats").value(false))
                .andExpect(jsonPath("$.games[4].passingYards").value(0))
                .andExpect(jsonPath("$.trends.season.receiving.yards").value(19))
                .andExpect(jsonPath("$.trends.season.receiving.yardsPerGame").value(3.2))
                .andExpect(jsonPath("$.trends.last5.sampleSize").value(5))
                .andExpect(jsonPath("$.trends.last5.rushing.yards").value(180))
                .andExpect(jsonPath("$.trends.last5.rushing.yardsPerGame").value(36.0))
                .andExpect(jsonPath("$.trends.last3.weeks").value(org.hamcrest.Matchers.contains(5, 6, 7)))
                .andExpect(jsonPath("$.trends.last3.passing.yardsPerGame").value(400.0))
                .andExpect(jsonPath("$.trends.last3.passing.touchdowns").value(4))
                .andExpect(jsonPath("$.warnings").isNotEmpty());
    }

    @Test
    void searchPutsRecentlyActivePlayersFirst() throws Exception {
        db.update("""
                INSERT INTO nfl.players(gsis_id,display_name,last_season) VALUES
                    ('order-1','Zyxorder Adams',1999), ('order-2','Zyxorder Baker',2025),
                    ('order-3','Zyxorder Clark',2026), ('order-4','Zyxorder Aaron',NULL),
                    ('order-5','Zyxorder Allen',2025)
                """);
        mvc.perform(get("/api/v1/players?name=zyxorder")).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].playerId").value(
                        org.hamcrest.Matchers.contains("order-3", "order-5", "order-2", "order-1", "order-4")));
    }

    @Test
    void currentWeekFollowsTheSchedule() throws Exception {
        mvc.perform(get("/api/v1/seasons/current")).andExpect(status().isOk())
                .andExpect(jsonPath("$.season").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.week").value(org.hamcrest.Matchers.nullValue()));
        // Week 3 has a game that was moved to the Tuesday after Week 17.
        db.update("""
                INSERT INTO nfl.schedules(game_id,season,game_type,week,gameday) VALUES
                    ('now-1',2026,'REG',1,'2026-09-09'), ('now-3',2026,'REG',3,'2027-01-05'),
                    ('now-16',2026,'REG',16,'2026-12-28'),
                    ('now-17a',2026,'REG',17,'2026-12-31'), ('now-17b',2026,'REG',17,'2027-01-04'),
                    ('now-18',2026,'REG',18,'2027-01-10'), ('now-19',2026,'WC',19,'2027-01-16')
                """);
        assertThat(week("2026-12-28")).isEqualTo(16); // The last game day still belongs to its week.
        assertThat(week("2026-12-29")).isEqualTo(17);
        assertThat(week("2027-01-04")).isEqualTo(17);
        assertThat(week("2027-01-06")).isEqualTo(18);
        assertThat(week("2027-01-10")).isEqualTo(18);
        assertThat(week("2027-01-11")).isNull(); // Playoff weeks aren't on the picker.
        assertThat(week("2026-08-01")).isNull();
        assertThat(week("2026-09-02")).isEqualTo(1);
    }

    private Integer week(String today) {
        return seasons.current(java.time.LocalDate.parse(today)).week();
    }

    @Test
    void exposesSeasonDirectoryAndPositionSpecificBoxScores() throws Exception {
        db.update("UPDATE nfl.player_week SET def_sacks=1.5, fg_made=2, pt_yards=180, passing_epa=-3.2 WHERE player_id='stats-test' AND week=1");
        mvc.perform(get("/api/v1/seasons")).andExpect(jsonPath("$[0]").value(2023));
        mvc.perform(get("/api/v1/seasons/2023/players"))
                .andExpect(jsonPath("$[0].playerId").value("stats-test"))
                .andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get("/api/v1/players/stats-test/stats?season=2023&week=7"))
                .andExpect(jsonPath("$.games[0].boxScore.def_sacks").value(1.5))
                .andExpect(jsonPath("$.games[0].boxScore.fg_made").value(2))
                .andExpect(jsonPath("$.games[0].boxScore.pt_yards").value(180))
                .andExpect(jsonPath("$.games[0].boxScore.passing_epa").value(-3.2))
                .andExpect(jsonPath("$.games[4].boxScore.offense_snaps").value(20))
                .andExpect(jsonPath("$.games.length()").value(5));
    }

    private String response(int week) throws Exception {
        return mvc.perform(get("/api/v1/players/stats-test/stats?season=2023&beforeWeek=" + week))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    @Test
    void excludedGamesCannotChangeAnyResponseField() throws Exception {
        String before = response(8);
        String empty = response(1);
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,player_display_name,passing_yards)
                VALUES ('stats-test','test-8',2023,8,'REG','Leak',9999),
                       ('stats-test','test-9',2023,9,'REG','Leak',9999),
                       ('stats-test','test-10',2022,1,'REG','Leak',9999),
                       ('stats-test','test-11',2023,2,'POST','Leak',9999)
                """);
        db.update("""
                INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,offense_snaps,offense_pct)
                VALUES ('test-12','pfr-test',2023,10,'REG',1,0.01)
                """);
        assertThat(response(8)).isEqualTo(before);
        db.update("UPDATE nfl.player_week SET passing_yards=-10 WHERE player_id='stats-test' AND week>=8");
        assertThat(response(8)).isEqualTo(before);
        assertThat(response(1)).isEqualTo(empty);
        mvc.perform(get("/api/v1/players/stats-test/stats?season=2022"))
                .andExpect(jsonPath("$.sampleSize").value(1))
                .andExpect(jsonPath("$.trends.season.passing.yards").value(9999))
                .andExpect(jsonPath("$.totals.healthySnapAvg").doesNotExist())
                .andExpect(jsonPath("$.warnings").isNotEmpty());
    }

    @Test
    void earlyWeeksUseOnlyAvailableGames() throws Exception {
        mvc.perform(get("/api/v1/players/stats-test/stats?season=2023&week=1"))
                .andExpect(jsonPath("$.sampleSize").value(0))
                .andExpect(jsonPath("$.trends.last3.passing.yardsPerGame").doesNotExist())
                .andExpect(jsonPath("$.warnings").isNotEmpty());
        mvc.perform(get("/api/v1/players/stats-test/stats?season=2023&week=4"))
                .andExpect(jsonPath("$.trends.last5.sampleSize").value(2))
                .andExpect(jsonPath("$.trends.last5.passing.yardsPerGame").value(150.0));
        mvc.perform(get("/api/v1/players/stats-test/stats?week=2&beforeWeek=3"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void fullSeasonReadsOnlyTheRequestedRegularSeason() throws Exception {
        db.update("INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type) VALUES ('stats-test','test-11',2023,19,'POST')");
        mvc.perform(get("/api/v1/players/stats-test/stats?season=2023&fullSeason=true"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.cutoffWeek").isEmpty())
                .andExpect(jsonPath("$.games[*].week").value(org.hamcrest.Matchers.contains(1, 2, 4, 5, 6, 7)));
        mvc.perform(get("/api/v1/players/stats-test/stats?season=2023&fullSeason=true&beforeWeek=4"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_PARAMETER"));
    }
}
