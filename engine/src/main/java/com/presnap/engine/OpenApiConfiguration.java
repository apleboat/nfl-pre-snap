package com.presnap.engine;

import java.util.List;
import java.util.Map;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class OpenApiConfiguration {
    private static final Map<String, Object> EXAMPLES = Map.ofEntries(
            Map.entry("playerId", "00-0036963"), Map.entry("name", "Amon"),
            Map.entry("season", 2025), Map.entry("week", 10), Map.entry("beforeWeek", 10),
            Map.entry("team", "DET"), Map.entry("position", "WR"), Map.entry("without", "00-0035289"),
            Map.entry("includeActual", false), Map.entry("fullSeason", false), Map.entry("connectionsOnly", false),
            Map.entry("page", 0), Map.entry("size", 20));

    @Bean
    OpenAPI presnapApi() {
        return new OpenAPI().servers(List.of(new Server().url("/")))
                // Adds the Authorize button to Swagger UI. The empty entry marks the key as optional.
                .components(new Components().addSecuritySchemes("ApiKey", new SecurityScheme()
                        .type(SecurityScheme.Type.APIKEY).in(SecurityScheme.In.HEADER).name("X-API-Key")))
                .security(List.of(new SecurityRequirement(), new SecurityRequirement().addList("ApiKey")))
                .info(new Info().title("PRESNAP API").version("0.0.1-SNAPSHOT")
                        .description("NFL stats and matchups from nflverse. For a selected week, pre-game "
                                + "stats use only earlier games. Set includeActual=true to see the result separately.")
                        .contact(new Contact().email("support@presnap.dev"))
                        .license(new License().name("License to be confirmed")));
    }

    @Bean
    OpenApiCustomizer publicEndpoints() {
        return api -> {
            api.getPaths().forEach((path, item) -> {
                var operation = item.getGet();
                if (operation == null) return;
                operation.getResponses().addApiResponse("401", new ApiResponse()
                        .description("The API key is missing, unknown or no longer active."));
                operation.getResponses().addApiResponse("429", new ApiResponse()
                        .description("Too many requests. Wait the number of seconds in Retry-After. "
                                + "Without that header, the month's requests are used up."));
                operation.getResponses().addApiResponse("503", new ApiResponse()
                        .description("The server is busy. Wait the number of seconds in Retry-After."));
                if (operation.getParameters() == null) return;
                for (var parameter : operation.getParameters()) {
                    parameter.setExample(EXAMPLES.get(parameter.getName()));
                    // Spring maps two methods to this URL depending on whether playerId is supplied.
                    if (path.equals("/api/v1/seasons/{season}/players") && parameter.getName().equals("playerId")) {
                        parameter.setRequired(false);
                    }
                }
            });
            // Actuator is outside the controller scan.
            api.path("/actuator/health", new PathItem().get(new Operation()
                    .operationId("health").addTagsItem("Health").summary("Check API and database health")
                    .responses(new ApiResponses()
                            .addApiResponse("200", new ApiResponse().description("Healthy"))
                            .addApiResponse("503", new ApiResponse().description("Service unavailable")))));
        };
    }
}
