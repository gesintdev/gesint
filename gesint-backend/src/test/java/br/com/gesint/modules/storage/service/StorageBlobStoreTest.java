package br.com.gesint.modules.storage.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.util.unit.DataSize;

import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.core.tenant.TenantProvisioningStatus;
import br.com.gesint.modules.storage.config.StorageProperties;
import br.com.gesint.modules.storage.entity.StorageObject;
import software.amazon.awssdk.services.s3.S3Client;

class StorageBlobStoreTest {

    @TempDir
    Path base;

    @AfterEach
    void clearTenant() {
        TenantContextHolder.clear();
    }

    @Test
    void keyStartsWithEnvironmentThenTenantSchema() {
        TenantContextHolder.set(new TenantContext(
                UUID.randomUUID(), "acme", "tenant_acme", "Acme", TenantProvisioningStatus.READY, null));
        UUID objectId = UUID.randomUUID();

        String key = store(localProperties("dev")).objectKey(objectId, "aso.pdf");

        assertThat(key).isEqualTo("dev/tenant_acme/" + objectId + "/aso.pdf");
    }

    @Test
    void keyWithoutTenantUsesPlatformSegment() {
        UUID objectId = UUID.randomUUID();

        assertThat(store(localProperties("prod")).objectKey(objectId, "a.pdf"))
                .isEqualTo("prod/platform/" + objectId + "/a.pdf");
    }

    @Test
    void localProviderWritesUnderBasePathAndReadsBack() throws IOException {
        StorageBlobStore store = store(localProperties("dev"));
        byte[] content = "conteudo".getBytes(StandardCharsets.UTF_8);

        StorageBlobStore.StoredBlob stored =
                store.put("dev/public/1/a.txt", new ByteArrayInputStream(content), content.length, "text/plain");

        assertThat(stored.localFilePath()).isEqualTo(base.resolve("dev/public/1/a.txt").toString());
        StorageObject object = StorageObject.builder()
                .bucket(stored.bucket())
                .objectKey(stored.objectKey())
                .localFilePath(stored.localFilePath())
                .build();
        try (InputStream in = store.open(object)) {
            assertThat(in.readAllBytes()).isEqualTo(content);
        }
    }

    @Test
    void copyToTrashKeepsOriginalUntilDeleteQuietly() throws IOException {
        StorageBlobStore store = store(localProperties("dev"));
        byte[] content = "lixeira".getBytes(StandardCharsets.UTF_8);
        StorageBlobStore.StoredBlob stored =
                store.put("dev/public/2/b.txt", new ByteArrayInputStream(content), content.length, "text/plain");
        StorageObject object = StorageObject.builder()
                .bucket(stored.bucket())
                .objectKey(stored.objectKey())
                .localFilePath(stored.localFilePath())
                .build();

        StorageBlobStore.StoredBlob trashed = store.copyToTrash(object).orElseThrow();

        assertThat(trashed.objectKey()).isEqualTo("trash/dev/public/2/b.txt");
        assertThat(Path.of(trashed.localFilePath())).hasBinaryContent(content);
        assertThat(Path.of(stored.localFilePath())).exists();

        store.deleteQuietly(stored.bucket(), stored.objectKey(), stored.localFilePath());

        assertThat(Path.of(stored.localFilePath())).doesNotExist();
        assertThat(Path.of(trashed.localFilePath())).exists();
    }

    @Test
    void objectAlreadyInTrashIsNotCopiedAgain() throws IOException {
        StorageObject object = StorageObject.builder()
                .bucket("gesint-local")
                .objectKey("trash/dev/public/3/c.txt")
                .localFilePath(base.resolve("trash/dev/public/3/c.txt").toString())
                .build();

        assertThat(store(localProperties("dev")).copyToTrash(object)).isEmpty();
    }

    @Test
    void localProviderRefusesKeyOutsideBasePath() {
        StorageBlobStore store = store(localProperties("dev"));

        assertThatThrownBy(() -> store.put("../fora.txt", new ByteArrayInputStream(new byte[1]), 1, null))
                .isInstanceOf(IOException.class);
    }

    @Test
    void objectStoredInR2CannotBeReadWithoutR2Client() {
        StorageObject object = StorageObject.builder()
                .bucket("gesint-dev")
                .objectKey("dev/public/1/a.pdf")
                .build();

        assertThatThrownBy(() -> store(localProperties("dev")).open(object)).isInstanceOf(IOException.class);
    }

    @Test
    void r2ProviderRequiresCredentials() {
        assertThatThrownBy(() -> new StorageProperties(
                        base.toString(),
                        "gesint-dev",
                        DataSize.ofMegabytes(1),
                        StorageProperties.StorageProvider.R2,
                        "dev",
                        new StorageProperties.R2("acc", null, null, null)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("R2_ACCESS_KEY_ID");
    }

    @Test
    void testEnvironmentCannotWriteToProductionBucket() {
        assertThatThrownBy(() -> new StorageProperties(
                        base.toString(),
                        "gesint-prod",
                        DataSize.ofMegabytes(1),
                        StorageProperties.StorageProvider.R2,
                        "dev",
                        new StorageProperties.R2("acc", "key", "secret", null)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("gesint-dev");
    }

    @Test
    void r2EndpointIsDerivedFromAccountId() {
        assertThat(new StorageProperties.R2("abc123", "k", "s", null).resolvedEndpoint())
                .isEqualTo("https://abc123.r2.cloudflarestorage.com");
    }

    private StorageProperties localProperties(String keyPrefix) {
        return new StorageProperties(
                base.toString(), "gesint-local", DataSize.ofMegabytes(1), null, keyPrefix, null);
    }

    private static StorageBlobStore store(StorageProperties properties) {
        return new StorageBlobStore(properties, new StaticListableBeanFactory().getBeanProvider(S3Client.class));
    }
}
