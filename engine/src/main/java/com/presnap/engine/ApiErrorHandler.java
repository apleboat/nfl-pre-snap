package com.presnap.engine;

import java.net.URI;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Turns every exception into the same RFC 9457 body. */
@RestControllerAdvice
class ApiErrorHandler extends ResponseEntityExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(ApiErrorHandler.class);

    /** Anything unplanned. The cause goes to the log, because it can name tables or hosts. */
    @ExceptionHandler
    ResponseEntity<Object> unexpected(Exception e, WebRequest request) {
        log.error("Request failed: {}", request.getDescription(false), e);
        var status = HttpStatus.INTERNAL_SERVER_ERROR;
        return createResponseEntity(ProblemDetail.forStatusAndDetail(status, "The request could not be completed."),
                new HttpHeaders(), status, request);
    }

    /** Spring's own errors, such as a missing parameter, also pass through here. */
    @Override
    protected ResponseEntity<Object> createResponseEntity(Object body, HttpHeaders headers, HttpStatusCode status,
                                                          WebRequest request) {
        if (body instanceof ProblemDetail problem) {
            // RFC 9457's default. Spring leaves it out of the JSON unless it is set.
            if (problem.getType() == null) problem.setType(URI.create("about:blank"));
            if (problem.getInstance() == null) {
                problem.setInstance(URI.create(((ServletWebRequest) request).getRequest().getRequestURI()));
            }
            Map<String, Object> extra = problem.getProperties();
            if (extra == null || !extra.containsKey("code")) problem.setProperty("code", code(status));
        }
        return super.createResponseEntity(body, headers, status, request);
    }

    private static String code(HttpStatusCode status) {
        return switch (status.value()) {
            case 400 -> "INVALID_PARAMETER";
            case 500 -> "INTERNAL_ERROR";
            default -> HttpStatus.valueOf(status.value()).name();
        };
    }
}
