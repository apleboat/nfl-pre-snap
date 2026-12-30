package com.presnap.engine;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
class ApiRateLimitConfiguration implements WebMvcConfigurer, HandlerInterceptor {
    private static final int MAX_ADDRESSES = 50_000;
    private final Map<String, Integer> counts = new HashMap<>();
    private final int limit;
    private long resetAt;

    ApiRateLimitConfiguration(@Value("${PRESNAP_RATE_LIMIT_PER_MINUTE:60}") int limit) {
        if (limit < 1) throw new IllegalArgumentException("PRESNAP_RATE_LIMIT_PER_MINUTE must be positive");
        this.limit = limit;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/api/**");
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
            throws IOException {
        // Only Tomcat resolves proxy headers, using the configured proxy allowlist.
        long retry = retryAfter(request.getRemoteAddr(), System.currentTimeMillis() / 1000);
        if (retry == 0) return true;
        response.setStatus(429);
        response.setHeader("Retry-After", Long.toString(retry));
        response.setContentType("application/json");
        response.getWriter().write("{\"error\":\"Too many requests. Please try again in " + retry + " seconds.\"}");
        return false;
    }

    synchronized long retryAfter(String address, long seconds) {
        if (seconds >= resetAt) {
            counts.clear();
            resetAt = seconds + 60;
        }
        int used = counts.getOrDefault(address, 0);
        if (used >= limit || (used == 0 && counts.size() >= MAX_ADDRESSES)) {
            return resetAt - seconds;
        }
        counts.put(address, used + 1);
        return 0;
    }
}
