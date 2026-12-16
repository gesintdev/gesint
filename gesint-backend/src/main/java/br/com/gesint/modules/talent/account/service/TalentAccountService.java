package br.com.gesint.modules.talent.account.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.core.security.JwtService;
import br.com.gesint.core.tenant.AdminClientLookup;
import br.com.gesint.core.tenant.ClientPublicUrl;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantProvisioningStatus;
import br.com.gesint.modules.careers.candidateportal.auth.GoogleIdTokenVerifier;
import br.com.gesint.modules.careers.candidateportal.auth.GoogleIdTokenVerifier.GoogleIdentity;
import br.com.gesint.modules.careers.candidateportal.lib.CandidatePortalTimeline;
import br.com.gesint.modules.rh.person.candidate.entity.Candidate;
import br.com.gesint.modules.rh.person.candidate.repository.CandidateRepository;
import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancy;
import br.com.gesint.modules.rh.person.jobvacancy.repository.JobVacancyRepository;
import br.com.gesint.modules.rh.person.jobvacancyapplication.entity.JobVacancyApplication;
import br.com.gesint.modules.rh.person.jobvacancyapplication.repository.JobVacancyApplicationRepository;
import br.com.gesint.modules.talent.account.dto.TalentApplicationDto;
import br.com.gesint.modules.talent.account.dto.TalentGoogleLoginRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentIdentity;
import br.com.gesint.modules.talent.account.dto.TalentIdentityLink;
import br.com.gesint.modules.talent.account.dto.TalentMeDto;
import br.com.gesint.modules.talent.account.dto.TalentSessionDto;
import br.com.gesint.modules.talent.account.exception.TalentAccountException;
import br.com.gesint.modules.talent.account.repository.TalentAccountRepository;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardListing;
import br.com.gesint.modules.talent.jobboard.repository.JobBoardListingRepository;
import br.com.gesint.modules.talent.jobboard.service.TalentTenantScope;
import br.com.gesint.modules.talent.shared.SlidingWindowLimiter;
import io.jsonwebtoken.Claims;

/**
 * Conta unica do candidato no Portal de Vagas (ver docs/analise/plano-portal-de-vagas-2026-12-15.md).
 *
 * <ul>
 *   <li>Entra pelo Google ou por e-mail e senha (conta criada so depois de confirmar o codigo enviado ao e-mail).
 *       No Google, o site troca o codigo pelo ID token e o backend confere assinatura, audiencia,
 *       e-mail verificado e o nonce no proprio Google.</li>
 *   <li>A conta guarda so identidade e vinculos. Cada vinculo aponta para o candidato de uma empresa com o
 *       mesmo e-mail verificado: ninguem enxerga candidatura feita com outro e-mail.</li>
 *   <li>O andamento e lido na hora no schema da empresa, pela mesma timeline segura do portal da empresa.</li>
 * </ul>
 */
@Service
public class TalentAccountService {

    private static final Logger log = LoggerFactory.getLogger(TalentAccountService.class);
    static final Duration SESSION_TTL = Duration.ofDays(30);
    private static final int MAX_LOGINS = 20;
    private static final Duration LOGIN_WINDOW = Duration.ofMinutes(10);

    private final TalentAccountRepository repository;
    private final GoogleIdTokenVerifier googleVerifier;
    private final JwtService jwtService;
    private final AdminClientLookup adminClientLookup;
    private final CandidateRepository candidateRepository;
    private final JobVacancyApplicationRepository applicationRepository;
    private final JobVacancyRepository vacancyRepository;
    private final JobBoardListingRepository listingRepository;
    private final ClientPublicUrl clientPublicUrl;
    private final SlidingWindowLimiter loginLimiter;

    @Autowired
    public TalentAccountService(
            TalentAccountRepository repository,
            GoogleIdTokenVerifier googleVerifier,
            JwtService jwtService,
            AdminClientLookup adminClientLookup,
            CandidateRepository candidateRepository,
            JobVacancyApplicationRepository applicationRepository,
            JobVacancyRepository vacancyRepository,
            JobBoardListingRepository listingRepository,
            ClientPublicUrl clientPublicUrl) {
        this.repository = repository;
        this.googleVerifier = googleVerifier;
        this.jwtService = jwtService;
        this.adminClientLookup = adminClientLookup;
        this.candidateRepository = candidateRepository;
        this.applicationRepository = applicationRepository;
        this.vacancyRepository = vacancyRepository;
        this.listingRepository = listingRepository;
        this.clientPublicUrl = clientPublicUrl;
        this.loginLimiter = new SlidingWindowLimiter(MAX_LOGINS, LOGIN_WINDOW, Clock.systemUTC());
    }

