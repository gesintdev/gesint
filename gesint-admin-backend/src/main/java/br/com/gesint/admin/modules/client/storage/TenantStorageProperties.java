package br.com.gesint.admin.modules.client.storage;

import java.util.Locale;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.StringUtils;

/**
 * Onde o gesint-backend guarda os arquivos dos clientes. O Admin so usa para apagar os arquivos na exclusao
 * fisica. Mesmas variaveis do gesint-backend: {@code STORAGE_PROVIDER}, {@code STORAGE_BUCKET},
 * {@code STORAGE_KEY_PREFIX} e {@code R2_*}. Ver docs/arquitetura/armazenamento.md.
 */
@ConfigurationProperties(prefix = "gesint-admin.storage")
public record TenantStorageProperties(String provider, String bucket, String keyPrefix, R2 r2) {

    public record R2(String accountId, String accessKeyId, String secretAccessKey, String endpoint) {

        public String resolvedEndpoint() {
            if (StringUtils.hasText(endpoint)) {
                return endpoint.trim();
            }
            return "https://" + accountId.trim() + ".r2.cloudflarestorage.com";
        }
    }

    public TenantStorageProperties {
        provider = StringUtils.hasText(provider) ? provider.trim().toLowerCase(Locale.ROOT) : "local";
        keyPrefix = StringUtils.hasText(keyPrefix)
                ? keyPrefix.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9-]", "-")
                : "dev";
        if (r2 == null) {
            r2 = new R2(null, null, null, null);
        }
        if ("r2".equals(provider)) {
            if (!StringUtils.hasText(bucket)) {
                throw new IllegalStateException("STORAGE_PROVIDER=r2 exige STORAGE_BUCKET.");
            }
            if (!StringUtils.hasText(r2.accessKeyId()) || !StringUtils.hasText(r2.secretAccessKey())) {
                throw new IllegalStateException(
                        "STORAGE_PROVIDER=r2 exige R2_ACCESS_KEY_ID e R2_SECRET_ACCESS_KEY (token de API do R2).");
            }
            if (!StringUtils.hasText(r2.accountId()) && !StringUtils.hasText(r2.endpoint())) {
                throw new IllegalStateException("STORAGE_PROVIDER=r2 exige R2_ACCOUNT_ID (ou R2_ENDPOINT).");
            }
        }
    }
}
