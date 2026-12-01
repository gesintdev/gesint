package br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.mapper;

import org.springframework.stereotype.Component;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralProfileRequestDto;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralProfileResponseDto;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.entity.JobPositionBehavioralProfile;

@Component
public class JobPositionBehavioralProfileMapper {

    public JobPositionBehavioralProfile toEntity(JobPositionBehavioralProfileRequestDto dto) {
        JobPositionBehavioralProfile entity = JobPositionBehavioralProfile.builder()
                .status(StatusEnum.ACTIVE)
                .jobPositionId(dto.getJobPositionId())
                .build();
        applyTraits(entity, dto);
        return entity;
    }

    /** Atualiza so os tracos; o cargo do perfil nao muda depois de criado. */
    public void updateEntity(JobPositionBehavioralProfile entity, JobPositionBehavioralProfileRequestDto dto) {
        applyTraits(entity, dto);
    }

    public JobPositionBehavioralProfileResponseDto toResponse(JobPositionBehavioralProfile entity) {
        return JobPositionBehavioralProfileResponseDto.builder()
                .id(entity.getId())
                .code(entity.getCode())
                .status(entity.getStatus())
                .jobPositionId(entity.getJobPositionId())
                .companyId(entity.getCompanyId())
                .decisionMaking(entity.getDecisionMaking())
                .workPace(entity.getWorkPace())
                .workStyle(entity.getWorkStyle())
                .autonomy(entity.getAutonomy())
                .riskManagement(entity.getRiskManagement())
                .socialInteraction(entity.getSocialInteraction())
                .communication(entity.getCommunication())
                .relationship(entity.getRelationship())
                .motivation(entity.getMotivation())
                .createdAt(entity.getCreatedAt())
                .updatedAt(entity.getUpdatedAt())
                .build();
    }

    private static void applyTraits(JobPositionBehavioralProfile entity, JobPositionBehavioralProfileRequestDto dto) {
        entity.setDecisionMaking(dto.getDecisionMaking());
        entity.setWorkPace(dto.getWorkPace());
        entity.setWorkStyle(dto.getWorkStyle());
        entity.setAutonomy(dto.getAutonomy());
        entity.setRiskManagement(dto.getRiskManagement());
        entity.setSocialInteraction(dto.getSocialInteraction());
        entity.setCommunication(dto.getCommunication());
        entity.setRelationship(dto.getRelationship());
        entity.setMotivation(dto.getMotivation());
    }
}
