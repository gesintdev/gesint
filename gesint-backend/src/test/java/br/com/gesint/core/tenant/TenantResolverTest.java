package br.com.gesint.core.tenant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import br.com.gesint.core.exception.BusinessException;

@ExtendWith(MockitoExtension.class)
class TenantResolverTest {

    @Mock
    private AdminClientLookup adminClientLookup;

    private MultiTenantProperties properties;
    private TenantResolver resolver;

    @BeforeEach
    void setUp() {
        properties = new MultiTenantProperties();
        properties.setEnabled(true);
        properties.setBaseDomain("localhost");
        properties.setProductionBaseDomain("gesint.com.br");
        resolver = new TenantResolver(properties, new TenantHostParser(), adminClientLookup);
    }

    @Test
    void resolvesBySubdomainWhenReady() {
        TenantContext context = readyTenant("empresa-a", "tenant_empresa_a");
        when(adminClientLookup.findBySubdomain("empresa-a")).thenReturn(Optional.of(context));

        Optional<TenantContext> resolved = resolver.resolve("empresa-a.localhost:8081", null);

        assertThat(resolved).contains(context);
    }

    @Test
    void resolvesPlatformAccessOnBareLocalhost() {
        Optional<TenantContext> resolved = resolver.resolve("localhost:8081", null);

        assertThat(resolved).isPresent();
        assertThat(resolved.get().isPlatformAccess()).isTrue();
        assertThat(resolved.get().schema()).isEqualTo("public");
    }

    @Test
    void resolvesDevelopmentPublicTenantOnBareLocalhostWhenConfigured() {
        properties.setDevTenantSlug("dev-public");
        properties.setDevPublicCompanyCode("000000000");

        Optional<TenantContext> resolved = resolver.resolve("localhost:8081", null);

        assertThat(resolved).isPresent();
        assertThat(resolved.get().isPlatformAccess()).isFalse();
        assertThat(resolved.get().slug()).isEqualTo("dev-public");
        assertThat(resolved.get().schema()).isEqualTo("public");
    }

    @Test
    void resolvesByHeaderWhenEnabled() {
        properties.setHeaderEnabled(true);
        TenantContext context = readyTenant("empresa-b", "tenant_empresa_b");
        when(adminClientLookup.findBySlug("empresa-b")).thenReturn(Optional.of(context));

        Optional<TenantContext> resolved = resolver.resolve("localhost:8081", "empresa-b");

        assertThat(resolved).contains(context);
    }

    @Test
    void resolvesHeaderBySubdomainWhenSlugDiffers() {
        properties.setHeaderEnabled(true);
        TenantContext context = readyTenant("posto-sao-joao-batista-ii", "posto_sjb");
        when(adminClientLookup.findBySubdomain("posto-sjb")).thenReturn(Optional.of(context));

        Optional<TenantContext> resolved = resolver.resolve("localhost:8081", "posto-sjb");

        assertThat(resolved).contains(context);
    }

    @Test
    void resolvesHeaderWithUnderscoreVariantOfSubdomain() {
        properties.setHeaderEnabled(true);
        TenantContext context = readyTenant("posto-sao-joao-batista-ii", "posto_sjb");
        when(adminClientLookup.findBySubdomain("posto_sjb")).thenReturn(Optional.empty());
        when(adminClientLookup.findBySubdomain("posto-sjb")).thenReturn(Optional.of(context));

        Optional<TenantContext> resolved = resolver.resolve("localhost:8081", "posto_sjb");

        assertThat(resolved).contains(context);
    }

    @Test
    void rejectsPendingProvisioning() {
        TenantContext pending = new TenantContext(
                UUID.randomUUID(),
                "empresa-a",
                "tenant_empresa_a",
                "Empresa A",
                TenantProvisioningStatus.PENDING,
                "ACTIVE");
        when(adminClientLookup.findBySubdomain("empresa-a")).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> resolver.resolve("empresa-a.localhost", null))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getCode())
                .isEqualTo(TenantExceptions.NOT_READY_CODE);
    }

    @Test
    void rejectsBlockedClient() {
        TenantContext blocked = new TenantContext(
                UUID.randomUUID(),
                "empresa-a",
                "tenant_empresa_a",
                "Empresa A",
                TenantProvisioningStatus.READY,
                "ACTIVE",
                true,
                false);
        when(adminClientLookup.findBySubdomain("empresa-a")).thenReturn(Optional.of(blocked));

        assertThatThrownBy(() -> resolver.resolve("empresa-a.gesint.com.br", null))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getCode())
                .isEqualTo(TenantExceptions.BLOCKED_CODE);
    }

    @Test
    void rejectsInactiveClient() {
        TenantContext inactive = new TenantContext(
                UUID.randomUUID(),
                "empresa-a",
                "tenant_empresa_a",
                "Empresa A",
                TenantProvisioningStatus.READY,
                "ACTIVE",
                false,
                true);
        when(adminClientLookup.findByCompanyCode("123456789")).thenReturn(Optional.of(inactive));

        assertThatThrownBy(() -> resolver.resolveByCompanyCode("123456789"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getCode())
                .isEqualTo(TenantExceptions.INACTIVE_CODE);
    }

    @Test
    void ignoresSlugThatDiffersFromTheDefinedSubdomain() {
        UUID clientId = UUID.randomUUID();
        TenantContext context = new TenantContext(
                clientId,
                "teste-em-producao",
                "testeprod",
                "Teste em Produção",
                TenantProvisioningStatus.READY,
                "ACTIVE");
        when(adminClientLookup.findBySubdomain("teste-em-producao")).thenReturn(Optional.empty());
        when(adminClientLookup.findBySubdomain("teste_em_producao")).thenReturn(Optional.empty());
        when(adminClientLookup.findBySlug("teste-em-producao")).thenReturn(Optional.of(context));
        when(adminClientLookup.findBySlug("teste_em_producao")).thenReturn(Optional.empty());
        when(adminClientLookup.findSubdomainByClientId(clientId)).thenReturn(Optional.of("testeprod"));

        assertThat(resolver.resolve("teste-em-producao.gesint.com.br", null)).isEmpty();
    }

    @Test
    void disabledResolverReturnsEmpty() {
        properties.setEnabled(false);

        assertThat(resolver.resolve("empresa-a.localhost", null)).isEmpty();
    }

    private static TenantContext readyTenant(String slug, String schema) {
        return new TenantContext(
                UUID.randomUUID(), slug, schema, "Tenant " + slug, TenantProvisioningStatus.READY, "ACTIVE");
    }
}
