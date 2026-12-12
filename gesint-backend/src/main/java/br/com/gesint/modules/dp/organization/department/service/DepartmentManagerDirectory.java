package br.com.gesint.modules.dp.organization.department.service;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.cfg.access.actingprofile.entity.ActingProfile;
import br.com.gesint.modules.cfg.access.actingprofile.service.ActingProfileAssignmentLookup;
import br.com.gesint.modules.dp.offboarding.repository.OffboardingRepository;
import br.com.gesint.modules.dp.organization.department.dto.DepartmentManagerCandidateDto;
import br.com.gesint.modules.dp.organization.department.entity.Department;
import br.com.gesint.modules.dp.organization.department.repository.DepartmentRepository;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionProcess;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionStatusEnum;
import br.com.gesint.modules.rh.person.collaborators.admission.repository.AdmissionProcessRepository;
import br.com.gesint.modules.rh.person.collaborators.people.dto.CollaboratorPickerDiagnosis;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.root.entity.AppUser;
import br.com.gesint.modules.root.entity.UserActingProfileAssignment;
import br.com.gesint.modules.root.repository.AppUserRepository;
import br.com.gesint.modules.root.repository.UserActingProfileAssignmentRepository;

/**
 * Gestor responsavel do departamento: quem pode ser escolhido, quem e o gestor de um colaborador
 * e quem forma a equipe de um gestor.
 *
 * Regra de elegibilidade: o colaborador precisa estar ligado a um usuario ATIVO que tenha ao menos
 * um perfil de atuacao ATIVO valido na filial do departamento (atribuicao em todas as filiais, ou
 * na mesma filial; departamento de todas as filiais aceita qualquer atribuicao).
 *
 * Gestor de um colaborador: os responsaveis do departamento da admissao, sem a propria pessoa.
 * Se ninguem sobrar (ela e o unico responsavel ou o departamento nao tem responsavel), sobe para o
 * departamento pai.
 *
 * Sem regra de autorizacao aqui: quem chama (service com @PreAuthorize) decide o acesso.
 */
@Component
public class DepartmentManagerDirectory {

    public static final String DEPARTMENTS_HREF = "/organization/departments";
    public static final String USERS_HREF = "/settings/users";
    public static final String ACTING_PROFILES_HREF = "/settings/atuacoes";
    public static final String ADMISSION_HREF = "/collaborator/admission";

    private static final int MAX_PARENT_DEPTH = 10;

    private final AppUserRepository appUserRepository;
    private final UserActingProfileAssignmentRepository assignmentRepository;
    private final ActingProfileAssignmentLookup actingProfileLookup;
    private final CollaboratorRepository collaboratorRepository;
    private final DepartmentRepository departmentRepository;
    private final AdmissionProcessRepository admissionProcessRepository;
    private final OffboardingRepository offboardingRepository;

    public DepartmentManagerDirectory(
            AppUserRepository appUserRepository,
            UserActingProfileAssignmentRepository assignmentRepository,
            ActingProfileAssignmentLookup actingProfileLookup,
            CollaboratorRepository collaboratorRepository,
            DepartmentRepository departmentRepository,
            AdmissionProcessRepository admissionProcessRepository,
            OffboardingRepository offboardingRepository) {
        this.appUserRepository = appUserRepository;
        this.assignmentRepository = assignmentRepository;
        this.actingProfileLookup = actingProfileLookup;
        this.collaboratorRepository = collaboratorRepository;
        this.departmentRepository = departmentRepository;
        this.admissionProcessRepository = admissionProcessRepository;
        this.offboardingRepository = offboardingRepository;
    }

    // ---------------------------------------------------------------- elegibilidade

