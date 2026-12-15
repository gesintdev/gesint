package br.com.gesint.modules.storage.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.storage.entity.StorageObject;
import br.com.gesint.modules.storage.entity.StorageObjectLink;
import br.com.gesint.modules.storage.repository.StorageObjectLinkRepository;
import br.com.gesint.modules.storage.repository.StorageObjectRepository;

/** Foto ou logo trocada: o arquivo anterior so vai para a lixeira quando nada mais o usa. */
class StorageServiceReleaseTest {

    private final UUID objectId = UUID.randomUUID();
    private StorageObjectRepository objectRepository;
    private StorageObjectLinkRepository linkRepository;
    private StorageObject object;
    private boolean referenced;
    private StorageService service;

    @BeforeEach
    void setUp() {
        objectRepository = mock(StorageObjectRepository.class);
        linkRepository = mock(StorageObjectLinkRepository.class);
        object = StorageObject.builder().bucket("gesint-local").objectKey("dev/public/x/foto.png").build();
        object.setStatus(StatusEnum.ACTIVE);
        when(objectRepository.findByIdAndStatusNot(objectId, StatusEnum.DELETED)).thenReturn(Optional.of(object));
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of());
        StorageObjectReferences references = id -> referenced;
        service = new StorageService(
                objectRepository, linkRepository, null, null, null, null, mock(StorageBlobStore.class),
                List.of(references));
    }

    @Test
    void unusedPreviousObjectGoesToTrash() {
        service.releaseReplacedObjectInternal(objectId, UUID.randomUUID());

        assertThat(object.getStatus()).isEqualTo(StatusEnum.DELETED);
        verify(objectRepository).save(object);
    }

    @Test
    void clearedFieldAlsoReleasesPreviousObject() {
        service.releaseReplacedObjectInternal(objectId, null);

        assertThat(object.getStatus()).isEqualTo(StatusEnum.DELETED);
    }

    @Test
    void sameObjectOrNoPreviousDoesNothing() {
        service.releaseReplacedObjectInternal(objectId, objectId);
        service.releaseReplacedObjectInternal(null, objectId);

        assertThat(object.getStatus()).isEqualTo(StatusEnum.ACTIVE);
        verify(objectRepository, never()).save(any());
    }

    @Test
    void objectStillReferencedByAnotherRecordStays() {
        referenced = true;

        service.releaseReplacedObjectInternal(objectId, null);

        assertThat(object.getStatus()).isEqualTo(StatusEnum.ACTIVE);
        verify(objectRepository, never()).save(any());
    }

    @Test
    void objectWithActiveLinkStays() {
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of(link("candidate", UUID.randomUUID())));

        service.releaseReplacedObjectInternal(objectId, null);

        assertThat(object.getStatus()).isEqualTo(StatusEnum.ACTIVE);
    }

    @Test
    void releaseFromEntityRemovesOnlyThatEntityLink() {
        UUID pageId = UUID.randomUUID();
        StorageObjectLink pageLink = link("careers_page", pageId);
        StorageObjectLink otherLink = link("careers_page", UUID.randomUUID());
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of(pageLink, otherLink))
                .thenReturn(List.of(otherLink));

        service.releaseObjectInternal("careers_page", pageId, objectId);

        assertThat(pageLink.getStatus()).isEqualTo(StatusEnum.DELETED);
        assertThat(otherLink.getStatus()).isEqualTo(StatusEnum.ACTIVE);
        assertThat(object.getStatus()).isEqualTo(StatusEnum.ACTIVE);
    }

    private StorageObjectLink link(String entityType, UUID entityId) {
        StorageObjectLink link = StorageObjectLink.builder()
                .storageObjectId(objectId)
                .entityType(entityType)
                .entityId(entityId)
                .linkRole("ASSET")
                .build();
        link.setStatus(StatusEnum.ACTIVE);
        return link;
    }
}
