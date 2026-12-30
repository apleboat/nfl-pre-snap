package com.presnap.engine.matchup;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

import com.presnap.engine.receiving.ReceivingLog;

/** The response body for GET /api/v1/players/{playerId}/matchup. */
public record Matchup(
        String playerId,
        String playerName,
        int season,
        int week,
        Status status,
        String message,
        Team team,
        Opponent opponent,
        ReceivingLog player,
        DefenseLog defense,
        SimilarMatchups similarMatchups,
        List<String> warnings) {

    @JsonProperty
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public TeammateAbsence teammateAbsence() {
        return player.teammateReport().teammateAbsence();
    }

    public enum Status { SCHEDULED, BYE, TEAM_UNKNOWN }

    /** The player's team, with the week and source it came from. */
    public record Team(String code, int asOfWeek, String source) {
    }

    /** Schedule facts known before kickoff. Never add scores or results here. */
    public record Opponent(String team, String gameId, String gameday, String venue) {
    }
}
