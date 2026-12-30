package com.presnap.engine;

import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.Set;

import com.presnap.engine.access.ApiKey;
import com.presnap.engine.access.ApiKeyRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Decides, before a controller runs, whether an API request may go ahead: the key, then the minute, then the month. */
@Configuration
class ApiAccessConfiguration implements WebMvcConfigurer, HandlerInterceptor {
    /** Lookups that help build a real request. They count toward the minute, not the month. */
    private static final Set<String> DISCOVERY = Set.of("/api/v1/players", "/api/v1/seasons",
            "/api/v1/seasons/current", "/api/v1/teams/{team}/players");

    // Separate counters, so a flood of addresses can't use up the room kept for keys.
    private final MinuteLimiter addresses = new MinuteLimiter();
    private final MinuteLimiter keyMinutes = new MinuteLimiter();
    // Looked up only when a key is sent. The offline test profile has no database.
    private final ObjectProvider<ApiKeyRepository> keys;
    private final boolean keyRequired;
    private final int addressLimit;

    ApiAccessConfiguration(ObjectProvider<ApiKeyRepository> keys,
                           @Value("${PRESNAP_API_KEY_REQUIRED:false}") boolean keyRequired,
                           @Value("${PRESNAP_RATE_LIMIT_PER_MINUTE:60}") int addressLimit) {
        if (addressLimit < 1) throw new IllegalArgumentException("PRESNAP_RATE_LIMIT_PER_MINUTE must be positive");
        this.keys = keys;
        this.keyRequired = keyRequired;
        this.addressLimit = addressLimit;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/api/**");
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        long now = System.currentTimeMillis() / 1000;
        String sent = request.getHeader("X-API-Key");
        boolean missing = sent == null || sent.isBlank();
        Optional<ApiKey> found = missing ? Optional.empty() : keys.getObject().findActive(ApiKey.hash(sent.strip()));

        if (found.isEmpty()) {
            // Refused requests count too, so nobody can guess keys without a limit.
            // Only Tomcat resolves proxy headers, using the configured proxy allowlist.
            checkMinute(response, addresses.take(request.getRemoteAddr(), addressLimit, now), addressLimit);
            if (!missing) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_API_KEY",
                        "This API key is unknown or no longer active.");
            }
            if (keyRequired) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "MISSING_API_KEY",
                        "Send your API key in the X-API-Key header.");
            }
            return true;
        }

        var key = found.get();
        String month = YearMonth.now(ZoneOffset.UTC).toString();
        var minute = keyMinutes.take(Long.toString(key.id()), key.perMinuteLimit(), now);
        boolean free = DISCOVERY.contains(request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE));
        boolean counted = minute.retryAfter() == 0 && !free;
        var used = counted ? keys.getObject().use(key.id(), month, key.monthlyLimit())
                : OptionalInt.of(keys.getObject().used(key.id(), month));
        // An empty answer means the month was already used up.
        int left = used.isEmpty() ? 0 : Math.max(0, key.monthlyLimit() - used.getAsInt());
        response.setHeader("X-Requests-Remaining", Integer.toString(left));
        checkMinute(response, minute, key.perMinuteLimit());
        if (used.isEmpty()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "MONTHLY_QUOTA_EXCEEDED", "You have used all "
                    + key.monthlyLimit() + " requests for " + month + ". The count starts again next month (UTC).");
        }
        return true;
    }

    private static void checkMinute(HttpServletResponse response, MinuteLimiter.Result minute, int limit) {
        response.setHeader("X-RateLimit-Limit", Integer.toString(limit));
        response.setHeader("X-RateLimit-Remaining", Integer.toString(minute.remaining()));
        long retry = minute.retryAfter();
        if (retry == 0) return;
        response.setHeader("Retry-After", Long.toString(retry));
        throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMIT_EXCEEDED",
                "Try again in " + retry + (retry == 1 ? " second." : " seconds."));
    }
}
