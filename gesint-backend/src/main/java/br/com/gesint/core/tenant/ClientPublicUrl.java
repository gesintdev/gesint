package br.com.gesint.core.tenant;

import org.springframework.stereotype.Component;

/**
 * Endereço público do Client da licença atual. O mesmo usado nos e-mails de acesso.
 */
@Component
public class ClientPublicUrl {

    private final MultiTenantProperties properties;

    public ClientPublicUrl(MultiTenantProperties properties) {
        this.properties = properties;
    }

    /** Origem do ERP desta licença, sem barra no final. */
    public String appBase() {
        return appBase(currentSlug());
    }

    /** Slug da licenca atual (no localhost sem subdominio, o tenant de desenvolvimento). */
    public String currentSlug() {
        TenantContext tenant = TenantContextHolder.getOptional().orElse(null);
        return tenant == null || tenant.slug() == null || tenant.slug().isBlank()
                ? properties.getDevTenantSlug()
                : tenant.slug();
    }

    public String appBase(String slug) {
        String domain = properties.getBaseDomain();
        boolean local = domain == null || domain.isBlank() || "localhost".equalsIgnoreCase(domain);
        if (slug == null || slug.isBlank() || "dev-public".equalsIgnoreCase(slug)) {
            return local ? "http://localhost:3000" : "https://app." + domain;
        }
        return local ? "http://" + slug + ".localhost:3000" : "https://" + slug + "." + domain;
    }

    /** Site da Gesint (Portal de Vagas e login único do candidato), sem barra no final. */
    public String siteBase() {
        String domain = properties.getBaseDomain();
        boolean local = domain == null || domain.isBlank() || "localhost".equalsIgnoreCase(domain);
        return local ? "http://localhost:3002" : "https://www." + domain;
    }

    /**
     * Página pública de registro de ponto, sem login. O host precisa do slug da empresa:
     * {@code localhost/ponto} sem subdomínio é recusado pela própria página.
     */
    public String pontoPage() {
        TenantContext tenant = TenantContextHolder.getOptional().orElse(null);
        String slug = tenant == null || tenant.slug() == null || tenant.slug().isBlank()
                ? properties.getDevTenantSlug()
                : tenant.slug();
        String domain = properties.getBaseDomain();
        boolean local = domain == null || domain.isBlank() || "localhost".equalsIgnoreCase(domain);
        if (local && slug != null && !slug.isBlank()) {
            return "http://" + slug + ".localhost:3000/ponto";
        }
        return appBase(slug) + "/ponto";
    }
}
