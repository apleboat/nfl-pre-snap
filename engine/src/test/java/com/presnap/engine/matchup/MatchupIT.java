package com.presnap.engine.matchup;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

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
 * Season 2019: the runner plays for DET, with a bye in week 5, and faces OAK in week 6.
 */
@SpringBootTest(properties = {"spring.profiles.active=integration", "spring.autoconfigure.exclude="})
@AutoConfigureMockMvc
@Transactional
class MatchupIT {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;

    @BeforeEach
    void seed() {
        db.update("INSERT INTO nfl.players(gsis_id,pfr_id,display_name,position,latest_team) VALUES ('runner','pfr-runner','Test Runner','RB','SEA')");
        // Oakland is OAK in the schedule but LV in box scores, as in the real sources.
        game(1, "OAK", "KC", 10, 20, 200, 100);
        game(2, "DEN", "OAK", 31, 7, 301, 90);
        game(3, "OAK", "CHI", 14, 0, 0, 51);
        game(4, "GB", "OAK", 24, 21, 250, 120);
        game(6, "DET", "OAK", 45, 3, 480, 210);
        game(7, "OAK", "MIN", 6, 52, 510, 230);
        for (int week : new int[]{1, 2, 3, 4}) {
            game(week, "DET", "X" + week, 20, 17, 111, 99);
            playerGame(week, "DET", 10 * week);
        }
        playerGame(6, "DET", 999);
        for (int week : new int[]{1, 2, 3, 4, 6}) roster(week, "DET", "ACT");
        // Another team plays in week 5, so week 5 exists and is a bye for DET.
        game(5, "X1", "X2", 1, 2, 3, 4);
    }

    /** Scores are home then away. Yards are the away team's, except OAK's opponent when OAK is away. */
    private void game(int week, String home, String away, int homeScore, int awayScore, int pass, int rush) {
        String id = "2019_" + week + "_" + away + "_" + home;
        db.update("INSERT INTO nfl.schedules(game_id,season,week,game_type,gameday,location,home_team,away_team,home_score,away_score) VALUES (?,2019,?,'REG','2019-10-01','Home',?,?,?,?)",
                id, week, home, away, homeScore, awayScore);
        String offense = away.equals("OAK") ? home : away;
        String defense = away.equals("OAK") ? away : home;
        // The defense's own offense gained 7 and 7: using the wrong row gives obviously wrong totals.
        for (var row : new Object[][]{{offense, defense, pass, rush}, {defense, offense, 7, 7}}) {
            db.update("INSERT INTO nfl.team_week(game_id,season,week,season_type,team,opponent_team,passing_yards,rushing_yards) VALUES (?,2019,?,'REG',?,?,?,?)",
                    id, week, box(row[0]), box(row[1]), row[2], row[3]);
        }
    }

    private static Object box(Object team) {
        return "OAK".equals(team) ? "LV" : team;
    }

    private void playerGame(int week, String team, int yards) {
        db.update("INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,player_display_name,team,rushing_yards) VALUES ('runner',(SELECT game_id FROM nfl.schedules WHERE season=2019 AND week=? AND ? IN (home_team,away_team)),2019,?,'REG','Test Runner',?,?)",
                week, team, week, team, yards);
    }

    private void roster(int week, String team, String status) {
        db.update("INSERT INTO nfl.weekly_rosters(gsis_id,season,week,game_type,team,status) VALUES ('runner',2019,?,'REG',?,?)",
                week, team, status);
    }

