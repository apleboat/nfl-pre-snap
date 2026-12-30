package com.presnap.engine.matchup;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {"spring.profiles.active=integration", "spring.autoconfigure.exclude="})
@AutoConfigureMockMvc
@Transactional
class TeammateAbsenceIT {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    private static final String BASE = "/api/v1/players/lead/";
    private static final String QUERY = "?season=2024&week=9&without=";
    private static final String SPLIT = BASE + "teammate-absence" + QUERY + "peer";

    @BeforeEach
    void seed() {
        db.update("""
                INSERT INTO nfl.players(gsis_id,pfr_id,display_name,position) VALUES
                ('lead','lead','Receiver','WR'),('peer','peer','Teammate','TE'),('other','other','Opponent','QB')
                """);
        db.update("""
                INSERT INTO nfl.schedules(game_id,season,week,game_type,home_team,away_team,home_score,away_score)
                SELECT 'split-'||n,2024,n,'REG','DET','GB',21,14 FROM generate_series(1,10) n
                """);
        db.update("""
                INSERT INTO nfl.weekly_rosters(gsis_id,season,week,game_type,team,status)
                SELECT id,2024,n,'REG',CASE WHEN id='other' THEN 'GB' ELSE 'DET' END,'ACT'
                FROM generate_series(1,10) n CROSS JOIN (VALUES ('lead'),('peer'),('other')) p(id)
                """);
        // Lead missed week 7. Teammate has no report for week 5 and a partial one for week 8.
        db.update("""
                INSERT INTO nfl.player_week(player_id,game_id,season,week,season_type,team,position,targets,target_share,receiving_yards)
                SELECT 'lead','split-'||n,2024,n,'REG','DET','WR',
                       CASE WHEN n IN (4,6) THEN 10 ELSE 4 END,.2,
                       CASE WHEN n=4 THEN 0 WHEN n=6 THEN NULL ELSE 40 END
                FROM generate_series(1,10) n WHERE n<>7
                """);
        db.update("""
                INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,team,offense_snaps,defense_snaps,st_snaps,offense_pct)
                SELECT 'split-'||n,'peer',2024,n,'REG','DET',CASE WHEN n<=3 THEN 20 ELSE 0 END,
                       0,CASE WHEN n=8 THEN NULL ELSE 0 END,.4
                FROM generate_series(1,10) n WHERE n<>5
                """);
    }

