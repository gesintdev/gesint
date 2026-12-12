package br.com.gesint.modules.dp.organization.department.exception;

import org.springframework.http.HttpStatus;

import br.com.gesint.core.exception.BusinessException;

public final class DepartmentException {

    private DepartmentException() {}

    public static BusinessException notFound() {
        return new BusinessException(
                DepartmentExceptions.NOT_FOUND_CODE, DepartmentExceptions.NOT_FOUND_MSG, HttpStatus.NOT_FOUND);
    }

    public static BusinessException managerNotEligible() {
        return new BusinessException(
                DepartmentExceptions.MANAGER_NOT_ELIGIBLE_CODE,
                DepartmentExceptions.MANAGER_NOT_ELIGIBLE_MSG,
                HttpStatus.UNPROCESSABLE_ENTITY);
    }
}
