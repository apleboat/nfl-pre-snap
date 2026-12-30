package com.presnap.engine.access;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

import com.presnap.engine.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/** Guards everything under /internal/. Those routes are off until PRESNAP_INTERNAL_SECRET is set. */
@Component
public class InternalSecret {
    private final byte[] secret;

    InternalSecret(@Value("${PRESNAP_INTERNAL_SECRET:}") String secret) {
        this.secret = secret.strip().getBytes(StandardCharsets.UTF_8);
    }

    public void check(String sent) {
        if (secret.length == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Internal routes are turned off.");
        // Takes the same time wherever the first difference is, so timing can't reveal the secret.
        if (!MessageDigest.isEqual(secret, sent.getBytes(StandardCharsets.UTF_8))) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_INTERNAL_SECRET",
                    "Send the shared secret in X-Internal-Secret.");
        }
    }
}
