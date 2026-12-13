package br.com.gesint.modules.cfg.access.actingprofile.mapper;

import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import br.com.gesint.modules.cfg.access.actingprofile.dto.ActingProfileRequestDto;
import br.com.gesint.modules.cfg.access.actingprofile.dto.ActingProfileResponseDto;
import br.com.gesint.modules.cfg.access.actingprofile.entity.ActingProfile;

@Component
public class ActingProfileMapper {

    public ActingProfile toEntity(ActingProfileRequestDto dto) {
        return ActingProfile.builder()
                .name(trim(dto.getName()))
                .description(trimToNull(dto.getDescription()))
                .system(dto.getSystem())
                .dataScope(dto.getDataScope())
                .scopeRef(null)
                .build();
    }

    public void updateEntity(ActingProfile entity, ActingProfileRequestDto dto) {
        entity.setName(trim(dto.getName()));
        entity.setDescription(trimToNull(dto.getDescription()));
        entity.setSystem(dto.getSystem());
        entity.setDataScope(dto.getDataScope());
        entity.setScopeRef(null);
    }

    public ActingProfileResponseDto toResponse(ActingProfile entity) {
        return ActingProfileResponseDto.builder()
                .id(entity.getId())
                .code(entity.getCode())
                .name(entity.getName())
                .description(entity.getDescription())
                .system(entity.getSystem())
                .dataScope(entity.getDataScope())
                .scopeRef(entity.getScopeRef())
                .companyId(entity.getCompanyId())
                .preset(entity.isPreset())
                .status(entity.getStatus())
                .createdAt(entity.getCreatedAt())
                .updatedAt(entity.getUpdatedAt())
                .build();
    }

    private String trim(String value) {
        return value == null ? null : value.trim();
    }

    private String trimToNull(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return value.trim();
    }
}
