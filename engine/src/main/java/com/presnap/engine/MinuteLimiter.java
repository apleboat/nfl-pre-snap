package com.presnap.engine;

import java.util.HashMap;
import java.util.Map;

/** Counts requests per caller in 60-second windows, in this process's memory. */
class MinuteLimiter {
    private static final int MAX_CALLERS = 50_000;
    private final Map<String, Integer> counts = new HashMap<>();
    private long resetAt;

    /** retryAfter is 0 when the request may go ahead. */
    record Result(int remaining, long retryAfter) {}

    synchronized Result take(String caller, int limit, long seconds) {
        if (seconds >= resetAt) {
            counts.clear();
            resetAt = seconds + 60;
        }
        int used = counts.getOrDefault(caller, 0);
        if (used >= limit || (used == 0 && counts.size() >= MAX_CALLERS)) {
            return new Result(0, resetAt - seconds);
        }
        counts.put(caller, used + 1);
        return new Result(limit - used - 1, 0);
    }
}
