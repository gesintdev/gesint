package br.com.gesint.modules.root.security;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.modules.root.exception.AuthExceptions;

class LoginThrottleTest {

    /** Relogio que o teste adianta. */
    private static final class MovableClock extends Clock {
        private Instant now = Instant.parse("2026-12-16T12:00:00Z");

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    private MovableClock clock;
    private LoginThrottle throttle;

    @BeforeEach
    void setUp() {
        clock = new MovableClock();
        throttle = new LoginThrottle(clock);
    }

    private void fail(String scope, String login, int times) {
        for (int i = 0; i < times; i++) {
            throttle.assertAllowed(scope, login);
            throttle.recordFailure(scope, login);
        }
    }

    private static void assertBlocked(Runnable call) {
        assertThatThrownBy(call::run)
                .isInstanceOf(BusinessException.class)
                .extracting("code")
                .isEqualTo(AuthExceptions.TOO_MANY_REQUESTS_CODE);
    }

    @Test
    void blocksAccountAfterTooManyFailures() {
        fail("tenant_a", "maria", LoginThrottle.MAX_FAILURES_PER_ACCOUNT);

        assertBlocked(() -> throttle.assertAllowed("tenant_a", "maria"));
    }

    @Test
    void loginIsComparedWithoutCaseOrSpaces() {
        fail("tenant_a", "Maria", LoginThrottle.MAX_FAILURES_PER_ACCOUNT);

        assertBlocked(() -> throttle.assertAllowed("tenant_a", "  maria "));
    }

    @Test
    void sameLoginInAnotherCompanyIsAnotherAccount() {
        fail("tenant_a", "maria", LoginThrottle.MAX_FAILURES_PER_ACCOUNT);

        assertThatCode(() -> throttle.assertAllowed("tenant_b", "maria")).doesNotThrowAnyException();
    }

    @Test
    void successClearsTheAccountFailures() {
        fail("tenant_a", "maria", LoginThrottle.MAX_FAILURES_PER_ACCOUNT - 1);
        throttle.recordSuccess("tenant_a", "maria");
        fail("tenant_a", "maria", LoginThrottle.MAX_FAILURES_PER_ACCOUNT - 1);

        assertThatCode(() -> throttle.assertAllowed("tenant_a", "maria")).doesNotThrowAnyException();
    }

    @Test
    void accountIsReleasedWhenTheWindowPasses() {
        fail("tenant_a", "maria", LoginThrottle.MAX_FAILURES_PER_ACCOUNT);
        clock.advance(LoginThrottle.WINDOW.plusSeconds(1));

        assertThatCode(() -> throttle.assertAllowed("tenant_a", "maria")).doesNotThrowAnyException();
    }

    @Test
    void blocksAddressTryingManyAccounts() {
        // Fora de uma requisicao todas as tentativas vem do mesmo "endereco".
        for (int i = 0; i < LoginThrottle.MAX_FAILURES_PER_ADDRESS; i++) {
            fail("tenant_a", "conta" + i, 1);
        }

        assertBlocked(() -> throttle.assertAllowed("tenant_a", "outra"));
    }
}
