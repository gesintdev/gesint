package br.com.gesint.modules.dp.payment.storage;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Component;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.storage.entity.StorageObject;
import br.com.gesint.modules.storage.repository.StorageObjectRepository;
import br.com.gesint.modules.storage.service.StorageBlobStore;

@Component
public class PaymentFileStorageHelper {

    private final StorageObjectRepository objectRepository;
    private final StorageBlobStore blobStore;

    public PaymentFileStorageHelper(StorageObjectRepository objectRepository, StorageBlobStore blobStore) {
        this.objectRepository = objectRepository;
        this.blobStore = blobStore;
    }

    public UUID storePdfBytes(byte[] bytes, String filename) {
        try {
            String safeName = sanitizeFilename(filename);
            StorageBlobStore.StoredBlob stored = blobStore.put(
                    blobStore.objectKey(UUID.randomUUID(), safeName),
                    new ByteArrayInputStream(bytes),
                    bytes.length,
                    "application/pdf");

            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            String sha256Hex = HexFormat.of().formatHex(digest.digest(bytes));

            StorageObject entity = StorageObject.builder()
                    .bucket(stored.bucket())
                    .objectKey(stored.objectKey())
                    .versionId("null")
                    .isLatest(true)
                    .contentType("application/pdf")
                    .contentLength((long) bytes.length)
                    .etag(sha256Hex)
                    .storageClass("STANDARD")
                    .localFilePath(stored.localFilePath())
                    .sha256Hex(sha256Hex)
                    .metadata(new HashMap<>(Map.of("environment", blobStore.environment())))
                    .build();
            entity.setStatus(StatusEnum.ACTIVE);
            return objectRepository.save(entity).getId();
        } catch (IOException | java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException("Failed to store payment PDF", ex);
        }
    }

    public byte[] readBytes(UUID objectId) {
        StorageObject object = objectRepository
                .findById(objectId)
                .filter(item -> item.getStatus() != StatusEnum.DELETED)
                .orElseThrow(() -> new IllegalStateException("Storage object not found"));
        try (InputStream in = blobStore.open(object)) {
            return in.readAllBytes();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to read storage object", ex);
        }
    }

    private String sanitizeFilename(String filename) {
        if (filename == null || filename.isBlank()) {
            return "payment.pdf";
        }
        return filename.replaceAll("[^a-zA-Z0-9._-]", "_");
    }
}
