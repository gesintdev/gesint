package br.com.gesint.modules.dp.organization.jobposition.service;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.base.dto.PageableResponseDto;
import br.com.gesint.core.base.service.BaseService;
import br.com.gesint.core.branch.BranchCatalogScopeApplier;
import br.com.gesint.core.branch.BranchCatalogScopes;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.util.TextSearchUtils;
import br.com.gesint.modules.dp.organization.department.entity.Department;
import br.com.gesint.modules.dp.organization.department.repository.DepartmentRepository;
import br.com.gesint.modules.dp.organization.jobposition.dto.JobPositionRequestDto;
import br.com.gesint.modules.dp.organization.jobposition.dto.JobPositionResponseDto;
import br.com.gesint.modules.dp.organization.jobposition.entity.JobPosition;
import br.com.gesint.modules.dp.organization.jobposition.entity.JobPositionNatureEnum;
import br.com.gesint.modules.dp.organization.jobposition.exception.JobPositionException;
import br.com.gesint.modules.dp.organization.jobposition.mapper.JobPositionMapper;
import br.com.gesint.modules.dp.organization.jobposition.repository.JobPositionRepository;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralProfileRequestDto;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralProfileResponseDto;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralTraitsDto;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.service.IJobPositionBehavioralProfileService;
import br.com.gesint.modules.dp.organization.jobpositioncompetency.dto.JobPositionCompetencyInputDto;
import br.com.gesint.modules.dp.organization.jobpositioncompetency.dto.JobPositionCompetencyRequestDto;
import br.com.gesint.modules.dp.organization.jobpositioncompetency.service.IJobPositionCompetencyService;
import br.com.gesint.modules.dp.organization.jobpositionsalarytable.dto.JobPositionSalaryTableInputDto;
import br.com.gesint.modules.dp.organization.jobpositionsalarytable.dto.JobPositionSalaryTableRequestDto;
import br.com.gesint.modules.dp.organization.jobpositionsalarytable.service.IJobPositionSalaryTableService;
import br.com.gesint.modules.root.search.document.SearchDocumentType;
import br.com.gesint.modules.root.search.document.service.ISearchDocumentIndexer;
import br.com.gesint.modules.root.search.service.provider.JobPositionGlobalSearchProvider;

