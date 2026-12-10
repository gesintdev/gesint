package br.com.gesint.modules.cfg.access.security;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import br.com.gesint.core.branch.BranchContextHolder;
import br.com.gesint.core.config.CtbSystemAvailability;
import br.com.gesint.core.security.AuthorityWildcards;
import br.com.gesint.core.tenant.MultiTenantProperties;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.core.tenant.TenantContractedSystemsLookup;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;
import br.com.gesint.modules.root.entity.Role;
import br.com.gesint.modules.root.entity.UserRoleAssignment;
import br.com.gesint.modules.root.repository.RoleRepository;
import br.com.gesint.modules.root.repository.UserRoleAssignmentRepository;
import br.com.gesint.modules.root.security.SystemAdminUsers;

/**
 * Escopo de acesso usado no cadastro de perfis:
 * - sistema precisa estar contratado pelo cliente;
 * - o usuario logado so pode conceder permissoes que ele proprio possui.
 */
@Component
public class AccessScopePolicy {

    /** Produtos que o contrato pode incluir. CFG fica de fora: não se vende. */
    private record CommercialProduct(String key, String name) {}

    private static final Map<SystemScopeEnum, CommercialProduct> PRODUCTS = new EnumMap<>(SystemScopeEnum.class);

    static {
        PRODUCTS.put(SystemScopeEnum.DP, new CommercialProduct("DP", "Departamento Pessoal"));
        PRODUCTS.put(SystemScopeEnum.RH, new CommercialProduct("RH", "Recursos Humanos"));
        PRODUCTS.put(SystemScopeEnum.CONTABILIDADE, new CommercialProduct("CTB", "Contabilidade"));
        PRODUCTS.put(SystemScopeEnum.PONTO, new CommercialProduct("GP", "Gestão de Ponto"));
    }

    private final MultiTenantProperties multiTenantProperties;
    private final TenantContractedSystemsLookup contractedSystemsLookup;
    private final CtbSystemAvailability ctbSystemAvailability;
    private final UserRoleAssignmentRepository assignmentRepository;
    private final RoleRepository roleRepository;

    public AccessScopePolicy(
            MultiTenantProperties multiTenantProperties,
            TenantContractedSystemsLookup contractedSystemsLookup,
            CtbSystemAvailability ctbSystemAvailability,
            UserRoleAssignmentRepository assignmentRepository,
            RoleRepository roleRepository) {
        this.multiTenantProperties = multiTenantProperties;
        this.contractedSystemsLookup = contractedSystemsLookup;
        this.ctbSystemAvailability = ctbSystemAvailability;
        this.assignmentRepository = assignmentRepository;
        this.roleRepository = roleRepository;
    }

    /**
     * Sistemas em que o usuario logado tem perfil ativo na filial ativa (vinculo da propria filial
     * ou de todas). Admin global enxerga todos. E o que limita o que aparece nas listagens de perfis:
     * perfil de sistema sem acesso nao e listado nem aberto.
     */
    public Set<SystemScopeEnum> accessibleSystems() {
        if (isUnrestricted()) {
            return EnumSet.allOf(SystemScopeEnum.class);
        }
        UUID userId = SystemAdminUsers.currentUserId().orElse(null);
        if (userId == null) {
            return EnumSet.noneOf(SystemScopeEnum.class);
        }
        UUID activeBranch = BranchContextHolder.getOptional().orElse(null);
        Set<UUID> roleIds = assignmentRepository.findAllByUserId(userId).stream()
                .filter(assignment -> assignment.getCompanyId() == null
                        || activeBranch == null
                        || activeBranch.equals(assignment.getCompanyId()))
                .map(UserRoleAssignment::getRoleId)
                .collect(Collectors.toSet());
        Set<SystemScopeEnum> systems = EnumSet.noneOf(SystemScopeEnum.class);
        for (Role role : roleRepository.findAllById(roleIds)) {
            if (role.getStatus() != StatusEnum.ACTIVE) {
                continue;
            }
            if (role.isGlobalAdmin()) {
                return EnumSet.allOf(SystemScopeEnum.class);
            }
            if (role.getSystem() != null) {
                systems.add(role.getSystem());
            }
        }
        return systems;
    }

