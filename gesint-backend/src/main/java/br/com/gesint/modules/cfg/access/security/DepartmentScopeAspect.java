package br.com.gesint.modules.cfg.access.security;

import java.util.Optional;
import java.util.UUID;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.hibernate.Session;
import org.springframework.stereotype.Component;

import br.com.gesint.core.branch.BranchContextHolder;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

/**
 * Aplica a abrangencia Departamento na sessao do Hibernate antes de cada acesso a repositorio,
 * no mesmo padrao do {@link br.com.gesint.core.branch.BranchScopeAspect}.
 *
 * <p>Leitura sem filial ({@link BranchContextHolder#runUnscoped}) tambem passa sem departamento:
 * e o caminho de provisionamento, relatorio consolidado e resolucao do proprio acesso.
 * SQL nativo nao passa pelo filtro.
 */
@Aspect
@Component
public class DepartmentScopeAspect {

    @PersistenceContext
    private EntityManager entityManager;

    private final DataScopeResolver dataScopeResolver;

    public DepartmentScopeAspect(DataScopeResolver dataScopeResolver) {
        this.dataScopeResolver = dataScopeResolver;
    }

    @Around("execution(* br.com.gesint.modules..repository..*(..))")
    public Object applyDepartmentScope(ProceedingJoinPoint joinPoint) throws Throwable {
        Session session = currentSession();
        if (session != null) {
            Optional<UUID> department = BranchContextHolder.isUnscoped()
                    ? Optional.empty()
                    : dataScopeResolver.departmentRestriction();
            if (department.isPresent()) {
                session.enableFilter(DepartmentScope.FILTER_NAME)
                        .setParameter(DepartmentScope.FILTER_PARAM, department.get());
            } else if (session.getEnabledFilter(DepartmentScope.FILTER_NAME) != null) {
                session.disableFilter(DepartmentScope.FILTER_NAME);
            }
        }
        return joinPoint.proceed();
    }

    /** Fora de transacao nao ha sessao para filtrar; nesse caso nao ha consulta a escapar. */
    private Session currentSession() {
        try {
            return entityManager.unwrap(Session.class);
        } catch (IllegalStateException ex) {
            return null;
        }
    }
}
