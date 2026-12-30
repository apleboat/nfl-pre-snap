package com.presnap.engine;

import java.util.concurrent.Semaphore;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Limits how many slow calculations run at once. Extra ones are refused straight away, because a waiting line
 * would make everyone slow. Saved answers never get here: the cached services call this only when they calculate.
 */
@Component
public class HeavyWork {
    private final Semaphore places;
    // A matchup calculates player stats on the way. Both belong to one request, so they share one place.
    private final ThreadLocal<Boolean> hasPlace = new ThreadLocal<>();

    HeavyWork(@Value("${PRESNAP_MAX_HEAVY_REQUESTS:8}") int limit) {
        if (limit < 1) throw new IllegalArgumentException("PRESNAP_MAX_HEAVY_REQUESTS must be positive");
        places = new Semaphore(limit);
    }

    public <T> T run(Supplier<T> work) {
        if (hasPlace.get() != null) return work.get();
        if (!places.tryAcquire()) {
            var busy = new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "SERVER_BUSY",
                    "The server is busy. Try again in a few seconds.");
            busy.getHeaders().set("Retry-After", "3");
            throw busy;
        }
        hasPlace.set(true);
        try {
            return work.get();
        } finally {
            hasPlace.remove();
            places.release();
        }
    }
}
