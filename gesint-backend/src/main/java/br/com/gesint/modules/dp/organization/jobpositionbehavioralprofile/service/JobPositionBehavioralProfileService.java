package br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.base.dto.PageableResponseDto;
import br.com.gesint.core.base.service.BaseService;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.dp.organization.jobposition.entity.JobPosition;
import br.com.gesint.modules.dp.organization.jobposition.exception.JobPositionException;
import br.com.gesint.modules.dp.organization.jobposition.repository.JobPositionRepository;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralProfileRequestDto;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralProfileResponseDto;import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.entity.JobPositionBehavioralProfile;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.exception.JobPositionBehavioralProfileException;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.mapper.JobPositionBehavioralProfileMapper;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.repository.JobPositionBehavioralProfileRepository;

@Service
public class JobPositionBehavioralProfileService
        extends BaseService<
                JobPositionBehavioralProfile,
                JobPositionBehavioralProfileRequestDto,
                JobPositionBehavioralProfileResponseDto>
        implements IJobPositionBehavioralProfileService {

    private final JobPositionBehavioralProfileRepository repository;
    private final JobPositionBehavioralProfileMapper mapper;
    private final JobPositionRepository jobPositionRepository;

    public JobPositionBehavioralProfileService(
            JobPositionBehavioralProfileRepository repository,
            JobPositionBehavioralProfileMapper mapper,
            JobPositionRepository jobPositionRepository) {
        super(repository, mapper::toResponse, mapper::toEntity);
        this.repository = repository;
        this.mapper = mapper;
        this.jobPositionRepository = jobPositionRepository;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('jobposition:read')")
    public List<JobPositionBehavioralProfileResponseDto> findAll() {
        return super.findAll();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('jobposition:read')")
    public List<JobPositionBehavioralProfileResponseDto> findAll(StatusEnum status) {
        return super.findAll(status);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('jobposition:read')")
    public JobPositionBehavioralProfileResponseDto findById(UUID id) {
        return super.findById(id);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('jobposition:read')")
    public PageableResponseDto<JobPositionBehavioralProfileResponseDto> findPage(int page, int size) {
        return super.findPage(page, size);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('jobposition:read')")
    public Optional<JobPositionBehavioralProfileResponseDto> findByJobPositionId(UUID jobPositionId) {
        return repository
                .findFirstByJobPositionIdAndStatusNot(jobPositionId, StatusEnum.DELETED)
                .map(mapper::toResponse);
    }

    /** Um perfil por cargo; o escopo de filial e o mesmo do cargo. */
    @Override
    @Transactional
    @PreAuthorize("hasAuthority('jobposition:write')")
    public JobPositionBehavioralProfileResponseDto create(JobPositionBehavioralProfileRequestDto request) {
        JobPosition jobPosition = requireJobPosition(request.getJobPositionId());
        if (repository.existsByJobPositionIdAndStatusNot(request.getJobPositionId(), StatusEnum.DELETED)) {
            throw JobPositionBehavioralProfileException.alreadyExists();
        }
        JobPositionBehavioralProfile entity = mapper.toEntity(request);
        entity.setStatus(StatusEnum.ACTIVE);
        entity.setCompanyId(jobPosition.getCompanyId());
        return mapper.toResponse(repository.save(entity));
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('jobposition:write')")
    public JobPositionBehavioralProfileResponseDto update(UUID id, JobPositionBehavioralProfileRequestDto request) {
        JobPositionBehavioralProfile entity = findEntity(id);
        if (!entity.getJobPositionId().equals(request.getJobPositionId())) {
            throw JobPositionBehavioralProfileException.jobPositionChanged();
        }
        mapper.updateEntity(entity, request);
        // Acompanha o escopo de filial do cargo (pode ter mudado no mesmo salvamento).
        entity.setCompanyId(requireJobPosition(entity.getJobPositionId()).getCompanyId());
        return mapper.toResponse(repository.save(entity));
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
    @PreAuthorize("hasAuthority('jobposition:write')")
    public void delete(UUID id) {
        super.delete(id);
    }

    @Override
    protected JobPositionBehavioralProfile findEntity(UUID id) {
        return repository
                .findByIdAndStatusNot(id, StatusEnum.DELETED)
                .orElseThrow(JobPositionBehavioralProfileException::notFound);
    }

    @Override
    protected void updateEntity(JobPositionBehavioralProfile entity, JobPositionBehavioralProfileRequestDto request) {
        mapper.updateEntity(entity, request);
    }

    private JobPosition requireJobPosition(UUID jobPositionId) {
        return jobPositionRepository
                .findByIdAndStatusNot(jobPositionId, StatusEnum.DELETED)
                .orElseThrow(JobPositionException::notFound);
    }
}
