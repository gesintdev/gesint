package br.com.gesint.core.tenant;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminClientLookup {

    Optional<TenantContext> findBySlug(String slug);

    Optional<TenantContext> findByClientId(UUID clientId);

    Optional<TenantContext> findByCompanyCode(String companyCode);

    Optional<TenantContext> findBySubdomain(String subdomain);

    /** Subdomínio gravado na configuração de ambiente. Vazio quando o cliente ainda não tem. */
    Optional<String> findSubdomainByClientId(UUID clientId);

    Optional<TenantContext> findByCustomDomain(String customDomain);

    Optional<String> findCompanyCodeByClientId(UUID clientId);

    /** Tenants com schema provisionado, para rotinas agendadas multi-tenant. */
    List<TenantContext> findAllReadyTenants();
}
