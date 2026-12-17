package br.com.gesint.modules.storage.access;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import br.com.gesint.core.audit.CurrentAuditor;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.security.AuthorityWildcards;
import br.com.gesint.modules.cfg.settings.documenttype.entity.DocumentDataClassEnum;
import br.com.gesint.modules.cfg.settings.documenttype.entity.DocumentType;
import br.com.gesint.modules.cfg.settings.documenttype.repository.DocumentTypeRepository;
import br.com.gesint.modules.storage.access.StorageOwnerAccess.OwnerAuthorities;
import br.com.gesint.modules.storage.entity.StorageObjectLink;
import br.com.gesint.modules.storage.exception.StorageException;
import br.com.gesint.modules.storage.repository.StorageObjectLinkRepository;

/**
 * SEG-01 · D5: anexo herda a permissão da entidade dona e a classe do tipo de documento.
 */
@Component
public class StorageAttachmentAccessGuard {

    private final StorageObjectLinkRepository linkRepository;
    private final DocumentTypeRepository documentTypeRepository;

    public StorageAttachmentAccessGuard(
            StorageObjectLinkRepository linkRepository, DocumentTypeRepository documentTypeRepository) {
        this.linkRepository = linkRepository;
        this.documentTypeRepository = documentTypeRepository;
    }

    /** Lista anexos de uma entidade: exige {@code :read} do módulo dono. */
    public void assertCanList(String entityType) {
        OwnerAuthorities owner = StorageOwnerAccess.resolve(entityType)
                .orElseThrow(StorageException::accessDenied);
        requireAuthority(owner.read());
    }

    /** Anexo sensível ou financeiro liberado: o download precisa ir para a trilha de auditoria. */
    public record RestrictedAttachment(DocumentDataClassEnum dataClass, String ownerLabel) {}

    /**
     * Download / metadados de um objeto: exige {@code :read} e, conforme a classe do tipo,
     * {@code :sensitive}/clinical ou {@code :financial}.
     *
     * @return a classe restrita mais alta entre os vínculos, se houver
     */
    public Optional<RestrictedAttachment> assertCanDownload(UUID storageObjectId) {
        List<StorageObjectLink> links =
                linkRepository.findAllByStorageObjectIdAndStatusNot(storageObjectId, StatusEnum.DELETED);
        if (links.isEmpty()) {
            // Objeto órfão (upload sem vínculo): só storage:read do PreAuthorize.
            return Optional.empty();
        }
        RestrictedAttachment restricted = null;
        for (StorageObjectLink link : links) {
            RestrictedAttachment current = assertCanDownloadLink(link);
            if (current != null
                    && (restricted == null || current.dataClass() == DocumentDataClassEnum.SENSIVEL)) {
                restricted = current;
            }
        }
        return Optional.ofNullable(restricted);
    }

    /**
     * Excluir um arquivo: quem exclui precisa poder alterar cada cadastro a que ele esta anexado e ver a classe do
     * documento (nao se apaga o que nao se pode ver). Arquivo sem vinculo (upload solto, selfie de ponto): so quem
     * enviou.
     */
    public void assertCanDelete(UUID storageObjectId, UUID uploadedBy) {
        List<StorageObjectLink> links =
                linkRepository.findAllByStorageObjectIdAndStatusNot(storageObjectId, StatusEnum.DELETED);
        if (links.isEmpty()) {
            requireUploader(uploadedBy);
            return;
        }
        for (StorageObjectLink link : links) {
            OwnerAuthorities owner = ownerOf(link.getEntityType());
            requireAuthority(owner.write());
            requireClassAccess(owner, resolveDataClass(link.getDocumentType()));
        }
    }

