package br.com.gesint.modules.gp.collaboratorportal.service;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.tenant.TenantCompanyCodeResolver;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalAccessResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalAccessStatusEnum;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalAccount;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalSessionRevokeReason;
import br.com.gesint.modules.gp.collaboratorportal.repository.CollaboratorPortalAccountRepository;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.exception.CollaboratorException;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;

/** Acesso ao Gesint Ponto visto pelo RH no cadastro do colaborador (ERP). */
@Service
public class CollaboratorPortalAccessService {

    private final CollaboratorRepository collaboratorRepository;
    private final CollaboratorPortalAccountRepository accountRepository;
    private final CollaboratorPortalSessionService sessionService;
    private final TenantCompanyCodeResolver companyCodeResolver;

    public CollaboratorPortalAccessService(
            CollaboratorRepository collaboratorRepository,
            CollaboratorPortalAccountRepository accountRepository,
            CollaboratorPortalSessionService sessionService,
            TenantCompanyCodeResolver companyCodeResolver) {
        this.collaboratorRepository = collaboratorRepository;
        this.accountRepository = accountRepository;
        this.sessionService = sessionService;
        this.companyCodeResolver = companyCodeResolver;
    }

    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('collaborator:read')")
    public CollaboratorPortalAccessResponseDto status(UUID collaboratorId) {
        Collaborator collaborator = requireCollaborator(collaboratorId);
        CollaboratorPortalAccount account = accountRepository
                .findByCollaboratorIdAndStatusNot(collaboratorId, StatusEnum.DELETED)
                .orElse(null);
        OffsetDateTime now = OffsetDateTime.now();
        return CollaboratorPortalAccessResponseDto.builder()
                .status(statusOf(account, now))
                .pinSetAt(account != null ? account.getPinSetAt() : null)
                .lastLoginAt(account != null ? account.getLastLoginAt() : null)
                .lockedUntil(account != null && account.isLockedAt(now) ? account.getLockedUntil() : null)
                .activeSessions(account != null ? sessionService.countActive(account.getId()) : 0)
                .companyCode(companyCodeResolver.resolveCurrent().orElse(null))
                .collaboratorCode(collaborator.getAccessCode())
                .build();
    }

    /**
     * Esqueceu o PIN: apaga o PIN, libera o bloqueio e derruba todos os aparelhos. O colaborador
     * volta ao primeiro acesso com o codigo do colaborador e a data de nascimento.
     */
    @Transactional
    @PreAuthorize("hasAuthority('collaborator:write')")
    public CollaboratorPortalAccessResponseDto reset(UUID collaboratorId) {
        requireCollaborator(collaboratorId);
        accountRepository
                .findByCollaboratorIdAndStatusNot(collaboratorId, StatusEnum.DELETED)
                .ifPresent(account -> {
                    account.setPinHash(null);
                    account.setPinSetAt(null);
                    account.setFailedAttempts(0);
                    account.setLockLevel(0);
                    account.setLockedUntil(null);
                    accountRepository.save(account);
                    sessionService.revokeAll(account.getId(), CollaboratorPortalSessionRevokeReason.HR_RESET, null);
                });
        return status(collaboratorId);
    }

    static CollaboratorPortalAccessStatusEnum statusOf(CollaboratorPortalAccount account, OffsetDateTime now) {
        if (account == null || !account.isActivated()) {
            return CollaboratorPortalAccessStatusEnum.NOT_ACTIVATED;
        }
        return account.isLockedAt(now)
                ? CollaboratorPortalAccessStatusEnum.LOCKED
                : CollaboratorPortalAccessStatusEnum.ACTIVE;
    }

    private Collaborator requireCollaborator(UUID collaboratorId) {
        return collaboratorRepository
                .findByIdAndStatusNot(collaboratorId, StatusEnum.DELETED)
                .orElseThrow(CollaboratorException::notFound);
    }
}
