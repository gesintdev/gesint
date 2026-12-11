package br.com.gesint.modules.gp.collaboratorportal.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.tenant.MultiTenantProperties;
import br.com.gesint.modules.gp.collaboratorportal.auth.CollaboratorPortalPrincipal;
import br.com.gesint.modules.gp.collaboratorportal.auth.CollaboratorPortalRateLimiter;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalChangePinRequestDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalFirstAccessRequestDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalLoginRequestDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalTokenResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalAccount;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalSessionRevokeReason;
import br.com.gesint.modules.gp.collaboratorportal.exception.CollaboratorPortalException;
import br.com.gesint.modules.gp.collaboratorportal.exception.CollaboratorPortalExceptions;
import br.com.gesint.modules.gp.collaboratorportal.repository.CollaboratorPortalAccountRepository;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CollaboratorPortalAuthServiceTest {

    private static final String ACCESS_CODE = "123456782";
    private static final String CPF = "52998224725";
    private static final LocalDate BIRTH_DATE = LocalDate.of(1958, 3, 7);
    private static final String PIN = "482913";

    @Mock
    private CollaboratorPortalAccountRepository accountRepository;

    @Mock
    private CollaboratorRepository collaboratorRepository;

    @Mock
    private CollaboratorPortalSessionService sessionService;

    @Mock
    private CollaboratorPortalRateLimiter rateLimiter;

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder(4);
    private final CollaboratorPortalTokenResponseDto tokens =
            CollaboratorPortalTokenResponseDto.builder().accessToken("access").build();

    private CollaboratorPortalAuthService service;
    private Collaborator collaborator;

    @BeforeEach
    void setUp() {
        service = new CollaboratorPortalAuthService(
                accountRepository,
                collaboratorRepository,
                sessionService,
                rateLimiter,
                passwordEncoder,
                new MultiTenantProperties());
        collaborator = Collaborator.builder()
                .id(UUID.randomUUID())
                .status(StatusEnum.ACTIVE)
                .fullName("José da Silva")
                .cpf("529.982.247-25")
                .birthDate(BIRTH_DATE)
                .accessCode(ACCESS_CODE)
                .build();
        when(accountRepository.save(any(CollaboratorPortalAccount.class))).thenAnswer(call -> call.getArgument(0));
        when(sessionService.open(any(), any(), any())).thenReturn(tokens);
        when(collaboratorRepository.findByAccessCodeAndStatusNot(ACCESS_CODE, StatusEnum.DELETED))
                .thenReturn(Optional.of(collaborator));
        when(collaboratorRepository.findActiveByCpfDigits(CPF)).thenReturn(Optional.of(collaborator));
    }

    @Test
    void firstAccessDefinesPinAndOpensSession() {
        CollaboratorPortalAccount account = accountWithoutPin();

        CollaboratorPortalTokenResponseDto result = service.firstAccess(firstAccess("1234-5678-2", BIRTH_DATE, PIN));

        assertThat(result).isSameAs(tokens);
        assertThat(account.isActivated()).isTrue();
        assertThat(passwordEncoder.matches(PIN, account.getPinHash())).isTrue();
        assertThat(account.getPinSetAt()).isNotNull();
        verify(sessionService).open(account, collaborator, "Chrome no Android");
    }

    @Test
    void firstAccessWithWrongBirthDateCountsAFailure() {
        CollaboratorPortalAccount account = accountWithoutPin();

        assertError(
                () -> service.firstAccess(firstAccess(ACCESS_CODE, BIRTH_DATE.plusDays(1), PIN)),
                CollaboratorPortalExceptions.FIRST_ACCESS_INVALID_CODE);

        assertThat(account.getFailedAttempts()).isEqualTo(1);
        assertThat(account.isActivated()).isFalse();
        verify(rateLimiter).recordFailure();
    }

    @Test
    void firstAccessWithUnknownCodeIsGeneric() {
        assertError(
                () -> service.firstAccess(firstAccess("999999999", BIRTH_DATE, PIN)),
                CollaboratorPortalExceptions.FIRST_ACCESS_INVALID_CODE);
        verify(rateLimiter).recordFailure();
    }

    @Test
    void firstAccessIsRefusedWhenPinAlreadyExists() {
        accountWithPin(PIN);

        assertError(
                () -> service.firstAccess(firstAccess(ACCESS_CODE, BIRTH_DATE, "905172")),
                CollaboratorPortalExceptions.ALREADY_ACTIVATED_CODE);
    }

    @Test
    void firstAccessWithoutBirthDateAsksForHr() {
        collaborator.setBirthDate(null);
        accountWithoutPin();

        assertError(
                () -> service.firstAccess(firstAccess(ACCESS_CODE, BIRTH_DATE, PIN)),
                CollaboratorPortalExceptions.REGISTRATION_INCOMPLETE_CODE);
    }

    @Test
    void firstAccessRejectsWeakPin() {
        CollaboratorPortalAccount account = accountWithoutPin();

        assertError(
                () -> service.firstAccess(firstAccess(ACCESS_CODE, BIRTH_DATE, "123456")),
                CollaboratorPortalExceptions.PIN_WEAK_CODE);
        assertThat(account.isActivated()).isFalse();
    }

    @Test
    void loginWithCpfAndPinOpensSession() {
        CollaboratorPortalAccount account = accountWithPin(PIN);
        account.setFailedAttempts(3);

        CollaboratorPortalTokenResponseDto result = service.login(login("529.982.247-25", PIN));

        assertThat(result).isSameAs(tokens);
        assertThat(account.getFailedAttempts()).isZero();
        assertThat(account.getLastLoginAt()).isNotNull();
    }

    @Test
    void loginWithUnknownCpfUsesTheSameGenericError() {
        assertError(() -> service.login(login("11144477735", PIN)), CollaboratorPortalExceptions.INVALID_CREDENTIALS_CODE);
        verify(rateLimiter).recordFailure();
        verify(sessionService, never()).open(any(), any(), any());
    }

    @Test
    void loginBeforeFirstAccessUsesTheSameGenericError() {
        accountWithoutPin();

        assertError(() -> service.login(login(CPF, PIN)), CollaboratorPortalExceptions.INVALID_CREDENTIALS_CODE);
    }

    @Test
    void fiveWrongPinsLockTheAccountProgressively() {
        CollaboratorPortalAccount account = accountWithPin(PIN);

        for (int i = 0; i < CollaboratorPortalAuthService.MAX_FAILED_ATTEMPTS; i++) {
            assertError(() -> service.login(login(CPF, "905172")), CollaboratorPortalExceptions.INVALID_CREDENTIALS_CODE);
        }

        assertThat(account.getLockLevel()).isEqualTo(1);
        assertThat(account.getFailedAttempts()).isZero();
        assertThat(account.getLockedUntil()).isAfter(OffsetDateTime.now().plusMinutes(14));
        assertThat(account.getLockedUntil()).isBefore(OffsetDateTime.now().plusMinutes(16));
    }

    @Test
    void lockedAccountRefusesEvenTheRightPin() {
        CollaboratorPortalAccount account = accountWithPin(PIN);
        account.setLockLevel(1);
        account.setLockedUntil(OffsetDateTime.now().plusMinutes(10));

        assertError(() -> service.login(login(CPF, PIN)), CollaboratorPortalExceptions.INVALID_CREDENTIALS_CODE);
        verify(sessionService, never()).open(any(), any(), any());
    }

    @Test
    void lockDurationGrowsAndStopsAtOneDay() {
        assertThat(CollaboratorPortalAuthService.lockDuration(1)).isEqualTo(Duration.ofMinutes(15));
        assertThat(CollaboratorPortalAuthService.lockDuration(2)).isEqualTo(Duration.ofHours(1));
        assertThat(CollaboratorPortalAuthService.lockDuration(3)).isEqualTo(Duration.ofHours(24));
        assertThat(CollaboratorPortalAuthService.lockDuration(7)).isEqualTo(Duration.ofHours(24));
    }

    @Test
    void changePinKeepsCurrentSessionAndRevokesTheOthers() {
        CollaboratorPortalAccount account = accountWithPin(PIN);
        CollaboratorPortalPrincipal principal =
                new CollaboratorPortalPrincipal(account.getId(), collaborator.getId(), UUID.randomUUID());
        when(accountRepository.findByIdAndStatusNot(account.getId(), StatusEnum.DELETED))
                .thenReturn(Optional.of(account));
        when(collaboratorRepository.findByIdAndStatusNot(collaborator.getId(), StatusEnum.DELETED))
                .thenReturn(Optional.of(collaborator));

        service.changePin(principal, changePin(PIN, "905172"));

        assertThat(passwordEncoder.matches("905172", account.getPinHash())).isTrue();
        verify(sessionService).revokeAll(
                eq(account.getId()), eq(CollaboratorPortalSessionRevokeReason.PIN_CHANGED), eq(principal.sessionId()));
    }

    @Test
    void changePinWithWrongCurrentPinCountsAFailure() {
        CollaboratorPortalAccount account = accountWithPin(PIN);
        CollaboratorPortalPrincipal principal =
                new CollaboratorPortalPrincipal(account.getId(), collaborator.getId(), UUID.randomUUID());
        when(accountRepository.findByIdAndStatusNot(account.getId(), StatusEnum.DELETED))
                .thenReturn(Optional.of(account));
        when(collaboratorRepository.findByIdAndStatusNot(collaborator.getId(), StatusEnum.DELETED))
                .thenReturn(Optional.of(collaborator));

        assertError(
                () -> service.changePin(principal, changePin("000001", "905172")),
                CollaboratorPortalExceptions.CURRENT_PIN_INVALID_CODE);
        assertThat(account.getFailedAttempts()).isEqualTo(1);
        assertThat(passwordEncoder.matches(PIN, account.getPinHash())).isTrue();
    }

    private CollaboratorPortalAccount accountWithoutPin() {
        CollaboratorPortalAccount account = CollaboratorPortalAccount.builder()
                .id(UUID.randomUUID())
                .status(StatusEnum.ACTIVE)
                .collaboratorId(collaborator.getId())
                .build();
        when(accountRepository.findByCollaboratorIdAndStatusNot(collaborator.getId(), StatusEnum.DELETED))
                .thenReturn(Optional.of(account));
        return account;
    }

    private CollaboratorPortalAccount accountWithPin(String pin) {
        CollaboratorPortalAccount account = accountWithoutPin();
        account.setPinHash(passwordEncoder.encode(pin));
        account.setPinSetAt(OffsetDateTime.now().minusDays(1));
        return account;
    }

    private static void assertError(Runnable action, String code) {
        assertThatThrownBy(action::run)
                .isInstanceOf(CollaboratorPortalException.class)
                .hasFieldOrPropertyWithValue("code", code);
    }

    private static CollaboratorPortalFirstAccessRequestDto firstAccess(String code, LocalDate birthDate, String pin) {
        CollaboratorPortalFirstAccessRequestDto request = new CollaboratorPortalFirstAccessRequestDto();
        request.setCollaboratorCode(code);
        request.setBirthDate(birthDate);
        request.setPin(pin);
        request.setDeviceLabel("Chrome no Android");
        return request;
    }

    private static CollaboratorPortalLoginRequestDto login(String cpf, String pin) {
        CollaboratorPortalLoginRequestDto request = new CollaboratorPortalLoginRequestDto();
        request.setCpf(cpf);
        request.setPin(pin);
        return request;
    }

    private static CollaboratorPortalChangePinRequestDto changePin(String currentPin, String newPin) {
        CollaboratorPortalChangePinRequestDto request = new CollaboratorPortalChangePinRequestDto();
        request.setCurrentPin(currentPin);
        request.setNewPin(newPin);
        return request;
    }
}
