package com.presnap.engine.access;

import java.util.Locale;
import java.util.regex.Pattern;

import com.presnap.engine.ApiException;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * POST /internal/api-keys with {"email": "you@example.com"}
 *
 * For our own website's server, never for browsers. Off until PRESNAP_INTERNAL_SECRET is set.
 */
@RestController
@Profile("!fixture")
class ApiKeyController {
    private static final Pattern EMAIL = Pattern.compile("[^@\\s]+@[^@\\s]+\\.[^@\\s]+");
    // Early-launch limits. A new value applies to new keys only.
    private static final int PER_MINUTE = 60;
    private static final int MONTHLY = 5000;

    private final ApiKeyRepository keys;
    private final InternalSecret secret;

    ApiKeyController(ApiKeyRepository keys, InternalSecret secret) {
        this.keys = keys;
        this.secret = secret;
    }

    record NewKey(String email) {}
    record CreatedKey(String apiKey, String keyPrefix, String plan, int perMinuteLimit, int monthlyLimit) {}

    @PostMapping("/internal/api-keys")
    ResponseEntity<CreatedKey> create(@RequestHeader(value = "X-Internal-Secret", defaultValue = "") String sent,
                                      @RequestBody NewKey request) {
        secret.check(sent);
        String email = request.email() == null ? "" : request.email().strip().toLowerCase(Locale.ROOT);
        if (email.length() > 254 || !EMAIL.matcher(email).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "email must be an email address");
        }
        String key = ApiKey.generate();
        String prefix = key.substring(0, 12);
        if (!keys.addStarter(prefix, ApiKey.hash(key), email, PER_MINUTE, MONTHLY)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_REGISTERED",
                    "This email already has an active starter key.");
        }
        return ResponseEntity.status(HttpStatus.CREATED).cacheControl(CacheControl.noStore())
                .body(new CreatedKey(key, prefix, "starter", PER_MINUTE, MONTHLY));
    }
}
