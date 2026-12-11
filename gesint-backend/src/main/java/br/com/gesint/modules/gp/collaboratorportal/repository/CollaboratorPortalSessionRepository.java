package br.com.gesint.modules.gp.collaboratorportal.repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalSession;

public interface CollaboratorPortalSessionRepository extends IBaseRepository<CollaboratorPortalSession> {

    Optional<CollaboratorPortalSession> findByIdAndAccountId(UUID id, UUID accountId);

    List<CollaboratorPortalSession> findAllByAccountIdAndRevokedAtIsNullAndExpiresAtAfterOrderByLastUsedAtDesc(
            UUID accountId, OffsetDateTime now);

    List<CollaboratorPortalSession> findAllByAccountIdAndRevokedAtIsNull(UUID accountId);

    long countByAccountIdAndRevokedAtIsNullAndExpiresAtAfter(UUID accountId, OffsetDateTime now);
}
