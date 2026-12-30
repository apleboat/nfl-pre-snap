package com.presnap.engine.matchup;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import com.presnap.engine.HeavyWork;
import com.presnap.engine.matchup.ActualResult.Status;
import com.presnap.engine.player.PlayerRepository;
import com.presnap.engine.receiving.ReceivingLog.Game;
import com.presnap.engine.receiving.ReceivingLog;
import com.presnap.engine.receiving.Signal;
import com.presnap.engine.receiving.SignalBoard.Player;
import com.presnap.engine.receiving.SignalBoard.Summary;
import com.presnap.engine.receiving.SnapParticipation;

/** Looks up what happened in one week. Pregame services never call this class. */
@Service
@Profile("!fixture")
public class ReplayService {
    private final PlayerRepository players;
    private final MatchupRepository matchups;
    private final ReplayRepository results;

    private final TeammateRepository teammates;
    private final HeavyWork heavy;

    ReplayService(PlayerRepository players, MatchupRepository matchups, ReplayRepository results,
                  TeammateRepository teammates, HeavyWork heavy) {
        this.heavy = heavy;
        this.teammates = teammates;
        this.players = players;
        this.matchups = matchups;
        this.results = results;
    }

    public record Request(String id, String name, String position, int week, Summary signals,
                          TeammateAbsence comparison) {
        public Request(String id, String name, String position, int week, Summary signals) {
            this(id, name, position, week, signals, null);
        }

        static Request from(ReceivingLog log) {
            return new Request(log.playerId(), log.playerName(), log.position(), log.cutoffWeek(), log.signalDetails(),
                    log.teammateReport().teammateAbsence());
        }
    }

    // These four decide everything else in the pregame log, so the key can leave the rest out.
    @Cacheable(cacheNames = "actualResults", sync = true, key = "{#pregame.playerId(), #pregame.season(), "
            + "#pregame.cutoffWeek(), #pregame.teammateReport().teammateAbsence()}")
    public ActualResult actual(ReceivingLog pregame) {
        return heavy.run(() -> actuals(pregame.season(), List.of(Request.from(pregame))).getFirst());
    }

    /** The weeks come from MatchupService.season with the same player and season. */
    @Cacheable(cacheNames = "seasonReplays", sync = true, key = "{#playerId, #season}")
    public List<Replay<Matchup>> season(String playerId, int season, List<Matchup> weeks) {
        return heavy.run(() -> attach(season, weeks, true, week -> Request.from(week.player())));
    }

    /** Preserve the already selected order and never fetch results when replay is off. */
    public <T> List<Replay<T>> attach(int season, List<T> pregame, boolean includeActual,
                                      Function<T, Request> request) {
        if (!includeActual) return pregame.stream().map(row -> new Replay<>(row, null)).toList();
        var outcomes = actuals(season, pregame.stream().map(request).toList());
        var response = new ArrayList<Replay<T>>();
        for (int i = 0; i < pregame.size(); i++) response.add(new Replay<>(pregame.get(i), outcomes.get(i)));
        return response;
    }

    // One history query for a whole page or season, including everyone mentioned by its signals.
    private List<ActualResult> actuals(int season, List<Request> requests) {
        if (requests.isEmpty()) return List.of();
        var ids = new LinkedHashSet<String>();
        for (var request : requests) {
            ids.add(request.id());
            request.signals().teammates().forEach(t -> ids.add(t.player().playerId()));
            request.signals().absences().forEach(a -> ids.add(a.player().playerId()));
            request.signals().connections().forEach(c -> {
                ids.add(c.quarterback().playerId());
                ids.add(c.receiver().playerId());
            });
        }
        int cutoff = requests.stream().mapToInt(Request::week).max().orElseThrow() + 1;
        var histories = players.histories(List.copyOf(ids), season, cutoff);
        Map<String, List<DefenseLog.Game>> defenses = new HashMap<>();
        Map<Integer, Boolean> scheduled = new HashMap<>();
        var games = requests.stream().map(request -> {
            boolean exists = scheduled.computeIfAbsent(request.week(), w -> matchups.weekExists(season, w));
            return lookup(request, season, histories.get(request.id()), exists);
        }).toList();
        boolean needsPeers = requests.stream().anyMatch(r -> r.comparison() != null
                || !r.signals().teammates().isEmpty() || !r.signals().absences().isEmpty());
        var evidence = needsPeers ? teammates.evidence(season,
                games.stream().map(ActualResult::gameId).filter(Objects::nonNull).distinct().toList(),
                games.stream().map(ActualResult::team).filter(Objects::nonNull).distinct().toList())
                : List.<TeammateRepository.Evidence>of();
        var byGame = evidence.stream().collect(Collectors.groupingBy(TeammateRepository.Evidence::gameId));
        return IntStream.range(0, requests.size()).mapToObj(i -> {
            var request = requests.get(i);
            var result = games.get(i);
            var statuses = byGame.getOrDefault(result.gameId(), List.of()).stream()
                    .filter(r -> r.onTeam(result.team()))
                    .collect(Collectors.toMap(TeammateRepository.Evidence::id, TeammateRepository.Evidence::status));
            var defense = result.opponent() == null ? List.<DefenseLog.Game>of()
                    : defenses.computeIfAbsent(result.opponent(), t -> matchups.defenseGamesBefore(t, season, cutoff));
            return enrich(request, result, histories, defense, statuses);
        }).toList();
    }