    private String body(String url) throws Exception {
        return mvc.perform(get(url)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    @Test
    void addsOtherYardsOnlyOnceThePlayerHasSome() throws Exception {
        mvc.perform(get(SPLIT)).andExpect(status().isOk())
                .andExpect(jsonPath("$.teammateAbsence.played.averages.receivingYards").value(40))
                .andExpect(jsonPath("$.teammateAbsence.played.counts.rushingYards").doesNotExist());
        // Week 10 is after the cutoff, so only the run in week 1 counts.
        db.update("UPDATE nfl.player_week SET attempts=1,passing_yards=20 WHERE player_id='lead' AND week=10");
        db.update("UPDATE nfl.player_week SET carries=1,rushing_yards=12 WHERE player_id='lead' AND week=1");
        mvc.perform(get(SPLIT + "&includeActual=true")).andExpect(status().isOk())
                .andExpect(jsonPath("$.teammateAbsence.played.averages.rushingYards").value(12))
                .andExpect(jsonPath("$.teammateAbsence.played.counts.rushingYards").value(1))
                .andExpect(jsonPath("$.teammateAbsence.played.counts.passingYards").doesNotExist());
    }

    @Test
    void comparesOnlySharedAppearancesAndAveragesKnownValuesIncludingZero() throws Exception {
        for (String endpoint : new String[]{"stats","matchup","teammate-absence"}) {
            mvc.perform(get(BASE + endpoint + QUERY + "peer")).andExpect(status().isOk())
                    .andExpect(jsonPath("$.teammateAbsence.played.weeks").value(contains(1,2,3)))
                    .andExpect(jsonPath("$.teammateAbsence.didNotPlay.weeks").value(contains(4,6)))
                    .andExpect(jsonPath("$.teammateAbsence.unknownWeeks").value(contains(5,8)))
                    .andExpect(jsonPath("$.teammateAbsence.didNotPlay.gameCount").value(2))
                    .andExpect(jsonPath("$.teammateAbsence.played.averages.targets").value(4))
                    .andExpect(jsonPath("$.teammateAbsence.didNotPlay.averages.receivingYards").value(0))
                    .andExpect(jsonPath("$.teammateAbsence.didNotPlay.counts.receivingYards").value(1))
                    .andExpect(jsonPath("$.teammateAbsence.difference.targets").value(6))
                    .andExpect(jsonPath("$.teammateAbsence.difference.receivingYards").value(-40))
                    .andExpect(jsonPath("$.teammateAbsence.difference.offenseSnapShare").doesNotExist())
                    .andExpect(jsonPath("$.teammateAbsence.warnings").value(hasItem(containsString("small sample"))))
                    .andExpect(jsonPath("$.actual").doesNotExist());
        }
        db.update("UPDATE nfl.schedules SET home_score=NULL WHERE week IN (4,6)");
        mvc.perform(get(SPLIT)).andExpect(jsonPath("$.teammateAbsence.didNotPlay.gameCount").value(0))
                .andExpect(jsonPath("$.teammateAbsence.unknownWeeks").value(contains(4,5,6,8)))
                .andExpect(jsonPath("$.teammateAbsence.difference.targets").doesNotExist());
    }

    @Test
    void tellsByesFromMissedGamesAndNamesTeammatePositions() throws Exception {
        String stats = BASE + "stats?season=2024&week=9";
        // Week 7 had a game, so the lead missed it.
        mvc.perform(get(stats)).andExpect(jsonPath("$.byeWeeks").isEmpty())
                .andExpect(jsonPath("$.teammateOptions[0].position").value("TE"));
        db.update("UPDATE nfl.schedules SET home_team='CHI' WHERE week IN (7,10)");
        mvc.perform(get(stats)).andExpect(jsonPath("$.byeWeeks").value(contains(7)));
        mvc.perform(get(BASE + "matchup?season=2024&week=9")).andExpect(jsonPath("$.player.byeWeeks").value(contains(7)));
        mvc.perform(get(BASE + "stats?season=2024&week=7")).andExpect(jsonPath("$.byeWeeks").isEmpty());
        // After a trade to a team that played in week 7, it can't be called a bye.
        db.update("UPDATE nfl.player_week SET team='GB' WHERE week=8 AND player_id='lead'");
        mvc.perform(get(stats)).andExpect(jsonPath("$.byeWeeks").isEmpty());
    }

    @Test
    void suggestsRegularPlayersByRelativeChangeAndLimitsTheList() throws Exception {
        String stats = BASE + "stats?season=2024&beforeWeek=9";
        mvc.perform(get(stats)).andExpect(jsonPath("$.suggestedTeammates[0].strength").value(2))
                .andExpect(jsonPath("$.suggestedTeammates[0].missedWeeks").value(contains(4,6)));
        db.update("""
                INSERT INTO nfl.players(gsis_id,pfr_id,display_name,position)
                SELECT 'alt'||n,'alt'||n,'Alt '||n,'WR' FROM generate_series(1,6) n
                """);
        db.update("""
                INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,team,offense_snaps,defense_snaps,st_snaps)
                SELECT game_id,'alt'||n,season,week,'REG','DET',CASE WHEN week=4 THEN 0 ELSE 30 END,0,0
                FROM nfl.schedules CROSS JOIN generate_series(1,6) n WHERE season=2024
                """);
        mvc.perform(get(stats)).andExpect(jsonPath("$.suggestedTeammates.length()").value(5))
                .andExpect(jsonPath("$.suggestedTeammates[0].teammate.playerId").value("peer"));
        db.update("UPDATE nfl.snaps SET offense_snaps=19 WHERE week=1 AND pfr_player_id='peer'");
        mvc.perform(get(stats)).andExpect(jsonPath("$.suggestedTeammates[0].teammate.playerId").value("alt1"));
    }

    @Test
    void tradesAndErrors() throws Exception {
        db.update("UPDATE nfl.snaps SET team='GB' WHERE week=4 AND pfr_player_id='peer'");
        db.update("UPDATE nfl.player_week SET team='GB' WHERE week=1 AND player_id='lead'");
        mvc.perform(get(SPLIT)).andExpect(jsonPath("$.teammateAbsence.played.weeks").value(contains(2,3)))
                .andExpect(jsonPath("$.teammateAbsence.didNotPlay.weeks").value(contains(6)));
        mvc.perform(get(BASE + "stats" + QUERY + "lead")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("different player")));
        mvc.perform(get(BASE + "matchup" + QUERY + "unknown")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value(containsString("Unknown teammate")));
        mvc.perform(get(BASE + "teammate-absence" + QUERY + "unknown")).andExpect(status().isNotFound());
        db.update("UPDATE nfl.weekly_rosters SET team='CHI' WHERE gsis_id='other'");
        mvc.perform(get(BASE + "stats" + QUERY + "other")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("No shared team")));
    }

