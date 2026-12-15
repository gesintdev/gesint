package br.com.gesint.modules.storage.config;

import java.util.Locale;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.StringUtils;
import org.springframework.util.unit.DataSize;

/**
 * Onde os arquivos (blobs) moram. {@code provider=local} grava no disco do backend; {@code provider=r2}
 * grava no Cloudflare R2. Ver docs/arquitetura/armazenamento.md.
 *
 * @param localBasePath pasta do disco local (provider local e leitura de arquivos antigos)
 * @param bucket bucket do R2 ({@code gesint-dev}, {@code gesint-prod}); no disco local e so rotulo
 * @param provider {@code local} ou {@code r2}
 * @param keyPrefix primeiro segmento da chave do objeto e marca do ambiente ({@code dev}, {@code prod}).
 *     Arquivo enviado em teste fica em {@code dev/...} e e reconhecido e apagado por esse prefixo.
 * @param r2 credenciais do R2 (Account ID e token de API do R2)
 */
@ConfigurationProperties(prefix = "gesint.storage")
public record StorageProperties(
        String localBasePath,
        String bucket,
        DataSize maxFileSize,
        StorageProvider provider,
        String keyPrefix,
        R2 r2) {

    public enum StorageProvider {
        LOCAL,
        R2
    }

    public record R2(String accountId, String accessKeyId, String secretAccessKey, String endpoint) {

        /** Endpoint S3 do R2: {@code https://<account-id>.r2.cloudflarestorage.com}, salvo override. */
        public String resolvedEndpoint() {
            if (StringUtils.hasText(endpoint)) {
                return endpoint.trim();
            }
            return "https://" + accountId.trim() + ".r2.cloudflarestorage.com";
        }
    }

    public StorageProperties {
        if (!StringUtils.hasText(localBasePath)) {
            localBasePath = "./data/storage";
        }
        if (!StringUtils.hasText(bucket)) {
            bucket = "gesint-local";
        }
        if (maxFileSize == null || maxFileSize.toBytes() <= 0) {
            maxFileSize = DataSize.ofMegabytes(25);
        }
        if (provider == null) {
            provider = StorageProvider.LOCAL;
        }
        keyPrefix = StringUtils.hasText(keyPrefix)
                ? keyPrefix.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9-]", "-")
                : "dev";
        if (r2 == null) {
            r2 = new R2(null, null, null, null);
        }
        if (provider == StorageProvider.R2) {
            validateR2(bucket, keyPrefix, r2);
        }
    }

    public long maxFileSizeBytes() {
        return maxFileSize.toBytes();
    }

    public boolean usesR2() {
        return provider == StorageProvider.R2;
    }

    private static void validateR2(String bucket, String keyPrefix, R2 r2) {
        if (!StringUtils.hasText(r2.accessKeyId()) || !StringUtils.hasText(r2.secretAccessKey())) {
            throw new IllegalStateException(
                    "STORAGE_PROVIDER=r2 exige R2_ACCESS_KEY_ID e R2_SECRET_ACCESS_KEY (token de API do R2).");
        }
        if (!StringUtils.hasText(r2.accountId()) && !StringUtils.hasText(r2.endpoint())) {
            throw new IllegalStateException("STORAGE_PROVIDER=r2 exige R2_ACCOUNT_ID (ou R2_ENDPOINT).");
        }
        // Ambiente de teste nunca grava no bucket de producao.
        if (!"prod".equals(keyPrefix) && bucket.toLowerCase(Locale.ROOT).contains("prod")) {
            throw new IllegalStateException("STORAGE_KEY_PREFIX=" + keyPrefix + " nao pode usar o bucket " + bucket
                    + ". Em desenvolvimento use o bucket gesint-dev.");
        }
    }
}
