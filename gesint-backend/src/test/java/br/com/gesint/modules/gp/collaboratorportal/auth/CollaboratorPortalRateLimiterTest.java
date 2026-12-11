package br.com.gesint.modules.gp.collaboratorportal.auth;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

import br.com.gesint.modules.gp.collaboratorportal.exception.CollaboratorPortalException;
import br.com.gesint.modules.gp.collaboratorportal.exception.CollaboratorPortalExceptions;

class CollaboratorPortalRateLimiterTest {

    private static final String ADDRESS = "203.0.113.10";

    private final MutableClock clock = new MutableClock(Instant.parse("2026-12-11T08:00:00Z"));
    private final CollaboratorPortalRateLimiter limiter = new CollaboratorPortalRateLimiter(clock);

    @Test
    void blocksAddressAfterTooManyFailuresInTheWindow() {
        for (int i = 0; i < CollaboratorPortalRateLimiter.MAX_FAILURES; i++) {
            limiter.assertAllowed(ADDRESS);
            limiter.recordFailure(ADDRESS);
        }

        assertThatThrownBy(() -> limiter.assertAllowed(ADDRESS))
                .isInstanceOf(CollaboratorPortalException.class)
                .hasFieldOrPropertyWithValue("code", CollaboratorPortalExceptions.TOO_MANY_ATTEMPTS_CODE);
        assertThatCode(() -> limiter.assertAllowed("198.51.100.7")).doesNotThrowAnyException();
    }

    @Test
    void releasesAddressWhenTheWindowPasses() {
        for (int i = 0; i < CollaboratorPortalRateLimiter.MAX_FAILURES; i++) {
            limiter.recordFailure(ADDRESS);
        }

        clock.advance(CollaboratorPortalRateLimiter.WINDOW.plusSeconds(1));

        assertThatCode(() -> limiter.assertAllowed(ADDRESS)).doesNotThrowAnyException();
    }

    @Test
    void addressWithoutFailuresIsAlwaysAllowed() {
        assertThatCode(() -> limiter.assertAllowed(ADDRESS)).doesNotThrowAnyException();
    }

    private static final class MutableClock extends Clock {

        private Instant now;

        private MutableClock(Instant now) {
            this.now = now;
        }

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
}
