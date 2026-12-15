package br.com.gesint.modules.rh.person.collaborators.admission.service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import br.com.gesint.core.base.dto.PageableResponseDto;
import br.com.gesint.core.base.service.BaseService;
import br.com.gesint.core.branch.BranchContextHolder;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.util.BrazilianCpfValidator;
import br.com.gesint.modules.dp.offboarding.repository.OffboardingRepository;
import br.com.gesint.modules.dp.organization.department.entity.Department;
import br.com.gesint.modules.dp.organization.department.repository.DepartmentRepository;
import br.com.gesint.modules.dp.organization.department.service.DepartmentManagerDirectory;
import br.com.gesint.modules.rh.person.collaborators.address.service.AddressReferenceResolver;
import br.com.gesint.modules.rh.person.collaborators.admission.dto.AdmissionProcessRequestDto;
import br.com.gesint.modules.rh.person.collaborators.admission.dto.AdmissionProcessResponseDto;
import br.com.gesint.modules.rh.person.collaborators.admission.dto.AdmissionProgress;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionProcess;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionStatusEnum;
import br.com.gesint.modules.rh.person.collaborators.admission.exception.AdmissionProcessException;
import br.com.gesint.modules.rh.person.collaborators.admission.mapper.AdmissionProcessMapper;
import br.com.gesint.modules.rh.person.collaborators.admission.pipeline.service.IAdmissionPipelineService;
import br.com.gesint.modules.rh.person.collaborators.admission.repository.AdmissionProcessRepository;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.rh.person.collaborators.people.service.CollaboratorProfileService;
import br.com.gesint.modules.rh.person.contract.entity.ContractTypeEnum;
import br.com.gesint.modules.rh.person.contract.recess.service.ContractRecessProvisioningService;
import br.com.gesint.modules.rh.person.experience.entity.ExperiencePeriodEnum;
import br.com.gesint.modules.rh.person.experience.service.IExperienceEvaluationService;
import br.com.gesint.modules.rh.person.leave.domain.LeaveAbsenceRules;
import br.com.gesint.modules.rh.person.leave.entity.LeaveAbsenceStatusEnum;
import br.com.gesint.modules.rh.person.leave.entity.LeaveRequest;
import br.com.gesint.modules.rh.person.leave.entity.LeaveTypeEnum;
import br.com.gesint.modules.rh.person.leave.repository.LeaveRequestRepository;
import br.com.gesint.modules.dp.occupationalexam.exam.service.OccupationalExamTriggerService;
import br.com.gesint.modules.root.search.document.SearchDocumentType;
import br.com.gesint.modules.root.search.document.service.ISearchDocumentIndexer;
import br.com.gesint.modules.root.search.service.provider.AdmissionGlobalSearchProvider;
import br.com.gesint.modules.storage.repository.StorageObjectLinkRepository;
import br.com.gesint.modules.storage.service.IStorageService;

