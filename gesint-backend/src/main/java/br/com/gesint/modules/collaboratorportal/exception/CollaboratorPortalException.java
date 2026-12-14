package br.com.gesint.modules.collaboratorportal.exception;

import org.springframework.http.HttpStatus;

import br.com.gesint.core.exception.BusinessException;

public final class CollaboratorPortalException extends BusinessException {

    private CollaboratorPortalException(String code, String message, HttpStatus status) {
        super(code, message, status);
    }

    public static CollaboratorPortalException invalidCredentials() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.INVALID_CREDENTIALS_CODE,
                CollaboratorPortalExceptions.INVALID_CREDENTIALS_MSG,
                HttpStatus.UNAUTHORIZED);
    }

    public static CollaboratorPortalException firstAccessInvalid() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.FIRST_ACCESS_INVALID_CODE,
                CollaboratorPortalExceptions.FIRST_ACCESS_INVALID_MSG,
                HttpStatus.UNAUTHORIZED);
    }

    public static CollaboratorPortalException registrationIncomplete() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.REGISTRATION_INCOMPLETE_CODE,
                CollaboratorPortalExceptions.REGISTRATION_INCOMPLETE_MSG,
                HttpStatus.CONFLICT);
    }

    public static CollaboratorPortalException alreadyActivated() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.ALREADY_ACTIVATED_CODE,
                CollaboratorPortalExceptions.ALREADY_ACTIVATED_MSG,
                HttpStatus.CONFLICT);
    }

    public static CollaboratorPortalException pinFormat() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.PIN_FORMAT_CODE,
                CollaboratorPortalExceptions.PIN_FORMAT_MSG,
                HttpStatus.BAD_REQUEST);
    }

    public static CollaboratorPortalException pinWeak() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.PIN_WEAK_CODE,
                CollaboratorPortalExceptions.PIN_WEAK_MSG,
                HttpStatus.BAD_REQUEST);
    }

    public static CollaboratorPortalException currentPinInvalid() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.CURRENT_PIN_INVALID_CODE,
                CollaboratorPortalExceptions.CURRENT_PIN_INVALID_MSG,
                HttpStatus.BAD_REQUEST);
    }

    public static CollaboratorPortalException tooManyAttempts() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.TOO_MANY_ATTEMPTS_CODE,
                CollaboratorPortalExceptions.TOO_MANY_ATTEMPTS_MSG,
                HttpStatus.TOO_MANY_REQUESTS);
    }

    public static CollaboratorPortalException unauthorized() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.UNAUTHORIZED_CODE,
                CollaboratorPortalExceptions.UNAUTHORIZED_MSG,
                HttpStatus.UNAUTHORIZED);
    }

    public static CollaboratorPortalException sessionNotFound() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.SESSION_NOT_FOUND_CODE,
                CollaboratorPortalExceptions.SESSION_NOT_FOUND_MSG,
                HttpStatus.NOT_FOUND);
    }

    public static CollaboratorPortalException companyNotFound() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.COMPANY_NOT_FOUND_CODE,
                CollaboratorPortalExceptions.COMPANY_NOT_FOUND_MSG,
                HttpStatus.NOT_FOUND);
    }

    public static CollaboratorPortalException documentNotFound() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.DOCUMENT_NOT_FOUND_CODE,
                CollaboratorPortalExceptions.DOCUMENT_NOT_FOUND_MSG,
                HttpStatus.NOT_FOUND);
    }

    public static CollaboratorPortalException periodTooLong() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.PERIOD_TOO_LONG_CODE,
                CollaboratorPortalExceptions.PERIOD_TOO_LONG_MSG,
                HttpStatus.BAD_REQUEST);
    }

    public static CollaboratorPortalException photoInvalid() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.PHOTO_INVALID_CODE,
                CollaboratorPortalExceptions.PHOTO_INVALID_MSG,
                HttpStatus.BAD_REQUEST);
    }

    public static CollaboratorPortalException photoRequired() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.PHOTO_REQUIRED_CODE,
                CollaboratorPortalExceptions.PHOTO_REQUIRED_MSG,
                HttpStatus.BAD_REQUEST);
    }

    public static CollaboratorPortalException locationRequired() {
        return new CollaboratorPortalException(
                CollaboratorPortalExceptions.LOCATION_REQUIRED_CODE,
                CollaboratorPortalExceptions.LOCATION_REQUIRED_MSG,
                HttpStatus.BAD_REQUEST);
    }
}
