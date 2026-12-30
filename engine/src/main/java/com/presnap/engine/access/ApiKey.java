package com.presnap.engine.access;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.HexFormat;

/** One active key and its limits, as stored. The key's own text is not part of it. */
public record ApiKey(long id, String plan, int perMinuteLimit, int monthlyLimit) {
    static final String PREFIX = "ps_live_";
    private static final SecureRandom RANDOM = new SecureRandom();

    /** 256 random bits, so a plain SHA-256 is safe here. Passwords would need a slow hash. */
    static String generate() {
        byte[] secret = new byte[32];
        RANDOM.nextBytes(secret);
        return PREFIX + HexFormat.of().formatHex(secret);
    }

    public static String hash(String key) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(key.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e); // Every Java version ships SHA-256.
        }
    }
}
