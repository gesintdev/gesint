package br.com.gesint.modules.collaboratorportal.rh.service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.tenant.TenantCompanyCodeResolver;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.modules.collaboratorportal.exception.CollaboratorPortalException;
import br.com.gesint.modules.collaboratorportal.rh.dto.CollaboratorPortalProfileResponseDto;
import br.com.gesint.modules.collaboratorportal.service.CollaboratorPortalEmploymentService;
import br.com.gesint.modules.dp.organization.company.entity.Company;
import br.com.gesint.modules.dp.organization.company.repository.CompanyRepository;
import br.com.gesint.modules.dp.organization.department.entity.Department;
import br.com.gesint.modules.dp.organization.department.repository.DepartmentRepository;
import br.com.gesint.modules.dp.organization.jobposition.entity.JobPosition;
import br.com.gesint.modules.dp.organization.jobposition.repository.JobPositionRepository;
import br.com.gesint.modules.dp.organization.workschedule.entity.WorkSchedule;
import br.com.gesint.modules.dp.organization.workschedule.repository.WorkScheduleRepository;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionProcess;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.entity.CollaboratorAddress;
import br.com.gesint.modules.rh.person.collaborators.people.entity.CollaboratorContact;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorAddressRepository;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorContactRepository;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.rh.person.leave.domain.VacationEligibilityEvaluator;
import br.com.gesint.modules.rh.person.leave.repository.LeaveRequestRepository;

/**
 * Perfil do Portal do Colaborador (plano, §4.1 item 3): o cadastro do RH exige permissao e devolve o que o
 * colaborador nao precisa ver, entao o portal monta um resumo proprio a partir dos mesmos repositorios.
 */
@Service
public class CollaboratorPortalProfileService {

    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Sao_Paulo");

    private final CollaboratorRepository collaboratorRepository;
    private final CollaboratorContactRepository contactRepository;
    private final CollaboratorAddressRepository addressRepository;
    private final CollaboratorPortalEmploymentService employmentService;
    private final JobPositionRepository jobPositionRepository;
    private final DepartmentRepository departmentRepository;
    private final CompanyRepository companyRepository;
    private final WorkScheduleRepository workScheduleRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final TenantCompanyCodeResolver companyCodeResolver;

    public CollaboratorPortalProfileService(
            CollaboratorRepository collaboratorRepository,
            CollaboratorContactRepository contactRepository,
            CollaboratorAddressRepository addressRepository,
            CollaboratorPortalEmploymentService employmentService,
            JobPositionRepository jobPositionRepository,
            DepartmentRepository departmentRepository,
            CompanyRepository companyRepository,
            WorkScheduleRepository workScheduleRepository,
            LeaveRequestRepository leaveRequestRepository,
            TenantCompanyCodeResolver companyCodeResolver) {
        this.collaboratorRepository = collaboratorRepository;
        this.contactRepository = contactRepository;
        this.addressRepository = addressRepository;
        this.employmentService = employmentService;
        this.jobPositionRepository = jobPositionRepository;
        this.departmentRepository = departmentRepository;
        this.companyRepository = companyRepository;
        this.workScheduleRepository = workScheduleRepository;
        this.leaveRequestRepository = leaveRequestRepository;
        this.companyCodeResolver = companyCodeResolver;
    }

