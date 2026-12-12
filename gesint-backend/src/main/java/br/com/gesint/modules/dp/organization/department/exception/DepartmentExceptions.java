package br.com.gesint.modules.dp.organization.department.exception;

public final class DepartmentExceptions {

    private DepartmentExceptions() {}

    public static final String NOT_FOUND_CODE = "DEPARTMENT_NOT_FOUND";
    public static final String NOT_FOUND_MSG = "Departamento não encontrado";

    public static final String MANAGER_NOT_ELIGIBLE_CODE = "DEPARTMENT_MANAGER_NOT_ELIGIBLE";
    public static final String MANAGER_NOT_ELIGIBLE_MSG =
            "Gestor responsável precisa ser um usuário ativo com perfil de atuação ativo na filial do departamento.";
}
