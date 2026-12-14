package br.com.gesint.modules.cfg.access.security;

/**
 * Filtro do Hibernate da abrangencia Departamento (RN-03 D3). O {@code @FilterDef} fica em
 * {@code Collaborator}; cada entidade restrita repete o {@code @Filter} com a condicao dela.
 *
 * <p>O departamento da pessoa so existe na admissao. Por isso o colaborador entra quando tem
 * admissao, nao cancelada, no departamento.
 */
public final class DepartmentScope {

    public static final String FILTER_NAME = "departmentScope";
    public static final String FILTER_PARAM = "departmentId";

    /** Usa {@code {alias}} porque a subconsulta tem colunas de outra tabela. */
    public static final String COLLABORATOR_CONDITION =
            "{alias}.id IN (SELECT dsa.collaborator_id FROM admission_process dsa"
                    + " WHERE dsa.department_id = :" + FILTER_PARAM
                    + " AND dsa.status <> 'DELETED'"
                    + " AND dsa.admission_status <> 'CANCELLED')";

    public static final String ADMISSION_CONDITION = "department_id = :" + FILTER_PARAM;

    private DepartmentScope() {}
}
