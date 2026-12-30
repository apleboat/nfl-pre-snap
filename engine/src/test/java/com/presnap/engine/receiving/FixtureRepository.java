package com.presnap.engine.receiving;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;

import com.presnap.engine.player.PlayerRepository;
import com.presnap.engine.receiving.ReceivingLog.Game;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Repository;

/** Deterministic input for the offline MVC regression tests only. */
@Repository
@Profile("fixture")
class FixtureRepository implements PlayerRepository {
    private final List<WeeklyReceiving> rows = ReceivingSampleReader.load();

    public List<Player> players() {
        return rows.stream().map(r -> new Player(r.playerId(), r.playerName(), r.position(), r.team()))
                .distinct().sorted(Comparator.comparing(Player::playerName)).toList();
    }

    public Optional<Player> profile(String id) {
        return players().stream().filter(p -> p.playerId().equals(id)).findFirst();
    }

    public List<Game> gamesBefore(String id, int season, int cutoff) {
        return rows.stream().filter(r -> r.playerId().equals(id) && r.season() == season && r.week() < cutoff)
                .map(r -> new Game(r.week(), r.gameId(), r.team(), r.opponent(), r.targets(), r.receptions(),
                        r.receivingYards(), r.receivingTds(), r.airYards(), r.yardsAfterCatch(), r.targetShare(),
                        r.offenseSnaps(), r.offenseSnapShare(), 0, 0, 0, 0, 0, 0, 0, 0, true,
                        r.playerName(), r.position(), null, null, "{}")).toList();
    }
}
