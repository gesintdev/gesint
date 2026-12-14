package br.com.gesint.modules.collaboratorportal.auth;

import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import br.com.gesint.modules.collaboratorportal.exception.CollaboratorPortalException;

public final class CollaboratorPortalSecurity {

    public static final String AUTHORITY = "ROLE_COLLABORATOR";
    /** Rotas autenticadas com o token do portal. */
    public static final String API_PREFIX = "/api/v1/collaborator-portal";
    /** Rotas sem token (empresa, primeiro acesso, login e renovacao). */
    public static final String PUBLIC_API_PREFIX = "/api/v1/public/collaborator-portal";

    /**
     * Rotas do Client "do proprio usuario" liberadas ao token do portal (plano, §4.1 item 1). Resolvem o
     * colaborador de quem esta logado e nao recebem {@code collaboratorId}. Fora delas e do
     * {@link #API_PREFIX}, o token do portal e recusado.
     */
    public static final Set<String> SHARED_PATHS = Set.of(
            "/api/v1/attendance-records/mobile/context",
            "/api/v1/attendance-records/mobile/records",
            "/api/v1/attendance-records/mobile/submissions",
            "/api/v1/attendance-records/clock",
            "/api/v1/attendance-records/submissions");

    private CollaboratorPortalSecurity() {}

    public static CollaboratorPortalPrincipal requirePrincipal() {
        return currentPrincipal().orElseThrow(CollaboratorPortalException::unauthorized);
    }

    /** Principal do portal na requisicao atual, ou vazio quando quem chama e usuario do ERP. */
    public static Optional<CollaboratorPortalPrincipal> currentPrincipal() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !(authentication.getPrincipal() instanceof CollaboratorPortalPrincipal principal)) {
            return Optional.empty();
        }
        boolean collaborator = authentication.getAuthorities().stream()
                .anyMatch(authority -> AUTHORITY.equals(authority.getAuthority()));
        return collaborator ? Optional.of(principal) : Optional.empty();
    }

    /** Colaborador do token do portal, quando a requisicao vem do portal. */
    public static Optional<UUID> currentCollaboratorId() {
        return currentPrincipal().map(CollaboratorPortalPrincipal::collaboratorId);
    }

    public static boolean isCollaboratorPortalPath(String requestUri) {
        return requestUri != null
                && (requestUri.equals(API_PREFIX) || requestUri.startsWith(API_PREFIX + "/"));
    }

    /** Rota do portal ou rota do Client liberada ao portal. */
    public static boolean acceptsCollaboratorToken(String requestUri) {
        return isCollaboratorPortalPath(requestUri) || (requestUri != null && SHARED_PATHS.contains(requestUri));
    }
}
