package br.com.gesint.modules.careers.candidateportal.service;

import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.security.JwtProperties;
import br.com.gesint.core.security.JwtService;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.modules.careers.candidateportal.auth.GoogleIdTokenVerifier;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalGoogleLoginRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalLoginRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalRefreshRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalRegisterRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalTokenResponseDto;
import br.com.gesint.modules.careers.candidateportal.entity.CandidateAccount;
import br.com.gesint.modules.careers.candidateportal.exception.CandidatePortalException;
import br.com.gesint.modules.careers.candidateportal.repository.CandidateAccountRepository;
import br.com.gesint.modules.rh.person.candidate.entity.Candidate;
import br.com.gesint.modules.rh.person.candidate.repository.CandidateRepository;
import br.com.gesint.modules.talent.account.dto.TalentHandoffIdentity;
import br.com.gesint.modules.talent.account.service.TalentHandoffService;
import io.jsonwebtoken.Claims;

@Service
public class CandidatePortalAuthService {

    private final CandidateAccountRepository accountRepository;
    private final CandidateRepository candidateRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final GoogleIdTokenVerifier googleIdTokenVerifier;
    private final JwtProperties jwtProperties;
    private final TalentHandoffService handoffService;

    public CandidatePortalAuthService(
            CandidateAccountRepository accountRepository,
            CandidateRepository candidateRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            GoogleIdTokenVerifier googleIdTokenVerifier,
            JwtProperties jwtProperties,
            TalentHandoffService handoffService) {
        this.accountRepository = accountRepository;
        this.candidateRepository = candidateRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.googleIdTokenVerifier = googleIdTokenVerifier;
        this.jwtProperties = jwtProperties;
        this.handoffService = handoffService;
    }

    /**
     * Conta nova por senha nao e mais criada: novas contas entram pela conta Gesint (login unico no site). O login
     * por senha continua so para quem ja tem conta.
     */
    public CandidatePortalTokenResponseDto register(CandidatePortalRegisterRequestDto request) {
        throw CandidatePortalException.registerClosed();
    }

    @Transactional
    public CandidatePortalTokenResponseDto login(CandidatePortalLoginRequestDto request) {
        String email = normalizeEmail(request.getEmail());
        CandidateAccount account = accountRepository
                .findByEmailIgnoreCaseAndStatusNot(email, StatusEnum.DELETED)
                .orElseThrow(CandidatePortalException::invalidCredentials);
        if (account.getPasswordHash() == null
                || request.getPassword() == null
                || !passwordEncoder.matches(request.getPassword(), account.getPasswordHash())) {
            throw CandidatePortalException.invalidCredentials();
        }
        account.setLastLoginAt(OffsetDateTime.now());
        accountRepository.save(account);
        return issueTokens(account);
    }

    @Transactional
    public CandidatePortalTokenResponseDto loginWithGoogle(CandidatePortalGoogleLoginRequestDto request) {
        return signInVerified(googleIdTokenVerifier.verify(request.getIdToken()));
    }

    /**
     * Login unico: o candidato entrou no site com a conta Gesint e voltou com um codigo de uso unico emitido para
     * esta empresa. Cria ou reaproveita a conta da empresa pela conta Google (ou pelo e-mail verificado).
     */
    @Transactional
    public CandidatePortalTokenResponseDto loginWithHandoff(String code) {
        TenantContext tenant = TenantContextHolder.getOptional().orElseThrow(CandidatePortalException::unauthorized);
        TalentHandoffIdentity identity = handoffService.consume(code, tenant);
        CandidatePortalTokenResponseDto tokens = signInVerified(new GoogleIdTokenVerifier.GoogleIdentity(
                identity.googleSub(), identity.email(), identity.fullName()));
        handoffService.link(identity, tenant);
        return tokens;
    }

    /**
     * Conta da empresa para uma identidade com e-mail ja verificado (Google ou conta Gesint por e-mail). Conta
     * Gesint criada por senha nao tem conta Google: a busca pelo Google so acontece com o id presente (consulta com
     * id nulo viraria "IS NULL" e pegaria a conta de outra pessoa).
     */
    private CandidatePortalTokenResponseDto signInVerified(GoogleIdTokenVerifier.GoogleIdentity identity) {
        String googleSub = identity.subject() == null || identity.subject().isBlank() ? null : identity.subject();
        CandidateAccount account = Optional.ofNullable(googleSub)
                .flatMap(sub -> accountRepository.findByGoogleSubAndStatusNot(sub, StatusEnum.DELETED))
                .or(() -> accountRepository.findByEmailIgnoreCaseAndStatusNot(identity.email(), StatusEnum.DELETED))
                .orElseGet(() -> createGoogleAccount(identity));

        if (account.getGoogleSub() == null && googleSub != null) {
            account.setGoogleSub(identity.subject());
        }
        if (!account.isEmailVerified()) {
            account.setEmailVerified(true);
        }
        account.setLastLoginAt(OffsetDateTime.now());
        accountRepository.save(account);
        return issueTokens(account);
    }

    @Transactional(readOnly = true)
    public CandidatePortalTokenResponseDto refresh(CandidatePortalRefreshRequestDto request) {
        if (!jwtService.isCandidateRefreshToken(request.getRefreshToken())) {
            throw CandidatePortalException.unauthorized();
        }
        Claims claims = jwtService.parseClaims(request.getRefreshToken());
        UUID accountId = UUID.fromString(claims.getSubject());
        CandidateAccount account = accountRepository
                .findByIdAndStatusNot(accountId, StatusEnum.DELETED)
                .orElseThrow(CandidatePortalException::unauthorized);
        return issueTokens(account);
    }

    private CandidateAccount createGoogleAccount(GoogleIdTokenVerifier.GoogleIdentity identity) {
        Candidate candidate = resolveOrCreateCandidate(identity.email(), identity.fullName(), null);
        CandidateAccount account = CandidateAccount.builder()
                .status(StatusEnum.ACTIVE)
                .candidateId(candidate.getId())
                .email(identity.email())
                .googleSub(identity.subject())
                .fullName(identity.fullName())
                .emailVerified(true)
                .lastLoginAt(OffsetDateTime.now())
                .build();
        return accountRepository.save(account);
    }

    private Candidate resolveOrCreateCandidate(String email, String fullName, String phone) {
        return candidateRepository
                .findFirstByEmailIgnoreCaseAndStatusNotOrderByCreatedAtAsc(email, StatusEnum.DELETED)
                .orElseGet(() -> candidateRepository.save(Candidate.builder()
                        .status(StatusEnum.ACTIVE)
                        .fullName(fullName)
                        .email(email)
                        .phone(phone)
                        .build()));
    }

    private CandidatePortalTokenResponseDto issueTokens(CandidateAccount account) {
        TenantContext tenant = TenantContextHolder.getOptional().orElse(null);
        UUID tenantId = tenant != null ? tenant.clientId() : null;
        String tenantSlug = tenant != null ? tenant.slug() : null;
        String tenantName = tenant != null ? tenant.name() : null;
        String access = jwtService.generateCandidateAccessToken(
                account.getId(), account.getEmail(), tenantId, tenantSlug);
        String refresh = jwtService.generateCandidateRefreshToken(account.getId(), tenantId, tenantSlug);
        return CandidatePortalTokenResponseDto.builder()
                .accessToken(access)
                .refreshToken(refresh)
                .tokenType("Bearer")
                .expiresInSeconds(jwtProperties.accessTokenMinutes() * 60L)
                .fullName(account.getFullName())
                .email(account.getEmail())
                .tenantSlug(tenantSlug)
                .tenantName(tenantName)
                .build();
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
}
