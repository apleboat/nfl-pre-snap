package com.presnap.engine;

import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

@Configuration
public class ApiCorsConfiguration {

    /** A filter, because Spring MVC's own CORS settings don't reach the health check. */
    @Bean
    CorsFilter corsFilter() {
        var website = new CorsConfiguration();
        website.setAllowedOrigins(List.of(
                "http://localhost:3000",
                "http://localhost:3002",
                "http://127.0.0.1:3002",
                "http://localhost:5173"));
        website.setAllowedMethods(List.of("GET"));
        website.setMaxAge(1800L);

        var paths = new UrlBasedCorsConfigurationSource();
        paths.registerCorsConfiguration("/api/**", website);
        paths.registerCorsConfiguration("/actuator/health", website);
        return new CorsFilter(paths);
    }
}