    /**
     * Usuarios que podem ser gestor responsavel de um departamento da filial informada.
     *
     * @param departmentCompanyId filial do departamento; nulo = departamento de todas as filiais
     */
    public List<DepartmentManagerCandidateDto> candidates(UUID departmentCompanyId) {
        List<AppUser> users = appUserRepository.findAllByStatusOrderByCreatedAtDesc(StatusEnum.ACTIVE).stream()
                .filter(user -> user.getCollaboratorId() != null)
                .toList();
        if (users.isEmpty()) {
            return List.of();
        }
        Map<UUID, List<UserActingProfileAssignment>> assignmentsByUser = assignmentsByUser();
        Map<UUID, ActingProfile> profiles = activeProfiles(assignmentsByUser.values().stream()
                .flatMap(List::stream)
                .map(UserActingProfileAssignment::getActingProfileId)
                .collect(Collectors.toSet()));
        Map<UUID, Collaborator> collaborators = activeCollaborators(
                users.stream().map(AppUser::getCollaboratorId).collect(Collectors.toSet()));

        List<DepartmentManagerCandidateDto> result = new ArrayList<>();
        Set<UUID> seenCollaborators = new HashSet<>();
        for (AppUser user : users) {
            Collaborator collaborator = collaborators.get(user.getCollaboratorId());
            if (collaborator == null || !seenCollaborators.add(collaborator.getId())) {
                continue;
            }
            List<String> profileNames = assignmentsByUser.getOrDefault(user.getId(), List.of()).stream()
                    .filter(assignment -> validInBranch(assignment, departmentCompanyId))
                    .map(assignment -> profiles.get(assignment.getActingProfileId()))
                    .filter(Objects::nonNull)
                    .map(ActingProfile::getName)
                    .distinct()
                    .sorted(String.CASE_INSENSITIVE_ORDER)
                    .toList();
            if (profileNames.isEmpty()) {
                continue;
            }
            result.add(DepartmentManagerCandidateDto.builder()
                    .collaboratorId(collaborator.getId())
                    .userId(user.getId())
                    .name(displayName(collaborator, user))
                    .username(user.getUsername())
                    .actingProfileNames(profileNames)
                    .build());
        }
        result.sort(Comparator.comparing(DepartmentManagerCandidateDto::getName, String.CASE_INSENSITIVE_ORDER));
        return result;
    }

    public Set<UUID> eligibleCollaboratorIds(UUID departmentCompanyId) {
        return candidates(departmentCompanyId).stream()
                .map(DepartmentManagerCandidateDto::getCollaboratorId)
                .collect(Collectors.toSet());
    }

    /**
     * Explica por que a pessoa aparece ou nao na lista de gestores do cadastro de departamento.
     */
    public CollaboratorPickerDiagnosis explainCandidate(String nameQuery) {
        String query = nameQuery == null ? "" : nameQuery.trim();
        if (query.length() < 2) {
            return diagnosis("Me diga o nome da pessoa que não aparece para ser gestora do departamento.", null, null);
        }
        Optional<Collaborator> single = findSingleCollaborator(query);
        if (single.isEmpty()) {
            return ambiguousOrMissing(query);
        }
        Collaborator collaborator = single.get();
        String name = "**" + displayName(collaborator, null) + "**";
        List<AppUser> users = appUserRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(user -> collaborator.getId().equals(user.getCollaboratorId()))
                .toList();
        if (users.isEmpty()) {
            return diagnosis(
                    name + " não aparece na lista de gestores porque não tem usuário de acesso. "
                            + "O gestor responsável precisa ser um usuário ativo com perfil de atuação. "
                            + "Cadastre o usuário em Configurações › Usuários, vinculando esse colaborador, "
                            + "e atribua a ele um perfil de atuação.",
                    "Abrir Usuários",
                    USERS_HREF);
        }
        List<AppUser> activeUsers = users.stream().filter(user -> user.getStatus() == StatusEnum.ACTIVE).toList();
        if (activeUsers.isEmpty()) {
            return diagnosis(
                    name + " não aparece na lista de gestores porque o usuário **" + users.getFirst().getUsername()
                            + "** está inativo. Reative o usuário em Configurações › Usuários.",
                    "Abrir Usuários",
                    USERS_HREF);
        }
        Map<UUID, List<UserActingProfileAssignment>> assignmentsByUser = assignmentsByUser();
        List<UserActingProfileAssignment> assignments = activeUsers.stream()
                .flatMap(user -> assignmentsByUser.getOrDefault(user.getId(), List.of()).stream())
                .toList();
        if (assignments.isEmpty()) {
            return diagnosis(
                    name + " não aparece na lista de gestores porque o usuário **" + activeUsers.getFirst().getUsername()
                            + "** não tem perfil de atuação. Em Configurações › Usuários, abra o usuário e, em "
                            + "Perfis, marque um perfil de atuação no sistema e na filial em que ele atua.",
                    "Abrir Usuários",
                    USERS_HREF);
        }
        Set<UUID> profileIds = assignments.stream()
                .map(UserActingProfileAssignment::getActingProfileId)
                .collect(Collectors.toSet());
        Map<UUID, ActingProfile> active = activeProfiles(profileIds);
        if (active.isEmpty()) {
            String names = actingProfileLookup.findAllByIds(profileIds).stream()
                    .map(ActingProfile::getName)
                    .filter(StringUtils::hasText)
                    .distinct()
                    .map(profileName -> "**" + profileName + "**")
                    .collect(Collectors.joining(", "));
            return diagnosis(
                    name + " não aparece na lista de gestores porque o perfil de atuação do usuário ("
                            + (names.isBlank() ? "sem nome" : names) + ") está inativo ou foi excluído. "
                            + "Reative o perfil em Configurações › Atuações ou atribua outro perfil ativo ao usuário.",
                    "Abrir Atuações",
                    ACTING_PROFILES_HREF);
        }
        boolean allBranches = assignments.stream()
                .anyMatch(assignment -> assignment.getCompanyId() == null
                        && active.containsKey(assignment.getActingProfileId()));
        String profileNames = assignments.stream()
                .map(assignment -> active.get(assignment.getActingProfileId()))
                .filter(Objects::nonNull)
                .map(ActingProfile::getName)
                .distinct()
                .map(profileName -> "**" + profileName + "**")
                .collect(Collectors.joining(", "));
        return diagnosis(
                name + " pode ser gestor responsável: tem usuário ativo e perfil de atuação ativo (" + profileNames + ")."
                        + (allBranches
                                ? ""
                                : " O perfil vale só nas filiais em que foi atribuído; num departamento de outra "
                                        + "filial a pessoa não aparece na lista.")
                        + " Se mesmo assim não aparece, confira se ela já está marcada no departamento.",
                    "Abrir Departamentos",
                    DEPARTMENTS_HREF);
    }

