package com.presnap.engine.player;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest(properties = "PRESNAP_ALLOWED_ORIGINS=http://localhost:3002,http://127.0.0.1:3002")
@AutoConfigureMockMvc
class PlayerSearchControllerTests {

    @Autowired
    private MockMvcTester mvc;

    @Test
    void allowsLocalPlaygroundOriginsAndRejectsUnlistedOrigins() {
        for (String origin : new String[]{"http://localhost:3002", "http://127.0.0.1:3002"}) {
            assertThat(mvc.get().uri("/api/v1/players?name=amon").header("Origin", origin))
                    .hasStatusOk()
                    .hasHeader("Access-Control-Allow-Origin", origin);
        }
        assertThat(mvc.get().uri("/api/v1/players?name=amon").header("Origin", "https://example.org"))
                .hasStatus(403);
    }

    @Test
    void findsPlayerByPartOfName() {
        assertThat(mvc.get().uri("/api/v1/players?name=amon"))
                .hasStatusOk()
                .bodyJson()
                .satisfies(json -> {
                    assertThat(json).extractingPath("$.length()").isEqualTo(1);
                    assertThat(json).extractingPath("$[0].playerId").isEqualTo("00-0036963");
                    assertThat(json).extractingPath("$[0].name").isEqualTo("Amon-Ra St. Brown");
                    assertThat(json).extractingPath("$[0].team").isEqualTo("DET");
                    assertThat(json).extractingPath("$[0].receivingLogUrl")
                            .isEqualTo("/api/v1/players/00-0036963/stats");
                });
    }

    @Test
    void ignoresCasePunctuationAndSpaces() {
        assertThat(mvc.get().uri("/api/v1/players?name=JAMARR"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$[0].name").isEqualTo("Ja'Marr Chase");
        assertThat(mvc.get().uri("/api/v1/players?name=amon ra"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$[0].name").isEqualTo("Amon-Ra St. Brown");
    }

    @Test
    void noMatchReturnsEmptyList() {
        assertThat(mvc.get().uri("/api/v1/players?name=zzz"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.length()").isEqualTo(0);
    }

    @Test
    void noNameReturnsEveryPlayerSortedByName() {
        assertThat(mvc.get().uri("/api/v1/players"))
                .hasStatusOk()
                .bodyJson()
                .satisfies(json -> {
                    assertThat(json).extractingPath("$.length()").isEqualTo(10);
                    assertThat(json).extractingPath("$[0].name").isEqualTo("Amon-Ra St. Brown");
                });
    }
}
