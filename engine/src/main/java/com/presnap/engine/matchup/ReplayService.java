package com.presnap.engine.matchup;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import com.presnap.engine.matchup.ActualResult.Status;
import com.presnap.engine.player.PlayerRepository;

/** Looks up what happened in one week. Pregame services never call this class. */
@Service
@Profile("!fixture")
public class ReplayService {
    private final PlayerRepository players;
    private final MatchupRepository matchups;
    private final ReplayRepository results;

    ReplayService(PlayerRepository players, MatchupRepository matchups, ReplayRepository results) {
        this.players = players;
        this.matchups = matchups;
        this.results = results;
    }

    public ActualResult actual(String playerId, String name, int season, int week) {
        if (!matchups.weekExists(season, week)) {
            return empty(Status.NO_SUCH_WEEK, week, null,
                    "No regular-season schedule is loaded for week " + week + " of " + season + ".");
        }
        var game = players.gamesBefore(playerId, season, week + 1).stream()
                .filter(g -> g.week() == week).findFirst().orElse(null);
        String team = game != null && game.team() != null ? TeamCodes.current(game.team())
                : matchups.teamAsOf(playerId, season, week).map(MatchupRepository.TeamEntry::team).orElse(null);
        if (team == null) {
            return empty(Status.TEAM_UNKNOWN, week, null, "No " + season + " record shows a team for " + name
                    + " by week " + week + ", so there is no game to look up.");
        }
        var result = results.result(playerId, team, season, week).orElse(null);
        if (result == null) {
            return empty(Status.BYE, week, team, team + " had no regular-season game in week " + week
                    + " (bye week), so there is no result.");
        }

        boolean isFinal = result.teamScore() != null && result.opponentScore() != null;
        String score = isFinal ? " Final score: " + team + " " + result.teamScore() + ", " + result.opponent()
                + " " + result.opponentScore() + "." : "";
        Status status;
        String message;
        if (game != null) {
            status = Status.PLAYED;
            message = name + " played." + (isFinal ? score : " The final score is not loaded.");
        } else if (!isFinal) {
            status = Status.NOT_PLAYED_YET;
            message = "No result yet for " + team + " against " + result.opponent() + ", scheduled for "
                    + result.gameday() + ". The game has not been played, or its result is not loaded.";
        } else if (result.participationKnown()) {
            status = Status.DID_NOT_PLAY;
            message = name + " did not play. No snaps or stats were recorded." + score;
        } else {
            status = Status.PARTICIPATION_UNKNOWN;
            message = "No stats were recorded for " + name + ". Snap counts are not available for this player and "
                    + "game, so PRESNAP cannot tell whether they played." + score;
        }
        return new ActualResult(status, message, week, team, result.opponent(), result.venue(),
                result.gameId(), result.gameday(), result.teamScore(), result.opponentScore(), game);
    }

    private static ActualResult empty(Status status, int week, String team, String message) {
        return new ActualResult(status, message, week, team, null, null, null, null, null, null, null);
    }
}
