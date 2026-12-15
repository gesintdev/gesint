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
}