    public TalentSessionDto loginWithGoogle(TalentGoogleLoginRequestDto request) {
        if (!loginLimiter.tryAcquire(SlidingWindowLimiter.currentAddress())) {
            throw TalentAccountException.tooManyLogins();
        }
        GoogleIdentity google;
        try {
            google = googleVerifier.verify(request.idToken(), request.nonce());
        } catch (BusinessException ex) {
            throw TalentAccountException.loginInvalid();
        }
        TalentIdentity identity = repository.upsertIdentity(google.subject(), google.email(), google.fullName());
        if (!identity.active()) {
            throw TalentAccountException.loginInvalid();
        }
        return openSession(identity);
    }

    /**
     * Abre a sessao de uma conta ja conferida (Google, senha ou codigo do e-mail) e traz as candidaturas feitas
     * antes com o mesmo e-mail, que e sempre verificado.
     */
    public TalentSessionDto openSession(TalentIdentity identity) {
        Instant expiresAt = Instant.now().plus(SESSION_TTL);
        UUID sessionId = repository.createSession(identity.id(), expiresAt);
        linkAllCompanies(identity);
        String token = jwtService.generateTalentSessionToken(identity.id(), sessionId, expiresAt);
        return new TalentSessionDto(
                token, OffsetDateTime.ofInstant(expiresAt, ZoneOffset.UTC), identity.fullName(), identity.email());
    }

    /** Encerra a sessao no servidor: o token deixa de valer mesmo que alguem o tenha copiado. */
    public void logout(String token) {
        jwtService.parseTalentSession(token).ifPresent(claims -> {
            UUID identityId = UUID.fromString(claims.getSubject());
            UUID sessionId = UUID.fromString(claims.get(JwtService.CLAIM_SESSION_ID, String.class));
            repository.revokeSession(sessionId, identityId);
        });
    }

    /** Identidade da sessao; recusa token de outro tipo, vencido, de sessao encerrada ou conta inativa. */
    public TalentIdentity requireIdentity(String token) {
        Claims claims = jwtService.parseTalentSession(token).orElseThrow(TalentAccountException::sessionInvalid);
        UUID identityId;
        UUID sessionId;
        try {
            identityId = UUID.fromString(claims.getSubject());
            sessionId = UUID.fromString(claims.get(JwtService.CLAIM_SESSION_ID, String.class));
        } catch (RuntimeException ex) {
            throw TalentAccountException.sessionInvalid();
        }
        if (!repository.isSessionActive(sessionId, identityId)) {
            throw TalentAccountException.sessionInvalid();
        }
        return repository
                .findIdentity(identityId)
                .filter(TalentIdentity::active)
                .orElseThrow(TalentAccountException::sessionInvalid);
    }

    public TalentMeDto me(String token) {
        TalentIdentity identity = requireIdentity(token);
        return new TalentMeDto(identity.fullName(), identity.email());
    }

    /** Candidaturas em todas as empresas vinculadas, mais recentes primeiro. */
    public List<TalentApplicationDto> applications(String token) {
        TalentIdentity identity = requireIdentity(token);
        Map<UUID, List<UUID>> candidatesByClient = new LinkedHashMap<>();
        for (TalentIdentityLink link : repository.findLinks(identity.id())) {
            candidatesByClient.computeIfAbsent(link.clientId(), key -> new ArrayList<>()).add(link.candidateId());
        }
        List<TalentApplicationDto> result = new ArrayList<>();
        candidatesByClient.forEach((clientId, candidateIds) -> eligibleTenant(clientId).ifPresent(tenant -> {
            try {
                result.addAll(TalentTenantScope.call(tenant, () -> applicationsIn(tenant, candidateIds)));
            } catch (RuntimeException ex) {
                // Uma empresa fora do ar nao derruba a lista das outras.
                log.warn("Minhas candidaturas: falha ao ler a empresa {}: {}", tenant.slug(), ex.getMessage());
            }
        }));
        result.sort(Comparator.comparing(
                TalentApplicationDto::appliedAt, Comparator.nullsLast(Comparator.reverseOrder())));
        return result;
    }

