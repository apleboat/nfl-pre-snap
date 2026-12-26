package com.presnap.engine.matchup;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Sources label the same franchise differently: old schedules say OAK, box scores say LV,
 * and old weekly rosters say HST for Houston. Everything is compared by its current code.
 */
final class TeamCodes {
    private static final Map<String, String> CURRENT = Map.of(
            "OAK", "LV", "SD", "LAC", "STL", "LA", "SL", "LA", "LAR", "LA",
            "ARZ", "ARI", "BLT", "BAL", "CLV", "CLE", "HST", "HOU");

    private TeamCodes() {
    }

    static String current(String code) {
        String upper = code.toUpperCase(Locale.ROOT);
        return CURRENT.getOrDefault(upper, upper);
    }

    /** Every label a source may use for this franchise. */
    static List<String> all(String code) {
        String team = current(code);
        var codes = new ArrayList<>(List.of(team));
        CURRENT.forEach((old, now) -> {
            if (now.equals(team)) codes.add(old);
        });
        return codes;
    }
}
