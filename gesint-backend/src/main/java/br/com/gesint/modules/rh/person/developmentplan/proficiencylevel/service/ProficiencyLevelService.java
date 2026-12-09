package br.com.gesint.modules.rh.person.developmentplan.proficiencylevel.service;

import java.util.List;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.base.dto.PageableResponseDto;
import br.com.gesint.core.base.service.BaseService;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.rh.person.developmentplan.proficiencylevel.dto.ProficiencyLevelRequestDto;
import br.com.gesint.modules.rh.person.developmentplan.proficiencylevel.dto.ProficiencyLevelResponseDto;
import br.com.gesint.modules.rh.person.developmentplan.proficiencylevel.entity.ProficiencyLevel;
import br.com.gesint.modules.rh.person.developmentplan.proficiencylevel.exception.ProficiencyLevelException;
import br.com.gesint.modules.rh.person.developmentplan.proficiencylevel.mapper.ProficiencyLevelMapper;
import br.com.gesint.modules.rh.person.developmentplan.proficiencylevel.repository.ProficiencyLevelRepository;

@Service
public class ProficiencyLevelService
        extends BaseService<ProficiencyLevel, ProficiencyLevelRequestDto, ProficiencyLevelResponseDto>
        implements IProficiencyLevelService {

    private final ProficiencyLevelRepository repository;
    private final ProficiencyLevelMapper mapper;

    public ProficiencyLevelService(ProficiencyLevelRepository repository, ProficiencyLevelMapper mapper) {
        super(repository, mapper::toResponse, mapper::toEntity);
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('proficiencylevel:read', 'developmentplan:read', 'jobposition:read')")
    public List<ProficiencyLevelResponseDto> findAll() {
        return findAll(StatusEnum.ACTIVE);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('proficiencylevel:read', 'developmentplan:read', 'jobposition:read')")
    public List<ProficiencyLevelResponseDto> findAll(StatusEnum status) {
        StatusEnum resolved = status == StatusEnum.INACTIVE ? StatusEnum.INACTIVE : StatusEnum.ACTIVE;
        return repository.findAllByStatusNotOrderByLevelOrderAsc(StatusEnum.DELETED).stream()
                .filter(entity -> entity.getStatus() == resolved)
                .map(mapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('proficiencylevel:read', 'developmentplan:read', 'jobposition:read')")
    public ProficiencyLevelResponseDto findById(UUID id) {
        return super.findById(id);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('proficiencylevel:read', 'developmentplan:read', 'jobposition:read')")
    public PageableResponseDto<ProficiencyLevelResponseDto> findPage(int page, int size) {
        return super.findPage(page, size);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('proficiencylevel:write')")
    public ProficiencyLevelResponseDto create(ProficiencyLevelRequestDto request) {
        return super.create(request);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('proficiencylevel:write')")
    public ProficiencyLevelResponseDto update(UUID id, ProficiencyLevelRequestDto request) {
        return super.update(id, request);
    }

    
    @Override
    @Transactional
    @PreAuthorize("hasAuthority('proficiencylevel:write')")
    public void activate(UUID id) {
        super.activate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('proficiencylevel:write')")
    public void deactivate(UUID id) {
        super.deactivate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('proficiencylevel:delete')")
    public void delete(UUID id) {
        super.delete(id);
    }

    @Override
    protected ProficiencyLevel findEntity(UUID id) {
        return repository.findByIdAndStatusNot(id, StatusEnum.DELETED).orElseThrow(ProficiencyLevelException::notFound);
    }

    @Override
    protected void updateEntity(ProficiencyLevel entity, ProficiencyLevelRequestDto request) {
        mapper.updateEntity(entity, request);
    }
}
