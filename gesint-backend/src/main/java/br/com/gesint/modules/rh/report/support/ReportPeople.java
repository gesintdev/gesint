package br.com.gesint.modules.rh.report.support;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.dp.offboarding.entity.Offboarding;
import br.com.gesint.modules.dp.offboarding.repository.OffboardingRepository;
import br.com.gesint.modules.dp.organization.department.entity.Department;
import br.com.gesint.modules.dp.organization.department.repository.DepartmentRepository;
import br.com.gesint.modules.dp.organization.jobposition.entity.JobPosition;
import br.com.gesint.modules.dp.organization.jobposition.repository.JobPositionRepository;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.entity.GenderEnum;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.rh.person.contract.entity.ContractTypeEnum;
import br.com.gesint.modules.rh.person.contract.entity.EmploymentContract;
import br.com.gesint.modules.rh.person.contract.repository.EmploymentContractRepository;
import br.com.gesint.modules.root.repository.AppUserRepository;

/**
 * Retrato da equipe para os relatorios de DP e RH: pessoa, contrato vigente, cargo, departamento
 * e desligamento. Carregado uma vez por relatorio (filial ativa ja aplicada pelos repositorios).
 */
@Component
public class ReportPeople {

    private final CollaboratorRepository collaboratorRepository;
    private final EmploymentContractRepository contractRepository;
    private final JobPositionRepository jobPositionRepository;
    private final DepartmentRepository departmentRepository;
    private final OffboardingRepository offboardingRepository;
    private final AppUserRepository appUserRepository;

    public ReportPeople(
            CollaboratorRepository collaboratorRepository,
            EmploymentContractRepository contractRepository,
            JobPositionRepository jobPositionRepository,
            DepartmentRepository departmentRepository,
            OffboardingRepository offboardingRepository,
            AppUserRepository appUserRepository) {
        this.collaboratorRepository = collaboratorRepository;
        this.contractRepository = contractRepository;
        this.jobPositionRepository = jobPositionRepository;
        this.departmentRepository = departmentRepository;
        this.offboardingRepository = offboardingRepository;
        this.appUserRepository = appUserRepository;
    }

    @Transactional(readOnly = true)
    public Directory load() {
        Set<UUID> systemAdmins = new HashSet<>(appUserRepository.findCollaboratorIdsLinkedToSystemAdmin(StatusEnum.DELETED));
        Map<UUID, JobPosition> jobs = jobPositionRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .collect(Collectors.toMap(JobPosition::getId, Function.identity()));
        Map<UUID, Department> departments = departmentRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED)
                .stream().collect(Collectors.toMap(Department::getId, Function.identity()));
        Map<UUID, EmploymentContract> contracts = new HashMap<>();
        for (EmploymentContract contract : contractRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED)) {
            contracts.merge(contract.getCollaboratorId(), contract, (a, b) ->
                    compare(a.getStartDate(), b.getStartDate()) >= 0 ? a : b);
        }
        Map<UUID, Offboarding> dismissals = new HashMap<>();
        for (Offboarding offboarding : offboardingRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED)) {
            if (offboarding.getDismissalDate() != null) {
                dismissals.merge(offboarding.getCollaboratorId(), offboarding, (a, b) ->
                        a.getDismissalDate().isAfter(b.getDismissalDate()) ? a : b);
            }
        }
        Map<UUID, Person> people = new HashMap<>();
        for (Collaborator collaborator : collaboratorRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED)) {
            if (systemAdmins.contains(collaborator.getId())) {
                continue;
            }
            EmploymentContract contract = contracts.get(collaborator.getId());
            JobPosition job = contract == null || contract.getJobPositionId() == null ? null : jobs.get(contract.getJobPositionId());
            Department department = job == null || job.getDepartmentId() == null ? null : departments.get(job.getDepartmentId());
            Offboarding dismissal = dismissals.get(collaborator.getId());
            people.put(collaborator.getId(), new Person(
                    collaborator.getId(),
                    collaborator.getCode(),
                    collaborator.getSocialName() != null && !collaborator.getSocialName().isBlank()
                            ? collaborator.getSocialName() : collaborator.getFullName(),
                    collaborator.getBirthDate(),
                    collaborator.getGender(),
                    department == null ? null : department.getName(),
                    job == null ? null : job.getTitle(),
                    contract == null ? null : contract.getStartDate(),
                    contract == null ? null : contract.getContractType(),
                    contract == null ? null : contract.getExperienceDueDate(),
                    dismissal == null ? null : dismissal.getDismissalDate(),
                    collaborator.getStatus() == StatusEnum.ACTIVE));
        }
        return new Directory(people);
    }

    private static int compare(LocalDate a, LocalDate b) {
        if (a == null) {
            return b == null ? 0 : -1;
        }
        return b == null ? 1 : a.compareTo(b);
    }

    /** Pessoa no retrato. Nome social quando houver. */
    public record Person(
            UUID id,
            Integer code,
            String name,
            LocalDate birthDate,
            GenderEnum gender,
            String department,
            String jobPosition,
            LocalDate admissionDate,
            ContractTypeEnum contractType,
            LocalDate experienceDueDate,
            LocalDate dismissalDate,
            boolean activeRecord) {

        /** No quadro em {@code date}: admitido ate a data e nao desligado antes dela. */
        public boolean employedOn(LocalDate date) {
            return admissionDate != null && !admissionDate.isAfter(date)
                    && (dismissalDate == null || !dismissalDate.isBefore(date));
        }

        /** No quadro hoje (cadastro ativo, admitido e nao desligado). */
        public boolean active(LocalDate today) {
            return activeRecord && admissionDate != null && (dismissalDate == null || dismissalDate.isAfter(today));
        }
    }

    /** Pessoas por id, com atalhos de consulta. */
    public static final class Directory {
        private final Map<UUID, Person> people;

        Directory(Map<UUID, Person> people) {
            this.people = people;
        }

        public Person get(UUID id) {
            return id == null ? null : people.get(id);
        }

        public String name(UUID id) {
            Person person = get(id);
            return person == null ? null : person.name();
        }

        public List<Person> all() {
            return people.values().stream().sorted(Comparator.comparing(Person::name, String.CASE_INSENSITIVE_ORDER)).toList();
        }
    }
}
