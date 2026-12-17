package br.com.gesint.modules.storage.access;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import br.com.gesint.core.branch.BranchContextHolder;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.modules.cfg.settings.documenttype.entity.DocumentDataClassEnum;
import br.com.gesint.modules.cfg.settings.documenttype.entity.DocumentType;
import br.com.gesint.modules.cfg.settings.documenttype.repository.DocumentTypeRepository;
import br.com.gesint.modules.storage.entity.StorageObjectLink;
import br.com.gesint.modules.storage.exception.StorageExceptions;
import br.com.gesint.modules.storage.repository.StorageObjectLinkRepository;

@ExtendWith(MockitoExtension.class)
class StorageAttachmentAccessGuardTest {

    @Mock
    private StorageObjectLinkRepository linkRepository;

    @Mock
    private DocumentTypeRepository documentTypeRepository;

    @InjectMocks
    private StorageAttachmentAccessGuard guard;

    private final UUID objectId = UUID.fromString("11111111-1111-4111-8111-111111111111");
    private final UUID uploader = UUID.fromString("bbbbbbbb-0001-4000-8000-000000000001");
    private final UUID branchId = UUID.fromString("aaaaaaaa-0001-4000-8000-000000000001");

    @BeforeEach
    void setBranch() {
        BranchContextHolder.set(branchId);
    }

    @AfterEach
    void clearContext() {
        BranchContextHolder.clear();
        SecurityContextHolder.clearContext();
    }

    @Test
    void downloadAtestadoWithoutLeaveSensitiveIsDenied() {
        authenticate("storage:read", "leave:read");
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of(leaveLink("ATESTADO")));
        when(documentTypeRepository.findByTypeCodeIgnoreCaseAndStatusNot("ATESTADO", StatusEnum.DELETED))
                .thenReturn(Optional.of(documentType("ATESTADO", DocumentDataClassEnum.SENSIVEL)));

