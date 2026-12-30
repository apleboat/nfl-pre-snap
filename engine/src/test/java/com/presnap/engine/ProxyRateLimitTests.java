package com.presnap.engine;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;

/** Exercise Tomcat itself. MockMvc skips its remote address processing. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "server.address=127.0.0.1", "server.forward-headers-strategy=native",
        "PRESNAP_TRUSTED_PROXIES=127.0.0.1/32", "PRESNAP_RATE_LIMIT_PER_MINUTE=1"})
class ProxyRateLimitTests {
    @Value("${local.server.port}") int port;
    private final HttpClient client = HttpClient.newHttpClient();

    @Test
    void trustsTheProxyButIgnoresSpoofedAddressesBeforeTheClient() throws Exception {
        assertThat(ping("192.0.2.1, 198.51.100.1")).isEqualTo(200);
        assertThat(ping("192.0.2.2, 198.51.100.1")).isEqualTo(429);
        assertThat(ping("198.51.100.2")).isEqualTo(200);
    }

    private int ping(String chain) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/players?name=zzz"))
                .header("X-Forwarded-For", chain).build();
        return client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
    }
}
