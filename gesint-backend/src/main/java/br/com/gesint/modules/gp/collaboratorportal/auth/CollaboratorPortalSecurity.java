package br.com.gesint.modules.gp.collaboratorportal.auth;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import br.com.gesint.modules.gp.collaboratorportal.exception.CollaboratorPortalException;

public final class CollaboratorPortalSecurity {

    public static final String AUTHORITY = "ROLE_COLLABORATOR";
    /** Rotas autenticadas com o token do portal. */
    public static final String API_PREFIX = "/api/v1/collaborator-portal";
    /** Rotas sem token (empresa, primeiro acesso, login e renovacao). */
    public static final String PUBLIC_API_PREFIX = "/api/v1/public/collaborator-portal";

    private CollaboratorPortalSecurity() {}

    public static CollaboratorPortalPrincipal requirePrincipal() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !(authentication.getPrincipal() instanceof CollaboratorPortalPrincipal principal)) {
            throw CollaboratorPortalException.unauthorized();
        }
        boolean collaborator = authentication.getAuthorities().stream()
                .anyMatch(authority -> AUTHORITY.equals(authority.getAuthority()));
        if (!collaborator) {
            throw CollaboratorPortalException.unauthorized();
        }
        return principal;
    }

    public static boolean isCollaboratorPortalPath(String requestUri) {
        return requestUri != null
                && (requestUri.equals(API_PREFIX) || requestUri.startsWith(API_PREFIX + "/"));
    }
}