    /**
     * Vincula a identidade ao candidato de uma empresa com o mesmo e-mail. Chamado depois de uma candidatura
     * feita com a conta (o e-mail da candidatura e sempre o da conta).
     */
    public void linkCompany(TalentIdentity identity, TenantContext tenant) {
        List<UUID> candidateIds = TalentTenantScope.call(tenant, () -> candidateRepository
                .findByEmailIgnoreCaseAndStatusNot(identity.email(), StatusEnum.DELETED)
                .stream()
                .map(Candidate::getId)
                .toList());
        for (UUID candidateId : candidateIds) {
            repository.link(identity.id(), tenant.clientId(), tenant.slug(), candidateId);
        }
    }

    /**
     * No login, procura o e-mail verificado em todas as empresas prontas: traz as candidaturas feitas antes
     * da conta existir (inclusive pelas paginas de carreira de cada empresa).
     */
    private void linkAllCompanies(TalentIdentity identity) {
        for (TenantContext tenant : adminClientLookup.findAllReadyTenants()) {
            try {
                linkCompany(identity, tenant);
            } catch (RuntimeException ex) {
                log.warn("Conta do candidato: vinculo falhou na empresa {}: {}", tenant.slug(), ex.getMessage());
            }
        }
    }

    private List<TalentApplicationDto> applicationsIn(TenantContext tenant, List<UUID> candidateIds) {
        List<TalentApplicationDto> items = new ArrayList<>();
        for (UUID candidateId : candidateIds) {
            for (JobVacancyApplication application : applicationRepository
                    .findByCandidateIdAndStatusNotOrderByAppliedAtDesc(candidateId, StatusEnum.DELETED)) {
                JobVacancy vacancy = vacancyRepository.findById(application.getJobVacancyId()).orElse(null);
                Optional<JobBoardListing> listing =
                        listingRepository.findByClientAndVacancy(tenant.clientId(), application.getJobVacancyId());
                items.add(toDto(tenant, application, vacancy, listing.orElse(null)));
            }
        }
        return items;
    }

    private TalentApplicationDto toDto(
            TenantContext tenant, JobVacancyApplication application, JobVacancy vacancy, JobBoardListing listing) {
        boolean confidential = vacancy != null && Boolean.TRUE.equals(vacancy.getConfidential());
        String companyName = confidential ? null : listing != null && listing.companyName() != null
                ? listing.companyName()
                : tenant.name();
        return TalentApplicationDto.builder()
                .publicSlug(listing != null ? listing.publicSlug() : null)
                .jobTitle(vacancy != null ? vacancy.getJobTitle() : "Vaga")
                .companyName(companyName)
                .confidential(confidential)
                .location(location(vacancy, listing))
                .appliedAt(application.getAppliedAt())
                .stageKey(CandidatePortalTimeline.stageKey(application))
                .stageLabel(CandidatePortalTimeline.stageLabel(application))
                .resultLabel(CandidatePortalTimeline.resultLabel(application))
                .timeline(CandidatePortalTimeline.build(application))
                .offerPending(CandidatePortalTimeline.offerPending(application))
                .companyPortalUrl(confidential ? null : clientPublicUrl.appBase(tenant.slug()) + "/careers")
                .build();
    }

    private static String location(JobVacancy vacancy, JobBoardListing listing) {
        if (listing != null && listing.cityName() != null) {
            return listing.stateCode() != null ? listing.cityName() + ", " + listing.stateCode() : listing.cityName();
        }
        return vacancy != null ? vacancy.getLocation() : null;
    }

    /** Empresa pronta, sem bloqueio e ativa; as demais nao aparecem na conta do candidato. */
    private Optional<TenantContext> eligibleTenant(UUID clientId) {
        return adminClientLookup
                .findByClientId(clientId)
                .filter(tenant -> tenant.provisioningStatus() == TenantProvisioningStatus.READY)
                .filter(tenant -> !tenant.accessBlocked() && !tenant.inactive());
    }
}
