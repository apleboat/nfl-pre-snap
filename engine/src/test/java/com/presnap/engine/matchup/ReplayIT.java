package com.presnap.engine.matchup;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * Run by database/test-migrations.sh on its disposable PostgreSQL database.
 * DET plays weeks 1-6, 8 and 9 of 2019. Week 7 is a bye. The receiver misses week 8. Week 9 has no result.
 */
@SpringBootTest(properties = {"spring.profiles.active=integration", "spring.autoconfigure.exclude="})
@AutoConfigureMockMvc
@Transactional
class ReplayIT {
    private static final String STATS = "/api/v1/players/replay/stats?season=2019&beforeWeek=";
    private static final String MATCHUP = "/api/v1/players/replay/matchup?season=2019&week=";
    private static final String REPLAY = "&includeActual=true";

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;

    @BeforeEach
    void seed() {
        db.update("INSERT INTO nfl.players(gsis_id,pfr_id,display_name,position) VALUES ('replay','pfr-replay','Test Receiver','WR'), ('other','pfr-other','Other Player','WR')");
        for (int week : new int[]{1, 2, 3, 4, 5, 6, 8, 9}) {
            String id = "r" + week;
            // The defense, OAK in schedules and LV in box scores, meets DET every week in this small league.
            db.update("INSERT INTO nfl.schedules(game_id,season,week,game_type,gameday,location,home_team,away_team,home_score,away_score) VALUES (?,2019,?,'REG','2019-10-01','Home','OAK','DET',?,?)",
                    id, week, week == 9 ? null : 17, week == 9 ? null : 20 + week);
            db.update("INSERT INTO nfl.weekly_rosters(gsis_id,season,week,game_type,team,status) VALUES ('replay',2019,?,'REG','DET','ACT')", week);
            if (week == 9) continue;
            db.update("INSERT INTO nfl.team_week(game_id,season,week,season_type,team,opponent_team,passing_yards,rushing_yards) VALUES (?,2019,?,'REG','DET','LV',200,100)", id, week);
            playerGame("other", week, 1);
            if (week != 8) playerGame("replay", week, week < 4 ? 4 : 9);
        }
        // Another game shows that week 7 exists, so it is a bye for DET.
        db.update("INSERT INTO nfl.schedules(game_id,season,week,game_type,home_team,away_team,home_score,away_score) VALUES ('r7',2019,7,'REG','KC','DEN',1,2)");
    }

    private void playerGame(String id, int week, int targets) {
        db.update("INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,player_display_name,position,team,opponent_team,targets,target_share,receiving_yards) VALUES (?,?,2019,?,'REG',?,'WR','DET','LV',?,?,?)",
                id, "r" + week, week, id.equals("replay") ? "Test Receiver" : "Other", targets, targets / 40.0, 10 * targets);
        db.update("INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,team,opponent,offense_snaps,offense_pct) VALUES (?,?,2019,?,'REG','DET','LV',50,0.8)",
                "r" + week, "pfr-" + id, week);
    }

    private ResultActions call(String url) throws Exception {
        return mvc.perform(get(url)).andExpect(status().isOk());
    }

    private String body(String url) throws Exception {
        return call(url).andReturn().getResponse().getContentAsString();
    }

    /** The replay response must be the exact pregame text with one extra section at the end. */
    private void assertOnlyActualWasAdded(String url) throws Exception {
        String pregame = body(url);
        String replay = body(url + REPLAY);
        assertThat(pregame).doesNotContain("\"actual\"");
        assertThat(body(url + "&includeActual=false")).isEqualTo(pregame);
        assertThat(replay).startsWith(pregame.substring(0, pregame.length() - 1) + ",\"actual\":{");
    }

    @Test
    void replayAddsOneSectionAndLeavesEveryPregameCharacterAlone() throws Exception {
        for (int week = 1; week <= 9; week++) {
            assertOnlyActualWasAdded(STATS + week);
            assertOnlyActualWasAdded(MATCHUP + week);
        }
    }