    @Transactional(readOnly = true)
    public CollaboratorPortalProfileResponseDto profile(UUID collaboratorId) {
        Collaborator collaborator = collaboratorRepository
                .findByIdAndStatusNot(collaboratorId, StatusEnum.DELETED)
                .orElseThrow(CollaboratorPortalException::unauthorized);
        AdmissionProcess admission = employmentService.currentAdmission(collaboratorId).orElse(null);
        CollaboratorContact contact = contactRepository
                .findFirstByCollaboratorIdAndPrimaryContactTrueAndStatusNot(collaboratorId, StatusEnum.DELETED)
                .orElse(null);
        CollaboratorAddress address = addressRepository
                .findFirstByCollaboratorIdAndPrimaryAddressTrueAndStatusNot(collaboratorId, StatusEnum.DELETED)
                .orElse(null);
        LocalDate admissionDate = admission != null ? admission.getContractStartDate() : null;

        return CollaboratorPortalProfileResponseDto.builder()
                .name(collaborator.getFullName())
                .socialName(collaborator.getSocialName())
                .cpf(maskCpf(collaborator.getCpf()))
                .birthDate(collaborator.getBirthDate())
                .email(contact != null ? contact.getEmail() : null)
                .phone(contact != null ? contact.getPhone() : null)
                .address(formatAddress(address))
                .companyName(TenantContextHolder.getOptional().map(TenantContext::name).orElse(null))
                .companyCode(companyCodeResolver.resolveCurrent().orElse(null))
                .branchName(branchName(admission != null && admission.getCompanyId() != null
                        ? admission.getCompanyId()
                        : collaborator.getCompanyId()))
                .jobTitle(admission == null || admission.getJobPositionId() == null ? null : jobPositionRepository
                        .findById(admission.getJobPositionId())
                        .map(JobPosition::getTitle)
                        .orElse(null))
                .departmentName(admission == null || admission.getDepartmentId() == null ? null : departmentRepository
                        .findById(admission.getDepartmentId())
                        .map(Department::getName)
                        .orElse(null))
                .admissionDate(admissionDate)
                .workScheduleName(admission == null || admission.getWorkScheduleId() == null ? null : workScheduleRepository
                        .findById(admission.getWorkScheduleId())
                        .map(WorkSchedule::getName)
                        .orElse(null))
                .collaboratorCode(collaborator.getAccessCode())
                .vacation(vacation(collaboratorId, admissionDate))
                .build();
    }

    private CollaboratorPortalProfileResponseDto.Vacation vacation(UUID collaboratorId, LocalDate admissionDate) {
        return VacationEligibilityEvaluator.findFirstEligiblePeriod(
                        admissionDate,
                        LocalDate.now(BUSINESS_ZONE),
                        leaveRequestRepository.findByCollaboratorIdAndStatusNot(collaboratorId, StatusEnum.DELETED))
                .map(period -> CollaboratorPortalProfileResponseDto.Vacation.builder()
                        .entitledDays(period.entitledDays())
                        .acquisitionStart(period.acquisition().start())
                        .acquisitionEnd(period.acquisition().end())
                        .concessiveEnd(period.concessive().end())
                        .status(period.status())
                        .build())
                .orElse(null);
    }

    private String branchName(UUID companyId) {
        if (companyId == null) {
            return null;
        }
        return companyRepository.findById(companyId)
                .map(company -> StringUtils.hasText(company.getTradeName()) ? company.getTradeName() : company.getLegalName())
                .orElse(null);
    }

    /** {@code ***.482.913-**}: o suficiente para conferir, sem expor o CPF inteiro em tela compartilhada. */
    static String maskCpf(String cpf) {
        String digits = cpf == null ? "" : cpf.replaceAll("\\D", "");
        if (digits.length() != 11) {
            return null;
        }
        return "***." + digits.substring(3, 6) + "." + digits.substring(6, 9) + "-**";
    }

    static String formatAddress(CollaboratorAddress address) {
        if (address == null) {
            return null;
        }
        String street = Stream.of(address.getStreet(), address.getNumber(), address.getComplement())
                .filter(StringUtils::hasText)
                .collect(Collectors.joining(", "));
        String city = address.getCity() != null ? address.getCity().getName() : null;
        String state = address.getState() != null ? address.getState().getAbbreviation() : null;
        String place = city != null && state != null ? city + "/" + state : city != null ? city : state;
        String result = Stream.of(street, address.getDistrict(), place)
                .filter(StringUtils::hasText)
                .collect(Collectors.joining(" — "));
        return result.isEmpty() ? null : result;
    }
}