    // ---------------------------------------------------------------- gestor de um colaborador

    /**
     * Gestores do colaborador no departamento informado: responsaveis sem a propria pessoa,
     * subindo para o departamento pai quando ninguem sobra.
     */
    public List<UUID> managerIdsFor(UUID departmentId, UUID collaboratorId, Function<UUID, Department> departmentLoader) {
        UUID current = departmentId;
        Set<UUID> visited = new HashSet<>();
        for (int depth = 0; current != null && depth < MAX_PARENT_DEPTH && visited.add(current); depth++) {
            Department department = departmentLoader.apply(current);
            if (department == null || department.getStatus() == StatusEnum.DELETED) {
                return List.of();
            }
            List<UUID> managers = department.getResponsibleCollaboratorIds() == null
                    ? List.of()
                    : department.getResponsibleCollaboratorIds().stream()
                            .filter(Objects::nonNull)
                            .filter(id -> !id.equals(collaboratorId))
                            .distinct()
                            .toList();
            if (!managers.isEmpty()) {
                return managers;
            }
            current = department.getParentId();
        }
        return List.of();
    }

    /** Carregador de departamento com cache, para resolver varias linhas de uma vez. */
    public Function<UUID, Department> cachedDepartmentLoader(Collection<Department> preloaded) {
        Map<UUID, Optional<Department>> cache = new HashMap<>();
        if (preloaded != null) {
            preloaded.forEach(department -> cache.put(department.getId(), Optional.of(department)));
        }
        return id -> cache.computeIfAbsent(id, departmentRepository::findById).orElse(null);
    }

