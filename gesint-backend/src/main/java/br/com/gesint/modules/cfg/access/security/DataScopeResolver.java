package br.com.gesint.modules.cfg.access.security;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;

import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;

import br.com.gesint.core.audit.CurrentAuditor;
import br.com.gesint.core.branch.BranchContextHolder;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.cfg.access.actingprofile.entity.ActingProfile;
import br.com.gesint.modules.cfg.access.actingprofile.entity.DataScopeEnum;
import br.com.gesint.modules.cfg.access.actingprofile.repository.ActingProfileRepository;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionProcess;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionStatusEnum;
import br.com.gesint.modules.rh.person.collaborators.admission.repository.AdmissionProcessRepository;
import br.com.gesint.modules.root.entity.AppUser;
import br.com.gesint.modules.root.entity.UserActingProfileAssignment;
import br.com.gesint.modules.root.repository.AppUserRepository;
import br.com.gesint.modules.root.repository.UserActingProfileAssignmentRepository;

/**
 * Resolve a abrangência efetiva do usuário autenticado (override no vínculo ou template).
 * Usado para filtrar listagens (ex.: vagas ASSIGNED).
 */
@Component
public class DataScopeResolver {

    /** Departamento que nao existe: quem tem abrangencia Departamento sem admissao nao ve ninguem. */
    public static final UUID NO_DEPARTMENT = new UUID(0L, 0L);

    private static final String DEPARTMENT_ATTRIBUTE = DataScopeResolver.class.getName() + ".department";
    /** Marca a resolucao em andamento: as consultas dela passam sem o filtro de departamento. */
    private static final Object RESOLVING = new Object();

    private final UserActingProfileAssignmentRepository assignmentRepository;
    private final ActingProfileRepository actingProfileRepository;
    private final AppUserRepository appUserRepository;
    private final AdmissionProcessRepository admissionProcessRepository;
    private final AccessScopePolicy accessScopePolicy;

    public DataScopeResolver(
            UserActingProfileAssignmentRepository assignmentRepository,
            ActingProfileRepository actingProfileRepository,
            AppUserRepository appUserRepository,
            AdmissionProcessRepository admissionProcessRepository,
            AccessScopePolicy accessScopePolicy) {
        this.assignmentRepository = assignmentRepository;
        this.actingProfileRepository = actingProfileRepository;
        this.appUserRepository = appUserRepository;
        this.admissionProcessRepository = admissionProcessRepository;
        this.accessScopePolicy = accessScopePolicy;
    }

    public boolean isUnrestricted() {
        return accessScopePolicy.isUnrestricted();
    }

    public Optional<UUID> currentCollaboratorId() {
        return CurrentAuditor.userId().flatMap(appUserRepository::findById).map(AppUser::getCollaboratorId);
    }

    /** Escopos efetivos das atuações do usuário (override ?? template). */
    public Set<DataScopeEnum> effectiveScopes() {
        if (isUnrestricted()) {
            return EnumSet.of(DataScopeEnum.ALL);
        }
        return CurrentAuditor.userId().map(userId -> scopesOf(userId, assignment -> true)).orElse(Set.of());
    }

    private Set<DataScopeEnum> scopesOf(UUID userId, Predicate<UserActingProfileAssignment> include) {
        List<UserActingProfileAssignment> assignments = assignmentRepository.findAllByUserId(userId).stream()
                .filter(include)
                .toList();
        if (assignments.isEmpty()) {
            return Set.of();
        }
        Set<UUID> profileIds = new HashSet<>();
        for (UserActingProfileAssignment assignment : assignments) {
            profileIds.add(assignment.getActingProfileId());
        }
        var profilesById = actingProfileRepository.findAllById(profileIds).stream()
                .filter(profile -> profile.getStatus() != StatusEnum.DELETED)
                .collect(java.util.stream.Collectors.toMap(ActingProfile::getId, p -> p, (a, b) -> a));

        EnumSet<DataScopeEnum> scopes = EnumSet.noneOf(DataScopeEnum.class);
        for (UserActingProfileAssignment assignment : assignments) {
            if (assignment.getDataScope() != null) {
                scopes.add(assignment.getDataScope());
                continue;
            }
            ActingProfile profile = profilesById.get(assignment.getActingProfileId());
            if (profile != null && profile.getDataScope() != null) {
                scopes.add(profile.getDataScope());
            }
        }
        return scopes;
    }

