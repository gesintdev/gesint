package br.com.gesint.modules.gp.collaboratorportal.service;

import java.time.Duration;
import java.time.OffsetDateTime;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.tenant.MultiTenantProperties;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.modules.gp.collaboratorportal.auth.CollaboratorPortalPrincipal;
import br.com.gesint.modules.gp.collaboratorportal.auth.CollaboratorPortalRateLimiter;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalChangePinRequestDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalCompanyResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalFirstAccessRequestDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalLoginRequestDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalMeResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalTokenResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalAccount;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalSessionRevokeReason;
import br.com.gesint.modules.gp.collaboratorportal.exception.CollaboratorPortalException;
import br.com.gesint.modules.gp.collaboratorportal.lib.CollaboratorPortalPinPolicy;
import br.com.gesint.modules.gp.collaboratorportal.repository.CollaboratorPortalAccountRepository;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;

/**
 * Acesso do colaborador ao Gesint Ponto. A empresa ja vem resolvida pelo codigo da empresa em
 * {@code X-Tenant-Slug}; aqui so se procura o colaborador dentro dela.
 *
 * As falhas sao gravadas mesmo quando a requisicao termina em erro ({@code noRollbackFor}), senao
 * o proprio erro desfaria o contador de tentativas e o bloqueio.
 */
@Service
public class CollaboratorPortalAuthService {

    static final int MAX_FAILED_ATTEMPTS = 5;
    private static final int CPF_LENGTH = 11;

    private final CollaboratorPortalAccountRepository accountRepository;
    private final CollaboratorRepository collaboratorRepository;
    private final CollaboratorPortalSessionService sessionService;
    private final CollaboratorPortalRateLimiter rateLimiter;
    private final PasswordEncoder passwordEncoder;
    private final MultiTenantProperties multiTenantProperties;
    /** Comparado quando nao ha conta, para o tempo de resposta nao revelar se o CPF existe. */
    private final String timingDecoyHash;

    public CollaboratorPortalAuthService(
            CollaboratorPortalAccountRepository accountRepository,
            CollaboratorRepository collaboratorRepository,
            CollaboratorPortalSessionService sessionService,
            CollaboratorPortalRateLimiter rateLimiter,
            PasswordEncoder passwordEncoder,
            MultiTenantProperties multiTenantProperties) {
        this.accountRepository = accountRepository;
        this.collaboratorRepository = collaboratorRepository;
        this.sessionService = sessionService;
        this.rateLimiter = rateLimiter;
        this.passwordEncoder = passwordEncoder;
        this.multiTenantProperties = multiTenantProperties;
        this.timingDecoyHash = passwordEncoder.encode("gesint-ponto-timing-decoy");
    }

    /** Empresa do codigo informado, para a tela confirmar o nome antes do login. */
    public CollaboratorPortalCompanyResponseDto company() {
        TenantContext tenant = requireCompany();
        return CollaboratorPortalCompanyResponseDto.builder()
                .companyName(tenant != null ? tenant.name() : null)
                .tenantSlug(tenant != null ? tenant.slug() : null)
                .build();
    }

    @Transactional(noRollbackFor = CollaboratorPortalException.class)
    public CollaboratorPortalTokenResponseDto firstAccess(CollaboratorPortalFirstAccessRequestDto request) {
        requireCompany();
        rateLimiter.assertAllowed();

        Collaborator collaborator = collaboratorRepository
                .findByAccessCodeAndStatusNot(digitsOnly(request.getCollaboratorCode()), StatusEnum.DELETED)
                .filter(found -> found.getStatus() == StatusEnum.ACTIVE)
                .orElse(null);
        if (collaborator == null) {
            rateLimiter.recordFailure();
            throw CollaboratorPortalException.firstAccessInvalid();
        }

        OffsetDateTime now = OffsetDateTime.now();
        CollaboratorPortalAccount account = accountRepository
                .findByCollaboratorIdAndStatusNot(collaborator.getId(), StatusEnum.DELETED)
                .orElseGet(() -> accountRepository.save(CollaboratorPortalAccount.builder()
                        .status(StatusEnum.ACTIVE)
                        .collaboratorId(collaborator.getId())
                        .build()));
        if (account.isLockedAt(now)) {
            rateLimiter.recordFailure();
            throw CollaboratorPortalException.firstAccessInvalid();
        }
        if (collaborator.getBirthDate() == null) {
            throw CollaboratorPortalException.registrationIncomplete();
        }
        if (!collaborator.getBirthDate().equals(request.getBirthDate())) {
            registerFailure(account, now);
            rateLimiter.recordFailure();
            throw CollaboratorPortalException.firstAccessInvalid();
        }
        if (account.isActivated()) {
            throw CollaboratorPortalException.alreadyActivated();
        }

        CollaboratorPortalPinPolicy.validate(request.getPin(), collaborator.getBirthDate());
        account.setPinHash(passwordEncoder.encode(request.getPin()));
        account.setPinSetAt(now);
        registerSuccess(account, now);
        return sessionService.open(account, collaborator, request.getDeviceLabel());
    }

