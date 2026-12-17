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
    void servesSharedStylesheet() {
        assertThat(mvc.get().uri("/css/style.css"))
                .hasStatusOk()
                .bodyText().contains("--accent");
    }
}
