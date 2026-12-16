package br.com.gesint.modules.root.exception;

import org.springframework.http.HttpStatus;

import br.com.gesint.core.exception.BusinessException;

public final class AuthException {

    private AuthException() {}

    public static BusinessException invalidCredentials() {
        return new BusinessException(
                AuthExceptions.INVALID_CREDENTIALS_CODE,
                AuthExceptions.INVALID_CREDENTIALS_MSG,
                HttpStatus.UNAUTHORIZED);
    }

    public static BusinessException invalidRefresh() {
        return new BusinessException(
                AuthExceptions.INVALID_REFRESH_CODE, AuthExceptions.INVALID_REFRESH_MSG, HttpStatus.UNAUTHORIZED);
    }

    public static BusinessException revokedRefresh() {
        return new BusinessException(
                AuthExceptions.REVOKED_REFRESH_CODE, AuthExceptions.REVOKED_REFRESH_MSG, HttpStatus.UNAUTHORIZED);
    }

    public static BusinessException expiredRefresh() {
        return new BusinessException(
                AuthExceptions.EXPIRED_REFRESH_CODE, AuthExceptions.EXPIRED_REFRESH_MSG, HttpStatus.UNAUTHORIZED);
    }

    public static BusinessException userNotFound() {
        return new BusinessException(
                AuthExceptions.USER_NOT_FOUND_CODE, AuthExceptions.USER_NOT_FOUND_MSG, HttpStatus.NOT_FOUND);
    }

    public static BusinessException noActiveSystem() {
        return new BusinessException(
                AuthExceptions.NO_ACTIVE_SYSTEM_CODE,
                AuthExceptions.NO_ACTIVE_SYSTEM_MSG,
                HttpStatus.FORBIDDEN);
    }

    public static BusinessException invalidAccessToken() {
        return new BusinessException(
                AuthExceptions.INVALID_ACCESS_TOKEN_CODE,
                AuthExceptions.INVALID_ACCESS_TOKEN_MSG,
                HttpStatus.BAD_REQUEST);
    }

    public static BusinessException accessCodeAttempts() {
        return new BusinessException(
                AuthExceptions.ACCESS_CODE_ATTEMPTS_CODE,
                AuthExceptions.ACCESS_CODE_ATTEMPTS_MSG,
                HttpStatus.TOO_MANY_REQUESTS);
    }

    public static BusinessException tooManyRequests() {
        return new BusinessException(
                AuthExceptions.TOO_MANY_REQUESTS_CODE,
                AuthExceptions.TOO_MANY_REQUESTS_MSG,
                HttpStatus.TOO_MANY_REQUESTS);
    }

    public static BusinessException passwordMismatch() {
        return new BusinessException(
                AuthExceptions.PASSWORD_MISMATCH_CODE,
                AuthExceptions.PASSWORD_MISMATCH_MSG,
                HttpStatus.BAD_REQUEST);
    }

    public static BusinessException passwordTooShort() {
        return new BusinessException(
                AuthExceptions.PASSWORD_TOO_SHORT_CODE,
                AuthExceptions.PASSWORD_TOO_SHORT_MSG,
                HttpStatus.BAD_REQUEST);
    }

    public static BusinessException invalidCurrentPassword() {
        return new BusinessException(
                AuthExceptions.INVALID_CURRENT_PASSWORD_CODE,
                AuthExceptions.INVALID_CURRENT_PASSWORD_MSG,
                HttpStatus.BAD_REQUEST);
    }
}