@Service
public class AdmissionProcessService
        extends BaseService<AdmissionProcess, AdmissionProcessRequestDto, AdmissionProcessResponseDto>
        implements IAdmissionProcessService {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Sao_Paulo");

    private final AdmissionProcessRepository repository;
    private final AdmissionProcessMapper mapper;
    private final CollaboratorRepository collaboratorRepository;
    private final CollaboratorProfileService collaboratorProfileService;
    private final StorageObjectLinkRepository storageObjectLinkRepository;
    private final IStorageService storageService;
    private final ContractRecessProvisioningService contractRecessProvisioningService;
    private final AddressReferenceResolver addressReferenceResolver;
    private final DepartmentRepository departmentRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final OffboardingRepository offboardingRepository;
    private final ISearchDocumentIndexer searchDocumentIndexer;
    private final OccupationalExamTriggerService occupationalExamTriggerService;
    private final IAdmissionPipelineService admissionPipelineService;
    private final IExperienceEvaluationService experienceEvaluationService;
    private final AdmissionClockAccessService clockAccessService;
    private final DepartmentManagerDirectory departmentManagerDirectory;

    public AdmissionProcessService(
            AdmissionProcessRepository repository,
            AdmissionProcessMapper mapper,
            CollaboratorRepository collaboratorRepository,
            CollaboratorProfileService collaboratorProfileService,
            StorageObjectLinkRepository storageObjectLinkRepository,
            IStorageService storageService,
            ContractRecessProvisioningService contractRecessProvisioningService,
            AddressReferenceResolver addressReferenceResolver,
            DepartmentRepository departmentRepository,
            LeaveRequestRepository leaveRequestRepository,
            OffboardingRepository offboardingRepository,
            ISearchDocumentIndexer searchDocumentIndexer,
            OccupationalExamTriggerService occupationalExamTriggerService,
            IAdmissionPipelineService admissionPipelineService,
            IExperienceEvaluationService experienceEvaluationService,
            AdmissionClockAccessService clockAccessService,
            DepartmentManagerDirectory departmentManagerDirectory) {
        super(repository, mapper::toResponse, mapper::toEntity);
        this.repository = repository;
        this.mapper = mapper;
        this.collaboratorRepository = collaboratorRepository;
        this.collaboratorProfileService = collaboratorProfileService;
        this.storageObjectLinkRepository = storageObjectLinkRepository;
        this.storageService = storageService;
        this.contractRecessProvisioningService = contractRecessProvisioningService;
        this.addressReferenceResolver = addressReferenceResolver;
        this.departmentRepository = departmentRepository;
        this.leaveRequestRepository = leaveRequestRepository;
        this.offboardingRepository = offboardingRepository;
        this.searchDocumentIndexer = searchDocumentIndexer;
        this.occupationalExamTriggerService = occupationalExamTriggerService;
        this.admissionPipelineService = admissionPipelineService;
        this.experienceEvaluationService = experienceEvaluationService;
        this.clockAccessService = clockAccessService;
        this.departmentManagerDirectory = departmentManagerDirectory;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('admission:read')")
    public List<AdmissionProcessResponseDto> findAll() {
        List<AdmissionProcess> entities = repository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED);
        return mapToResponses(entities);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('admission:read')")
    public AdmissionProcessResponseDto findById(UUID id) {
        AdmissionProcess entity = findEntity(id);
        ensureCollaboratorLinked(entity);
        issueClockAccessIfEligible(entity);
        return toEnrichedResponse(entity);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('admission:read')")
    public PageableResponseDto<AdmissionProcessResponseDto> findPage(int page, int size) {
        return findPage(page, size, Map.of());
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('admission:read')")
    public PageableResponseDto<AdmissionProcessResponseDto> findPage(
            int page, int size, Map<String, List<String>> filters) {
        List<AdmissionProcess> entities = repository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED);
        List<AdmissionProcessResponseDto> allRows = mapToResponses(entities);
        Map<String, List<String>> filterOptions = admissionFilterOptions(allRows);
        List<AdmissionProcessResponseDto> filteredRows = allRows.stream()
                .filter(row -> matchesAdmissionFilters(row, filters))
                .toList();
        int safeSize = Math.max(1, size);
        int safePage = Math.max(0, page);
        int fromIndex = Math.min(safePage * safeSize, filteredRows.size());
        int toIndex = Math.min(fromIndex + safeSize, filteredRows.size());
        List<AdmissionProcessResponseDto> content = filteredRows.subList(fromIndex, toIndex);
        int totalPages = filteredRows.isEmpty() ? 0 : (int) Math.ceil((double) filteredRows.size() / safeSize);
        return PageableResponseDto.<AdmissionProcessResponseDto>builder()
                .content(content)
                .page(safePage)
                .size(safeSize)
                .totalElements(filteredRows.size())
                .totalPages(totalPages)
                .filterOptions(filterOptions)
                .build();
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('admission:write')")
    public AdmissionProcessResponseDto create(AdmissionProcessRequestDto request) {
        normalizeRequest(request);
        assertCpfAvailable(request.getCpf(), null, null);
        AdmissionProcess entity = mapper.toEntity(request);
        applyAddressReferences(entity, request);
        entity.setStatus(StatusEnum.ACTIVE);
        applyDefaults(entity);
        applyComputedStatus(entity, null);
        UUID collaboratorId = collaboratorProfileService.syncFromAdmission(request, null);
        entity.setCollaboratorId(collaboratorId);
        occupationalExamTriggerService.ensureAdmissionalPredicted(entity.getCollaboratorId(), entity.getJobPositionId());
        assertAdmissionalExamIfCompleting(entity);
        applyCompletionDates(entity);
        AdmissionProcess saved = repository.save(entity);
        contractRecessProvisioningService.sync(saved);
        syncExperiencePeriod(saved, request.getExperiencePeriod());
        admissionPipelineService.ensureSteps(saved.getId());
        issueClockAccessIfEligible(saved);
        indexAdmission(saved);
        return toEnrichedResponse(saved);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('admission:write')")
    public AdmissionProcessResponseDto update(UUID id, AdmissionProcessRequestDto request) {
        normalizeRequest(request);
        AdmissionProcess entity = findEntity(id);
        assertCpfAvailable(request.getCpf(), id, entity.getCollaboratorId());
        UUID previousPhotoObjectId = entity.getPhotoObjectId();
        mapper.updateEntity(entity, request);
        applyAddressReferences(entity, request);
        applyDefaults(entity);
        applyComputedStatus(entity, id);
        UUID collaboratorId = collaboratorProfileService.syncFromAdmission(request, entity.getCollaboratorId());
        entity.setCollaboratorId(collaboratorId);
        occupationalExamTriggerService.ensureAdmissionalPredicted(entity.getCollaboratorId(), entity.getJobPositionId());
        assertAdmissionalExamIfCompleting(entity);
        applyCompletionDates(entity);
        AdmissionProcess saved = repository.save(entity);
        storageService.releaseReplacedObjectInternal(previousPhotoObjectId, saved.getPhotoObjectId());
        contractRecessProvisioningService.sync(saved);
        syncExperiencePeriod(
                saved,
                request.getExperiencePeriod() != null
                        ? request.getExperiencePeriod()
                        : saved.getExperiencePeriod());
        admissionPipelineService.ensureSteps(saved.getId());
        issueClockAccessIfEligible(saved);
        indexAdmission(saved);
        return toEnrichedResponse(saved);
    }

    private void syncExperiencePeriod(AdmissionProcess admission, String experiencePeriod) {
        ExperiencePeriodEnum period = parseExperiencePeriod(experiencePeriod);
        if (period == ExperiencePeriodEnum.NONE
                && admission.getContractType() == ContractTypeEnum.CLT
                && experiencePeriod == null) {
            return;
        }
        experienceEvaluationService.syncFromAdmission(admission, period);
        repository.save(admission);
    }

    private static ExperiencePeriodEnum parseExperiencePeriod(String value) {
        if (value == null || value.isBlank()) {
            return ExperiencePeriodEnum.NONE;
        }
        try {
            return ExperiencePeriodEnum.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            return ExperiencePeriodEnum.NONE;
        }
    }

    private void assertAdmissionalExamIfCompleting(AdmissionProcess entity) {
        if (entity.getAdmissionStatus() != AdmissionStatusEnum.COMPLETED) {
            return;
        }
        // Aprovacao manual, ou ASO ja registrado, nao pode impedir editar o cadastro.
        if (entity.getManuallyApprovedAt() != null
                || occupationalExamTriggerService.hasRegisteredAdmissional(entity.getCollaboratorId())) {
            return;
        }
        if (!occupationalExamTriggerService.hasAdmissionalFit(entity.getCollaboratorId())) {
            throw AdmissionProcessException.admissionalExamRequired();
        }
    }

    

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('admission:read')")
    public List<AdmissionProcessResponseDto> findAll(StatusEnum status) {
        return super.findAll(status);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('admission:write')")
    public void activate(UUID id) {
        super.activate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('admission:write')")
    public void deactivate(UUID id) {
        super.deactivate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('admission:delete')")
    public void delete(UUID id) {
        super.delete(id);
        searchDocumentIndexer.remove(SearchDocumentType.ADMISSION, id);
    }

    /**
     * A edição do cadastro de pessoa grava a identificação também nas admissões dela.
     * Não passa pelo update da admissão: aquele regrava o colaborador e recalcula o andamento.
     */
    @Transactional
    public void copyIdentityFromCollaborator(Collaborator collaborator) {
        if (collaborator == null || collaborator.getId() == null) {
            return;
        }
        List<AdmissionProcess> admissions =
                repository.findAllByCollaboratorIdAndStatusNot(collaborator.getId(), StatusEnum.DELETED);
        for (AdmissionProcess admission : admissions) {
            if (admission.getAdmissionStatus() == AdmissionStatusEnum.CANCELLED) {
                continue;
            }
            admission.setFullName(collaborator.getFullName());
            admission.setSocialName(collaborator.getSocialName());
            admission.setCpf(collaborator.getCpf());
            admission.setRg(collaborator.getRg());
            admission.setRgIssuer(collaborator.getRgIssuer());
            admission.setRgStateCode(collaborator.getRgStateCode());
            admission.setBirthDate(collaborator.getBirthDate());
            admission.setGender(collaborator.getGender());
            admission.setMaritalStatus(collaborator.getMaritalStatus());
            admission.setMotherName(collaborator.getMotherName());
            admission.setFatherName(collaborator.getFatherName());
            admission.setNationality(collaborator.getNationality());
            admission.setPisPasep(collaborator.getPisPasep());
            indexAdmission(repository.save(admission));
        }
    }

    private void indexAdmission(AdmissionProcess admission) {
        if (admission.getAdmissionStatus() == AdmissionStatusEnum.CANCELLED) {
            searchDocumentIndexer.remove(SearchDocumentType.ADMISSION, admission.getId());
            return;
        }
        String displayName = admission.getSocialName() != null && !admission.getSocialName().isBlank()
                ? admission.getSocialName()
                : admission.getFullName();
        String departmentName = departmentName(admission, loadDepartments(List.of(admission)));
        String searchText = admission.getFullName()
                + (admission.getSocialName() != null ? " " + admission.getSocialName() : "")
                + (admission.getCpf() != null ? " " + admission.getCpf() : "")
                + (departmentName != null ? " " + departmentName : "")
                + (admission.getAdmissionStatus() != null
                        ? " " + admission.getAdmissionStatus().name()
                        : "");
        searchDocumentIndexer.upsert(
                SearchDocumentType.ADMISSION,
                admission.getId(),
                admission.getCompanyId(),
                displayName,
                AdmissionGlobalSearchProvider.subtitle(admission),
                searchText,
                AdmissionGlobalSearchProvider.HREF);
    }

    @Override
    protected AdmissionProcess findEntity(UUID id) {
        return repository.findByIdAndStatusNot(id, StatusEnum.DELETED).orElseThrow(AdmissionProcessException::notFound);
    }

    @Override
    protected void updateEntity(AdmissionProcess entity, AdmissionProcessRequestDto request) {
        mapper.updateEntity(entity, request);
    }

    private void normalizeRequest(AdmissionProcessRequestDto request) {
        if (request.getCpf() != null) {
            request.setCpf(BrazilianCpfValidator.digitsOnly(request.getCpf()));
            if (StringUtils.hasText(request.getCpf()) && !BrazilianCpfValidator.isValid(request.getCpf())) {
                throw AdmissionProcessException.invalidCpf();
            }
        }
        if (request.getPhone() != null) {
            request.setPhone(request.getPhone().replaceAll("\\D", ""));
        }
        if (request.getZipCode() != null) {
            request.setZipCode(request.getZipCode().replaceAll("\\D", ""));
        }
        if (request.getRgIssuer() != null) {
            request.setRgIssuer(request.getRgIssuer().trim());
        }
        if (request.getRgStateCode() != null) {
            request.setRgStateCode(request.getRgStateCode().trim().toUpperCase());
        }
        if (request.getProviderCnpj() != null) {
            request.setProviderCnpj(request.getProviderCnpj().replaceAll("\\D", ""));
        }
        applyContractTypeRules(request);
    }

    private void applyAddressReferences(AdmissionProcess entity, AdmissionProcessRequestDto request) {
        var reference = addressReferenceResolver.resolve(request.getStateId(), request.getCityId());
        entity.setState(reference.state());
        entity.setCity(reference.city());
    }

    private void applyContractTypeRules(AdmissionProcessRequestDto request) {
        if (request.getContractType() == ContractTypeEnum.PJ) {
            if (!StringUtils.hasText(request.getProviderCnpj())
                    || request.getProviderCnpj().length() != 14
                    || !StringUtils.hasText(request.getProviderLegalName())) {
                throw AdmissionProcessException.pjProviderRequired();
            }
            request.setProviderLegalName(request.getProviderLegalName().trim());
            if (request.getProviderTradeName() != null) {
                request.setProviderTradeName(request.getProviderTradeName().trim());
            }
            request.setWorkloadSchedule(null);
            request.setPisPasep(null);
            return;
        }
        request.setProviderCnpj(null);
        request.setProviderLegalName(null);
        request.setProviderTradeName(null);
    }

    /**
     * CPF e unico em todo o tenant (indice {@code idx_collaborator_cpf}), nao por filial.
     * A checagem roda fora do escopo de filial para alinhar com essa restricao.
     */
    private void assertCpfAvailable(String cpf, UUID excludeAdmissionId, UUID linkedCollaboratorId) {
        if (!StringUtils.hasText(cpf)) {
            return;
        }
        BranchContextHolder.runUnscoped(() -> {
            UUID collaboratorToIgnore = linkedCollaboratorId;
            if (collaboratorToIgnore == null && excludeAdmissionId != null) {
                collaboratorToIgnore = repository
                        .findByIdAndStatusNot(excludeAdmissionId, StatusEnum.DELETED)
                        .map(AdmissionProcess::getCollaboratorId)
                        .orElse(null);
                // Update sem vínculo: permite o colaborador já existente com o mesmo CPF (será religado no sync).
                if (collaboratorToIgnore == null) {
                    collaboratorToIgnore = collaboratorRepository
                            .findByCpfAndStatusNot(cpf, StatusEnum.DELETED)
                            .map(Collaborator::getId)
                            .orElse(null);
                }
            }

            UUID ignoredCollaboratorId = collaboratorToIgnore;
            collaboratorRepository.findByCpfAndStatusNot(cpf, StatusEnum.DELETED).ifPresent(c -> {
                if (ignoredCollaboratorId != null && ignoredCollaboratorId.equals(c.getId())) {
                    return;
                }
                throw AdmissionProcessException.cpfAlreadyExists();
            });

            var admissionWithCpf = excludeAdmissionId == null
                    ? repository.findByCpfAndStatusNot(cpf, StatusEnum.DELETED)
                    : repository.findByCpfAndStatusNotAndIdNot(cpf, StatusEnum.DELETED, excludeAdmissionId);
            admissionWithCpf.ifPresent(a -> {
                throw AdmissionProcessException.cpfAlreadyExists();
            });
            return null;
        });
    }

    /**
     * Garante vínculo admissão → colaborador. Dados legados podem ter {@code collaboratorId} nulo
     * mesmo com cadastro completo; exames ocupacionais dependem desse id.
     */
    private void ensureCollaboratorLinked(AdmissionProcess entity) {
        if (entity.getCollaboratorId() != null) {
            return;
        }
        if (!StringUtils.hasText(entity.getCpf())
                || !StringUtils.hasText(entity.getFullName())
                || entity.getBirthDate() == null) {
            return;
        }
        UUID collaboratorId = collaboratorProfileService.syncFromAdmission(mapper.toRequest(entity), null);
        entity.setCollaboratorId(collaboratorId);
        repository.save(entity);
        occupationalExamTriggerService.ensureAdmissionalPredicted(collaboratorId, entity.getJobPositionId());
        indexAdmission(entity);
    }

    private void applyDefaults(AdmissionProcess entity) {
        if (entity.getStartedAt() == null) {
            entity.setStartedAt(LocalDate.now());
        }
        if (entity.getNationality() == null || entity.getNationality().isBlank()) {
            entity.setNationality("Brasileiro");
        }
        if (!StringUtils.hasText(entity.getExperienceStatus())) {
            entity.setExperienceStatus("NONE");
        }
    }

    private void applyCompletionDates(AdmissionProcess entity) {
        if (entity.getAdmissionStatus() == AdmissionStatusEnum.COMPLETED && entity.getCompletedAt() == null) {
            entity.setCompletedAt(LocalDate.now());
        }
        if (entity.getAdmissionStatus() != AdmissionStatusEnum.COMPLETED) {
            entity.setCompletedAt(null);
        }
    }

    private void applyComputedStatus(AdmissionProcess entity, UUID admissionId) {
        long documentCount = 0;
        long contractDocumentCount = 0;
        if (admissionId != null) {
            var links = storageObjectLinkRepository.findAllByEntityTypeAndEntityIdAndStatusNot(
                    "admission_process", admissionId, StatusEnum.DELETED);
            documentCount = links.stream()
                    .filter(l -> "DOCUMENT".equalsIgnoreCase(l.getLinkRole()))
                    .count();
            contractDocumentCount = links.stream()
                    .filter(l -> "CONTRACT".equalsIgnoreCase(l.getLinkRole()))
                    .count();
        }
        entity.setAdmissionStatus(resolveComputedStatus(entity, documentCount, contractDocumentCount));
    }

    private AdmissionProgress evaluateProgress(AdmissionProcess entity, UUID admissionId) {
        long documentCount = 0;
        long contractDocumentCount = 0;
        if (admissionId != null) {
            AdmissionAttachmentCounts counts = loadAttachmentCounts(admissionId);
            documentCount = counts.documentCount();
            contractDocumentCount = counts.contractDocumentCount();
        }
        AdmissionProgress progress = AdmissionProgressEvaluator.evaluate(entity, documentCount, contractDocumentCount);
        AdmissionStatusEnum status = resolveComputedStatus(entity, documentCount, contractDocumentCount);
        return new AdmissionProgress(
                status, progress.completedStepCount(), progress.requiredStepCount(), progress.completedStepIds());
    }

    private AdmissionStatusEnum resolveComputedStatus(
            AdmissionProcess entity, long documentCount, long contractDocumentCount) {
        // Aprovacao manual na esteira fixa COMPLETED mesmo com docs/ASO incompletos.
        if (entity.getManuallyApprovedAt() != null) {
            return AdmissionStatusEnum.COMPLETED;
        }
        AdmissionStatusEnum status = AdmissionProgressEvaluator.evaluate(entity, documentCount, contractDocumentCount)
                .status();
        // Salvar edita o cadastro; conclusao exige ASO admissional APTA — nao bloqueia o save.
        if (status == AdmissionStatusEnum.COMPLETED
                && !occupationalExamTriggerService.hasAdmissionalFit(entity.getCollaboratorId())) {
            return AdmissionStatusEnum.IN_PROGRESS;
        }
        return status;
    }

    private List<AdmissionProcessResponseDto> mapToResponses(List<AdmissionProcess> entities) {
        if (entities.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = entities.stream().map(AdmissionProcess::getId).toList();
        Map<UUID, Department> departments = loadDepartments(entities);
        Map<UUID, Collaborator> collaborators = loadCollaborators(entities);
        List<UUID> collaboratorIds = collaboratorIds(entities);
        var inVacationIds = loadActiveVacationCollaboratorIds(collaboratorIds);
        var absenceFlags = loadAbsenceFlags(collaboratorIds);
        var offboardedIds = loadOffboardedCollaboratorIds(collaboratorIds);
        var links = storageObjectLinkRepository.findAllByEntityTypeAndEntityIdInAndStatusNot(
                "admission_process", ids, StatusEnum.DELETED);
        Map<UUID, String> managerNames = responsibleManagerNames(entities, departments);
        return entities.stream()
                .map(entity -> {
                    AdmissionAttachmentCounts counts = AdmissionAttachmentCounts.fromLinks(links, entity.getId());
                    AdmissionProgress progress = AdmissionProgressEvaluator.evaluate(
                            entity, counts.documentCount(), counts.contractDocumentCount());
                    AdmissionStatusEnum status = resolveComputedStatus(
                            entity, counts.documentCount(), counts.contractDocumentCount());
                    return mapper.toResponse(
                            entity,
                            status,
                            progress.completedStepCount(),
                            progress.requiredStepCount(),
                            progress.completedStepIds(),
                            departmentName(entity, departments),
                            collaboratorStatus(entity, collaborators, offboardedIds),
                            entity.getCollaboratorId() != null && inVacationIds.contains(entity.getCollaboratorId()),
                            entity.getCollaboratorId() != null
                                    && absenceFlags.registered().contains(entity.getCollaboratorId()),
                            entity.getCollaboratorId() != null
                                    && absenceFlags.active().contains(entity.getCollaboratorId()),
                            collaboratorAccessCode(entity, collaborators))
                            .toBuilder()
                            .responsibleManagerNames(managerNames.get(entity.getId()))
                            .build();
                })
                .toList();
    }

    private AdmissionProcessResponseDto toEnrichedResponse(AdmissionProcess entity) {
        AdmissionProgress progress = evaluateProgress(entity, entity.getId());
        Map<UUID, Department> departments = loadDepartments(List.of(entity));
        Map<UUID, Collaborator> collaborators = loadCollaborators(List.of(entity));
        List<UUID> collaboratorIds = collaboratorIds(List.of(entity));
        var inVacationIds = loadActiveVacationCollaboratorIds(collaboratorIds);
        var absenceFlags = loadAbsenceFlags(collaboratorIds);
        var offboardedIds = loadOffboardedCollaboratorIds(collaboratorIds);
        return mapper.toResponse(
                entity,
                progress.status(),
                progress.completedStepCount(),
                progress.requiredStepCount(),
                progress.completedStepIds(),
                departmentName(entity, departments),
                collaboratorStatus(entity, collaborators, offboardedIds),
                entity.getCollaboratorId() != null && inVacationIds.contains(entity.getCollaboratorId()),
                entity.getCollaboratorId() != null
                        && absenceFlags.registered().contains(entity.getCollaboratorId()),
                entity.getCollaboratorId() != null
                        && absenceFlags.active().contains(entity.getCollaboratorId()),
                collaboratorAccessCode(entity, collaborators))
                .toBuilder()
                .responsibleManagerNames(responsibleManagerNames(List.of(entity), departments).get(entity.getId()))
                .build();
    }

    /** Gestor responsavel de cada admissao, pelo departamento (regra em DepartmentManagerDirectory). */
    private Map<UUID, String> responsibleManagerNames(
            List<AdmissionProcess> entities, Map<UUID, Department> departments) {
        var loader = departmentManagerDirectory.cachedDepartmentLoader(departments.values());
        Map<UUID, List<UUID>> managerIdsByAdmission = new java.util.HashMap<>();
        Set<UUID> allManagerIds = new java.util.HashSet<>();
        for (AdmissionProcess entity : entities) {
            if (entity.getDepartmentId() == null) {
                continue;
            }
            List<UUID> managerIds =
                    departmentManagerDirectory.managerIdsFor(entity.getDepartmentId(), entity.getCollaboratorId(), loader);
            if (!managerIds.isEmpty()) {
                managerIdsByAdmission.put(entity.getId(), managerIds);
                allManagerIds.addAll(managerIds);
            }
        }
        if (allManagerIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, String> names = departmentManagerDirectory.collaboratorNames(allManagerIds);
        Map<UUID, String> result = new java.util.HashMap<>();
        managerIdsByAdmission.forEach((admissionId, managerIds) -> {
            String joined = departmentManagerDirectory.joinNames(managerIds, names);
            if (joined != null) {
                result.put(admissionId, joined);
            }
        });
        return result;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('admission:read', 'collaborator:read')")
    public Optional<AdmissionProcessResponseDto> findCurrentByCollaborator(UUID collaboratorId) {
        if (collaboratorId == null) {
            return Optional.empty();
        }
        return repository.findAllByCollaboratorIdAndStatusNot(collaboratorId, StatusEnum.DELETED).stream()
                .filter(admission -> admission.getAdmissionStatus() != AdmissionStatusEnum.CANCELLED)
                .max(Comparator.comparing(
                        AdmissionProcess::getCreatedAt, Comparator.nullsFirst(Comparator.naturalOrder())))
                .map(this::toEnrichedResponse);
    }

    @Override
    @Transactional
    public void grantClockAccessAfterAdmissionalExam(UUID collaboratorId) {
        if (collaboratorId == null) {
            return;
        }
        List<AdmissionProcess> admissions =
                repository.findAllByCollaboratorIdAndStatusNot(collaboratorId, StatusEnum.DELETED);
        for (AdmissionProcess admission : admissions) {
            if (admission.getAdmissionStatus() == AdmissionStatusEnum.CANCELLED) {
                continue;
            }
            AdmissionAttachmentCounts counts = loadAttachmentCounts(admission.getId());
            AdmissionStatusEnum next = resolveComputedStatus(
                    admission, counts.documentCount(), counts.contractDocumentCount());
            if (next == AdmissionStatusEnum.COMPLETED
                    && admission.getAdmissionStatus() != AdmissionStatusEnum.COMPLETED) {
                admission.setAdmissionStatus(AdmissionStatusEnum.COMPLETED);
                applyCompletionDates(admission);
                repository.save(admission);
            }
            issueClockAccessIfEligible(admission);
        }
    }

    @Override
    @Transactional
    public void revertAdmissionAfterAdmissionalExamRemoval(UUID collaboratorId) {
        if (collaboratorId == null
                || occupationalExamTriggerService.hasRegisteredAdmissional(collaboratorId)) {
            return;
        }
        List<AdmissionProcess> admissions =
                repository.findAllByCollaboratorIdAndStatusNot(collaboratorId, StatusEnum.DELETED);
        for (AdmissionProcess admission : admissions) {
            if (admission.getAdmissionStatus() == AdmissionStatusEnum.CANCELLED) {
                continue;
            }
            boolean changed = false;
            if (admission.getManuallyApprovedAt() != null || admission.getManuallyApprovedBy() != null) {
                admission.setManuallyApprovedAt(null);
                admission.setManuallyApprovedBy(null);
                changed = true;
            }
            AdmissionAttachmentCounts counts = loadAttachmentCounts(admission.getId());
            AdmissionStatusEnum next = resolveComputedStatus(
                    admission, counts.documentCount(), counts.contractDocumentCount());
            if (admission.getAdmissionStatus() != next) {
                admission.setAdmissionStatus(next);
                changed = true;
            }
            if (!changed) {
                continue;
            }
            applyCompletionDates(admission);
            repository.save(admission);
            indexAdmission(admission);
        }
    }

    @Override
    @Transactional
    @PreAuthorize("hasAnyAuthority('admission:write', 'admission:pipeline')")
    public String issueClockAccess(UUID admissionId) {
        AdmissionProcess admission = findEntity(admissionId);
        String code = clockAccessService.issue(admission);
        if (!StringUtils.hasText(code)) {
            throw AdmissionProcessException.clockAccessIdentityRequired();
        }
        return code;
    }

    private void issueClockAccessIfEligible(AdmissionProcess admission) {
        if (admission.getManuallyApprovedAt() != null
                || admission.getAdmissionStatus() == AdmissionStatusEnum.COMPLETED) {
            clockAccessService.issue(admission);
        }
    }

    private static String collaboratorAccessCode(AdmissionProcess entity, Map<UUID, Collaborator> collaborators) {
        if (entity.getCollaboratorId() == null) {
            return null;
        }
        Collaborator collaborator = collaborators.get(entity.getCollaboratorId());
        if (collaborator == null || collaborator.getAccessCode() == null || collaborator.getAccessCode().isBlank()) {
            return null;
        }
        return collaborator.getAccessCode();
    }

    private Map<String, List<String>> admissionFilterOptions(List<AdmissionProcessResponseDto> rows) {
        return Map.of(
                "admissionStatus",
                        distinctFilterValues(
                                rows,
                                row -> row.getAdmissionStatus() != null
                                        ? row.getAdmissionStatus().name()
                                        : null),
                "departmentName", distinctFilterValues(rows, AdmissionProcessResponseDto::getDepartmentName));
    }

    private static List<String> distinctFilterValues(
            List<AdmissionProcessResponseDto> rows, Function<AdmissionProcessResponseDto, String> mapper) {
        return rows.stream()
                .map(mapper)
                .filter(value -> value != null && !value.isBlank())
                .distinct()
                .sorted(Comparator.naturalOrder())
                .toList();
    }

    private static boolean matchesAdmissionFilters(AdmissionProcessResponseDto row, Map<String, List<String>> filters) {
        if (filters == null || filters.isEmpty()) {
            return true;
        }
        return filters.entrySet().stream()
                .allMatch(entry -> matchesAdmissionFilter(row, entry.getKey(), entry.getValue()));
    }

    private static boolean matchesAdmissionFilter(
            AdmissionProcessResponseDto row, String field, List<String> acceptedValues) {
        if (acceptedValues == null || acceptedValues.isEmpty()) {
            return true;
        }
        return switch (field) {
            case "profileStatus" -> acceptedValues.stream().anyMatch(value -> matchesProfileStatus(row, value));
            case "admissionTags" -> admissionTags(row).stream().anyMatch(acceptedValues::contains);
            case "code" -> matchesContains(
                    acceptedValues, row.getCode() != null ? row.getCode().toString() : null);
            case "fullName" -> matchesContains(acceptedValues, row.getFullName());
            case "admissionStatus" -> acceptedValues.contains(
                    row.getAdmissionStatus() != null ? row.getAdmissionStatus().name() : null);
            case "expectedStartDate" -> acceptedValues.contains(
                    row.getExpectedStartDate() != null
                            ? row.getExpectedStartDate().toString()
                            : null);
            case "departmentName" -> acceptedValues.contains(row.getDepartmentName());
            case "responsibleManagerNames" -> matchesContains(acceptedValues, row.getResponsibleManagerNames());
            default -> true;
        };
    }

    private static boolean matchesContains(List<String> acceptedValues, String value) {
        String normalizedValue = value != null ? value.toLowerCase() : "";
        return acceptedValues.stream()
                .map(String::toLowerCase)
                .anyMatch(normalizedValue::contains);
    }

    private static boolean matchesProfileStatus(AdmissionProcessResponseDto row, String value) {
        if ("INACTIVE".equals(value)) {
            return row.getCollaboratorStatus() == StatusEnum.INACTIVE;
        }
        if ("ACTIVE".equals(value)) {
            return row.getCollaboratorStatus() != StatusEnum.INACTIVE;
        }
        return true;
    }

    private static List<String> admissionTags(AdmissionProcessResponseDto row) {
        java.util.ArrayList<String> tags = new java.util.ArrayList<>();
        if (row.getCollaboratorStatus() == StatusEnum.INACTIVE) {
            tags.add("DISMISSED");
        }
        if (row.isInVacation()) {
            tags.add("IN_VACATION");
        }
        if (row.isOnLeaveActive()) {
            tags.add("ON_LEAVE");
        }
        return tags;
    }

    private Map<UUID, Department> loadDepartments(List<AdmissionProcess> entities) {
        List<UUID> departmentIds = entities.stream()
                .map(AdmissionProcess::getDepartmentId)
                .filter(id -> id != null)
                .distinct()
                .toList();
        if (departmentIds.isEmpty()) {
            return Map.of();
        }
        return departmentRepository.findAllById(departmentIds).stream()
                .collect(Collectors.toMap(Department::getId, Function.identity()));
    }

    private static String departmentName(AdmissionProcess entity, Map<UUID, Department> departments) {
        Department department = entity.getDepartmentId() != null ? departments.get(entity.getDepartmentId()) : null;
        return department != null && department.getStatus() != StatusEnum.DELETED ? department.getName() : null;
    }

    private Map<UUID, Collaborator> loadCollaborators(List<AdmissionProcess> entities) {
        List<UUID> collaboratorIds = collaboratorIds(entities);
        if (collaboratorIds.isEmpty()) {
            return Map.of();
        }
        return collaboratorRepository.findAllById(collaboratorIds).stream()
                .filter(collaborator -> collaborator.getStatus() != StatusEnum.DELETED)
                .collect(Collectors.toMap(Collaborator::getId, Function.identity()));
    }

    private static List<UUID> collaboratorIds(List<AdmissionProcess> entities) {
        return entities.stream()
                .map(AdmissionProcess::getCollaboratorId)
                .filter(id -> id != null)
                .distinct()
                .toList();
    }

    private Set<UUID> loadActiveVacationCollaboratorIds(List<UUID> collaboratorIds) {
        if (collaboratorIds.isEmpty()) {
            return Set.of();
        }
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        return leaveRequestRepository
                .findApprovedByCollaboratorInAndTypeOverlapping(
                        collaboratorIds, LeaveTypeEnum.VACATION, today, today, StatusEnum.DELETED)
                .stream()
                .map(LeaveRequest::getCollaboratorId)
                .collect(Collectors.toSet());
    }

    /**
     * @param registered colaboradores com qualquer afastamento aprovado/validado (qualquer data) — alimenta o flag
     *     {@code onLeave}, preservado como informacao historica.
     * @param active subconjunto cujo afastamento esta vigente hoje — alimenta o flag {@code onLeaveActive} e o filtro.
     */
    private record AbsenceFlags(Set<UUID> registered, Set<UUID> active) {}

    private AbsenceFlags loadAbsenceFlags(List<UUID> collaboratorIds) {
        if (collaboratorIds.isEmpty()) {
            return new AbsenceFlags(Set.of(), Set.of());
        }
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        List<LeaveRequest> absences = leaveRequestRepository.findRegisteredAbsencesByCollaboratorIn(
                collaboratorIds, LeaveTypeEnum.VACATION, approvedAbsenceStatuses(), StatusEnum.DELETED);
        Set<UUID> registered =
                absences.stream().map(LeaveRequest::getCollaboratorId).collect(Collectors.toSet());
        Set<UUID> active = absences.stream()
                .filter(absence -> absence.getStartDate() != null
                        && absence.getEndDate() != null
                        && !absence.getStartDate().isAfter(today)
                        && !absence.getEndDate().isBefore(today))
                .map(LeaveRequest::getCollaboratorId)
                .collect(Collectors.toSet());
        return new AbsenceFlags(registered, active);
    }

    private static List<LeaveAbsenceStatusEnum> approvedAbsenceStatuses() {
        return Arrays.stream(LeaveAbsenceStatusEnum.values())
                .filter(LeaveAbsenceRules::isApprovedAbsenceStatus)
                .toList();
    }

    private Set<UUID> loadOffboardedCollaboratorIds(List<UUID> collaboratorIds) {
        if (collaboratorIds.isEmpty()) {
            return Set.of();
        }
        return offboardingRepository.findOffboardedCollaboratorIdsIn(collaboratorIds, StatusEnum.DELETED).stream()
                .collect(Collectors.toSet());
    }

    private static StatusEnum collaboratorStatus(
            AdmissionProcess entity, Map<UUID, Collaborator> collaborators, Set<UUID> offboardedIds) {
        if (entity.getCollaboratorId() != null && offboardedIds.contains(entity.getCollaboratorId())) {
            return StatusEnum.INACTIVE;
        }
        Collaborator collaborator =
                entity.getCollaboratorId() != null ? collaborators.get(entity.getCollaboratorId()) : null;
        return collaborator != null ? collaborator.getStatus() : null;
    }

    private AdmissionAttachmentCounts loadAttachmentCounts(UUID admissionId) {
        if (admissionId == null) {
            return AdmissionAttachmentCounts.ZERO;
        }
        var links = storageObjectLinkRepository.findAllByEntityTypeAndEntityIdAndStatusNot(
                "admission_process", admissionId, StatusEnum.DELETED);
        return AdmissionAttachmentCounts.fromLinks(links, admissionId);
    }
}
