package br.com.gesint.modules.storage.exception;

import org.springframework.http.HttpStatus;

import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.modules.storage.service.StorageFileTypes;

public final class StorageException {

    private StorageException() {}

    public static BusinessException notFound() {
        return new BusinessException(
                StorageExceptions.NOT_FOUND_CODE, StorageExceptions.NOT_FOUND_MSG, HttpStatus.NOT_FOUND);
    }

    public static BusinessException uploadFailed() {
        return new BusinessException(
                StorageExceptions.UPLOAD_FAILED_CODE,
                StorageExceptions.UPLOAD_FAILED_MSG,
                HttpStatus.INTERNAL_SERVER_ERROR);
    }

    public static BusinessException fileTooLarge(long maxBytes) {
        long maxMb = Math.max(1, maxBytes / (1024 * 1024));
        return new BusinessException(
                StorageExceptions.FILE_TOO_LARGE_CODE,
                "Arquivo excede o tamanho máximo permitido (" + maxMb + " MB)",
                HttpStatus.PAYLOAD_TOO_LARGE);
    }

    public static BusinessException fileTypeNotAllowed() {
        return new BusinessException(
                StorageExceptions.FILE_TYPE_NOT_ALLOWED_CODE,
                "Tipo de arquivo não permitido. Envie " + StorageFileTypes.ACCEPTED_LABEL + ".",
                HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    }

    public static BusinessException fileMissing() {
        return new BusinessException(
                StorageExceptions.FILE_MISSING_CODE, StorageExceptions.FILE_MISSING_MSG, HttpStatus.NOT_FOUND);
    }

    public static BusinessException linkNotFound() {
        return new BusinessException(
                StorageExceptions.LINK_NOT_FOUND_CODE, StorageExceptions.LINK_NOT_FOUND_MSG, HttpStatus.NOT_FOUND);
    }

    public static BusinessException accessDenied() {
        return new BusinessException(
                StorageExceptions.ACCESS_DENIED_CODE, StorageExceptions.ACCESS_DENIED_MSG, HttpStatus.FORBIDDEN);
    }

    public static BusinessException branchRequired() {
        return new BusinessException(
                StorageExceptions.BRANCH_REQUIRED_CODE,
                StorageExceptions.BRANCH_REQUIRED_MSG,
                HttpStatus.FORBIDDEN);
    }
}
