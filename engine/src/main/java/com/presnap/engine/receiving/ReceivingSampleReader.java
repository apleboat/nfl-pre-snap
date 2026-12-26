package com.presnap.engine.receiving;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

import org.springframework.core.io.ClassPathResource;

/** Reads the fixed, unquoted sample format once during application startup. */
final class ReceivingSampleReader {

    static final String SAMPLE_FILE = "sample/receiving_2025_sample.csv";
    private static final int COLUMN_COUNT = 17;

    private ReceivingSampleReader() {
    }

    static List<WeeklyReceiving> load() {
        var resource = new ClassPathResource(SAMPLE_FILE);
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
            throw new UncheckedIOException("Could not read " + SAMPLE_FILE, e);
        }
    }

    /**
     * Turns one CSV line into a record. The sample file has no quoted fields,
     * so a plain split on commas is enough. A real loader would use a CSV library.
     */
    static WeeklyReceiving parse(String line, int lineNumber) {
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