    @Test
    void changingTheResultChangesOnlyTheActualSection() throws Exception {
        playerGame("replay", 8, 9);
        String stats = body(STATS + 8);
        String matchup = body(MATCHUP + 8);
        assertThat(stats).contains("Signals start at Week 9.");
        assertThat(body(STATS + 9)).contains("\"signals\":[{");
        String replay = body(MATCHUP + 8 + REPLAY);
        db.update("UPDATE nfl.player_week SET targets=77, receiving_yards=7777, target_share=1 WHERE player_id='replay' AND week=8");
        db.update("UPDATE nfl.schedules SET home_score=777, away_score=0 WHERE game_id='r8'");
        db.update("UPDATE nfl.team_week SET passing_yards=7777 WHERE game_id='r8'");
        db.update("UPDATE nfl.snaps SET offense_pct=0.01 WHERE game_id='r8'");
        assertThat(body(STATS + 8)).isEqualTo(stats);
        assertThat(body(MATCHUP + 8)).isEqualTo(matchup);
        assertOnlyActualWasAdded(STATS + 8);
        assertOnlyActualWasAdded(MATCHUP + 8);
        // Control: the change is real, and replay shows it.
        assertThat(body(MATCHUP + 8 + REPLAY)).isNotEqualTo(replay).contains("7777");
    }

    @Test
    void returnsTheSelectedGameWithScoreAndStats() throws Exception {
        for (String url : new String[]{STATS + 6, MATCHUP + 6}) {
            call(url + REPLAY).andExpect(jsonPath("$.actual.status").value("PLAYED"))
                    .andExpect(jsonPath("$.actual.message").value("Test Receiver played. Final score: DET 26, LV 17."))
                    .andExpect(jsonPath("$.actual.venue").value("AWAY"))
                    .andExpect(jsonPath("$.actual.teamScore").value(26))
                    .andExpect(jsonPath("$.actual.opponentScore").value(17))
                    .andExpect(jsonPath("$.actual.game.week").value(6))
                    .andExpect(jsonPath("$.actual.game.targets").value(9))
                    .andExpect(jsonPath("$.actual.game.boxScore.receiving_yards").value(90));
        }
        // Snaps without a box score still count as playing.
        db.update("DELETE FROM nfl.player_week WHERE player_id='replay' AND week=6");
        call(STATS + 6 + REPLAY).andExpect(jsonPath("$.actual.status").value("PLAYED"))
                .andExpect(jsonPath("$.actual.game.hasStats").value(false));
    }

    @Test
    void explainsWeeksWithoutAPlayerResult() throws Exception {
        for (String url : new String[]{STATS, MATCHUP}) {
            expect(url + 7, "BYE", "bye week");
            expect(url + 8, "DID_NOT_PLAY", "Test Receiver did not play. No snaps or stats were recorded. Final score: DET 28");
            expect(url + 9, "NOT_PLAYED_YET", "scheduled for 2019-10-01");
        }
        // The stats endpoint accepts a week that the season does not have.
        expect(STATS + 18, "NO_SUCH_WEEK", "week 18 of 2019");
        db.update("DELETE FROM nfl.weekly_rosters WHERE gsis_id='replay'");
        db.update("DELETE FROM nfl.player_week WHERE player_id='replay'");
        db.update("DELETE FROM nfl.snaps WHERE pfr_player_id='pfr-replay'");
        expect(MATCHUP + 6, "TEAM_UNKNOWN", "no game to look up");
    }

    @Test
    void doesNotClaimAMissedGameWithoutSnapCounts() throws Exception {
        db.update("DELETE FROM nfl.snaps WHERE game_id='r8'");
        expect(STATS + 8, "PARTICIPATION_UNKNOWN", "cannot tell whether they played");
    }

    private void expect(String url, String status, String message) throws Exception {
        call(url + REPLAY).andExpect(jsonPath("$.actual.status").value(status))
                .andExpect(jsonPath("$.actual.message").value(containsString(message)))
                .andExpect(jsonPath("$.actual.game").doesNotExist());
    }

    @Test
    void rejectsReplayWithoutAWeek() throws Exception {
        mvc.perform(get("/api/v1/players/replay/stats?season=2019" + REPLAY)).andExpect(status().isBadRequest());
    }

