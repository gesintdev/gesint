package br.com.gesint.modules.gp.collaboratorportal.repository;

import java.util.Optional;
import java.util.UUID;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalAccount;

public interface CollaboratorPortalAccountRepository extends IBaseRepository<CollaboratorPortalAccount> {

    Optional<CollaboratorPortalAccount> findByCollaboratorIdAndStatusNot(UUID collaboratorId, StatusEnum status);
}
