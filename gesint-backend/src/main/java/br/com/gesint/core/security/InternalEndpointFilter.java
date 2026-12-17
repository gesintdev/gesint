package br.com.gesint.core.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import br.com.gesint.core.audit.trail.ClientAddressResolver;

/**
 * Rotas {@code /api/v1/internal/**} (eventos Admin → Client) só atendem quem chega direto pela rede interna (S12).
 *
 * <p>O Traefik e a Cloudflare sempre acrescentam {@code X-Forwarded-For}: requisição com cabeçalho de proxy, ou de
 * um endereço que não é interno, veio da internet e recebe 404, como se a rota não existisse. O Admin precisa chamar
 * pela URL interna do Coolify ({@code GESINT_HR_BASE_URL=http://<uuid>:8081}), não pelo domínio público.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class InternalEndpointFilter extends OncePerRequestFilter {

    public static final String PATH_PREFIX = "/api/v1/internal/";

    private static final Logger log = LoggerFactory.getLogger(InternalEndpointFilter.class);
    private static final List<String> PROXY_HEADERS =
            List.of("X-Forwarded-For", "X-Real-IP", "Forwarded", "CF-Connecting-IP");

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith(PATH_PREFIX);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        if (!isDirectInternalRequest(request)) {
            log.warn(
                    "Rota interna recusada: {} de {} (só rede interna, sem proxy)",
                    request.getRequestURI(),
                    request.getRemoteAddr());
            response.setStatus(HttpServletResponse.SC_NOT_FOUND);
            return;
        }
        filterChain.doFilter(request, response);
    }

    static boolean isDirectInternalRequest(HttpServletRequest request) {
        for (String header : PROXY_HEADERS) {
            if (request.getHeader(header) != null) {
                return false;
            }
        }
        return ClientAddressResolver.isInternalAddress(request.getRemoteAddr());
    }
}
