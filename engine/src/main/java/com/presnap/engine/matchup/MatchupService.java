package com.presnap.engine.matchup;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Function;
import java.util.function.Supplier;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import com.presnap.engine.HeavyWork;
import com.presnap.engine.matchup.DefenseLog.Allowed;
import com.presnap.engine.matchup.DefenseLog.Game;
import com.presnap.engine.matchup.Matchup.Status;
import com.presnap.engine.receiving.ReceivingLog;
import com.presnap.engine.receiving.ReceivingLogService;
import com.presnap.engine.receiving.Trends;

@Service
@Profile("!fixture")
class MatchupService {
    private final MatchupRepository repository;
    private final ReceivingLogService playerLogs;
    private final SimilarMatchupRepository comparisons;
    private final TeamPlayerRepository directory;
    private final HeavyWork heavy;

    MatchupService(MatchupRepository repository, ReceivingLogService playerLogs,
                   SimilarMatchupRepository comparisons, TeamPlayerRepository directory, HeavyWork heavy) {
        this.heavy = heavy;
        this.directory = directory;
        this.comparisons = comparisons;
        this.repository = repository;
        this.playerLogs = playerLogs;
    }

    @Cacheable(cacheNames = "weekExists", sync = true)
    public boolean weekExists(int season, int week) {
        return repository.weekExists(season, week);
    }

    /** Empty when the player is unknown. A bye is a normal answer with no opponent. */
    @Cacheable(cacheNames = "matchups", sync = true)
    public Optional<Matchup> matchup(String playerId, int season, int week, String without) {
        return heavy.run(() -> playerLogs.getLog(playerId, season, week, without)
                .map(log -> build(log, () -> comparisons.forPosition(season, week, log.position()))));
    }

    boolean seasonExists(int season) {
        return repository.lastWeek(season) > 0;
    }

    @Cacheable(cacheNames = "seasonMatchups", sync = true)
    public List<Matchup> season(String playerId, int season) {
        int last = repository.lastWeek(season);
        if (last == 0) return List.of();
        return heavy.run(() -> {
            var rows = comparisons.before(season, last);
            return playerLogs.seasonLogs(playerId, season, last).stream().map(log -> build(log, () -> rows)).toList();
        });
    }

    private Matchup build(ReceivingLog log, Supplier<List<SimilarMatchupRepository.Appearance>> rows) {
        String playerId = log.playerId();
        int season = log.season();
        int week = log.cutoffWeek();
        var entry = repository.teamAsOf(playerId, season, week).orElse(null);
        var opponent = entry == null ? null
                : repository.opponent(entry.team(), season, week).orElse(null);
        var defense = opponent == null ? null : defenseLog(opponent.team(), season, week);

        Status status;
        String message;
        var warnings = new ArrayList<String>();
        if (entry == null) {
            status = Status.TEAM_UNKNOWN;
            message = "No " + season + " roster entry or earlier game shows this player's team by week "
                    + week + ", so the opponent cannot be identified.";
        } else {
            if (opponent == null) {
                status = Status.BYE;
                message = entry.team() + " has no regular-season game in week " + week
                        + " (bye week), so there is no opposing defense.";
            } else {
                status = Status.SCHEDULED;
                message = entry.team() + " faces " + opponent.team() + " in week " + week + ".";
            }
            // Weekly rosters usually skip teams on a bye, so allow a one-week gap there.
            if (week - entry.week() > (opponent == null ? 1 : 0)) {
                warnings.add("Team comes from week " + entry.week()
                        + ", the latest record available. A later move would not show.");
            }
            if (entry.released()) {
                warnings.add("The latest roster entry lists this player as released or retired.");
            }
            var missing = weeks(repository.defenseGamesBefore(entry.team(), season, week).stream()
                    .filter(game -> !game.hasData()).toList());
            if (!missing.isEmpty()) {
                warnings.add("Player: no results loaded for " + entry.team() + " in weeks " + missing
                        + ". Player stats may be incomplete.");
            }
        }
        log.warnings().forEach(warning -> warnings.add("Player: " + warning));
        if (defense != null) defense.warnings().forEach(warning -> warnings.add("Defense: " + warning));

        var similar = defense == null ? null : SimilarMatchups.find(playerId, log.position(), week, defense, rows.get());
        return new Matchup(playerId, log.playerName(), season, week, status, message,
                entry == null ? null : new Matchup.Team(entry.team(), entry.week(), entry.source()),
                opponent, log, defense, similar, warnings);
    }

    @Cacheable(cacheNames = "teamPlayers", sync = true)
    public Optional<List<TeamPlayerRepository.TeamPlayer>> teamPlayers(String team, int season, Integer week) {
        return repository.teamPlaysIn(team, season)
                ? Optional.of(heavy.run(() -> directory.players(team, season, week)))
                : Optional.empty();
    }

    /** Empty when the team has no schedule in that season. */
    @Cacheable(cacheNames = "defenses", sync = true)
    public Optional<DefenseLog> defense(String team, int season, int beforeWeek) {
        return repository.teamPlaysIn(team, season)
                ? Optional.of(defenseLog(TeamCodes.current(team), season, beforeWeek))
                : Optional.empty();
    }

    private DefenseLog defenseLog(String team, int season, int beforeWeek) {
        var scheduled = repository.defenseGamesBefore(team, season, beforeWeek);
        var games = scheduled.stream().filter(Game::hasData).toList();
        var warnings = new ArrayList<String>();
        if (games.isEmpty()) {
            warnings.add("No earlier games. Per-game averages are unavailable.");
        } else if (games.size() < 4) {
            warnings.add("Small sample: fewer than 4 games.");
        }
        var missing = weeks(scheduled.stream().filter(game -> !game.hasData()).toList());
        if (!missing.isEmpty()) {
            warnings.add("No results loaded for weeks " + missing + ". Those games are left out.");
        }
        var partial = weeks(games.stream().filter(game -> !game.isComplete()).toList());
        if (!partial.isEmpty()) {
            warnings.add("Yards or points are missing for weeks " + partial
                    + ". Each average uses only the games that have that number.");
        }
        return new DefenseLog(team, season, beforeWeek, games.size(), weeks(games),
                allowed(games, Game::passingYardsAllowed), allowed(games, Game::rushingYardsAllowed),
                allowed(games, Game::pointsAllowed), games, List.copyOf(warnings));
    }

    private static Allowed allowed(List<Game> games, Function<Game, Integer> metric) {
        var values = games.stream().map(metric).filter(Objects::nonNull).toList();
        if (values.isEmpty()) return new Allowed(0, null, null);
        int total = values.stream().mapToInt(Integer::intValue).sum();
        return new Allowed(values.size(), total, Trends.average(total, values.size()));
    }

    private static List<Integer> weeks(List<Game> games) {
        return games.stream().map(Game::week).toList();
    }
}
