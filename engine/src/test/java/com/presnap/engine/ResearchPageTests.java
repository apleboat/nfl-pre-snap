package com.presnap.engine;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** Checks that Spring Boot serves the research page from src/main/resources/static. */
@SpringBootTest
@AutoConfigureMockMvc
class ResearchPageTests {

    @Autowired
    private MockMvcTester mvc;

    @Test
    void servesResearchPage() {
        assertThat(mvc.get().uri("/index.html"))
                .hasStatusOk()
                .bodyText().contains("<title>PRESNAP");
    }

    @Test
    void servesHomeLinkAndGameActions() {
        assertThat(mvc.get().uri("/index.html")).hasStatusOk().bodyText()
                .contains("<a href=\"/\" aria-label=\"PRESNAP home\"><img src=\"/presnap.svg\"",
                        "<dialog id=\"game\"", "value=\"matchup\"", "value=\"replayPanel\"");
    }

    @Test
    void servesMatchingTabsAndResearchPanels() {
        var page = assertThat(mvc.get().uri("/index.html")).hasStatusOk().bodyText();
        for (String id : new String[]{"stats", "signalsView", "weekly", "matchup",
                "defense", "similarView", "absence", "replayPanel"}) {
            page.contains("id=\"tab-" + id + "\" aria-controls=\"" + id + "\"",
                    "id=\"" + id + "\" role=\"tabpanel\" aria-labelledby=\"tab-" + id + "\"");
        }
    }

    @Test
    void servesSharedStylesheet() {
        assertThat(mvc.get().uri("/css/style.css"))
                .hasStatusOk()
                .bodyText().contains("--accent");
    }
}