@Service
public class JobPositionService extends BaseService<JobPosition, JobPositionRequestDto, JobPositionResponseDto>
        implements IJobPositionService {

    private final JobPositionRepository repository;
    private final JobPositionMapper mapper;
    private final DepartmentRepository departmentRepository;
    private final ISearchDocumentIndexer searchDocumentIndexer;
    private final BranchCatalogScopeApplier branchCatalogScopeApplier;
    private final IJobPositionBehavioralProfileService behavioralProfileService;
    private final IJobPositionCompetencyService competencyService;
    private final IJobPositionSalaryTableService salaryTableService;

    public JobPositionService(
            JobPositionRepository repository,
            JobPositionMapper mapper,
            DepartmentRepository departmentRepository,
            ISearchDocumentIndexer searchDocumentIndexer,
            BranchCatalogScopeApplier branchCatalogScopeApplier,
            IJobPositionBehavioralProfileService behavioralProfileService,
            IJobPositionCompetencyService competencyService,
            IJobPositionSalaryTableService salaryTableService) {
        super(repository, mapper::toResponse, mapper::toEntity);
        this.repository = repository;
        this.mapper = mapper;
        this.departmentRepository = departmentRepository;
        this.searchDocumentIndexer = searchDocumentIndexer;
        this.branchCatalogScopeApplier = branchCatalogScopeApplier;
        this.behavioralProfileService = behavioralProfileService;
        this.competencyService = competencyService;
        this.salaryTableService = salaryTableService;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('jobposition:read')")
    public List<JobPositionResponseDto> findAll() {
        return toResponses(repository.findAllByStatusOrderByCreatedAtDesc(StatusEnum.ACTIVE));
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('jobposition:read')")
    public JobPositionResponseDto findById(UUID id) {
        return toDetailResponse(findEntity(id), null);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('jobposition:read')")
    public PageableResponseDto<JobPositionResponseDto> findPage(int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<JobPosition> result = repository.findAllByStatus(StatusEnum.ACTIVE, pageable);
        List<JobPositionResponseDto> content = toResponses(result.getContent());
        return PageableResponseDto.<JobPositionResponseDto>builder()
                .content(content)
                .page(page)
                .size(size)
                .totalElements(result.getTotalElements())
                .totalPages(result.getTotalPages())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('jobposition:read')")
    public PageableResponseDto<JobPositionResponseDto> search(
            int page, int size, String title, String cboCode, UUID departmentId, JobPositionNatureEnum nature) {
        Pageable pageable = PageRequest.of(page, size);
        Page<JobPosition> result = repository.search(
                StatusEnum.DELETED,
                TextSearchUtils.toLikePattern(title),
                TextSearchUtils.toLikePattern(cboCode),
                departmentId,
                nature,
                pageable);
        List<JobPositionResponseDto> content = toResponses(result.getContent());
        return PageableResponseDto.<JobPositionResponseDto>builder()
                .content(content)
                .page(page)
                .size(size)
                .totalElements(result.getTotalElements())
                .totalPages(result.getTotalPages())
                .build();
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('jobposition:write')")
    public JobPositionResponseDto create(JobPositionRequestDto request) {
        JobPosition entity = mapper.toEntity(request);
        entity.setStatus(StatusEnum.ACTIVE);
        branchCatalogScopeApplier.apply(
                entity, BranchCatalogScopes.resolveCompanyId(request.getCompanyId(), request.getSharedAcrossBranches()));
        JobPosition saved = repository.save(entity);
        attachCompetencies(saved.getId(), request.getCompetencies());
        attachSalaryTable(saved.getId(), request.getSalaryTable());
        indexJobPosition(findEntity(saved.getId()));
        return toDetailResponse(saved, request.getBehavioralProfile());
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('jobposition:write')")
    public JobPositionResponseDto update(UUID id, JobPositionRequestDto request) {
        JobPosition entity = findEntity(id);
        mapper.updateEntity(entity, request);
        branchCatalogScopeApplier.apply(
                entity, BranchCatalogScopes.resolveCompanyId(request.getCompanyId(), request.getSharedAcrossBranches()));
        JobPosition saved = repository.save(entity);
        indexJobPosition(entity);
        return toDetailResponse(saved, request.getBehavioralProfile());
    }

    /** Grava as competências do cadastro novo na mesma transação do cargo. */
    private void attachCompetencies(UUID jobPositionId, List<JobPositionCompetencyInputDto> competencies) {
        if (competencies == null || competencies.isEmpty()) {
            return;
        }
        for (JobPositionCompetencyInputDto input : competencies) {
            JobPositionCompetencyRequestDto child = new JobPositionCompetencyRequestDto();
            child.setJobPositionId(jobPositionId);
            child.setCompetencyId(input.getCompetencyId());
            child.setExpectedLevel(input.getExpectedLevel());
            child.setUsedIn(input.getUsedIn() == null ? List.of() : input.getUsedIn());
            child.setValidFrom(input.getValidFrom());
            child.setValidUntil(input.getValidUntil());
            competencyService.create(child);
        }
    }

    /** Grava a tabela salarial do cadastro novo na mesma transação do cargo. */
    private void attachSalaryTable(UUID jobPositionId, JobPositionSalaryTableInputDto input) {
        if (input == null) {
            return;
        }
        JobPositionSalaryTableRequestDto child = new JobPositionSalaryTableRequestDto();
        child.setJobPositionId(jobPositionId);
        child.setName(input.getName());
        child.setValidFrom(input.getValidFrom());
        child.setValidUntil(input.getValidUntil());
        child.setItems(input.getItems());
        salaryTableService.create(child);
    }

    /**
     * Detalhe do cargo com o perfil comportamental. Com {@code behavioralTraits} informado, cria ou
     * atualiza o perfil na mesma transacao do cargo. Chama o service do perfil pela interface (proxy)
     * para valer RBAC e a trilha de auditoria.
     */
    private JobPositionResponseDto toDetailResponse(JobPosition entity, JobPositionBehavioralTraitsDto behavioralTraits) {
        Optional<JobPositionBehavioralProfileResponseDto> current =
                behavioralProfileService.findByJobPositionId(entity.getId());
        JobPositionBehavioralProfileResponseDto behavioralProfile = current.orElse(null);
        if (behavioralTraits != null) {
            JobPositionBehavioralProfileRequestDto request =
                    JobPositionBehavioralProfileRequestDto.of(entity.getId(), behavioralTraits);
            behavioralProfile = current
                    .map(existing -> behavioralProfileService.update(existing.getId(), request))
                    .orElseGet(() -> behavioralProfileService.create(request));
        }
        String departmentName = entity.getDepartmentId() == null
                ? null
                : loadDepartmentNames(List.of(entity.getDepartmentId())).get(entity.getDepartmentId());
        return mapper.toResponse(entity, departmentName, behavioralProfile);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('jobposition:read')")
    public List<JobPositionResponseDto> findAll(StatusEnum status) {
        StatusEnum resolved = status == null ? StatusEnum.ACTIVE : status;
        return toResponses(repository.findAllByStatusOrderByCreatedAtDesc(resolved));
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('jobposition:write')")
    public void activate(UUID id) {
        super.activate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('jobposition:write')")
    public void deactivate(UUID id) {
        super.deactivate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('jobposition:delete')")
    public void delete(UUID id) {
        super.delete(id);
        searchDocumentIndexer.remove(SearchDocumentType.JOB_POSITION, id);
    }

    private void indexJobPosition(JobPosition jobPosition) {
        String subtitle = jobPosition.getCboCode() != null && !jobPosition.getCboCode().isBlank()
                ? "CBO " + jobPosition.getCboCode()
                : null;
        String searchText = jobPosition.getTitle()
                + (jobPosition.getCboCode() != null ? " " + jobPosition.getCboCode() : "");
        searchDocumentIndexer.upsert(
                SearchDocumentType.JOB_POSITION,
                jobPosition.getId(),
                jobPosition.getCompanyId(),
                jobPosition.getTitle(),
                subtitle,
                searchText,
                JobPositionGlobalSearchProvider.HREF);
    }

    @Override
    protected JobPosition findEntity(UUID id) {
        return repository.findByIdAndStatusNot(id, StatusEnum.DELETED).orElseThrow(JobPositionException::notFound);
    }

    @Override
    protected void updateEntity(JobPosition entity, JobPositionRequestDto request) {
        mapper.updateEntity(entity, request);
    }

    private List<JobPositionResponseDto> toResponses(Collection<JobPosition> entities) {
        Map<UUID, String> names = loadDepartmentNames(
                entities.stream().map(JobPosition::getDepartmentId).toList());
        return entities.stream()
                .map(entity -> mapper.toResponse(
                        entity,
                        entity.getDepartmentId() == null ? null : names.get(entity.getDepartmentId())))
                .toList();
    }

    private Map<UUID, String> loadDepartmentNames(Collection<UUID> departmentIds) {
        List<UUID> ids = departmentIds.stream().filter(Objects::nonNull).distinct().toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        return departmentRepository.findAllById(ids).stream()
                .filter(department -> department.getStatus() != StatusEnum.DELETED)
                .collect(Collectors.toMap(Department::getId, Department::getName, (a, b) -> a));
    }
}
