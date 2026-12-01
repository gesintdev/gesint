package br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.exception;

import org.springframework.http.HttpStatus;

import br.com.gesint.core.exception.BusinessException;

public final class JobPositionBehavioralProfileException {

    private JobPositionBehavioralProfileException() {}

    public static BusinessException notFound() {
        return new BusinessException(
                JobPositionBehavioralProfileExceptions.NOT_FOUND_CODE,
                JobPositionBehavioralProfileExceptions.NOT_FOUND_MSG,
                HttpStatus.NOT_FOUND);
    }

    public static BusinessException alreadyExists() {
        return new BusinessException(
                JobPositionBehavioralProfileExceptions.ALREADY_EXISTS_CODE,
                JobPositionBehavioralProfileExceptions.ALREADY_EXISTS_MSG,
                HttpStatus.CONFLICT);
    }

    public static BusinessException jobPositionChanged() {
        return new BusinessException(
                JobPositionBehavioralProfileExceptions.JOB_POSITION_CHANGED_CODE,
                JobPositionBehavioralProfileExceptions.JOB_POSITION_CHANGED_MSG,
                HttpStatus.UNPROCESSABLE_ENTITY);
    }
}
