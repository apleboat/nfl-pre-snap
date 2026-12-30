package com.presnap.engine;

import java.time.Duration;
import java.util.List;

import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.boot.cache.autoconfigure.CacheManagerCustomizer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Turns on @Cacheable. Spring Boot builds the CaffeineCacheManager from spring.cache.* in application.properties.
 * Only public service methods are cached, and never through a call inside the same class.
 */
@Configuration
@EnableCaching
class CacheConfiguration {
    /** Up to 0.4 MB an entry, so 1,000 of these could fill the memory of a 2 GB server. */
    static final List<String> LARGE = List.of("seasonMatchups", "seasonReplays", "weeklySignals");

    @Bean
    CacheManagerCustomizer<CaffeineCacheManager> smallerLimitForLargeAnswers() {
        return caches -> LARGE.forEach(name -> caches.registerCustomCache(name, Caffeine.newBuilder()
                .maximumSize(100).expireAfterWrite(Duration.ofMinutes(30)).build()));
    }
}