    /** Nomes dos colaboradores (nome social quando houver), sem os excluidos. */
    public Map<UUID, String> collaboratorNames(Collection<UUID> collaboratorIds) {
        if (collaboratorIds == null || collaboratorIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, String> names = new LinkedHashMap<>();
        activeCollaborators(new HashSet<>(collaboratorIds))
                .forEach((id, collaborator) -> names.put(id, displayName(collaborator, null)));
        return names;
    }

    public String joinNames(List<UUID> collaboratorIds, Map<UUID, String> names) {
        String joined = collaboratorIds.stream()
                .map(names::get)
                .filter(StringUtils::hasText)
                .distinct()
                .collect(Collectors.joining(", "));
        return joined.isBlank() ? null : joined;
    }

    // ---------------------------------------------------------------- equipes

    /** Colaborador ativo admitido, o departamento da admissao e os gestores dele (vazio = sem gestor). */
    public record TeamMember(UUID collaboratorId, UUID departmentId, List<UUID> managerIds) {}

    /**
     * Todos os colaboradores ativos admitidos (sem desligados nem admissao cancelada), cada um com os
     * gestores resolvidos pelo departamento da admissao mais recente.
     */
    public List<TeamMember> activeTeamMembers(Function<UUID, Department> departmentLoader) {
        Set<UUID> offboarded = Set.copyOf(offboardingRepository.findOffboardedCollaboratorIds(StatusEnum.DELETED));
        Set<UUID> seen = new HashSet<>();
        List<TeamMember> members = new ArrayList<>();
        for (AdmissionProcess admission : activeAdmissions()) {
            UUID collaboratorId = admission.getCollaboratorId();
            if (collaboratorId == null || offboarded.contains(collaboratorId) || !seen.add(collaboratorId)) {
                continue;
            }
            UUID departmentId = admission.getDepartmentId();
            List<UUID> managers = departmentId == null
                    ? List.of()
                    : managerIdsFor(departmentId, collaboratorId, departmentLoader);
            members.add(new TeamMember(collaboratorId, departmentId, managers));
        }
        return members;
    }

    /**
     * Perfis de atuacao ATIVOS de cada colaborador com usuario ATIVO, validos na filial informada
     * (nula = qualquer filial). Quem nao tem perfil nao entra no mapa.
     */
    public Map<UUID, List<ActingProfile>> activeProfilesByCollaborator(UUID branchId) {
        List<AppUser> users = appUserRepository.findAllByStatusOrderByCreatedAtDesc(StatusEnum.ACTIVE).stream()
                .filter(user -> user.getCollaboratorId() != null)
                .toList();
        if (users.isEmpty()) {
            return Map.of();
        }
        Map<UUID, List<UserActingProfileAssignment>> assignmentsByUser = assignmentsByUser();
        Map<UUID, ActingProfile> profiles = activeProfiles(assignmentsByUser.values().stream()
                .flatMap(List::stream)
                .map(UserActingProfileAssignment::getActingProfileId)
                .collect(Collectors.toSet()));
        Map<UUID, List<ActingProfile>> result = new LinkedHashMap<>();
        for (AppUser user : users) {
            for (UserActingProfileAssignment assignment : assignmentsByUser.getOrDefault(user.getId(), List.of())) {
                ActingProfile profile = profiles.get(assignment.getActingProfileId());
                if (profile == null || !validInBranch(assignment, branchId)) {
                    continue;
                }
                List<ActingProfile> list = result.computeIfAbsent(user.getCollaboratorId(), key -> new ArrayList<>());
                if (list.stream().noneMatch(existing -> existing.getId().equals(profile.getId()))) {
                    list.add(profile);
                }
            }
        }
        return result;
    }

    // ---------------------------------------------------------------- consultas do assistente

    /** "Quem e o gestor de fulano?" */
    public CollaboratorPickerDiagnosis describeManagerOf(String nameQuery) {
        String query = nameQuery == null ? "" : nameQuery.trim();
        if (query.length() < 2) {
            return diagnosis("Me diga o nome do colaborador para eu consultar o gestor dele.", null, null);
        }
        Optional<Collaborator> single = findSingleCollaborator(query);
        if (single.isEmpty()) {
            return ambiguousOrMissing(query);
        }
        Collaborator collaborator = single.get();
        String name = "**" + displayName(collaborator, null) + "**";
        Optional<AdmissionProcess> admission = currentAdmission(collaborator.getId());
        if (admission.isEmpty()) {
            return diagnosis(
                    name + " não tem admissão ativa, então não há departamento para definir o gestor.",
                    "Abrir Admissão",
                    ADMISSION_HREF);
        }
        if (admission.get().getDepartmentId() == null) {
            return diagnosis(
                    name + " está sem departamento na admissão. O gestor vem do departamento: informe-o na "
                            + "seção Vínculo previsto da admissão.",
                    "Abrir Admissão",
                    ADMISSION_HREF);
        }
        Function<UUID, Department> loader = cachedDepartmentLoader(List.of());
        Department department = loader.apply(admission.get().getDepartmentId());
        if (department == null || department.getStatus() == StatusEnum.DELETED) {
            return diagnosis(
                    name + " está ligado a um departamento que foi excluído. Escolha outro departamento na admissão.",
                    "Abrir Admissão",
                    ADMISSION_HREF);
        }
        List<UUID> managerIds = managerIdsFor(department.getId(), collaborator.getId(), loader);
        if (managerIds.isEmpty()) {
            return diagnosis(
                    name + " é do departamento **" + department.getName() + "**, que não tem gestor responsável "
                            + "(nem no departamento acima dele). Informe o gestor no cadastro do departamento, em "
                            + "DP › Organização › Departamentos.",
                    "Abrir Departamentos",
                    DEPARTMENTS_HREF);
        }
        String managers = joinNames(managerIds, collaboratorNames(managerIds));
        boolean inherited = department.getResponsibleCollaboratorIds() == null
                || department.getResponsibleCollaboratorIds().stream()
                        .noneMatch(id -> managerIds.contains(id));
        return diagnosis(
                "O gestor responsável de " + name + " é **" + (managers == null ? "não identificado" : managers)
                        + "**, pelo departamento **" + department.getName() + "**"
                        + (inherited ? " (vindo do departamento acima, porque o próprio não tem outro gestor)" : "")
                        + ". O gestor é sempre o definido no cadastro do departamento.",
                "Abrir Departamentos",
                DEPARTMENTS_HREF);
    }

    /** "Qual a equipe de fulano?" e "de quais departamentos fulano e gestor?" */
    public CollaboratorPickerDiagnosis describeTeamOf(String nameQuery) {
        String query = nameQuery == null ? "" : nameQuery.trim();
        if (query.length() < 2) {
            return diagnosis("Me diga o nome do gestor para eu consultar a equipe dele.", null, null);
        }
        Optional<Collaborator> single = findSingleCollaborator(query);
        if (single.isEmpty()) {
            return ambiguousOrMissing(query);
        }
        Collaborator manager = single.get();
        String name = "**" + displayName(manager, null) + "**";
        List<Department> departments = departmentRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED);
        List<String> managedDepartments = departments.stream()
                .filter(department -> department.getResponsibleCollaboratorIds() != null
                        && department.getResponsibleCollaboratorIds().contains(manager.getId()))
                .map(Department::getName)
                .sorted(String.CASE_INSENSITIVE_ORDER)
                .toList();
        if (managedDepartments.isEmpty()) {
            return diagnosis(
                    name + " não é gestor responsável de nenhum departamento nesta filial, então não tem equipe. "
                            + "Para definir, abra o departamento em DP › Organização › Departamentos e escolha a "
                            + "pessoa em Gestores responsáveis.",
                    "Abrir Departamentos",
                    DEPARTMENTS_HREF);
        }
        Function<UUID, Department> loader = cachedDepartmentLoader(departments);
        Map<UUID, UUID> departmentByCollaborator = new LinkedHashMap<>();
        for (TeamMember member : activeTeamMembers(loader)) {
            if (member.managerIds().contains(manager.getId())) {
                departmentByCollaborator.put(member.collaboratorId(), member.departmentId());
            }
        }
        String departmentsText = managedDepartments.stream()
                .map(departmentName -> "**" + departmentName + "**")
                .collect(Collectors.joining(", "));
        if (departmentByCollaborator.isEmpty()) {
            return diagnosis(
                    name + " é gestor responsável de " + departmentsText + ", mas ainda não há colaborador ativo "
                            + "admitido nesses departamentos.",
                    "Abrir Admissão",
                    ADMISSION_HREF);
        }
        Map<UUID, String> names = collaboratorNames(departmentByCollaborator.keySet());
        Map<String, List<String>> byDepartment = new LinkedHashMap<>();
        departmentByCollaborator.forEach((collaboratorId, departmentId) -> {
            Department department = loader.apply(departmentId);
            String departmentName = department != null ? department.getName() : "Sem departamento";
            String personName = names.get(collaboratorId);
            if (StringUtils.hasText(personName)) {
                byDepartment.computeIfAbsent(departmentName, key -> new ArrayList<>()).add(personName);
            }
        });
        StringBuilder text = new StringBuilder(name)
                .append(" é gestor responsável de ")
                .append(departmentsText)
                .append(". Equipe (")
                .append(names.size())
                .append(names.size() == 1 ? " pessoa):" : " pessoas):");
        byDepartment.entrySet().stream()
                .sorted(Map.Entry.comparingByKey(String.CASE_INSENSITIVE_ORDER))
                .forEach(entry -> text.append("\n- **")
                        .append(entry.getKey())
                        .append("**: ")
                        .append(entry.getValue().stream()
                                .sorted(String.CASE_INSENSITIVE_ORDER)
                                .collect(Collectors.joining(", "))));
        return diagnosis(text.toString(), "Abrir Admissão", ADMISSION_HREF);
    }