    /**
     * Departamento a que as consultas de colaborador e admissao ficam restritas neste request.
     *
     * <p>Vale so com abrangencia Departamento nos perfis da filial ativa. A mais ampla vence: com
     * Filial em qualquer perfil nao ha restricao. Equipe, Atribuidas e Proprio ainda nao filtram
     * colaborador, entao sozinhas tambem nao restringem. O departamento e o da admissao de quem esta
     * autenticado; sem admissao, {@link #NO_DEPARTMENT}.
     *
     * <p>O resultado fica guardado no request. Antes da autenticacao nada e guardado, e fora de
     * request (jobs) nao ha restricao.
     */
    @SuppressWarnings("unchecked")
    public Optional<UUID> departmentRestriction() {
        RequestAttributes request = RequestContextHolder.getRequestAttributes();
        UUID userId = CurrentAuditor.userId().orElse(null);
        UUID branchId = BranchContextHolder.getOptional().orElse(null);
        if (request == null || userId == null || branchId == null) {
            return Optional.empty();
        }
        Object cached = request.getAttribute(DEPARTMENT_ATTRIBUTE, RequestAttributes.SCOPE_REQUEST);
        if (cached == RESOLVING) {
            return Optional.empty();
        }
        if (cached instanceof Optional<?> department) {
            return (Optional<UUID>) department;
        }
        request.setAttribute(DEPARTMENT_ATTRIBUTE, RESOLVING, RequestAttributes.SCOPE_REQUEST);
        Optional<UUID> department = Optional.of(NO_DEPARTMENT);
        try {
            department = resolveDepartmentRestriction(userId, branchId);
        } finally {
            request.setAttribute(DEPARTMENT_ATTRIBUTE, department, RequestAttributes.SCOPE_REQUEST);
        }
        return department;
    }

    private Optional<UUID> resolveDepartmentRestriction(UUID userId, UUID branchId) {
        if (isUnrestricted()) {
            return Optional.empty();
        }
        Set<DataScopeEnum> scopes = scopesOf(userId, assignment -> assignment.getCompanyId() == null
                || branchId.equals(assignment.getCompanyId()));
        if (scopes.contains(DataScopeEnum.ALL) || !scopes.contains(DataScopeEnum.DEPARTMENT)) {
            return Optional.empty();
        }
        return Optional.of(currentCollaboratorId().flatMap(this::admissionDepartmentId).orElse(NO_DEPARTMENT));
    }

    /**
     * Departamento da admissão concluída do colaborador; se ainda não concluiu, o da admissão em aberto.
     * Procura em todas as filiais: a pessoa pode atuar numa filial diferente da que a admitiu.
     */
    private Optional<UUID> admissionDepartmentId(UUID collaboratorId) {
        if (collaboratorId == null) {
            return Optional.empty();
        }
        List<AdmissionProcess> admissions = BranchContextHolder.runUnscoped(() ->
                admissionProcessRepository.findAllByCollaboratorIdAndStatusNot(collaboratorId, StatusEnum.DELETED));
        Optional<UUID> completed = latestDepartment(admissions, true);
        if (completed.isPresent()) {
            return completed;
        }
        return latestDepartment(admissions, false);
    }

    private static Optional<UUID> latestDepartment(List<AdmissionProcess> admissions, boolean completedOnly) {
        return admissions.stream()
                .filter(admission -> admission.getDepartmentId() != null)
                .filter(admission -> completedOnly
                        ? admission.getAdmissionStatus() == AdmissionStatusEnum.COMPLETED
                        : admission.getAdmissionStatus() != AdmissionStatusEnum.CANCELLED)
                .max(Comparator.comparing(DataScopeResolver::admissionOrderDate)
                        .thenComparing(admission ->
                                admission.getCreatedAt() == null ? OffsetDateTime.MIN : admission.getCreatedAt()))
                .map(AdmissionProcess::getDepartmentId);
    }

    private static LocalDate admissionOrderDate(AdmissionProcess admission) {
        LocalDate date = admission.getContractStartDate() != null
                ? admission.getContractStartDate()
                : admission.getExpectedStartDate();
        return date == null ? LocalDate.MIN : date;
    }

    public boolean hasAllScope() {
        return effectiveScopes().contains(DataScopeEnum.ALL) || isUnrestricted();
    }

    public boolean hasAssignedScopeOnly() {
        Set<DataScopeEnum> scopes = effectiveScopes();
        return !scopes.isEmpty()
                && scopes.contains(DataScopeEnum.ASSIGNED)
                && !scopes.contains(DataScopeEnum.ALL);
    }

    public boolean isAssignedToVacancy(
            UUID recruiterId, UUID managerId, List<UUID> interviewerIds, UUID currentCollaboratorId) {
        if (currentCollaboratorId == null) {
            return false;
        }
        if (Objects.equals(currentCollaboratorId, recruiterId)
                || Objects.equals(currentCollaboratorId, managerId)) {
            return true;
        }
        if (interviewerIds == null || interviewerIds.isEmpty()) {
            return false;
        }
        return interviewerIds.stream().anyMatch(id -> Objects.equals(id, currentCollaboratorId));
    }
}
