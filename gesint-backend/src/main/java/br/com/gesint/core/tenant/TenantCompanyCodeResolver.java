package br.com.gesint.core.tenant;

import java.util.Optional;

import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Codigo da empresa ({@code admin.client.company_code}) do tenant do request.
 * No tenant sintetico do localhost vale {@code gesint.multitenant.dev-public-company-code}.
 */
@Component
public class TenantCompanyCodeResolver {

    private final MultiTenantProperties properties;
    private final AdminClientLookup adminClientLookup;

    public TenantCompanyCodeResolver(MultiTenantProperties properties, AdminClientLookup adminClientLookup) {
        this.properties = properties;
        this.adminClientLookup = adminClientLookup;
    }

    public Optional<String> resolve(TenantContext tenant) {
        if (tenant == null || tenant.isPlatformAccess()) {
            return Optional.empty();
        }
        if (tenant.isDevelopmentPublic()) {
            String code = properties.getDevPublicCompanyCode();
            return StringUtils.hasText(code) ? Optional.of(code.trim()) : Optional.empty();
        }
        if (tenant.clientId() == null) {
            return Optional.empty();
        }
        return adminClientLookup.findCompanyCodeByClientId(tenant.clientId());
    }

    public Optional<String> resolveCurrent() {
        return TenantContextHolder.getOptional().flatMap(this::resolve);
    }
}