    @Test
    void futureRowsChangeOnlyReplayAndNotSuggestionsOrComparison() throws Exception {
        String stats = BASE + "stats?season=2024&week=9";
        var json = JsonMapper.builder().build();
        var before = body(SPLIT);
        var normal = body(stats);
        var matchup = body(BASE + "matchup" + QUERY + "peer");
        String replay = SPLIT + "&includeActual=true";
        mvc.perform(get(replay)).andExpect(jsonPath("$.actual.teammateAbsence.status").value("DID_NOT_PLAY"))
                .andExpect(jsonPath("$.actual.game.targets").value(4));
        db.update("DELETE FROM nfl.snaps WHERE week>=9");
        db.update("UPDATE nfl.player_week SET targets=99,team='GB' WHERE week=10");
        db.update("UPDATE nfl.schedules SET home_score=99 WHERE week>=9");
        assertThat(body(SPLIT)).isEqualTo(before);
        mvc.perform(get(replay)).andExpect(jsonPath("$.actual.teammateAbsence.status").value("PARTICIPATION_UNKNOWN"));
        db.update("""
                INSERT INTO nfl.snaps(game_id,pfr_player_id,season,week,game_type,team,offense_snaps)
                SELECT game_id,'peer',2024,week,'REG','DET',60 FROM nfl.schedules WHERE season=2024 AND week>=9
                """);
        db.update("UPDATE nfl.player_week SET targets=88 WHERE week=9");
        assertThat(body(stats)).isEqualTo(normal);
        assertThat(body(BASE + "matchup" + QUERY + "peer")).isEqualTo(matchup);
        assertThat(body(SPLIT)).isEqualTo(before);
        mvc.perform(get(replay)).andExpect(jsonPath("$.actual.teammateAbsence.status").value("PLAYED"))
                .andExpect(jsonPath("$.actual.comparisons.targets.value").value(88));
        assertThat(json.readTree(body(replay)).get("teammateAbsence")).isEqualTo(json.readTree(before).get("teammateAbsence"));
    }

    @Test
    void usesPositionSpecificVolumeAndYardsWithNoWeekNineGate() throws Exception {
        db.update("""
                UPDATE nfl.player_week SET position='QB',attempts=30,passing_yards=230,
                       carries=3,rushing_yards=14 WHERE player_id='lead'
                """);
        mvc.perform(get(SPLIT.replace("week=9", "week=5")))
                .andExpect(jsonPath("$.teammateAbsence.played.averages.attempts").value(30))
                .andExpect(jsonPath("$.teammateAbsence.didNotPlay.averages.passingYards").value(230))
                .andExpect(jsonPath("$.teammateAbsence.difference.rushingYards").value(0))
                .andExpect(jsonPath("$.teammateAbsence.played.averages.targets").doesNotExist());
        db.update("UPDATE nfl.player_week SET position='HB' WHERE player_id='lead'");
        mvc.perform(get(SPLIT)).andExpect(jsonPath("$.teammateAbsence.played.averages.carries").value(3))
                .andExpect(jsonPath("$.teammateAbsence.didNotPlay.averages.rushingYards").value(14))
                .andExpect(jsonPath("$.teammateAbsence.didNotPlay.averages.targets").value(10));
    }
}
