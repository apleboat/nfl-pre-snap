package com.presnap.engine.receiving;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Repository;

/**
 * Data access for weekly receiving logs.
 *
 * For now the data is a small CSV bundled inside the app (src/main/resources/sample).
 * Every game the player took an offensive snap in has a row, including games with
 * zero targets, so per-game averages count those games too.
 * It is read once, when Spring creates this bean at startup, and kept in memory.
 * The rest of the app only calls findByPlayer and findSeason, so the data source
 * can change later without touching the service or controller.
 */
@Repository
public class ReceivingLogRepository {

    static final String SAMPLE_FILE = "sample/receiving_2025_sample.csv";
    private static final int COLUMN_COUNT = 17;

    /** All rows, grouped by player id, each list sorted by season then week. */
    private final Map<String, List<WeeklyReceiving>> rowsByPlayer;

    public ReceivingLogRepository() {
        this.rowsByPlayer = load(SAMPLE_FILE).stream()
                .sorted(Comparator.comparingInt(WeeklyReceiving::season)
                        .thenComparingInt(WeeklyReceiving::week))
                .collect(Collectors.groupingBy(WeeklyReceiving::playerId, Collectors.toList()));
    }

    /** Every game for one player and season, in week order. Empty if none. */
    public List<WeeklyReceiving> findByPlayerAndSeason(String playerId, int season) {
        return rowsByPlayer.getOrDefault(playerId, List.of()).stream()
                .filter(row -> row.season() == season)
                .toList();
    }

    /**
     * The most recent row for every player in the data, one per player.
     * Used by player search to get each player's name, position and current team.
     */
    public List<WeeklyReceiving> findLatestRowPerPlayer() {
        return rowsByPlayer.values().stream()
                .map(List::getLast)
                .toList();
    }

    private static List<WeeklyReceiving> load(String path) {
        var resource = new ClassPathResource(path);
        try (var reader = new BufferedReader(
                new InputStreamReader(resource.getInputStream(), StandardCharsets.UTF_8))) {
            List<WeeklyReceiving> rows = new ArrayList<>();
            reader.readLine(); // skip the header line
            String line;
            int lineNumber = 1;
            while ((line = reader.readLine()) != null) {
                lineNumber++;
                if (line.isBlank()) {
                    continue;
                }
                rows.add(parse(line, lineNumber));
            }
            return rows;
        } catch (IOException e) {
            throw new UncheckedIOException("Could not read " + path, e);
        }
    }

    /**
     * Turns one CSV line into a record. The sample file has no quoted fields,
     * so a plain split on commas is enough. A real loader would use a CSV library.
     */
    private static WeeklyReceiving parse(String line, int lineNumber) {
        String[] f = line.split(",", -1);
        if (f.length != COLUMN_COUNT) {
            throw new IllegalStateException(
                    "Line " + lineNumber + " of " + SAMPLE_FILE + " has " + f.length
                            + " columns, expected " + COLUMN_COUNT);
        }
        return new WeeklyReceiving(
                f[0], f[1], f[2], f[3],
                Integer.parseInt(f[4]), Integer.parseInt(f[5]),
                f[6], f[7],
                Integer.parseInt(f[8]), Integer.parseInt(f[9]), Integer.parseInt(f[10]),
                Integer.parseInt(f[11]), Integer.parseInt(f[12]), Integer.parseInt(f[13]),
                Double.parseDouble(f[14]),
                Integer.parseInt(f[15]), Double.parseDouble(f[16]));
    }
}
