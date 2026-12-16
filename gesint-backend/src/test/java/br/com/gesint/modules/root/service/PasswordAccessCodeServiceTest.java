package br.com.gesint.modules.root.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.core.mail.AccountAccessMailer;
import br.com.gesint.modules.root.entity.AppUser;
import br.com.gesint.modules.root.exception.AuthExceptions;
import br.com.gesint.modules.root.repository.AppUserRepository;
import br.com.gesint.modules.root.security.AccessCodeAttemptCounter;
import br.com.gesint.modules.root.security.AccessTokenSupport;

class PasswordAccessCodeServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-16T15:00:00Z");
    private static final String EMAIL = "maria@empresa.test";

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private AppUserRepository repository;
    private AccessCodeAttemptCounter counter;
    private AccountAccessMailer mailer;
    private PasswordAccessCodeService service;

    @BeforeEach
    void setUp() {
        repository = mock(AppUserRepository.class);
        counter = mock(AccessCodeAttemptCounter.class);
        mailer = mock(AccountAccessMailer.class);
        service = new PasswordAccessCodeService(
                repository, encoder, counter, mailer, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @Test
    void codigoTemSempreSeisNumeros() {
        for (int i = 0; i < 200; i++) {
            assertThat(AccessTokenSupport.generateCode()).matches("\\d{6}");
        }
        assertThat(AccessTokenSupport.normalizeCode(" 123-456 ")).isEqualTo("123456");
        assertThat(AccessTokenSupport.normalizeCode("12345")).isNull();
        assertThat(AccessTokenSupport.normalizeCode("12345678")).isNull();
    }

    @Test
    void codigoCertoComEmailCertoLiberaOUsuario() {
        AppUser user = userWithCode("482913", Duration.ofMinutes(15));
        when(counter.register(user.getId())).thenReturn(1);

        assertThat(service.verify(" Maria@Empresa.test ", "482913")).isSameAs(user);
        verify(repository).findActiveByEmail(EMAIL, StatusEnum.DELETED);
    }

    @Test
    void codigoErradoContaTentativaEFalha() {
        AppUser user = userWithCode("482913", Duration.ofMinutes(15));
        when(counter.register(user.getId())).thenReturn(1);

        assertError(() -> service.verify(EMAIL, "482914"), AuthExceptions.INVALID_ACCESS_TOKEN_CODE);
        verify(counter).register(user.getId());
    }

    @Test
    void passouDoLimiteNemOCodigoCertoEntra() {
        AppUser user = userWithCode("482913", Duration.ofMinutes(15));
        when(counter.register(user.getId())).thenReturn(AccessTokenSupport.MAX_ATTEMPTS + 1);

        assertError(() -> service.verify(EMAIL, "482913"), AuthExceptions.ACCESS_CODE_ATTEMPTS_CODE);
    }

    @Test
    void codigoVencidoNaoConfereNemGastaTentativa() {
        AppUser user = userWithCode("482913", Duration.ofMinutes(15));
        user.setAccessTokenExpiresAt(OffsetDateTime.ofInstant(NOW, ZoneOffset.UTC).minusSeconds(1));

        assertError(() -> service.verify(EMAIL, "482913"), AuthExceptions.INVALID_ACCESS_TOKEN_CODE);
        verify(counter, never()).register(any());
    }

    @Test
    void codigoSemValidadeEOTokenAntigoNaoValem() {
        AppUser user = userWithCode("482913", Duration.ofMinutes(15));
        user.setAccessTokenExpiresAt(null);

        assertError(() -> service.verify(EMAIL, "482913"), AuthExceptions.INVALID_ACCESS_TOKEN_CODE);
    }

    @Test
    void emailSemContaDaOMesmoErroDoCodigoErrado() {
        when(repository.findActiveByEmail(anyString(), eq(StatusEnum.DELETED))).thenReturn(Optional.empty());

        assertError(() -> service.verify("ninguem@empresa.test", "482913"), AuthExceptions.INVALID_ACCESS_TOKEN_CODE);
        verify(counter, never()).register(any());
    }

    @Test
    void esqueciASenhaMandaCodigoENaoApagaASenhaAtual() {
        AppUser user = AppUser.builder().email(EMAIL).username("maria").passwordHash("hash-da-senha").build();
        user.setId(UUID.randomUUID());
        when(repository.findActiveByEmail(EMAIL, StatusEnum.DELETED)).thenReturn(Optional.of(user));

        service.requestReset(EMAIL);

        ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
        verify(mailer).sendPasswordReset(eq(EMAIL), code.capture(), eq(AccessTokenSupport.RESET_TTL));
        assertThat(user.getPasswordHash()).isEqualTo("hash-da-senha");
        assertThat(encoder.matches(code.getValue(), user.getAccessTokenHash())).isTrue();
        assertThat(user.getAccessTokenExpiresAt())
                .isEqualTo(OffsetDateTime.ofInstant(NOW, ZoneOffset.UTC).plus(AccessTokenSupport.RESET_TTL));
        assertThat(user.getAccessTokenAttempts()).isZero();
        verify(repository).save(user);
    }

    @Test
    void reenvioAntesDeUmMinutoNaoGeraOutroCodigo() {
        AppUser user = userWithCode("482913", Duration.ofMinutes(15));
        user.setAccessTokenSentAt(OffsetDateTime.ofInstant(NOW, ZoneOffset.UTC).minusSeconds(30));
        String hashBefore = user.getAccessTokenHash();

        service.requestReset(EMAIL);

        verify(mailer, never()).sendPasswordReset(anyString(), anyString(), any());
        assertThat(user.getAccessTokenHash()).isEqualTo(hashBefore);
    }

    @Test
    void esqueciASenhaComEmailSemContaNaoEnviaNada() {
        when(repository.findActiveByEmail(anyString(), eq(StatusEnum.DELETED))).thenReturn(Optional.empty());

        service.requestReset("ninguem@empresa.test");

        verify(mailer, never()).sendPasswordReset(anyString(), anyString(), any());
    }

    private AppUser userWithCode(String code, Duration ttl) {
        AppUser user = AppUser.builder().email(EMAIL).username("maria").build();
        user.setId(UUID.randomUUID());
        user.issueAccessCode(encoder.encode(code), OffsetDateTime.ofInstant(NOW, ZoneOffset.UTC), ttl);
        user.setAccessTokenSentAt(OffsetDateTime.ofInstant(NOW, ZoneOffset.UTC).minusMinutes(5));
        when(repository.findActiveByEmail(EMAIL, StatusEnum.DELETED)).thenReturn(Optional.of(user));
        return user;
    }

    private static void assertError(Runnable call, String code) {
        assertThatThrownBy(call::run)
                .isInstanceOf(BusinessException.class)
                .satisfies(error -> assertThat(((BusinessException) error).getCode()).isEqualTo(code));
    }
}
