package br.com.gesint.admin.core.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.InetAddress;

import org.junit.jupiter.api.Test;

class ClientAddressResolverTest {

    private static final String TRAEFIK = "172.18.0.5";

    @Test
    void forgedLeftValueIsIgnoredBehindTraefik() {
        // Cliente manda "X-Forwarded-For: 1.2.3.4"; o Traefik acrescenta quem conectou.
        assertThat(ip(ClientAddressResolver.resolve(TRAEFIK, "1.2.3.4, 200.150.10.20"))).isEqualTo("200.150.10.20");
    }

    @Test
    void changingTheForgedValueKeepsTheSameAddress() {
        assertThat(ip(ClientAddressResolver.resolve(TRAEFIK, "9.9.9.9, 200.150.10.20")))
                .isEqualTo(ip(ClientAddressResolver.resolve(TRAEFIK, "8.8.8.8, 200.150.10.20")));
    }

    @Test
    void singleValueFromOurNextServerIsUsed() {
        assertThat(ip(ClientAddressResolver.resolve("10.0.1.7", "189.40.1.2"))).isEqualTo("189.40.1.2");
    }

    @Test
    void internalHopsOnTheRightAreSkipped() {
        assertThat(ip(ClientAddressResolver.resolve(TRAEFIK, "189.40.1.2, 10.0.0.3, 172.18.0.9")))
                .isEqualTo("189.40.1.2");
    }

    @Test
    void invalidRightValueStopsAndFallsBackToConnection() {
        assertThat(ip(ClientAddressResolver.resolve(TRAEFIK, "189.40.1.2, nao-e-ip"))).isEqualTo(TRAEFIK);
    }

    @Test
    void publicConnectionIgnoresTheHeader() {
        assertThat(ip(ClientAddressResolver.resolve("200.150.10.20", "1.2.3.4"))).isEqualTo("200.150.10.20");
    }

    @Test
    void localDevelopmentUsesLoopback() {
        assertThat(ip(ClientAddressResolver.resolve("127.0.0.1", null))).isEqualTo("127.0.0.1");
        assertThat(ip(ClientAddressResolver.resolve("0:0:0:0:0:0:0:1", "::1"))).isEqualTo("0:0:0:0:0:0:0:1");
    }

    @Test
    void ipv6AndCgnatInternalRanges() {
        assertThat(ClientAddressResolver.isInternal(ClientAddressResolver.parse("fd12::1"))).isTrue();
        assertThat(ClientAddressResolver.isInternal(ClientAddressResolver.parse("100.100.1.1"))).isTrue();
        assertThat(ClientAddressResolver.isInternal(ClientAddressResolver.parse("2804:14c::1"))).isFalse();
        assertThat(ClientAddressResolver.isInternal(ClientAddressResolver.parse("100.128.0.1"))).isFalse();
    }

    private static String ip(InetAddress address) {
        return address == null ? null : address.getHostAddress();
    }
}
