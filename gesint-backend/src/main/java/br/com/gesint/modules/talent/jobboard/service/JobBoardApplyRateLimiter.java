package br.com.gesint.modules.talent.jobboard.service;

import java.time.Clock;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import br.com.gesint.modules.talent.jobboard.exception.JobBoardException;
import br.com.gesint.modules.talent.shared.SlidingWindowLimiter;

/** Limite de candidaturas por IP no Portal de Vagas (segura robo enviando curriculo em massa). */
@Component
public class JobBoardApplyRateLimiter {

    static final int MAX_APPLICATIONS = 10;
    static final Duration WINDOW = Duration.ofHours(1);

    private final SlidingWindowLimiter limiter;

    @Autowired
    public JobBoardApplyRateLimiter() {
        this(Clock.systemUTC());
    }

    JobBoardApplyRateLimiter(Clock clock) {
        this.limiter = new SlidingWindowLimiter(MAX_APPLICATIONS, WINDOW, clock);
    }

    /** Conta a tentativa e recusa quando o IP passou do limite na janela. */
    public void acquire() {
        acquire(SlidingWindowLimiter.currentAddress());
    }

    void acquire(String address) {
        if (!limiter.tryAcquire(address)) {
            throw JobBoardException.tooManyApplications();
        }
    }
}
