package com.presnap.engine;

import java.io.IOException;
import java.util.List;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.DefaultCorsProcessor;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

/** Skipped when the engine only runs migrations, because no web server exists then. */
@Configuration
@ConditionalOnWebApplication
public class ApiCorsConfiguration {

    /**
     * A filter, because Spring MVC's own CORS settings don't reach the health check.
     *
     * PRESNAP_ALLOWED_ORIGINS=* lets every website in. Cookies and logins stay off, so that is safe.
     */
    @Bean
    CorsFilter corsFilter(@Value("${PRESNAP_ALLOWED_ORIGINS:http://localhost:3000}") List<String> origins,
                          @Qualifier("handlerExceptionResolver") HandlerExceptionResolver errors) {
        var website = new CorsConfiguration();
        website.setAllowedOrigins(origins);
        website.setAllowedMethods(List.of("GET"));
        website.setAllowedHeaders(List.of("X-API-Key"));
        // Browsers hide these from the website's code unless they are named here.
        website.setExposedHeaders(List.of("Retry-After", "X-RateLimit-Limit", "X-RateLimit-Remaining", "X-Requests-Remaining"));
        website.setMaxAge(1800L);

        var paths = new UrlBasedCorsConfigurationSource();
        paths.registerCorsConfiguration("/api/**", website);
        paths.registerCorsConfiguration("/actuator/health", website);
        var filter = new CorsFilter(paths);
        filter.setCorsProcessor(new Processor(errors));
        return filter;
    }

    /** A filter runs before the controllers, so it has to hand its error to ApiErrorHandler itself. */
    private static class Processor extends DefaultCorsProcessor {
        private final HandlerExceptionResolver errors;

        Processor(HandlerExceptionResolver errors) {
            this.errors = errors;
        }

        @Override
        public boolean processRequest(CorsConfiguration website, HttpServletRequest request,
                                      HttpServletResponse response) throws IOException {
            if (super.processRequest(website, request, response)) return true;
            errors.resolveException(request, response, null, new ApiException(HttpStatus.FORBIDDEN,
                    "ORIGIN_NOT_ALLOWED", "This website may not call the API from a browser."));
            return false;
        }

        /** Spring would write plain text here. */
        @Override
        protected void rejectRequest(ServerHttpResponse response) {}
    }
}