    // ---------------------------------------------------------------- apoio

    private Map<UUID, List<UserActingProfileAssignment>> assignmentsByUser() {
        return assignmentRepository.findAll().stream()
                .filter(assignment -> assignment.getUserId() != null && assignment.getActingProfileId() != null)
                .collect(Collectors.groupingBy(UserActingProfileAssignment::getUserId));
    }

    private Map<UUID, ActingProfile> activeProfiles(Set<UUID> profileIds) {
        if (profileIds.isEmpty()) {
            return Map.of();
        }
        return actingProfileLookup.findAllByIds(profileIds).stream()
                .filter(profile -> profile.getStatus() == StatusEnum.ACTIVE)
                .collect(Collectors.toMap(ActingProfile::getId, Function.identity(), (left, right) -> left));
    }

    private Map<UUID, Collaborator> activeCollaborators(Set<UUID> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        return collaboratorRepository.findAllById(ids).stream()
                .filter(collaborator -> collaborator.getStatus() != StatusEnum.DELETED)
                .collect(Collectors.toMap(Collaborator::getId, Function.identity(), (left, right) -> left));
    }

    private static boolean validInBranch(UserActingProfileAssignment assignment, UUID departmentCompanyId) {
        return departmentCompanyId == null
                || assignment.getCompanyId() == null
                || departmentCompanyId.equals(assignment.getCompanyId());
    }

