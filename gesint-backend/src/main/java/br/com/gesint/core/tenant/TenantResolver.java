package br.com.gesint.core.tenant;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

import org.springframework.stereotype.Service;

@Service
public class TenantResolver {

    private final MultiTenantProperties properties;
    private final TenantHostParser hostParser;
    private final AdminClientLookup adminClientLookup;

    public TenantResolver(
            MultiTenantProperties properties, TenantHostParser hostParser, AdminClientLookup adminClientLookup) {
        this.properties = properties;
        this.hostParser = hostParser;
        this.adminClientLookup = adminClientLookup;
    }

    public Optional<TenantContext> resolve(String hostHeader, String tenantHeaderValue) {
        if (!properties.isEnabled()) {
            return Optional.empty();
        }

        if (properties.isHeaderEnabled() && tenantHeaderValue != null && !tenantHeaderValue.isBlank()) {
            String tenantKey = tenantHeaderValue.trim();
            Optional<TenantContext> byCompanyCode = adminClientLookup.findByCompanyCode(tenantKey);
            if (byCompanyCode.isPresent()) {
                return findAndValidate(byCompanyCode);
            }
            Optional<TenantContext> byHeaderKey = resolveBySlugOrSubdomain(tenantKey);
            if (byHeaderKey.isPresent()) {
                return byHeaderKey;
            }
            Optional<TenantContext> developmentTenant = resolveDevelopmentPublicTenantByCompanyCode(tenantKey);
            if (developmentTenant.isPresent()) {
                return developmentTenant;
            }
            return resolveDevelopmentPublicTenantBySlug(tenantKey);
        }

        String host = hostParser.normalizeHost(hostHeader);

        Optional<String> subdomain =
                hostParser.extractSubdomain(host, properties.getBaseDomain(), properties.getProductionBaseDomain());
        if (subdomain.isPresent()) {
            return resolveBySlugOrSubdomain(subdomain.get());
        }

        Optional<TenantContext> byCustomDomain = adminClientLookup.findByCustomDomain(host);
        if (byCustomDomain.isPresent()) {
            return findAndValidate(byCustomDomain);
        }

        if (hostParser.isBareLocalHost(host)) {
            Optional<TenantContext> developmentTenant =
                    resolveDevelopmentPublicTenantBySlug(properties.getDevTenantSlug());
            return developmentTenant.isPresent() ? developmentTenant : Optional.of(TenantContext.platform());
        }

        return Optional.empty();
    }

    /**
     * O endereço é o slug definido no cadastro, gravado também em
     * {@code client_environment_config.subdomain}. Hífen e underscore são o mesmo label.
     */
    private Optional<TenantContext> resolveBySlugOrSubdomain(String tenantKey) {
        for (String candidate : tenantKeyVariants(tenantKey)) {
            Optional<TenantContext> bySubdomain = adminClientLookup.findBySubdomain(candidate);
            if (bySubdomain.isPresent()) {
                return findAndValidate(bySubdomain);
            }
        }
        for (String candidate : tenantKeyVariants(tenantKey)) {
            Optional<TenantContext> bySlug = adminClientLookup.findBySlug(candidate);
            if (bySlug.isPresent() && slugIsTheDefinedAddress(bySlug.get())) {
                return findAndValidate(bySlug);
            }
        }
        return Optional.empty();
    }

    /**
     * Com subdomínio vazio, o slug do cadastro é o endereço. Com subdomínio preenchido,
     * só esse valor (e o slug igual a ele) resolve o tenant.
     */
    private boolean slugIsTheDefinedAddress(TenantContext tenant) {
        if (tenant.clientId() == null) {
            return true;
        }
        Optional<String> configured = adminClientLookup.findSubdomainByClientId(tenant.clientId());
        if (configured == null || configured.isEmpty() || configured.get().isBlank()) {
            return true;
        }
        return sameHostLabel(configured.get(), tenant.slug());
    }

    private static boolean sameHostLabel(String left, String right) {
        return hostLabel(left).equals(hostLabel(right));
    }

    private static String hostLabel(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT).replace('_', '-');
    }

    private static List<String> tenantKeyVariants(String tenantKey) {
        String trimmed = tenantKey == null ? "" : tenantKey.trim();
        if (trimmed.isEmpty()) {
            return List.of();
        }
        Set<String> variants = new LinkedHashSet<>();
        variants.add(trimmed);
        if (trimmed.indexOf('-') >= 0) {
            variants.add(trimmed.replace('-', '_'));
        }
        if (trimmed.indexOf('_') >= 0) {
            variants.add(trimmed.replace('_', '-'));
        }
        return List.copyOf(variants);
    }

    public Optional<TenantContext> resolveByCompanyCode(String companyCode) {
        if (!properties.isEnabled() || companyCode == null || companyCode.isBlank()) {
            return Optional.empty();
        }
        Optional<TenantContext> byCompanyCode = adminClientLookup.findByCompanyCode(companyCode);
        if (byCompanyCode.isPresent()) {
            return findAndValidate(byCompanyCode);
        }
        return resolveDevelopmentPublicTenantByCompanyCode(companyCode);
    }

    public TenantContext resolveRequired(String hostHeader, String tenantHeaderValue) {
        return resolve(hostHeader, tenantHeaderValue).orElseThrow(TenantException::notFound);
    }

    private Optional<TenantContext> resolveDevelopmentPublicTenantBySlug(String tenantSlug) {
        if (!properties.isPublicLoginEnabled()) {
            return Optional.empty();
        }
        if (properties.getDevPublicCompanyCode().isBlank() || properties.getDevTenantSlug().isBlank()) {
            return Optional.empty();
        }
        if (!properties.getDevTenantSlug().equalsIgnoreCase(tenantSlug.trim())) {
            return Optional.empty();
        }
        return Optional.of(TenantContext.developmentPublic(properties.getDevTenantSlug()));
    }

    private Optional<TenantContext> resolveDevelopmentPublicTenantByCompanyCode(String companyCode) {
        if (!properties.isPublicLoginEnabled()) {
            return Optional.empty();
        }
        String expectedCode = normalizeCompanyCode(properties.getDevPublicCompanyCode());
        if (expectedCode.isBlank() || !expectedCode.equals(normalizeCompanyCode(companyCode))) {
            return Optional.empty();
        }
        return Optional.of(TenantContext.developmentPublic(properties.getDevTenantSlug()));
    }

    private String normalizeCompanyCode(String companyCode) {
        return companyCode == null ? "" : companyCode.replaceAll("\\D", "");
    }

    private Optional<TenantContext> findAndValidate(Optional<TenantContext> candidate) {
        if (candidate.isEmpty()) {
            return Optional.empty();
        }
        validate(candidate.get());
        return candidate;
    }

    /**
     * Toda requisicao do tenant passa por aqui ({@link TenantResolutionFilter}). Cliente bloqueado ou
     * inativo no Admin perde acesso a tudo: login, refresh, API, app de ponto, Portal do Colaborador e
     * carreiras. Sessao ja aberta cai na proxima requisicao.
     */
    public void validate(TenantContext context) {
        if (context.accessBlocked()) {
            throw TenantException.blocked();
        }
        if (context.inactive()) {
            throw TenantException.inactive();
        }
        TenantProvisioningStatus status = context.provisioningStatus();
        if (status == TenantProvisioningStatus.SUSPENDED) {
            throw TenantException.suspended();
        }
        if (status != TenantProvisioningStatus.READY) {
            throw TenantException.notReady();
        }
        if (context.billingStatus() != null && !context.isBillingActive()) {
            throw TenantException.suspended();
        }
    }
}
