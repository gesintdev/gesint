package br.com.gesint.modules.rh.person.developmentplan.developmenttrack.service;

import java.util.List;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.base.dto.PageableResponseDto;
import br.com.gesint.core.base.service.BaseService;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.rh.person.developmentplan.developmenttrack.dto.DevelopmentTrackRequestDto;
import br.com.gesint.modules.rh.person.developmentplan.developmenttrack.dto.DevelopmentTrackResponseDto;
import br.com.gesint.modules.rh.person.developmentplan.developmenttrack.entity.DevelopmentTrack;
import br.com.gesint.modules.rh.person.developmentplan.developmenttrack.exception.DevelopmentTrackException;
import br.com.gesint.modules.rh.person.developmentplan.developmenttrack.mapper.DevelopmentTrackMapper;
import br.com.gesint.modules.rh.person.developmentplan.developmenttrack.repository.DevelopmentTrackRepository;

@Service
public class DevelopmentTrackService
        extends BaseService<DevelopmentTrack, DevelopmentTrackRequestDto, DevelopmentTrackResponseDto>
        implements IDevelopmentTrackService {

    private final DevelopmentTrackRepository repository;
    private final DevelopmentTrackMapper mapper;

    public DevelopmentTrackService(DevelopmentTrackRepository repository, DevelopmentTrackMapper mapper) {
        super(repository, mapper::toResponse, mapper::toEntity);
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('developmenttrack:read', 'developmentplan:read')")
    public List<DevelopmentTrackResponseDto> findAll() {
        return findAll(StatusEnum.ACTIVE);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('developmenttrack:read', 'developmentplan:read')")
    public List<DevelopmentTrackResponseDto> findAll(StatusEnum status) {
        StatusEnum resolved = status == StatusEnum.INACTIVE ? StatusEnum.INACTIVE : StatusEnum.ACTIVE;
        return repository.findAllByStatusNotOrderByNameAsc(StatusEnum.DELETED).stream()
                .filter(entity -> entity.getStatus() == resolved)
                .map(mapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('developmenttrack:read', 'developmentplan:read')")
    public DevelopmentTrackResponseDto findById(UUID id) {
        return super.findById(id);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('developmenttrack:read', 'developmentplan:read')")
    public PageableResponseDto<DevelopmentTrackResponseDto> findPage(int page, int size) {
        return super.findPage(page, size);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('developmenttrack:write')")
    public DevelopmentTrackResponseDto create(DevelopmentTrackRequestDto request) {
        return super.create(request);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('developmenttrack:write')")
    public DevelopmentTrackResponseDto update(UUID id, DevelopmentTrackRequestDto request) {
        return super.update(id, request);
    }

    
    @Override
    @Transactional
    @PreAuthorize("hasAuthority('developmenttrack:write')")
    public void activate(UUID id) {
        super.activate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('developmenttrack:write')")
    public void deactivate(UUID id) {
        super.deactivate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('developmenttrack:delete')")
    public void delete(UUID id) {
        super.delete(id);
    }

    @Override
    protected DevelopmentTrack findEntity(UUID id) {
        return repository
                .findByIdAndStatusNot(id, StatusEnum.DELETED)
                .orElseThrow(DevelopmentTrackException::notFound);
    }

    @Override
    protected void updateEntity(DevelopmentTrack entity, DevelopmentTrackRequestDto request) {
        mapper.updateEntity(entity, request);
    }
}
