package br.com.gesint.modules.storage.service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.modules.storage.config.StorageProperties;
import br.com.gesint.modules.storage.entity.StorageObject;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.CopyObjectRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

/**
 * Grava e le o conteudo dos arquivos. Os metadados continuam em {@code storage_object}; aqui so mora o blob.
 *
 * <p>Chave do objeto: {@code <keyPrefix>/<schema do tenant>/<objectId>/<arquivo>}, por exemplo
 * {@code dev/public/3f2c.../aso.pdf}. O primeiro segmento separa teste de producao; o segundo isola o tenant
 * e e o prefixo que o Admin apaga na exclusao fisica do cliente.
 *
 * <p>Leitura: objeto com {@code local_file_path} e lido do disco (provider local ou arquivo gravado antes da
 * troca para o R2); sem ele, do bucket do R2.
 *
 * <p>Lixeira: arquivo excluido vai para {@code trash/<chave original>} no mesmo bucket (ou na mesma pasta do disco),
 * por exemplo {@code trash/dev/public/3f2c.../aso.pdf}. A lixeira so e esvaziada a mao, no painel do R2.
 */
@Component
public class StorageBlobStore {

    /** Onde o blob ficou. {@code localFilePath} so existe no provider local. */
    public record StoredBlob(String bucket, String objectKey, String localFilePath) {}

    public static final String TRASH_PREFIX = "trash/";

    private static final Logger log = LoggerFactory.getLogger(StorageBlobStore.class);
    private static final String NO_TENANT_SEGMENT = "platform";

    private final StorageProperties properties;
    private final ObjectProvider<S3Client> r2Client;

    public StorageBlobStore(StorageProperties properties, ObjectProvider<S3Client> r2Client) {
        this.properties = properties;
        this.r2Client = r2Client;
    }

    public String objectKey(UUID objectId, String safeName) {
        return properties.keyPrefix() + "/" + tenantSegment() + "/" + objectId + "/" + safeName;
    }

    /** Marca gravada no metadado do objeto: de que ambiente veio o arquivo. */
    public String environment() {
        return properties.keyPrefix();
    }

    public StoredBlob put(String objectKey, InputStream content, long length, String contentType)
            throws IOException {
        if (properties.usesR2()) {
            return putR2(objectKey, content, length, contentType);
        }
        return putLocal(objectKey, content);
    }

    public InputStream open(StorageObject object) throws IOException {
        if (StringUtils.hasText(object.getLocalFilePath())) {
            Path path = Path.of(object.getLocalFilePath());
            if (!Files.isRegularFile(path)) {
                throw new IOException("Arquivo ausente no disco: " + path);
            }
            return Files.newInputStream(path);
        }
        S3Client client = r2Client.getIfAvailable();
        if (client == null) {
            throw new IOException("Objeto " + object.getObjectKey()
                    + " esta no R2, mas o backend nao esta com STORAGE_PROVIDER=r2.");
        }
        try {
            return client.getObject(GetObjectRequest.builder()
                    .bucket(object.getBucket())
                    .key(object.getObjectKey())
                    .build());
        } catch (SdkException e) {
            throw new IOException("Falha ao ler " + object.getBucket() + "/" + object.getObjectKey(), e);
        }
    }

    /**
     * Copia o blob para a lixeira. Nao apaga o original: quem chama apaga depois do commit
     * ({@link #deleteQuietly}). Vazio quando o objeto ja esta na lixeira.
     */
    public Optional<StoredBlob> copyToTrash(StorageObject object) throws IOException {
        String key = object.getObjectKey();
        if (key == null || key.startsWith(TRASH_PREFIX)) {
            return Optional.empty();
        }
        String trashKey = TRASH_PREFIX + key;
        if (StringUtils.hasText(object.getLocalFilePath())) {
            Path basePath = Path.of(properties.localBasePath()).toAbsolutePath().normalize();
            Path target = basePath.resolve(trashKey).normalize();
            if (!target.startsWith(basePath)) {
                throw new IOException("Chave fora da pasta de storage: " + trashKey);
            }
            Files.createDirectories(target.getParent());
            Files.copy(Path.of(object.getLocalFilePath()), target, StandardCopyOption.REPLACE_EXISTING);
            return Optional.of(new StoredBlob(object.getBucket(), trashKey, target.toString()));
        }
        S3Client client = r2Client.getIfAvailable();
        if (client == null) {
            throw new IOException("Objeto " + key + " esta no R2, mas o backend nao esta com STORAGE_PROVIDER=r2.");
        }
        try {
            client.copyObject(CopyObjectRequest.builder()
                    .sourceBucket(object.getBucket())
                    .sourceKey(key)
                    .destinationBucket(object.getBucket())
                    .destinationKey(trashKey)
                    .build());
        } catch (SdkException e) {
            throw new IOException("Falha ao copiar " + object.getBucket() + "/" + key + " para a lixeira", e);
        }
        return Optional.of(new StoredBlob(object.getBucket(), trashKey, null));
    }

    /** Apaga um blob. Falha so vai para o log: o arquivo fica orfao, sem afetar o registro. */
    public void deleteQuietly(String bucket, String objectKey, String localFilePath) {
        try {
            if (StringUtils.hasText(localFilePath)) {
                Files.deleteIfExists(Path.of(localFilePath));
                return;
            }
            S3Client client = r2Client.getIfAvailable();
            if (client != null) {
                client.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(objectKey).build());
            }
        } catch (IOException | SdkException e) {
            log.warn("Nao foi possivel apagar o original {}/{} depois de mover para a lixeira: {}",
                    bucket, objectKey, e.getMessage());
        }
    }

    private StoredBlob putLocal(String objectKey, InputStream content) throws IOException {
        Path basePath = Path.of(properties.localBasePath()).toAbsolutePath().normalize();
        Path target = basePath.resolve(objectKey).normalize();
        if (!target.startsWith(basePath)) {
            throw new IOException("Chave fora da pasta de storage: " + objectKey);
        }
        Files.createDirectories(target.getParent());
        Files.copy(content, target, StandardCopyOption.REPLACE_EXISTING);
        return new StoredBlob(properties.bucket(), objectKey, target.toString());
    }

    private StoredBlob putR2(String objectKey, InputStream content, long length, String contentType)
            throws IOException {
        S3Client client = r2Client.getObject();
        try {
            client.putObject(
                    PutObjectRequest.builder()
                            .bucket(properties.bucket())
                            .key(objectKey)
                            .contentType(StringUtils.hasText(contentType) ? contentType : "application/octet-stream")
                            .contentLength(length)
                            .metadata(Map.of("gesint-env", properties.keyPrefix(), "gesint-tenant", tenantSegment()))
                            .build(),
                    RequestBody.fromInputStream(content, length));
        } catch (SdkException e) {
            throw new IOException("Falha ao gravar " + properties.bucket() + "/" + objectKey + " no R2", e);
        }
        return new StoredBlob(properties.bucket(), objectKey, null);
    }

    private static String tenantSegment() {
        return TenantContextHolder.getOptional()
                .map(TenantContext::schema)
                .filter(StringUtils::hasText)
                .map(schema -> schema.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_-]", "_"))
                .orElse(NO_TENANT_SEGMENT);
    }
}
