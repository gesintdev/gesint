package br.com.gesint.core.security;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import br.com.gesint.core.branch.BranchContextHolder;
import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.core.tenant.MultiTenantProperties;
import br.com.gesint.core.tenant.TenantAuthValidator;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.core.tenant.TenantHttpResponses;
import br.com.gesint.core.tenant.TenantSchemaNames;
import br.com.gesint.modules.cfg.settings.notification.service.NotificationInboxAccess;
import br.com.gesint.modules.careers.candidateportal.auth.CandidatePortalSecurity;
import br.com.gesint.modules.cfg.access.catalog.PermissionModuleCatalog;
import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;
import br.com.gesint.modules.collaboratorportal.auth.CollaboratorPortalPrincipal;
import br.com.gesint.modules.collaboratorportal.auth.CollaboratorPortalSecurity;
import br.com.gesint.modules.collaboratorportal.exception.CollaboratorPortalException;
import br.com.gesint.modules.root.exception.AuthException;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final MultiTenantProperties multiTenantProperties;
    private final TenantAuthValidator tenantAuthValidator;
    private final TenantHttpResponses tenantHttpResponses;
    private final JdbcTemplate jdbcTemplate;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            MultiTenantProperties multiTenantProperties,
            TenantAuthValidator tenantAuthValidator,
            TenantHttpResponses tenantHttpResponses,
            JdbcTemplate jdbcTemplate) {
        this.jwtService = jwtService;
        this.multiTenantProperties = multiTenantProperties;
        this.tenantAuthValidator = tenantAuthValidator;
        this.tenantHttpResponses = tenantHttpResponses;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7);
            try {
                Claims claims = jwtService.parseClaims(token);
                if (!"access".equals(claims.get("type", String.class))) {
                    filterChain.doFilter(request, response);
                    return;
                }
                UUID userId = UUID.fromString(claims.getSubject());
                if (jwtService.isCollaboratorAccessToken(claims)) {
                    authenticateCollaborator(request, token, claims, userId);
                    filterChain.doFilter(request, response);
                    return;
                }
                if (jwtService.isCandidateAccessToken(claims)) {
                    authenticateCandidate(request, response, token, userId);
                    filterChain.doFilter(request, response);
                    return;
                }
                if (multiTenantProperties.isEnabled()) {
                    UUID tokenTenantId = jwtService.extractTenantId(token).orElse(null);
                    tenantAuthValidator.assertTokenMatchesCurrentTenant(tokenTenantId, userId);
                    if (isTenantSessionRevoked(userId)) {
                        SecurityContextHolder.clearContext();
                        tenantHttpResponses.writeBusinessError(request, response, AuthException.revokedRefresh());
                        return;
                    }
                }
                List<SimpleGrantedAuthority> authorities = resolveAuthorities(claims);
                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(userId, null, authorities);
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } catch (BusinessException ex) {
                SecurityContextHolder.clearContext();
                tenantHttpResponses.writeBusinessError(request, response, ex);
                return;
            } catch (Exception ignored) {
                SecurityContextHolder.clearContext();
            }
        }
        filterChain.doFilter(request, response);
    }

    /**
     * Token do portal do candidato so autentica em {@code /api/v1/candidate-portal/**}.
     * Nunca recebe authorities de staff — evita vazamento cruzado com o ERP do tenant.
     */
    private void authenticateCandidate(
            HttpServletRequest request, HttpServletResponse response, String token, UUID accountId)
            throws IOException {
        if (!CandidatePortalSecurity.isCandidatePortalPath(request.getRequestURI())) {
            SecurityContextHolder.clearContext();
            return;
        }
        if (multiTenantProperties.isEnabled()) {
            UUID tokenTenantId = jwtService.extractTenantId(token).orElse(null);
            tenantAuthValidator.assertTokenMatchesCurrentTenant(tokenTenantId, null);
        }
        UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                accountId, null, List.of(new SimpleGrantedAuthority(CandidatePortalSecurity.AUTHORITY)));
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }

    /**
     * Token do Portal do Colaborador so autentica em {@code /api/v1/collaborator-portal/**} e nas rotas
     * {@link CollaboratorPortalSecurity#SHARED_PATHS}, nunca com
     * authorities do ERP. Alem da empresa do token, confere a sessao do aparelho: logout, troca de
     * PIN e "Redefinir acesso" do RH valem na hora, sem esperar o access token expirar.
     */
    private void authenticateCollaborator(HttpServletRequest request, String token, Claims claims, UUID accountId) {
        if (!CollaboratorPortalSecurity.acceptsCollaboratorToken(request.getRequestURI())) {
            SecurityContextHolder.clearContext();
            return;
        }
        if (multiTenantProperties.isEnabled()) {
            UUID tokenTenantId = jwtService.extractTenantId(token).orElse(null);
            tenantAuthValidator.assertTokenMatchesCurrentTenant(tokenTenantId, null);
        }
        UUID collaboratorId = UUID.fromString(claims.get(JwtService.CLAIM_COLLABORATOR_ID, String.class));
        UUID sessionId = UUID.fromString(claims.get(JwtService.CLAIM_SESSION_ID, String.class));
        if (!isCollaboratorSessionActive(sessionId, accountId)) {
            throw CollaboratorPortalException.unauthorized();
        }
        UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                new CollaboratorPortalPrincipal(accountId, collaboratorId, sessionId),
                null,
                List.of(new SimpleGrantedAuthority(CollaboratorPortalSecurity.AUTHORITY)));
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }

    private boolean isCollaboratorSessionActive(UUID sessionId, UUID accountId) {
        String table = TenantContextHolder.getOptional()
                .filter(tenant -> !tenant.isPlatformAccess())
                .map(tenant -> "\"" + TenantSchemaNames.requireSafe(tenant.schema()) + "\".collaborator_portal_session")
                .orElse("collaborator_portal_session");
        Integer active = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM %s
                WHERE id = ?
                  AND account_id = ?
                  AND revoked_at IS NULL
                  AND expires_at > ?
                """
                        .formatted(table),
                Integer.class,
                sessionId,
                accountId,
                OffsetDateTime.now());
        return active != null && active > 0;
    }

    /**
     * As authorities do request sao as da filial ativa, e nao a uniao de todas.
     *
     * E isso que permite o mesmo usuario ser admin de RH numa filial e apenas consultar ponto em
     * outra sem tocar em nenhum dos {@code @PreAuthorize} espalhados pelos services: eles
     * continuam perguntando por uma authority simples, que agora ja chega escopada.
     *
     * Filial pedida a qual o usuario nao tem acesso resulta em nenhuma authority, e o proprio
     * enforcement existente nega a operacao.
     *
     * O claim {@code permissions} e a base: vale para toda filial acessivel que nao aparece em
     * {@code branchPermissions}, que so lista as excecoes. Sem isso o token repetiria o catalogo
     * inteiro de permissoes uma vez por filial.
     */
    @SuppressWarnings("unchecked")
    private List<SimpleGrantedAuthority> resolveAuthorities(Claims claims) {
        List<String> basePermissions = claims.get("permissions", List.class);
        Map<String, List<String>> overrides = claims.get(JwtService.CLAIM_BRANCH_PERMISSIONS, Map.class);
        List<String> branchIds = claims.get(JwtService.CLAIM_BRANCH_IDS, List.class);
        UUID activeBranch = BranchContextHolder.getOptional().orElse(null);

        String key = activeBranch == null ? JwtService.BRANCH_INDEPENDENT_KEY : activeBranch.toString();
        List<String> permissions;
        if (activeBranch != null && branchIds != null && !branchIds.contains(key)) {
            // Filial fora do acesso do usuario: nenhuma authority.
            permissions = List.of();
        } else if (overrides != null && overrides.containsKey(key)) {
            permissions = overrides.get(key);
        } else {
            permissions = basePermissions;
        }

        return toGrantedAuthorities(permissions);
    }

    /**
     * GLOBAL_ADMIN carrega {@code *}; ADMIN de sistema carrega {@code ADM:DP} etc.
     * Expande pelo catalogo canonico em {@code public.permission} + {@link PermissionModuleCatalog}
     * para nao depender de role_permission sincronizado (permissoes novas sem re-login no request).
     */
    private List<SimpleGrantedAuthority> toGrantedAuthorities(List<String> permissions) {
        if (permissions == null || permissions.isEmpty()) {
            return List.of();
        }
        Set<String> expanded = new LinkedHashSet<>();
        Set<String> adminModules = new LinkedHashSet<>();
        boolean unrestricted = false;
        for (String permission : permissions) {
            if (permission == null || permission.isBlank()) {
                continue;
            }
            if (AuthorityWildcards.isUnrestricted(permission)) {
                unrestricted = true;
                continue;
            }
            if (AuthorityWildcards.isSystemAdminMarker(permission)) {
                SystemScopeEnum system = AuthorityWildcards.systemFromMarker(permission);
                if (system != null) {
                    adminModules.addAll(PermissionModuleCatalog.systemAdminModulesFor(system));
                }
                continue;
            }
            expanded.add(permission);
        }
        if (unrestricted) {
            // O proprio * fica: AccessScopePolicy.isUnrestricted() e quem reconhece o master por ele.
            // Sem o marcador, o master caia na regra comum e perdia os sistemas na filial sem vinculo.
            expanded.add(AuthorityWildcards.UNRESTRICTED);
            expanded.addAll(jdbcTemplate.queryForList("SELECT authority FROM public.permission", String.class));
        } else if (!adminModules.isEmpty()) {
            expanded.addAll(authoritiesForModules(adminModules));
        }
        // Quem decide pedidos (ponto, ferias...) recebe o sino mesmo sem "Notificacoes" no perfil.
        NotificationInboxAccess.grantBell(expanded);
        return expanded.stream().sorted().map(SimpleGrantedAuthority::new).toList();
    }

    private List<String> authoritiesForModules(Set<String> modules) {
        if (modules.isEmpty()) {
            return List.of();
        }
        String placeholders = String.join(",", modules.stream().map(module -> "?").toList());
        return jdbcTemplate.queryForList(
                "SELECT authority FROM public.permission WHERE module IN (" + placeholders + ")",
                String.class,
                modules.toArray());
    }

    /**
     * Após FORCE_LOGOUT todos os refresh tokens do tenant ficam revogados.
     * Consulta schema-qualified para não depender do search_path do JPA no filtro.
     */
    private boolean isTenantSessionRevoked(UUID userId) {
        TenantContext tenant = TenantContextHolder.getOptional().orElse(null);
        if (tenant == null || tenant.clientId() == null || tenant.isPlatformAccess()) {
            return false;
        }
        String schema = TenantSchemaNames.requireSafe(tenant.schema());
        Integer active = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM "%s".refresh_token
                WHERE user_id = ?
                  AND revoked = false
                  AND expires_at > ?
                """
                        .formatted(schema),
                Integer.class,
                userId,
                OffsetDateTime.now());
        return active == null || active == 0;
    }
}