    public boolean hasSystemAccess(SystemScopeEnum system) {
        return system != null && accessibleSystems().contains(system);
    }

    /** CFG nao e produto comercial; DP/RH/CTB dependem de contrato ACTIVE do cliente. */
    public boolean isSystemContracted(SystemScopeEnum system) {
        if (system == null || system == SystemScopeEnum.CFG) {
            return true;
        }
        if (!ctbSystemAvailability.isSystemScopeAvailable(system)) {
            return false;
        }
        if (!multiTenantProperties.isEnabled()) {
            return true;
        }
        TenantContext tenant = TenantContextHolder.getOptional().orElse(null);
        // Host da plataforma / localhost (schema public): sem filtro comercial.
        if (tenant == null || tenant.isPlatformAccess() || tenant.isDevelopmentPublic()) {
            return true;
        }
        CommercialProduct product = PRODUCTS.get(system);
        if (product == null) {
            return true;
        }
        return contractedKeys(tenant).contains(product.key());
    }

    /**
     * Nome para a resposta comercial, quando o sistema identificado no catálogo é um produto
     * que este cliente não contratou. Nulo se não é produto, se ainda não está à venda
     * ou se o contrato já cobre.
     * A chave é a do catálogo ({@code GP}, {@code DP}, {@code CTB}), a mesma do produto.
     */
    public String uncontractedProductName(String catalogSystem) {
        SystemScopeEnum scope = scopeOf(catalogSystem);
        if (scope == null || scope == SystemScopeEnum.CFG) {
            return null;
        }
        if (!ctbSystemAvailability.isSystemScopeAvailable(scope)) {
            return null;
        }
        if (isSystemContracted(scope)) {
            return null;
        }
        CommercialProduct product = PRODUCTS.get(scope);
        return product == null ? null : product.name();
    }

    private static SystemScopeEnum scopeOf(String catalogSystem) {
        if (catalogSystem == null || catalogSystem.isBlank()) {
            return null;
        }
        String key = catalogSystem.trim().toUpperCase(Locale.ROOT);
        for (Map.Entry<SystemScopeEnum, CommercialProduct> entry : PRODUCTS.entrySet()) {
            if (entry.getValue().key().equals(key) || entry.getKey().name().equals(key)) {
                return entry.getKey();
            }
        }
        return null;
    }

    /** Authorities do usuario logado; um admin global as possui todas, logo nao e filtrado na pratica. */
    public Set<String> currentAuthorities() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            return Set.of();
        }
        Set<String> authorities = new HashSet<>();
        for (GrantedAuthority authority : authentication.getAuthorities()) {
            authorities.add(authority.getAuthority());
        }
        return authorities;
    }

    public boolean hasAuthority(String authority) {
        if (authority == null) {
            return false;
        }
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            return false;
        }
        return AuthorityWildcards.allows(authentication.getAuthorities(), authority);
    }

    /** True quando o usuario e GLOBAL_ADMIN (authority {@code *} no token). */
    public boolean isUnrestricted() {
        return AuthorityWildcards.grantsAllStrings(currentAuthorities());
    }

    /**
     * O contrato pode valer so em algumas filiais, entao o que conta e a filial em que o usuario
     * esta trabalhando. Sem filial ativa sobram as keys validas em qualquer uma.
     */
    private Set<String> contractedKeys(TenantContext tenant) {
        List<String> effective = contractedSystemsLookup
                .findActiveKeyScope(tenant.clientId())
                .keysFor(BranchContextHolder.getOptional().orElse(null));

        Set<String> keys = new HashSet<>();
        for (String key : effective) {
            if (key != null && !key.isBlank()) {
                keys.add(key.trim().toUpperCase(Locale.ROOT));
            }
        }
        if (keys.contains("CONTABILIDADE")) {
            keys.add("CTB");
        }
        if (keys.contains("PONTO")) {
            keys.add("GP");
        }
        return keys;
    }
}
