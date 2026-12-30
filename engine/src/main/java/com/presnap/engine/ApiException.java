package com.presnap.engine;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** An error whose code says more than its HTTP status, such as PLAYER_NOT_FOUND for a 404. */
public class ApiException extends ResponseStatusException {
    private final HttpHeaders headers = new HttpHeaders();

    public ApiException(HttpStatus status, String code, String detail) {
        super(status, detail);
        getBody().setProperty("code", code);
    }

    /** Spring's own version is read-only. These are sent with the error. */
    @Override
    public HttpHeaders getHeaders() {
        return headers;
    }
}