    @Test
    void comparesThePlayerAndDefenseWithTheirOwnPregameWindows() throws Exception {
        db.update("UPDATE nfl.team_week SET passing_yards=240, rushing_yards=80 WHERE game_id='r6'");
        call(STATS + 6 + REPLAY)
                .andExpect(jsonPath("$.actual.comparisons.targets.value").value(9))
                .andExpect(jsonPath("$.actual.comparisons.targets.season.average").value(6))
                .andExpect(jsonPath("$.actual.comparisons.targets.last3.difference").value(1.6667))
                .andExpect(jsonPath("$.actual.comparisons.offenseSnapShare.season.description").value("the same"))
                .andExpect(jsonPath("$.actual.defense.passingYardsAllowed.season.difference").value(40))
                .andExpect(jsonPath("$.actual.defense.rushingYardsAllowed.last3.description").value("below"))
                .andExpect(jsonPath("$.actual.defense.pointsAllowed.value").value(26));
        db.update("UPDATE nfl.player_week SET targets=NULL WHERE game_id='r6'");
        db.update("UPDATE nfl.team_week SET rushing_yards=NULL WHERE game_id='r6'");
        call(MATCHUP + 6 + REPLAY)
                .andExpect(jsonPath("$.actual.comparisons.targets.value").doesNotExist())
                .andExpect(jsonPath("$.actual.comparisons.targets.season.description").value("Game value unavailable."))
                .andExpect(jsonPath("$.actual.defense.rushingYardsAllowed.value").doesNotExist());
    }

    @Test
    void seasonMatchesEverySingleWeekAndKeepsFutureResultsOut() throws Exception {
        String url = "/api/v1/players/replay/replay?season=2019";
        var json = tools.jackson.databind.json.JsonMapper.builder().build();
        String before = body(url);
        assertThat(before).doesNotContain("\"actual\"").isEqualTo(body(url + "&includeActual=false"));
        var weeks = json.readTree(body(url + REPLAY)).get("weeks");
        assertThat(weeks.size()).isEqualTo(9);
        for (int week = 1; week <= 9; week++)
            assertThat(weeks.get(week - 1)).isEqualTo(json.readTree(body(MATCHUP + week + REPLAY)));
        call(url + REPLAY)
                .andExpect(jsonPath("$.weeks[0].actual.comparisons.targets.season.description").value("No earlier games."))
                .andExpect(jsonPath("$.weeks[6].actual.status").value("BYE"))
                .andExpect(jsonPath("$.weeks[7].actual.status").value("DID_NOT_PLAY"))
                .andExpect(jsonPath("$.weeks[8].actual.status").value("NOT_PLAYED_YET"));
        db.update("UPDATE nfl.player_week SET targets=99 WHERE week>=6");
        db.update("UPDATE nfl.schedules SET home_score=55 WHERE week>=6");
        db.update("UPDATE nfl.team_week SET rushing_yards=99 WHERE week>=6");
        var after = json.readTree(body(url)).get("weeks");
        assertThat(after.get(5)).isEqualTo(json.readTree(before).get("weeks").get(5));
        assertThat(after.get(7)).isNotEqualTo(json.readTree(before).get("weeks").get(7));
        db.update("DELETE FROM nfl.snaps WHERE game_id='r8'");
        call(url + REPLAY).andExpect(jsonPath("$.weeks[7].actual.status").value("PARTICIPATION_UNKNOWN"));
    }

    @Test
    void positionsUseNullablePassingRushingAndReceivingData() throws Exception {
        db.update("""
                UPDATE nfl.player_week SET position='QB', attempts=20, completions=14, passing_yards=170,
                    carries=3, rushing_yards=12 WHERE player_id='replay'
                """);
        call(STATS + 6 + REPLAY)
                .andExpect(jsonPath("$.actual.comparisons.passingYards.last3.average").value(170))
                .andExpect(jsonPath("$.actual.comparisons.completionPct.value").value(0.7))
                .andExpect(jsonPath("$.actual.comparisons.rushingYards.value").value(12));
        db.update("UPDATE nfl.player_week SET position='RB' WHERE player_id='replay'");
        call(STATS + 6 + REPLAY)
                .andExpect(jsonPath("$.actual.comparisons.carries.value").value(3))
                .andExpect(jsonPath("$.actual.comparisons.receivingYards.value").value(90));
    }
}