    /**
     * Anexar um arquivo a um cadastro: precisa poder alterar o cadastro e ver a classe do tipo escolhido. O arquivo
     * precisa ser um upload da propria pessoa ainda sem vinculo, ou um que ela ja pode baixar.
     */
    public void assertCanLink(String entityType, String documentType, UUID storageObjectId, UUID uploadedBy) {
        OwnerAuthorities owner = ownerOf(entityType);
        requireAuthority(owner.write());
        requireClassAccess(owner, resolveDataClass(documentType));
        if (linkRepository.findAllByStorageObjectIdAndStatusNot(storageObjectId, StatusEnum.DELETED).isEmpty()) {
            requireUploader(uploadedBy);
        } else {
            assertCanDownload(storageObjectId);
        }
    }

    /**
     * Anexar a um pedido proprio (ex.: ajuste de ponto) quem o modulo ja autorizou: o arquivo precisa ser um upload da
     * propria pessoa ainda sem vinculo, para nao pendurar no pedido o anexo de outro cadastro.
     */
    public void assertOwnUnlinkedUpload(UUID storageObjectId, UUID uploadedBy) {
        if (!linkRepository.findAllByStorageObjectIdAndStatusNot(storageObjectId, StatusEnum.DELETED).isEmpty()) {
            throw StorageException.accessDenied();
        }
        requireUploader(uploadedBy);
    }

    /**
     * Trocar o tipo do documento muda a classe (comum, sensivel, financeiro) que decide quem baixa. Precisa poder
     * alterar o cadastro e ver as duas classes: sem isso, daria para rebaixar um atestado a comum e baixa-lo.
     */
    public void assertCanChangeDocumentType(StorageObjectLink link, String newDocumentType) {
        OwnerAuthorities owner = ownerOf(link.getEntityType());
        requireAuthority(owner.write());
        requireClassAccess(owner, resolveDataClass(link.getDocumentType()));
        requireClassAccess(owner, resolveDataClass(newDocumentType));
    }

    private RestrictedAttachment assertCanDownloadLink(StorageObjectLink link) {
        OwnerAuthorities owner = ownerOf(link.getEntityType());
        requireAuthority(owner.read());

        DocumentDataClassEnum dataClass = resolveDataClass(link.getDocumentType());
        requireClassAccess(owner, dataClass);
        return switch (dataClass) {
            case SENSIVEL, FINANCEIRO -> new RestrictedAttachment(dataClass, owner.label());
            case COMUM, PESSOAL -> null;
        };
    }

    private static OwnerAuthorities ownerOf(String entityType) {
        return StorageOwnerAccess.resolve(entityType).orElseThrow(StorageException::accessDenied);
    }

    /** Sensivel e financeiro exigem a permissao propria do dono; dono sem essa classe nao aceita o documento. */
    private static void requireClassAccess(OwnerAuthorities owner, DocumentDataClassEnum dataClass) {
        String authority = switch (dataClass) {
            case SENSIVEL -> owner.sensitive();
            case FINANCEIRO -> owner.financial();
            case COMUM, PESSOAL -> null;
        };
        if (dataClass == DocumentDataClassEnum.SENSIVEL || dataClass == DocumentDataClassEnum.FINANCEIRO) {
            if (authority == null || authority.isBlank()) {
                throw StorageException.accessDenied();
            }
            requireAuthority(authority);
        }
    }

    private static void requireUploader(UUID uploadedBy) {
        UUID current = CurrentAuditor.userId().orElse(null);
        if (uploadedBy == null || !uploadedBy.equals(current)) {
            throw StorageException.accessDenied();
        }
    }

    private DocumentDataClassEnum resolveDataClass(String documentTypeCode) {
        if (documentTypeCode == null || documentTypeCode.isBlank()) {
            return DocumentDataClassEnum.COMUM;
        }
        return documentTypeRepository
                .findByTypeCodeIgnoreCaseAndStatusNot(documentTypeCode.trim(), StatusEnum.DELETED)
                .map(DocumentType::getDataClass)
                .orElse(DocumentDataClassEnum.COMUM);
    }

    private static void requireAuthority(String authority) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !AuthorityWildcards.allows(authentication.getAuthorities(), authority)) {
            throw StorageException.accessDenied();
        }
    }
}