    @Transactional(noRollbackFor = CollaboratorPortalException.class)
    public CollaboratorPortalTokenResponseDto login(CollaboratorPortalLoginRequestDto request) {
        requireCompany();
        rateLimiter.assertAllowed();

        String cpf = digitsOnly(request.getCpf());
        Collaborator collaborator = cpf.length() == CPF_LENGTH
                ? collaboratorRepository.findActiveByCpfDigits(cpf).orElse(null)
                : null;
        CollaboratorPortalAccount account = collaborator == null
                ? null
                : accountRepository
                        .findByCollaboratorIdAndStatusNot(collaborator.getId(), StatusEnum.DELETED)
                        .orElse(null);

        OffsetDateTime now = OffsetDateTime.now();
        if (account == null || !account.isActivated() || account.isLockedAt(now)) {
            passwordEncoder.matches(request.getPin(), timingDecoyHash);
            rateLimiter.recordFailure();
            throw CollaboratorPortalException.invalidCredentials();
        }
        if (!passwordEncoder.matches(request.getPin(), account.getPinHash())) {
            registerFailure(account, now);
            rateLimiter.recordFailure();
            throw CollaboratorPortalException.invalidCredentials();
        }

        registerSuccess(account, now);
        return sessionService.open(account, collaborator, request.getDeviceLabel());
    }

    @Transactional
    public void logout(CollaboratorPortalPrincipal principal) {
        sessionService.revoke(principal.accountId(), principal.sessionId(), CollaboratorPortalSessionRevokeReason.LOGOUT);
    }

    /** Troca o PIN pedindo o atual. As outras sessoes caem; a do aparelho em uso continua. */
    @Transactional(noRollbackFor = CollaboratorPortalException.class)
    public void changePin(CollaboratorPortalPrincipal principal, CollaboratorPortalChangePinRequestDto request) {
        CollaboratorPortalAccount account = requireAccount(principal);
        Collaborator collaborator = requireCollaborator(principal);
        OffsetDateTime now = OffsetDateTime.now();
        if (account.isLockedAt(now) || !passwordEncoder.matches(request.getCurrentPin(), account.getPinHash())) {
            registerFailure(account, now);
            throw CollaboratorPortalException.currentPinInvalid();
        }
        CollaboratorPortalPinPolicy.validate(request.getNewPin(), collaborator.getBirthDate());
        account.setPinHash(passwordEncoder.encode(request.getNewPin()));
        account.setPinSetAt(now);
        account.setFailedAttempts(0);
        accountRepository.save(account);
        sessionService.revokeAll(
                account.getId(), CollaboratorPortalSessionRevokeReason.PIN_CHANGED, principal.sessionId());
    }

    @Transactional(readOnly = true)
    public CollaboratorPortalMeResponseDto me(CollaboratorPortalPrincipal principal) {
        Collaborator collaborator = requireCollaborator(principal);
        return CollaboratorPortalMeResponseDto.builder()
                .collaboratorId(collaborator.getId())
                .name(collaborator.getFullName())
                .socialName(collaborator.getSocialName())
                .photoObjectId(collaborator.getPhotoObjectId())
                .companyName(TenantContextHolder.getOptional().map(TenantContext::name).orElse(null))
                .build();
    }

    /**
     * Cinco erros seguidos bloqueiam a conta por 15 min, depois 1 h, depois 24 h. Nunca para
     * sempre: quem sabe o CPF de alguem nao pode travar o acesso dele de vez.
     */
    void registerFailure(CollaboratorPortalAccount account, OffsetDateTime now) {
        int failures = account.getFailedAttempts() + 1;
        if (failures >= MAX_FAILED_ATTEMPTS) {
            int level = account.getLockLevel() + 1;
            account.setLockLevel(level);
            account.setLockedUntil(now.plus(lockDuration(level)));
            failures = 0;
        }
        account.setFailedAttempts(failures);
        accountRepository.save(account);
    }

    static Duration lockDuration(int level) {
        return switch (level) {
            case 1 -> Duration.ofMinutes(15);
            case 2 -> Duration.ofHours(1);
            default -> Duration.ofHours(24);
        };
    }

    private void registerSuccess(CollaboratorPortalAccount account, OffsetDateTime now) {
        account.setFailedAttempts(0);
        account.setLockLevel(0);
        account.setLockedUntil(null);
        account.setLastLoginAt(now);
        accountRepository.save(account);
    }

    private CollaboratorPortalAccount requireAccount(CollaboratorPortalPrincipal principal) {
        return accountRepository
                .findByIdAndStatusNot(principal.accountId(), StatusEnum.DELETED)
                .filter(CollaboratorPortalAccount::isActivated)
                .orElseThrow(CollaboratorPortalException::unauthorized);
    }

    private Collaborator requireCollaborator(CollaboratorPortalPrincipal principal) {
        return collaboratorRepository
                .findByIdAndStatusNot(principal.collaboratorId(), StatusEnum.DELETED)
                .filter(found -> found.getStatus() == StatusEnum.ACTIVE)
                .orElseThrow(CollaboratorPortalException::unauthorized);
    }

    /**
     * O apex e hosts sem cliente nao tem colaboradores: o codigo da empresa precisa ter resolvido.
     * Com multi-tenant desligado (instalacao de uma empresa so) nao ha tenant e o retorno e nulo.
     */
    private TenantContext requireCompany() {
        if (!multiTenantProperties.isEnabled()) {
            return null;
        }
        return TenantContextHolder.getOptional()
                .filter(tenant -> !tenant.isPlatformAccess())
                .orElseThrow(CollaboratorPortalException::companyNotFound);
    }

    private static String digitsOnly(String value) {
        return value == null ? "" : value.replaceAll("\\D", "");
    }
}
