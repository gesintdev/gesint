package br.com.gesint.core.tenant;

import java.util.UUID;

/**
 * Tenant resolvido para a requisicao. {@code accessBlocked} e {@code inactive} vem da view
 * {@code admin.client_access_state} (bloqueio/inativacao com motivo e vigencia, cadastrados no Admin).
 */
public record TenantContext(
        UUID clientId,
        String slug,
        String schema,
        String name,
        TenantProvisioningStatus provisioningStatus,
        String billingStatus,
        boolean accessBlocked,
        boolean inactive) {

    private static final UUID DEVELOPMENT_PUBLIC_CLIENT_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");

    /** Tenant liberado e ativo (sem bloqueio nem inativacao vigentes). */
    public TenantContext(
            UUID clientId,
            String slug,
            String schema,
            String name,
            TenantProvisioningStatus provisioningStatus,
            String billingStatus) {
        this(clientId, slug, schema, name, provisioningStatus, billingStatus, false, false);
    }

    public static TenantContext platform() {
        return new TenantContext(null, null, "public", "Platform", TenantProvisioningStatus.READY, null);
    }

    public static TenantContext developmentPublic(String slug) {
        String tenantSlug = slug == null || slug.isBlank() ? "dev-public" : slug.trim();
        return new TenantContext(
                DEVELOPMENT_PUBLIC_CLIENT_ID,
                tenantSlug,
                "public",
                "Development Public",
                TenantProvisioningStatus.READY,
                null);
    }

    public boolean isPlatformAccess() {
        return clientId == null;
    }

    /** Tenant sintético do localhost (schema public), não é cliente comercial. */
    public boolean isDevelopmentPublic() {
        return DEVELOPMENT_PUBLIC_CLIENT_ID.equals(clientId);
    }

    public boolean isBillingActive() {
        return billingStatus == null || "ACTIVE".equalsIgnoreCase(billingStatus);
    }
}
