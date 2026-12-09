package br.com.gesint.modules.rh.person.developmentplan.evidencetype.service;

import java.util.List;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.base.dto.PageableResponseDto;
import br.com.gesint.core.base.service.BaseService;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.rh.person.developmentplan.evidencetype.dto.EvidenceTypeRequestDto;
import br.com.gesint.modules.rh.person.developmentplan.evidencetype.dto.EvidenceTypeResponseDto;
import br.com.gesint.modules.rh.person.developmentplan.evidencetype.entity.EvidenceType;
import br.com.gesint.modules.rh.person.developmentplan.evidencetype.exception.EvidenceTypeException;
import br.com.gesint.modules.rh.person.developmentplan.evidencetype.mapper.EvidenceTypeMapper;
import br.com.gesint.modules.rh.person.developmentplan.evidencetype.repository.EvidenceTypeRepository;

@Service
public class EvidenceTypeService extends BaseService<EvidenceType, EvidenceTypeRequestDto, EvidenceTypeResponseDto>
        implements IEvidenceTypeService {

    private final EvidenceTypeRepository repository;
    private final EvidenceTypeMapper mapper;

    public EvidenceTypeService(EvidenceTypeRepository repository, EvidenceTypeMapper mapper) {
        super(repository, mapper::toResponse, mapper::toEntity);
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('evidencetype:read', 'developmentplan:read')")
    public List<EvidenceTypeResponseDto> findAll() {
        return findAll(StatusEnum.ACTIVE);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('evidencetype:read', 'developmentplan:read')")
    public List<EvidenceTypeResponseDto> findAll(StatusEnum status) {
        StatusEnum resolved = status == StatusEnum.INACTIVE ? StatusEnum.INACTIVE : StatusEnum.ACTIVE;
        return repository.findAllByStatusNotOrderByNameAsc(StatusEnum.DELETED).stream()
                .filter(entity -> entity.getStatus() == resolved)
                .map(mapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('evidencetype:read', 'developmentplan:read')")
    public EvidenceTypeResponseDto findById(UUID id) {
        return super.findById(id);
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('evidencetype:read', 'developmentplan:read')")
    public PageableResponseDto<EvidenceTypeResponseDto> findPage(int page, int size) {
        return super.findPage(page, size);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('evidencetype:write')")
    public EvidenceTypeResponseDto create(EvidenceTypeRequestDto request) {
        return super.create(request);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('evidencetype:write')")
    public EvidenceTypeResponseDto update(UUID id, EvidenceTypeRequestDto request) {
        return super.update(id, request);
    }

    
    @Override
    @Transactional
    @PreAuthorize("hasAuthority('evidencetype:write')")
    public void activate(UUID id) {
        super.activate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('evidencetype:write')")
    public void deactivate(UUID id) {
        super.deactivate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('evidencetype:delete')")
    public void delete(UUID id) {
        super.delete(id);
    }

    @Override
    protected EvidenceType findEntity(UUID id) {
        return repository.findByIdAndStatusNot(id, StatusEnum.DELETED).orElseThrow(EvidenceTypeException::notFound);
    }

    @Override
    protected void updateEntity(EvidenceType entity, EvidenceTypeRequestDto request) {
        mapper.updateEntity(entity, request);
    }
}