    @Test
    void teamPlayersUseOnlyEarlierRegularSeasonGamesAndTheLastTeam() throws Exception {
        db.update("UPDATE nfl.player_week SET targets=week WHERE player_id='runner'");
        db.update("UPDATE nfl.player_week SET team='LV',targets=99 WHERE player_id='runner' AND week=6");
        db.update("INSERT INTO nfl.players(gsis_id,display_name,position) VALUES ('alpha','Alpha','QB'),('beta','Beta','TE')");
        db.update("INSERT INTO nfl.rosters(gsis_id,season,team) VALUES ('alpha',2019,'DET'),('beta',2019,'DET')");
        // Neither a later roster change nor a postseason box score can affect the earlier list.
        roster(7, "LV", "ACT");
        db.update("INSERT INTO nfl.schedules(game_id,season,week,game_type) VALUES ('post',2019,2,'POST')");
        db.update("INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,team,targets) VALUES ('runner','post',2019,2,'POST','DET',500)");
        String det = "/api/v1/teams/DET/players?season=2019";
        mvc.perform(get(det + "&week=1")).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", contains("Alpha", "Beta", "Test Runner")))
                .andExpect(jsonPath("$[*].targets", contains(0, 0, 0)));
        mvc.perform(get(det + "&week=3")).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].targets", contains(3, 0, 0)));
        mvc.perform(get(det + "&week=6")).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", contains("Test Runner", "Alpha", "Beta")))
                .andExpect(jsonPath("$[0].targets").value(10));
        mvc.perform(get(det + "&week=7")).andExpect(jsonPath("$[*].name", contains("Alpha", "Beta")));
        mvc.perform(get("/api/v1/teams/OAK/players?season=2019")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].playerId").value("runner"))
                .andExpect(jsonPath("$[0].position").value("RB"))
                .andExpect(jsonPath("$[0].team").value("LV"))
                .andExpect(jsonPath("$[0].targets").value(109));
        mvc.perform(get("/api/v1/seasons/2019/players?playerId=runner&week=6"))
                .andExpect(jsonPath("$[0].team").value("DET"));
    }

    @Test
    void teamPlayersCheckWeekSeasonAndTeamAgainstTheSchedule() throws Exception {
        mvc.perform(get("/api/v1/teams/DET/players?season=2019&week=19")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/teams/DET/players?season=2019&week=18")).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/teams/DET/players?season=2099")).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/teams/ZZ/players?season=2019")).andExpect(status().isNotFound());
    }

    private ResultActions matchup(int week) throws Exception {
        return mvc.perform(get("/api/v1/players/runner/matchup?season=2019&week=" + week));
    }

    private String body(String url) throws Exception {
        return mvc.perform(get(url)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    @Test
    void combinesOpponentDefenseAndPlayerTrends() throws Exception {
        matchup(6).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SCHEDULED"))
                .andExpect(jsonPath("$.team.code").value("DET"))
                .andExpect(jsonPath("$.team.source").value("weekly_roster"))
                .andExpect(jsonPath("$.opponent.team").value("LV"))
                .andExpect(jsonPath("$.opponent.venue").value("HOME"))
                .andExpect(jsonPath("$.defense.weeks").value(contains(1, 2, 3, 4)))
                .andExpect(jsonPath("$.defense.passingYardsAllowed.total").value(751))
                .andExpect(jsonPath("$.defense.passingYardsAllowed.perGame").value(187.8))
                .andExpect(jsonPath("$.defense.rushingYardsAllowed.perGame").value(90.3))
                .andExpect(jsonPath("$.defense.pointsAllowed.total").value(75))
                .andExpect(jsonPath("$.defense.pointsAllowed.perGame").value(18.8))
                .andExpect(jsonPath("$.defense.warnings").isEmpty())
                .andExpect(jsonPath("$.player.sampleSize").value(4))
                .andExpect(jsonPath("$.player.trends.season.rushing.yardsPerGame").value(25.0))
                .andExpect(jsonPath("$.player.trends.last3.rushing.yardsPerGame").value(30.0));
    }

    @Test
    void byeWeekReturnsPlayerStatsWithoutADefense() throws Exception {
        matchup(5).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("BYE"))
                .andExpect(jsonPath("$.message").value(containsString("bye week")))
                .andExpect(jsonPath("$.opponent").doesNotExist())
                .andExpect(jsonPath("$.defense").doesNotExist())
                .andExpect(jsonPath("$.player.sampleSize").value(4));
    }

    @Test
    void selectedAndLaterGamesCannotChangeTheResponse() throws Exception {
        String url = "/api/v1/players/runner/matchup?season=2019&week=6";
        String team = "/api/v1/teams/LV/defense?season=2019&beforeWeek=6";
        String before = body(url);
        String defenseBefore = body(team);

        assertThat(db.update("UPDATE nfl.schedules SET home_score=777, away_score=777, result=777, total=777 WHERE season=2019 AND week>=6")).isEqualTo(2);
        assertThat(db.update("UPDATE nfl.team_week SET passing_yards=7777, rushing_yards=7777 WHERE season=2019 AND week>=6")).isEqualTo(4);
        assertThat(db.update("UPDATE nfl.player_week SET rushing_yards=7777, team='SEA', player_display_name='Leak' WHERE season=2019 AND week>=6")).isEqualTo(1);
        roster(7, "SEA", "CUT");
        // Other seasons and the postseason stay out too, even with a low week number.
        db.update("INSERT INTO nfl.schedules(game_id,season,week,game_type,home_team,away_team,home_score,away_score) VALUES ('old',2018,1,'REG','OAK','KC',0,777),('post',2019,2,'WC','OAK','KC',0,777)");
        db.update("INSERT INTO nfl.team_week(game_id,season,week,season_type,team,opponent_team,passing_yards) VALUES ('old',2018,1,'REG','KC','LV',7777),('post',2019,2,'POST','KC','LV',7777)");
        assertThat(body(url)).isEqualTo(before);
        assertThat(body(team)).isEqualTo(defenseBefore);

        db.update("DELETE FROM nfl.team_week WHERE season=2019 AND week>=6");
        db.update("DELETE FROM nfl.player_week WHERE season=2019 AND week>=6");
        db.update("UPDATE nfl.schedules SET home_score=NULL, away_score=NULL WHERE season=2019 AND week>=6");
        assertThat(body(url)).isEqualTo(before);

        // Control: an earlier game must change the answer, or the checks above prove nothing.
        db.update("UPDATE nfl.team_week SET passing_yards=7777 WHERE season=2019 AND week=1 AND opponent_team='LV'");
        assertThat(body(url)).isNotEqualTo(before);
    }

    @Test
    void rosterForTheSelectedWeekCatchesATrade() throws Exception {
        db.update("DELETE FROM nfl.weekly_rosters WHERE gsis_id='runner' AND week>=6");
        roster(6, "OAK", "ACT");
        matchup(6).andExpect(jsonPath("$.team.code").value("LV"))
                .andExpect(jsonPath("$.opponent.team").value("DET"))
                .andExpect(jsonPath("$.opponent.venue").value("AWAY"));
    }

    @Test
    void withoutRostersThePreviousGameSetsTheTeam() throws Exception {
        db.update("DELETE FROM nfl.weekly_rosters WHERE gsis_id='runner'");
        matchup(6).andExpect(jsonPath("$.team.code").value("DET"))
                .andExpect(jsonPath("$.team.source").value("previous_game"))
                .andExpect(jsonPath("$.warnings").value(hasItem(containsString("Team comes from week 4"))));
        // Before the first game nothing pregame names a team. The profile's later team is not used.
        matchup(1).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("TEAM_UNKNOWN"))
                .andExpect(jsonPath("$.team").doesNotExist())
                .andExpect(jsonPath("$.defense").doesNotExist());
    }

    @Test
    void warnsAboutSmallSamplesAndMissingData() throws Exception {
        mvc.perform(get("/api/v1/teams/oak/defense?season=2019&beforeWeek=1")).andExpect(status().isOk())
                .andExpect(jsonPath("$.team").value("LV"))
                .andExpect(jsonPath("$.sampleSize").value(0))
                .andExpect(jsonPath("$.pointsAllowed.perGame").doesNotExist())
                .andExpect(jsonPath("$.warnings").value(hasItem(containsString("No earlier games"))));
        mvc.perform(get("/api/v1/teams/LV/defense?season=2019&beforeWeek=4"))
                .andExpect(jsonPath("$.sampleSize").value(3))
                .andExpect(jsonPath("$.warnings").value(hasItem(containsString("Small sample"))));

        // Week 2 loses its box score. Week 3 was never imported at all.
        db.update("DELETE FROM nfl.team_week WHERE season=2019 AND week IN (2,3) AND 'LV' IN (team,opponent_team)");
        db.update("UPDATE nfl.schedules SET home_score=NULL, away_score=NULL WHERE season=2019 AND week=3 AND home_team='OAK'");
        matchup(6).andExpect(jsonPath("$.defense.sampleSize").value(3))
                .andExpect(jsonPath("$.defense.passingYardsAllowed.sampleSize").value(2))
                .andExpect(jsonPath("$.defense.passingYardsAllowed.perGame").value(225.0))
                .andExpect(jsonPath("$.defense.pointsAllowed.sampleSize").value(3))
                .andExpect(jsonPath("$.warnings").value(hasItem(containsString("No results loaded for weeks [3]"))))
                .andExpect(jsonPath("$.warnings").value(hasItem(containsString("missing for weeks [2]"))));
    }

    @Test
    void explainsUnknownPlayersTeamsAndWeeks() throws Exception {
        mvc.perform(get("/api/v1/players/nobody/matchup?season=2019&week=6")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Unknown player nobody"))
                .andExpect(jsonPath("$.code").value("PLAYER_NOT_FOUND"));
        mvc.perform(get("/api/v1/teams/ZZZ/defense?season=2019&beforeWeek=6")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value(containsString("ZZZ")))
                .andExpect(jsonPath("$.code").value("TEAM_NOT_FOUND"));
        // 2019 had 17 weeks, so week 18 is not a bye.
        matchup(18).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value(containsString("2019 week 18")))
                .andExpect(jsonPath("$.code").value("WEEK_NOT_FOUND"));
        mvc.perform(get("/api/v1/players/runner/replay?season=2099")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("SEASON_NOT_FOUND"));
        mvc.perform(get("/api/v1/players/nobody/replay?season=2019")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PLAYER_NOT_FOUND"));
        matchup(0).andExpect(status().isBadRequest());
        matchup(19).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/players/runner/matchup?season=2019")).andExpect(status().isBadRequest());
    }

    private static final String SIMILAR = "/api/v1/players/runner/similar-matchups?season=2019&week=";

    private void peers() {
        db.update("UPDATE nfl.player_week SET position='RB',targets=3,target_share=.12,carries=10 WHERE player_id='runner'");
        db.update("""
                INSERT INTO nfl.players(gsis_id,pfr_id,display_name,position)
                SELECT id,id,id,pos FROM (VALUES ('close','HB'),('edge','RB'),('far','RB'),('wrong','WR'),('absent','RB')) x(id,pos)
                """);
        // Three games for X1-X3 followed by a move to Green Bay. Week four usage is deliberately extreme.
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,position,team,targets,
                                            target_share,carries,rushing_yards,receiving_yards)
                SELECT p.gsis_id,s.game_id,2019,s.week,'REG',p.position,s.away_team,3,.12,
                       CASE p.gsis_id WHEN 'far' THEN 16 WHEN 'edge' THEN 15 ELSE 10 END,50,10
                FROM nfl.players p CROSS JOIN nfl.schedules s
                WHERE p.gsis_id IN ('close','edge','far','wrong','absent') AND s.home_team='DET' AND s.week<=3
                """);
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,position,team,targets,
                                            target_share,carries,rushing_yards,receiving_yards)
                SELECT gsis_id,'2019_4_OAK_GB',2019,4,'REG',position,'GB',20,.8,40,
                       CASE WHEN gsis_id='edge' THEN 0 ELSE 120 END,
                       CASE WHEN gsis_id='edge' THEN NULL ELSE 30 END
                FROM nfl.players WHERE gsis_id IN ('close','edge','far','wrong')
                """);
        db.update("""
                INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,team,offense_snaps,offense_pct)
                SELECT w.game_id,p.pfr_id,2019,w.week,'REG',w.team,40,.70
                FROM nfl.player_week w JOIN nfl.players p ON p.gsis_id=w.player_id WHERE w.season=2019 AND w.week<=4
                """);
        db.update("INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,team,offense_snaps,defense_snaps,st_snaps) VALUES ('2019_4_OAK_GB','absent',2019,4,'REG','GB',0,0,0)");
    }

    @Test
    void comparesOnlySamePositionAndPairsEachGameWithItsOwnPriorAverage() throws Exception {
        peers();
        mvc.perform(get(SIMILAR + 6)).andExpect(status().isOk())
                .andExpect(jsonPath("$.similarMatchups.defense").value("LV"))
                .andExpect(jsonPath("$.similarMatchups.playerCount").value(2))
                .andExpect(jsonPath("$.similarMatchups.games[*].playerId").value(contains("close","edge")))
                .andExpect(jsonPath("$.similarMatchups.games[0].team").value("GB"))
                .andExpect(jsonPath("$.similarMatchups.games[0].role.weeks").value(contains(1,2,3)))
                .andExpect(jsonPath("$.similarMatchups.games[0].role.metrics.carries.value").value(10))
                .andExpect(jsonPath("$.similarMatchups.games[0].stats.rushingYards.difference").value(70))
                .andExpect(jsonPath("$.similarMatchups.games[1].stats.rushingYards.value").value(0))
                .andExpect(jsonPath("$.similarMatchups.summary.rushingYards.gameAverage").value(60))
                .andExpect(jsonPath("$.similarMatchups.summary.rushingYards.difference").value(10))
                .andExpect(jsonPath("$.similarMatchups.summary.receivingYards.games").value(1))
                .andExpect(jsonPath("$.similarMatchups.warnings").value(hasItem(containsString("Small sample"))));
        db.update("UPDATE nfl.snaps SET offense_pct=NULL WHERE week=1 AND pfr_player_id IN ('edge','close')");
        matchup(6).andExpect(jsonPath("$.similarMatchups.gameCount").value(0))
                .andExpect(jsonPath("$.similarMatchups.warnings").value(hasItem(containsString("Insufficient workload"))));
    }

    @Test
    void preservesOpponentStatusesAndSelectedWeekTrades() throws Exception {
        mvc.perform(get(SIMILAR + 5)).andExpect(jsonPath("$.status").value("BYE"))
                .andExpect(jsonPath("$.similarMatchups").doesNotExist());
        mvc.perform(get(SIMILAR + 18)).andExpect(status().isNotFound());
        mvc.perform(get(SIMILAR.replace("runner","unknown") + 6)).andExpect(status().isNotFound());
        db.update("UPDATE nfl.weekly_rosters SET team='OAK' WHERE week=6");
        mvc.perform(get(SIMILAR + 6)).andExpect(jsonPath("$.similarMatchups.defense").value("DET"));
        db.update("DELETE FROM nfl.weekly_rosters WHERE gsis_id='runner'");
        mvc.perform(get(SIMILAR + 1)).andExpect(jsonPath("$.status").value("TEAM_UNKNOWN"));
    }

    @Test
    void keepsBothCutoffsAndAppendsOnlyTheSelectedPlayersReplay() throws Exception {
        peers();
        String before = body(SIMILAR + 6);
        assertThat(before).isEqualTo(body(SIMILAR + "6&includeActual=false")).doesNotContain("\"actual\"");
        String replay = body(SIMILAR + "6&includeActual=true");
        assertThat(replay).startsWith(before.substring(0,before.length()-1) + ",\"actual\":{");
        var json = tools.jackson.databind.json.JsonMapper.builder().build();
        var expected = json.readTree(before).get("similarMatchups");
        assertThat(json.readTree(body("/api/v1/players/runner/matchup?season=2019&week=6")).get("similarMatchups"))
                .isEqualTo(expected);
        assertThat(json.readTree(body("/api/v1/players/runner/replay?season=2019")).get("weeks").get(5).get("similarMatchups"))
                .isEqualTo(expected);
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,position,team,carries)
                VALUES ('close','2019_5_X2_X1',2019,5,'REG','RB','X1',100),
                       ('edge','2019_6_OAK_DET',2019,6,'REG','RB','DET',100),
                       ('close','2019_7_MIN_OAK',2019,7,'REG','RB','MIN',100)
                """);
        assertThat(body(SIMILAR + 6)).isEqualTo(before);
        db.update("UPDATE nfl.player_week SET targets=100, rushing_yards=12345 WHERE season=2019 AND week>=6");
        db.update("UPDATE nfl.schedules SET home_score=777 WHERE week>=6");
        assertThat(body(SIMILAR + 6)).isEqualTo(before);
        assertThat(body(SIMILAR + "6&includeActual=true")).isNotEqualTo(replay);
    }

    @Test
    void separatesRepeatAppearancesFromDistinctPlayersAndIgnoresSelf() throws Exception {
        peers();
        // One peer also faced Oakland in Week 5. Week 4 belongs in that game's baseline.
        game(5, "GB", "OAK", 21, 10, 200, 120);
        db.update("UPDATE nfl.player_week SET carries=10, targets=3, target_share=.12 WHERE player_id='close' AND week=4");
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,position,team,carries,rushing_yards)
                VALUES ('close','2019_5_OAK_GB',2019,5,'REG','RB','GB',11,75),
                       ('runner','2019_5_OAK_GB',2019,5,'REG','RB','GB',10,65)
                """);
        matchup(6).andExpect(jsonPath("$.similarMatchups.playerCount").value(2))
                .andExpect(jsonPath("$.similarMatchups.gameCount").value(3))
                .andExpect(jsonPath("$.similarMatchups.games[*].playerId").value(contains("close","close","edge")))
                .andExpect(jsonPath("$.similarMatchups.games[1].stats.rushingYards.prior.value").value(67.5));
    }
}
