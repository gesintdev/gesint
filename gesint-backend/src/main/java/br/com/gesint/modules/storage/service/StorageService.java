package br.com.gesint.modules.storage.service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Path;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import br.com.gesint.core.branch.BranchContextHolder;
import br.com.gesint.core.audit.trail.AuditActionEnum;
import br.com.gesint.core.audit.trail.AuditTrailEntry;
import br.com.gesint.core.audit.trail.AuditTrailRecorder;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.cfg.settings.documenttype.entity.DocumentDataClassEnum;
import br.com.gesint.modules.storage.access.StorageAttachmentAccessGuard;
import br.com.gesint.modules.storage.config.StorageProperties;
import br.com.gesint.modules.storage.dto.StorageObjectLinkResponseDto;
import br.com.gesint.modules.storage.dto.StorageObjectResponseDto;
import br.com.gesint.modules.storage.entity.StorageObject;
import br.com.gesint.modules.storage.entity.StorageObjectLink;
import br.com.gesint.modules.storage.exception.StorageException;
import br.com.gesint.modules.storage.mapper.StorageMapper;
import br.com.gesint.modules.storage.repository.StorageObjectLinkRepository;
import br.com.gesint.modules.storage.repository.StorageObjectRepository;

@Service
public class StorageService implements IStorageService {

    private static final Logger log = LoggerFactory.getLogger(StorageService.class);

    private final StorageObjectRepository objectRepository;
    private final StorageObjectLinkRepository linkRepository;
    private final StorageMapper mapper;
    private final StorageProperties properties;
    private final StorageAttachmentAccessGuard attachmentAccessGuard;
    private final AuditTrailRecorder auditTrail;
    private final StorageBlobStore blobStore;
    private final List<StorageObjectReferences> objectReferences;