    private ActualResult lookup(Request request, int season, List<Game> games, boolean exists) {
        int week = request.week();
        String playerId = request.id();
        String name = request.name();
        if (!exists) {
            return empty(Status.NO_SUCH_WEEK, week, null,
                    "No regular-season schedule is loaded for week " + week + " of " + season + ".");
        }
        var game = games.stream()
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
                result.gameId(), result.gameday(), result.teamScore(), result.opponentScore(), game, null);
    }

    private static ActualResult empty(Status status, int week, String team, String message) {
        return new ActualResult(status, message, week, team, null, null, null, null, null, null, null, null);
    }

    private ActualResult enrich(Request request, ActualResult result, Map<String, List<Game>> histories,
                                List<DefenseLog.Game> defense, Map<String, SnapParticipation> statuses) {
        var prior = histories.get(request.id()).stream().filter(g -> g.week() < request.week()).toList();
        var comparisons = ReplayComparison.player(request.position(), prior, result.game());
        var box = ReplayComparison.box(result.game());
        var changes = request.signals().signals().stream().map(s ->
                ReplayOutcomes.outcome(s, ReplayComparison.value(box, s.metric()))).toList();
        var teammates = new ArrayList<ReplayOutcomes.Teammate>();
        for (var t : request.signals().teammates())
            teammates.add(teammate(t.player(), t.change(), result, histories, statuses));
        for (var a : request.signals().absences())
            teammates.add(teammate(a.player(), null, result, histories, statuses));
        var pairs = request.signals().connections().stream().map(c -> {
            var qb = c.quarterback();
            var receiver = c.receiver();
            if (appearance(qb, result, histories) == null || appearance(receiver, result, histories) == null)
                return new ReplayOutcomes.Pair(qb, receiver, null, null, null, null,
                        "Both players need confirmed appearances on the same team in this game.");
            var passes = results.throwsTo(result.gameId(), result.team(), qb.playerId(), receiver.playerId());
            if (passes.recorded() == 0 || passes.incomplete())
                return new ReplayOutcomes.Pair(qb, receiver, null, null, null, null, "Passing data unavailable.");
            return new ReplayOutcomes.Pair(qb, receiver, passes.targets(), passes.completions(), passes.yards(),
                    ReplayOutcomes.continued(c.change() > 0, c.earlier().average(), (double) passes.targets()),
                    "Compared with the earlier targets per game.");
        }).toList();
        var outcomes = new ReplayOutcomes(comparisons, changes, pairs, teammates,
                result.opponent() == null ? Map.of() : ReplayComparison.defense(defense, request.week()),
                participation(request.comparison(), statuses));
        return new ActualResult(result.status(), result.message(), result.week(), result.team(), result.opponent(),
                result.venue(), result.gameId(), result.gameday(), result.teamScore(), result.opponentScore(),
                result.game(), outcomes);
    }

    private static TeammateAbsence.Outcome participation(TeammateAbsence comparison,
                                                         Map<String, SnapParticipation> statuses) {
        if (comparison == null) return null;
        var peer = comparison.teammate();
        return new TeammateAbsence.Outcome(peer,
                statuses.getOrDefault(peer.playerId(), SnapParticipation.PARTICIPATION_UNKNOWN));
    }

    private static Game appearance(Player player, ActualResult result, Map<String, List<Game>> histories) {
        if (result.gameId() == null) return null;
        return histories.get(player.playerId()).stream().filter(g -> g.week() == result.week()
                && result.gameId().equals(g.gameId()) && g.team() != null
                && result.team().equals(TeamCodes.current(g.team()))).findFirst().orElse(null);
    }

    private ReplayOutcomes.Teammate teammate(Player player, Signal signal, ActualResult result,
                                             Map<String, List<Game>> histories, Map<String, SnapParticipation> statuses) {
        Game game = appearance(player, result, histories);
        var participation = statuses.getOrDefault(player.playerId(), SnapParticipation.PARTICIPATION_UNKNOWN);
        Status status = result.gameId() == null ? result.status() : switch (participation) {
            case PLAYED -> Status.PLAYED;
            case DID_NOT_PLAY -> Status.DID_NOT_PLAY;
            case PARTICIPATION_UNKNOWN -> result.status() == Status.NOT_PLAYED_YET
                    ? Status.NOT_PLAYED_YET : Status.PARTICIPATION_UNKNOWN;
        };
        var change = signal == null ? null : ReplayOutcomes.outcome(signal,
                ReplayComparison.value(ReplayComparison.box(game), signal.metric()));
        return new ReplayOutcomes.Teammate(player, status, change, game == null ? null : game.offenseSnaps());
    }
}
