package br.com.gesint.modules.talent.account.exception;

import org.springframework.http.HttpStatus;

import br.com.gesint.core.exception.BusinessException;

public final class TalentAccountException {
    private TalentAccountException() {}

    public static BusinessException sessionInvalid() {
        return new BusinessException(
                TalentAccountExceptions.SESSION_INVALID_CODE,
                TalentAccountExceptions.SESSION_INVALID_MSG,
                HttpStatus.UNAUTHORIZED);
    }

    public static BusinessException loginInvalid() {
        return new BusinessException(
                TalentAccountExceptions.LOGIN_INVALID_CODE,
                TalentAccountExceptions.LOGIN_INVALID_MSG,
                HttpStatus.UNAUTHORIZED);
    }

    public static BusinessException tooManyLogins() {
        return new BusinessException(
                TalentAccountExceptions.TOO_MANY_LOGINS_CODE,
                TalentAccountExceptions.TOO_MANY_LOGINS_MSG,
                HttpStatus.TOO_MANY_REQUESTS);
    }

    public static BusinessException nameRequired() {
        return new BusinessException(
                TalentAccountExceptions.NAME_REQUIRED_CODE, TalentAccountExceptions.NAME_REQUIRED_MSG, HttpStatus.BAD_REQUEST);
    }

    public static BusinessException emailInvalid() {
        return new BusinessException(
                TalentAccountExceptions.EMAIL_INVALID_CODE, TalentAccountExceptions.EMAIL_INVALID_MSG, HttpStatus.BAD_REQUEST);
    }

    public static BusinessException passwordWeak() {
        return new BusinessException(
                TalentAccountExceptions.PASSWORD_WEAK_CODE, TalentAccountExceptions.PASSWORD_WEAK_MSG, HttpStatus.BAD_REQUEST);
    }

    public static BusinessException codeInvalid() {
        return new BusinessException(
                TalentAccountExceptions.CODE_INVALID_CODE, TalentAccountExceptions.CODE_INVALID_MSG, HttpStatus.BAD_REQUEST);
    }

    public static BusinessException codeExpired() {
        return new BusinessException(
                TalentAccountExceptions.CODE_EXPIRED_CODE, TalentAccountExceptions.CODE_EXPIRED_MSG, HttpStatus.GONE);
    }

    public static BusinessException codeAttempts() {
        return new BusinessException(
                TalentAccountExceptions.CODE_ATTEMPTS_CODE, TalentAccountExceptions.CODE_ATTEMPTS_MSG, HttpStatus.TOO_MANY_REQUESTS);
    }

    public static BusinessException resendWait() {
        return new BusinessException(
                TalentAccountExceptions.RESEND_WAIT_CODE, TalentAccountExceptions.RESEND_WAIT_MSG, HttpStatus.TOO_MANY_REQUESTS);
    }

    public static BusinessException tooManyCodes() {
        return new BusinessException(
                TalentAccountExceptions.TOO_MANY_CODES_CODE, TalentAccountExceptions.TOO_MANY_CODES_MSG, HttpStatus.TOO_MANY_REQUESTS);
    }

    public static BusinessException passwordLoginInvalid() {
        return new BusinessException(
                TalentAccountExceptions.PASSWORD_LOGIN_INVALID_CODE, TalentAccountExceptions.PASSWORD_LOGIN_INVALID_MSG, HttpStatus.UNAUTHORIZED);
    }

    public static BusinessException handoffTargetInvalid() {
        return new BusinessException(
                TalentAccountExceptions.HANDOFF_TARGET_INVALID_CODE,
                TalentAccountExceptions.HANDOFF_TARGET_INVALID_MSG,
                HttpStatus.NOT_FOUND);
    }

    public static BusinessException handoffInvalid() {
        return new BusinessException(
                TalentAccountExceptions.HANDOFF_INVALID_CODE,
                TalentAccountExceptions.HANDOFF_INVALID_MSG,
                HttpStatus.UNAUTHORIZED);
    }

    public static BusinessException emailTaken() {
        return new BusinessException(
                TalentAccountExceptions.EMAIL_TAKEN_CODE, TalentAccountExceptions.EMAIL_TAKEN_MSG, HttpStatus.CONFLICT);
    }
}
