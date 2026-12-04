package br.com.gesint.modules.dp.organization.jobposition.mapper;

import org.springframework.stereotype.Component;

import br.com.gesint.core.branch.BranchCatalogScopes;
import br.com.gesint.modules.dp.organization.jobposition.dto.JobPositionRequestDto;
import br.com.gesint.modules.dp.organization.jobposition.dto.JobPositionResponseDto;
import br.com.gesint.modules.dp.organization.jobposition.entity.JobPosition;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralProfileResponseDto;

@Component
public class JobPositionMapper {

    public JobPosition toEntity(JobPositionRequestDto dto) {
        return JobPosition.builder()
                .departmentId(dto.getDepartmentId())
                .title(dto.getTitle())
                .cboCode(dto.getCboCode())
                .nature(dto.getNature())
                .description(dto.getDescription())
                .responsibilities(dto.getResponsibilities())
                .requirements(dto.getRequirements())
                .build();
    }

    public void updateEntity(JobPosition entity, JobPositionRequestDto dto) {
        entity.setDepartmentId(dto.getDepartmentId());
        entity.setTitle(dto.getTitle());
        entity.setCboCode(dto.getCboCode());
        entity.setNature(dto.getNature());
        entity.setDescription(dto.getDescription());
        entity.setResponsibilities(dto.getResponsibilities());
        entity.setRequirements(dto.getRequirements());
    }

    public JobPositionResponseDto toResponse(JobPosition entity) {
        return toResponse(entity, null);
    }

    public JobPositionResponseDto toResponse(JobPosition entity, String departmentName) {
        return toResponse(entity, departmentName, null);
    }

    public JobPositionResponseDto toResponse(
            JobPosition entity,
            String departmentName,
            JobPositionBehavioralProfileResponseDto behavioralProfile) {
        return JobPositionResponseDto.builder()
                .id(entity.getId())
                .code(entity.getCode())
                .status(entity.getStatus())
                .sharedAcrossBranches(BranchCatalogScopes.isSharedAcrossBranches(entity))
                .companyId(entity.getCompanyId())
                .departmentId(entity.getDepartmentId())
                .departmentName(departmentName)
                .title(entity.getTitle())
                .cboCode(entity.getCboCode())
                .nature(entity.getNature())
                .description(entity.getDescription())
                .responsibilities(entity.getResponsibilities())
                .requirements(entity.getRequirements())
                .behavioralProfile(behavioralProfile)
                .createdAt(entity.getCreatedAt())
                .updatedAt(entity.getUpdatedAt())
                .build();
    }
}