        assertThatThrownBy(() -> guard.assertCanDownload(objectId))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getCode())
                .isEqualTo(StorageExceptions.ACCESS_DENIED_CODE);
    }

    @Test
    void downloadAtestadoWithLeaveSensitiveIsAllowed() {
        authenticate("storage:read", "leave:read", "leave:sensitive");
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of(leaveLink("ATESTADO")));
        when(documentTypeRepository.findByTypeCodeIgnoreCaseAndStatusNot("ATESTADO", StatusEnum.DELETED))
                .thenReturn(Optional.of(documentType("ATESTADO", DocumentDataClassEnum.SENSIVEL)));

        assertThat(guard.assertCanDownload(objectId))
                .hasValueSatisfying(restricted -> {
                    assertThat(restricted.dataClass()).isEqualTo(DocumentDataClassEnum.SENSIVEL);
                    assertThat(restricted.ownerLabel()).isEqualTo("Afastamento");
                });
    }

    @Test
    void downloadCommonFormWithLeaveReadIsAllowed() {
        authenticate("storage:read", "leave:read");
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of(leaveLink("FORMULARIO")));
        when(documentTypeRepository.findByTypeCodeIgnoreCaseAndStatusNot("FORMULARIO", StatusEnum.DELETED))
                .thenReturn(Optional.of(documentType("FORMULARIO", DocumentDataClassEnum.COMUM)));

        assertThat(guard.assertCanDownload(objectId)).isEmpty();
    }

    @Test
    void downloadWithoutBranchIsDenied() {
        BranchContextHolder.clear();
        authenticate("storage:read", "leave:read", "leave:sensitive");

        assertThatThrownBy(() -> guard.assertCanDownload(objectId))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getCode())
                .isEqualTo(StorageExceptions.BRANCH_REQUIRED_CODE);
    }

    @Test
    void listRequiresOwnerRead() {
        authenticate("storage:read");
        assertThatThrownBy(() -> guard.assertCanList("leave_request"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getCode())
                .isEqualTo(StorageExceptions.ACCESS_DENIED_CODE);

        authenticate("storage:read", "leave:read");
        guard.assertCanList("leave_request");
    }

    @Test
    void ownerCatalogResolvesKnownEntityTypes() {
        assertThat(StorageOwnerAccess.resolve("LEAVE_REQUEST")).isPresent();
        assertThat(StorageOwnerAccess.resolve("OCCUPATIONAL_EXAM")).isPresent();
        assertThat(StorageOwnerAccess.resolve("unknown")).isEmpty();
    }

    @Test
    void deleteLinkedAttachmentRequiresOwnerWrite() {
        authenticate("storage:delete", "leave:read");
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of(leaveLink("FORMULARIO")));

        assertDenied(() -> guard.assertCanDelete(objectId, uploader));

        authenticate("storage:delete", "leave:write");
        when(documentTypeRepository.findByTypeCodeIgnoreCaseAndStatusNot("FORMULARIO", StatusEnum.DELETED))
                .thenReturn(Optional.of(documentType("FORMULARIO", DocumentDataClassEnum.COMUM)));
        guard.assertCanDelete(objectId, uploader);
    }

    @Test
    void deleteAtestadoRequiresOwnerSensitive() {
        authenticate("storage:delete", "leave:write");
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of(leaveLink("ATESTADO")));
        when(documentTypeRepository.findByTypeCodeIgnoreCaseAndStatusNot("ATESTADO", StatusEnum.DELETED))
                .thenReturn(Optional.of(documentType("ATESTADO", DocumentDataClassEnum.SENSIVEL)));

        assertDenied(() -> guard.assertCanDelete(objectId, uploader));

        authenticate("storage:delete", "leave:write", "leave:sensitive");
        guard.assertCanDelete(objectId, uploader);
    }

    @Test
    void deleteUnlinkedObjectOnlyByUploader() {
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of());

        authenticateAs(UUID.randomUUID(), "storage:delete");
        assertDenied(() -> guard.assertCanDelete(objectId, uploader));
        assertDenied(() -> guard.assertCanDelete(objectId, null));

        authenticateAs(uploader, "storage:delete");
        guard.assertCanDelete(objectId, uploader);
    }

    @Test
    void linkRequiresOwnerWriteAndOwnUnlinkedUpload() {
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of());

        authenticateAs(uploader, "storage:write", "leave:read");
        assertDenied(() -> guard.assertCanLink("leave_request", null, objectId, uploader));

        authenticateAs(UUID.randomUUID(), "storage:write", "leave:write");
        assertDenied(() -> guard.assertCanLink("leave_request", null, objectId, uploader));

        authenticateAs(uploader, "storage:write", "leave:write");
        assertDenied(() -> guard.assertCanLink("attendance_request", null, objectId, uploader));
        guard.assertCanLink("leave_request", null, objectId, uploader);
    }

    @Test
    void linkAlreadyLinkedObjectRequiresDownloadAccess() {
        authenticateAs(uploader, "storage:write", "storage:read", "leave:read", "leave:write");
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of(leaveLink("ATESTADO")));
        when(documentTypeRepository.findByTypeCodeIgnoreCaseAndStatusNot("ATESTADO", StatusEnum.DELETED))
                .thenReturn(Optional.of(documentType("ATESTADO", DocumentDataClassEnum.SENSIVEL)));

        assertDenied(() -> guard.assertCanLink("leave_request", null, objectId, uploader));
    }

    @Test
    void changingAtestadoToCommonTypeRequiresSensitive() {
        authenticate("storage:write", "leave:write");
        when(documentTypeRepository.findByTypeCodeIgnoreCaseAndStatusNot("ATESTADO", StatusEnum.DELETED))
                .thenReturn(Optional.of(documentType("ATESTADO", DocumentDataClassEnum.SENSIVEL)));

        assertDenied(() -> guard.assertCanChangeDocumentType(leaveLink("ATESTADO"), "FORMULARIO"));
        assertDenied(() -> guard.assertCanChangeDocumentType(leaveLink(null), "ATESTADO"));
    }

    @Test
    void ownUnlinkedUploadRejectsLinkedOrForeignObjects() {
        authenticateAs(uploader, "storage:write");
        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of(leaveLink("FORMULARIO")));
        assertDenied(() -> guard.assertOwnUnlinkedUpload(objectId, uploader));

        when(linkRepository.findAllByStorageObjectIdAndStatusNot(objectId, StatusEnum.DELETED))
                .thenReturn(List.of());
        assertDenied(() -> guard.assertOwnUnlinkedUpload(objectId, UUID.randomUUID()));
        guard.assertOwnUnlinkedUpload(objectId, uploader);
    }

    private static void assertDenied(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call)
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getCode())
                .isEqualTo(StorageExceptions.ACCESS_DENIED_CODE);
    }

    private void authenticateAs(UUID userId, String... authorities) {
        List<SimpleGrantedAuthority> granted =
                java.util.Arrays.stream(authorities).map(SimpleGrantedAuthority::new).toList();
        SecurityContextHolder.getContext()
                .setAuthentication(new UsernamePasswordAuthenticationToken(userId, null, granted));
    }

    private void authenticate(String... authorities) {
        List<SimpleGrantedAuthority> granted =
                java.util.Arrays.stream(authorities).map(SimpleGrantedAuthority::new).toList();
        SecurityContextHolder.getContext()
                .setAuthentication(new UsernamePasswordAuthenticationToken("user", "n/a", granted));
    }

    private static StorageObjectLink leaveLink(String documentType) {
        return StorageObjectLink.builder()
                .entityType("leave_request")
                .entityId(UUID.randomUUID())
                .storageObjectId(UUID.fromString("11111111-1111-4111-8111-111111111111"))
                .linkRole("DOCUMENT")
                .documentType(documentType)
                .status(StatusEnum.ACTIVE)
                .build();
    }

    private static DocumentType documentType(String typeCode, DocumentDataClassEnum dataClass) {
        return DocumentType.builder()
                .typeCode(typeCode)
                .name(typeCode)
                .dataClass(dataClass)
                .status(StatusEnum.ACTIVE)
                .build();
    }
}
