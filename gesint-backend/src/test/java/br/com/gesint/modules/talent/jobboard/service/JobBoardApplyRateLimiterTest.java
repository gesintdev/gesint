package br.com.gesint.modules.talent.jobboard.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.assertThatNoException;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

import br.com.gesint.core.exception.BusinessException;

class JobBoardApplyRateLimiterTest {

    @Test
    void recusaDepoisDoLimiteEVoltaAPermitirAposAJanela() {
        Instant start = Instant.parse("2026-12-15T12:00:00Z");
        JobBoardApplyRateLimiter limiter = new JobBoardApplyRateLimiter(Clock.fixed(start, ZoneOffset.UTC));
        for (int i = 0; i < JobBoardApplyRateLimiter.MAX_APPLICATIONS; i++) {
            limiter.acquire("10.0.0.1");
        }
        assertThatThrownBy(() -> limiter.acquire("10.0.0.1")).isInstanceOf(BusinessException.class);
        assertThatNoException().isThrownBy(() -> limiter.acquire("10.0.0.2"));

        JobBoardApplyRateLimiter later = new JobBoardApplyRateLimiter(
                Clock.fixed(start.plus(JobBoardApplyRateLimiter.WINDOW).plusSeconds(1), ZoneOffset.UTC));
        assertThatNoException().isThrownBy(() -> later.acquire("10.0.0.1"));
    }
}
