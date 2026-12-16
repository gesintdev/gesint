package br.com.gesint.modules.talent.jobboard.exception;

import org.springframework.http.HttpStatus;

import br.com.gesint.core.exception.BusinessException;

public final class JobBoardException {
    private JobBoardException() {}

    public static BusinessException jobNotFound() {
        return new BusinessException(
                JobBoardExceptions.JOB_NOT_FOUND_CODE, JobBoardExceptions.JOB_NOT_FOUND_MSG, HttpStatus.NOT_FOUND);
    }

    public static BusinessException companyNotFound() {
        return new BusinessException(
                JobBoardExceptions.COMPANY_NOT_FOUND_CODE,
                JobBoardExceptions.COMPANY_NOT_FOUND_MSG,
                HttpStatus.NOT_FOUND);
    }

    public static BusinessException tooManyApplications() {
        return new BusinessException(
                JobBoardExceptions.TOO_MANY_APPLICATIONS_CODE,
                JobBoardExceptions.TOO_MANY_APPLICATIONS_MSG,
                HttpStatus.TOO_MANY_REQUESTS);
    }
}
