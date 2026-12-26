package com.presnap.engine.player;

import java.text.Normalizer;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;

@Service
public class PlayerSearchService {

    private static final Pattern NON_ALPHANUMERIC = Pattern.compile("[^a-z0-9]");
    private final PlayerRepository repository;

    public PlayerSearchService(PlayerRepository repository) {
        this.repository = repository;
    }

    /**
     * Players whose name contains the query, sorted by name.
     * A missing or blank query returns every player.
     */
    public List<PlayerSummary> search(String query) {
        String needle = normalize(query == null ? "" : query);
        return repository.players().stream()
                .filter(row -> needle.isEmpty() || normalize(row.playerName()).contains(needle))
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
        String decomposed = Normalizer.normalize(text, Normalizer.Form.NFD);
        return NON_ALPHANUMERIC.matcher(decomposed.toLowerCase(Locale.ROOT)).replaceAll("");
    }
}