    public StorageService(
            StorageObjectRepository objectRepository,
            StorageObjectLinkRepository linkRepository,
            StorageMapper mapper,
            StorageProperties properties,
            StorageAttachmentAccessGuard attachmentAccessGuard,
            AuditTrailRecorder auditTrail,
            StorageBlobStore blobStore,
            List<StorageObjectReferences> objectReferences) {
        this.objectRepository = objectRepository;
        this.linkRepository = linkRepository;
        this.mapper = mapper;
        this.properties = properties;
        this.attachmentAccessGuard = attachmentAccessGuard;
        this.auditTrail = auditTrail;
        this.blobStore = blobStore;
        this.objectReferences = objectReferences;
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('storage:write')")
    public StorageObjectResponseDto upload(MultipartFile file) {
        return uploadInternal(file);
    }

    @Override
    @Transactional
    public StorageObjectResponseDto uploadInternal(MultipartFile file) {
        return uploadInternal(file, null);
    }

    @Override
    @Transactional
    public StorageObjectResponseDto uploadInternal(MultipartFile file, UUID companyId) {
        if (file == null || file.isEmpty()) {
            log.warn("Upload rejeitado: arquivo ausente ou vazio (name={}, size={})", 
                    file != null ? file.getOriginalFilename() : null,
                    file != null ? file.getSize() : null);
            throw StorageException.uploadFailed();
        }
        if (file.getSize() > properties.maxFileSizeBytes()) {
            throw StorageException.fileTooLarge(properties.maxFileSizeBytes());
        }
        String contentType = detectAllowedContentType(file);
        try {
            UUID objectId = UUID.randomUUID();
            String safeName = sanitizeFilename(file.getOriginalFilename());
            String objectKey = blobStore.objectKey(objectId, safeName);

            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            StorageBlobStore.StoredBlob stored;
            try (InputStream in = file.getInputStream();
                    DigestInputStream din = new DigestInputStream(in, digest)) {
                stored = blobStore.put(objectKey, din, file.getSize(), contentType);
            }
            String sha256Hex = HexFormat.of().formatHex(digest.digest());
            String etag = sha256Hex;

            StorageObject entity = StorageObject.builder()
                    .bucket(stored.bucket())
                    .objectKey(stored.objectKey())
                    .versionId("null")
                    .isLatest(true)
                    .contentType(contentType)
                    .contentLength(file.getSize())
                    .etag(etag)
                    .storageClass("STANDARD")
                    .localFilePath(stored.localFilePath())
                    .sha256Hex(sha256Hex)
                    .metadata(new HashMap<>(Map.of("environment", blobStore.environment())))
                    .companyId(resolveCompanyId(companyId))
                    .build();
            entity.setStatus(StatusEnum.ACTIVE);
            return mapper.toObjectResponse(objectRepository.save(entity));
        } catch (IOException | NoSuchAlgorithmException e) {
            log.error(
                    "Falha ao gravar arquivo ({}) (name={}, size={}, contentType={}): {}",
                    properties.usesR2() ? "R2 " + properties.bucket() : properties.localBasePath(),
                    file.getOriginalFilename(),
                    file.getSize(),
                    file.getContentType(),
                    e.toString(),
                    e);
            throw StorageException.uploadFailed();
        } catch (RuntimeException e) {
            log.error(
                    "Falha ao persistir metadados do upload (name={}, size={}): {}",
                    file.getOriginalFilename(),
                    file.getSize(),
                    e.toString(),
                    e);
            throw e;
        }
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('storage:write')")
    public StorageObjectLinkResponseDto linkToEntity(
            String entityType, UUID entityId, UUID objectId, String linkRole, String displayName, String documentType) {
        attachmentAccessGuard.assertCanLink(
                entityType, documentType, objectId, findActiveObject(objectId).getCreatedBy());
        return linkToEntityInternal(entityType, entityId, objectId, linkRole, displayName, documentType, null);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('storage:write')")
    public StorageObjectLinkResponseDto linkOwnUpload(
            String entityType, UUID entityId, UUID objectId, String linkRole, String displayName, String documentType) {
        attachmentAccessGuard.assertOwnUnlinkedUpload(objectId, findActiveObject(objectId).getCreatedBy());
        return linkToEntityInternal(entityType, entityId, objectId, linkRole, displayName, documentType, null);
    }

    @Override
    @Transactional
    public StorageObjectLinkResponseDto linkToEntityInternal(
            String entityType, UUID entityId, UUID objectId, String linkRole, String displayName, String documentType) {
        return linkToEntityInternal(entityType, entityId, objectId, linkRole, displayName, documentType, null);
    }

    @Override
    @Transactional
    public StorageObjectLinkResponseDto linkToEntityInternal(
            String entityType,
            UUID entityId,
            UUID objectId,
            String linkRole,
            String displayName,
            String documentType,
            UUID companyId) {
        StorageObject object = findActiveObject(objectId);
        StorageObjectLink link = StorageObjectLink.builder()
                .storageObjectId(object.getId())
                .entityType(entityType)
                .entityId(entityId)
                .linkRole(linkRole != null ? linkRole : "DOCUMENT")
                .displayName(displayName)
                .documentType(documentType)
                .companyId(resolveCompanyId(companyId != null ? companyId : object.getCompanyId()))
                .build();
        link.setStatus(StatusEnum.ACTIVE);
        link = linkRepository.save(link);
        return mapper.toLinkResponse(link, object);
    }

    @Override
    @Transactional
    public StorageObjectLinkResponseDto replaceLinkedFileInternal(
            String entityType,
            UUID entityId,
            MultipartFile file,
            String linkRole,
            String displayName,
            String documentType,
            UUID companyId) {
        StorageObjectResponseDto uploaded = uploadInternal(file, companyId);
        softDeleteLinksByEntityAndRole(entityType, entityId, linkRole);
        return linkToEntityInternal(
                entityType, entityId, uploaded.getId(), linkRole, displayName, documentType, companyId);
    }

    @Override
    @Transactional
    public void softDeleteLinksByEntityAndRole(String entityType, UUID entityId, String linkRole) {
        if (entityType == null || entityId == null || linkRole == null || linkRole.isBlank()) {
            return;
        }
        Set<UUID> unlinkedObjectIds = new LinkedHashSet<>();
        linkRepository
                .findAllByEntityTypeAndEntityIdAndStatusNot(entityType, entityId, StatusEnum.DELETED)
                .stream()
                .filter(link -> linkRole.equals(link.getLinkRole()))
                .forEach(link -> {
                    link.setStatus(StatusEnum.DELETED);
                    linkRepository.save(link);
                    unlinkedObjectIds.add(link.getStorageObjectId());
                });
        // Arquivo substituido que nada mais usa vai para a lixeira.
        unlinkedObjectIds.forEach(this::trashIfUnused);
    }

    @Override
    @Transactional
    public void releaseReplacedObjectInternal(UUID previousObjectId, UUID currentObjectId) {
        if (previousObjectId != null && !previousObjectId.equals(currentObjectId)) {
            trashIfUnused(previousObjectId);
        }
    }

    @Override
    @Transactional
    public void releaseObjectInternal(String entityType, UUID entityId, UUID objectId) {
        if (objectId == null) {
            return;
        }
        if (entityType != null && entityId != null) {
            linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED).stream()
                    .filter(link -> entityType.equals(link.getEntityType()) && entityId.equals(link.getEntityId()))
                    .forEach(link -> {
                        link.setStatus(StatusEnum.DELETED);
                        linkRepository.save(link);
                    });
        }
        trashIfUnused(objectId);
    }

    /** Lixeira so quando nenhum vinculo ativo e nenhum campo de outro modulo aponta para o objeto. */
    private void trashIfUnused(UUID objectId) {
        if (objectId == null
                || !linkRepository
                        .findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED)
                        .isEmpty()
                || objectReferences.stream().anyMatch(references -> references.isReferenced(objectId))) {
            return;
        }
        objectRepository.findByIdAndStatusNot(objectId, StatusEnum.DELETED).ifPresent(this::deleteAndTrash);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('storage:read')")
    public List<StorageObjectLinkResponseDto> listByEntity(String entityType, UUID entityId) {
        attachmentAccessGuard.assertCanList(entityType);
        claimLinksForActiveBranch(entityType, entityId);
        return listByEntityInternal(entityType, entityId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<StorageObjectLinkResponseDto> listByEntityInternal(String entityType, UUID entityId) {
        return linkRepository
                .findAllByEntityTypeAndEntityIdAndStatusNot(entityType, entityId, StatusEnum.DELETED)
                .stream()
                // Vinculo cujo arquivo foi excluido nao aparece (dados de antes de a exclusao desativar o vinculo).
                .flatMap(link -> objectRepository
                        .findByIdAndStatusNot(link.getStorageObjectId(), StatusEnum.DELETED)
                        .map(object -> mapper.toLinkResponse(link, object))
                        .stream())
                .toList();
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('storage:write')")
    public StorageObjectLinkResponseDto updateLinkDocumentType(UUID linkId, String documentType) {
        StorageObjectLink link = linkRepository
                .findByIdAndStatusNot(linkId, StatusEnum.DELETED)
                .orElseThrow(StorageException::linkNotFound);
        attachmentAccessGuard.assertCanChangeDocumentType(link, documentType);
        link.setDocumentType(documentType);
        link = linkRepository.save(link);
        StorageObject object = objectRepository
                .findByIdAndStatusNot(link.getStorageObjectId(), StatusEnum.DELETED)
                .orElse(null);
        return mapper.toLinkResponse(link, object);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('storage:read')")
    public InputStream download(UUID objectId) {
        attachmentAccessGuard.assertCanDownload(objectId).ifPresent(restricted -> auditTrail.recordIsolated(
                AuditTrailEntry.of(AuditActionEnum.ATTACHMENT_DOWNLOAD, StorageObject.class, objectId)
                        .detail(restricted.dataClass() == DocumentDataClassEnum.SENSIVEL ? "sensível" : "financeiro")
                        .recordLabel("Anexo de " + restricted.ownerLabel())));
        return downloadInternal(objectId);
    }

    @Override
    @Transactional(readOnly = true)
    public InputStream downloadInternal(UUID objectId) {
        StorageObject object = findActiveObject(objectId);
        try {
            return blobStore.open(object);
        } catch (IOException e) {
            log.warn("Arquivo do objeto {} indisponivel: {}", objectId, e.getMessage());
            throw StorageException.fileMissing();
        }
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('storage:read')")
    public StorageObjectResponseDto findObject(UUID objectId) {
        attachmentAccessGuard.assertCanDownload(objectId);
        return mapper.toObjectResponse(findActiveObject(objectId));
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('storage:delete')")
    public void delete(UUID objectId) {
        StorageObject object = findActiveObject(objectId);
        attachmentAccessGuard.assertCanDelete(objectId, object.getCreatedBy());
        linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED).forEach(link -> {
            link.setStatus(StatusEnum.DELETED);
            linkRepository.save(link);
        });
        deleteAndTrash(object);
    }

    /**
     * Exclusao logica do registro e arquivo movido para a lixeira ({@code trash/<chave>}). A copia para a lixeira
     * acontece agora; o original so e apagado depois do commit, entao um rollback nao perde o arquivo.
     */
    private void deleteAndTrash(StorageObject object) {
        object.setStatus(StatusEnum.DELETED);
        String originalBucket = object.getBucket();
        String originalKey = object.getObjectKey();
        String originalLocalPath = object.getLocalFilePath();
        try {
            blobStore.copyToTrash(object).ifPresent(trashed -> {
                object.setObjectKey(trashed.objectKey());
                object.setLocalFilePath(trashed.localFilePath());
                Map<String, Object> metadata =
                        new HashMap<>(object.getMetadata() != null ? object.getMetadata() : Map.of());
                metadata.put("trashedFrom", originalKey);
                metadata.put("trashedAt", Instant.now().toString());
                object.setMetadata(metadata);
                runAfterCommit(() -> blobStore.deleteQuietly(originalBucket, originalKey, originalLocalPath));
            });
        } catch (IOException e) {
            // Arquivo ausente ou bucket fora do ar nao impede a exclusao do registro.
            log.warn("Arquivo do objeto {} nao foi para a lixeira: {}", object.getId(), e.getMessage());
        }
        objectRepository.save(object);
    }

    private static void runAfterCommit(Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            action.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                action.run();
            }
        });
    }

    private StorageObject findActiveObject(UUID objectId) {
        return objectRepository
                .findByIdAndStatusNot(objectId, StatusEnum.DELETED)
                .orElseThrow(StorageException::notFound);
    }

    private void claimLinksForActiveBranch(String entityType, UUID entityId) {
        if (BranchContextHolder.getOptional().isEmpty() || BranchContextHolder.isUnscoped()) {
            return;
        }
        UUID branchId = BranchContextHolder.require();
        linkRepository.claimObjectsWithoutBranch(branchId, entityType, entityId);
        linkRepository.claimLinksWithoutBranch(branchId, entityType, entityId);
    }

    private static UUID resolveCompanyId(UUID companyId) {
        if (companyId != null) {
            return companyId;
        }
        return BranchContextHolder.getOptional().orElse(null);
    }

    /**
     * Tipo real do arquivo pelos primeiros bytes (S13). O content-type informado pelo navegador é ignorado: quem
     * renomeia um executável para .pdf não passa, e o tipo gravado é o detectado.
     */
    private static String detectAllowedContentType(MultipartFile file) {
        byte[] sample = new byte[StorageFileTypes.SAMPLE_SIZE];
        int read;
        try (InputStream in = file.getInputStream()) {
            read = in.readNBytes(sample, 0, sample.length);
        } catch (IOException e) {
            log.warn("Upload rejeitado: falha ao ler o início do arquivo (name={}): {}", file.getOriginalFilename(),
                    e.toString());
            throw StorageException.uploadFailed();
        }
        String detected = StorageFileTypes.detect(sample, read, file.getOriginalFilename());
        if (detected == null) {
            log.warn(
                    "Upload rejeitado: tipo não permitido (name={}, contentType informado={})",
                    file.getOriginalFilename(),
                    file.getContentType());
            throw StorageException.fileTypeNotAllowed();
        }
        return detected;
    }

    private static String sanitizeFilename(String original) {
        if (original == null || original.isBlank()) {
            return "upload.bin";
        }
        String name = Path.of(original).getFileName().toString();
        return name.replaceAll("[^a-zA-Z0-9._-]", "_");
    }
}
