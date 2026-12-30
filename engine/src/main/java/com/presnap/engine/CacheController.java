package com.presnap.engine;

import com.presnap.engine.access.InternalSecret;
import org.springframework.cache.CacheManager;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/** POST /internal/cache/clear, which the pipeline calls after new data is committed. */
@RestController
class CacheController {
    private final CacheManager caches;
    private final InternalSecret secret;

    CacheController(CacheManager caches, InternalSecret secret) {
        this.caches = caches;
        this.secret = secret;
    }

    @PostMapping("/internal/cache/clear")
    void clear(@RequestHeader(value = "X-Internal-Secret", defaultValue = "") String sent) {
        secret.check(sent);
        caches.getCacheNames().forEach(name -> caches.getCache(name).clear());
    }
}
