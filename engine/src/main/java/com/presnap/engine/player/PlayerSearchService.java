package com.presnap.engine.player;

import java.text.Normalizer;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Service;

import com.presnap.engine.receiving.ReceivingLogRepository;

/**
 * Finds players by name.
 *
 * Players come from the receiving sample for now, because that is the only
 * player data the engine has. When a real player list exists, only the
 * repository used here needs to change.
 */
@Service
public class PlayerSearchService {

    private final ReceivingLogRepository repository;

    public PlayerSearchService(ReceivingLogRepository repository) {
        this.repository = repository;
    }

    /**
     * Players whose name contains the query, sorted by name.
     * A missing or blank query returns every player.
     */
    public List<PlayerSummary> search(String query) {
        String needle = normalize(query == null ? "" : query);
        return repository.findLatestRowPerPlayer().stream()
                .filter(row -> normalize(row.playerName()).contains(needle))
                .sorted(Comparator.comparing(row -> row.playerName()))
                .map(row -> new PlayerSummary(
                        row.playerId(),
                        row.playerName(),
                        row.position(),
                        row.team(),
                        "/api/players/" + row.playerId() + "/receiving"))
                .toList();
    }

    /**
     * Makes names comparable the way a person types them: lower case, accents
     * removed, and everything except letters and digits dropped. So "amon ra",
     * "Amon-Ra" and "AMONRA" all become "amonra", and "jamarr" finds "Ja'Marr".
     */
    static String normalize(String text) {
        String noAccents = Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
        return noAccents.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }
}
