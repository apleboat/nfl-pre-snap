package com.presnap.engine.matchup;

import com.presnap.engine.receiving.ReceivingLog;

/** What happened in the selected week. Known only after the game, so never an input to pregame research. */
public record ActualResult(
        Status status,
        String message,
        int week,
        String team,
        String opponent,
        String venue,
        String gameId,
        String gameday,
        Integer teamScore,
        Integer opponentScore,
        ReceivingLog.Game game,
        @com.fasterxml.jackson.annotation.JsonUnwrapped ReplayOutcomes outcomes) {

    public enum Status {
        PLAYED,
        /** The game is final and snap counts show the player was not in it. */
        DID_NOT_PLAY,
        NOT_PLAYED_YET,
        BYE,
        /** The game is final, but the loaded data cannot show whether the player took part. */
        PARTICIPATION_UNKNOWN,
        TEAM_UNKNOWN,
        NO_SUCH_WEEK
    }
}
