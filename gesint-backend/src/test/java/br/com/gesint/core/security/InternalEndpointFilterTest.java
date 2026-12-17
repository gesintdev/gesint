package br.com.gesint.core.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class InternalEndpointFilterTest {

    private static final String EVENTS = "/api/v1/internal/tenant-systems/events";

    private final InternalEndpointFilter filter = new InternalEndpointFilter();

    private static MockHttpServletRequest request(String uri, String remoteAddr) {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", uri);
        request.setRemoteAddr(remoteAddr);
        return request;
    }

    private static int run(InternalEndpointFilter filter, MockHttpServletRequest request) throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();
        filter.doFilter(request, response, chain);
        return chain.getRequest() != null ? -1 : response.getStatus();
    }

    @Test
    void directCallFromDockerNetworkPasses() throws Exception {
        assertThat(run(filter, request(EVENTS, "10.0.1.15"))).isEqualTo(-1);
    }

    @Test
    void directCallFromLocalhostPasses() throws Exception {
        assertThat(run(filter, request(EVENTS, "127.0.0.1"))).isEqualTo(-1);
    }

    @Test
    void callThroughTraefikIsHidden() throws Exception {
        MockHttpServletRequest request = request(EVENTS, "10.0.1.2");
        request.addHeader("X-Forwarded-For", "203.0.113.7");
        assertThat(run(filter, request)).isEqualTo(404);
    }

    @Test
    void forgedInternalForwardedForIsHiddenToo() throws Exception {
        MockHttpServletRequest request = request(EVENTS, "10.0.1.2");
        request.addHeader("X-Forwarded-For", "10.0.1.15");
        assertThat(run(filter, request)).isEqualTo(404);
    }

    @Test
    void otherProxyHeadersAreHidden() throws Exception {
        for (String header : new String[] {"X-Real-IP", "Forwarded", "CF-Connecting-IP"}) {
            MockHttpServletRequest request = request(EVENTS, "10.0.1.2");
            request.addHeader(header, "203.0.113.7");
            assertThat(run(filter, request)).as(header).isEqualTo(404);
        }
    }

    @Test
    void directPublicAddressIsHidden() throws Exception {
        assertThat(run(filter, request(EVENTS, "203.0.113.7"))).isEqualTo(404);
    }

    @Test
    void otherRoutesAreNotTouched() throws Exception {
        MockHttpServletRequest request = request("/api/v1/auth/login", "203.0.113.7");
        request.addHeader("X-Forwarded-For", "198.51.100.1");
        assertThat(run(filter, request)).isEqualTo(-1);
    }
}