    private List<AdmissionProcess> activeAdmissions() {
        return admissionProcessRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(admission -> admission.getAdmissionStatus() != AdmissionStatusEnum.CANCELLED)
                .toList();
    }

    private Optional<AdmissionProcess> currentAdmission(UUID collaboratorId) {
        List<AdmissionProcess> admissions =
                admissionProcessRepository.findAllByCollaboratorIdAndStatusNot(collaboratorId, StatusEnum.DELETED);
        return admissions.stream()
                .filter(admission -> admission.getAdmissionStatus() != AdmissionStatusEnum.CANCELLED)
                .max(Comparator.comparing(
                        AdmissionProcess::getCreatedAt, Comparator.nullsFirst(Comparator.naturalOrder())));
    }

    private Optional<Collaborator> findSingleCollaborator(String query) {
        List<Collaborator> matches = matchCollaborators(query);
        return matches.size() == 1 ? Optional.of(matches.getFirst()) : Optional.empty();
    }

    /** Busca por nome do colaborador; se nada vier, tenta o nome ou login do usuario. */
    private List<Collaborator> matchCollaborators(String query) {
        String pattern = "%" + query.toLowerCase(Locale.ROOT) + "%";
        List<Collaborator> found =
                collaboratorRepository.searchForGlobal(StatusEnum.DELETED, pattern, PageRequest.of(0, 8));
        if (found.isEmpty()) {
            Set<UUID> fromUsers = appUserRepository
                    .searchForGlobal(StatusEnum.DELETED, pattern, PageRequest.of(0, 8))
                    .stream()
                    .map(AppUser::getCollaboratorId)
                    .filter(Objects::nonNull)
                    .collect(Collectors.toCollection(LinkedHashSet::new));
            found = new ArrayList<>(activeCollaborators(fromUsers).values());
        }
        String folded = fold(query);
        List<Collaborator> exact = found.stream()
                .filter(person -> fold(person.getFullName()).equals(folded) || fold(person.getSocialName()).equals(folded))
                .toList();
        return exact.isEmpty() ? found : exact;
    }

    private CollaboratorPickerDiagnosis ambiguousOrMissing(String query) {
        List<Collaborator> matches = matchCollaborators(query);
        if (matches.isEmpty()) {
            return diagnosis("Não encontrei colaborador ou usuário com o nome **" + query + "**.", null, null);
        }
        String names = matches.stream()
                .map(person -> "**" + displayName(person, null) + "**")
                .distinct()
                .collect(Collectors.joining(", "));
        return diagnosis(
                "Encontrei mais de um cadastro para **" + query + "**: " + names
                        + ". Me diga o nome completo de quem você quer consultar.",
                null,
                null);
    }

    private static String displayName(Collaborator collaborator, AppUser user) {
        if (collaborator != null && StringUtils.hasText(collaborator.getFullName())) {
            return collaborator.getFullName().trim();
        }
        if (user != null && StringUtils.hasText(user.getName())) {
            return user.getName().trim();
        }
        return user != null ? user.getUsername() : "Sem nome";
    }

    private static String fold(String value) {
        if (!StringUtils.hasText(value)) {
            return "";
        }
        return Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .trim();
    }

    private static CollaboratorPickerDiagnosis diagnosis(String text, String linkLabel, String href) {
        return new CollaboratorPickerDiagnosis(text, linkLabel, href);
    }
}
