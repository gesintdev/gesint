package br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

import java.util.UUID;

@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
public class JobPositionBehavioralProfileRequestDto extends JobPositionBehavioralTraitsDto {

    @NotNull private UUID jobPositionId;

    public static JobPositionBehavioralProfileRequestDto of(UUID jobPositionId, JobPositionBehavioralTraitsDto traits) {
        return JobPositionBehavioralProfileRequestDto.builder()
                .jobPositionId(jobPositionId)
                .decisionMaking(traits.getDecisionMaking())
                .workPace(traits.getWorkPace())
                .workStyle(traits.getWorkStyle())
                .autonomy(traits.getAutonomy())
                .riskManagement(traits.getRiskManagement())
                .socialInteraction(traits.getSocialInteraction())
                .communication(traits.getCommunication())
                .relationship(traits.getRelationship())
                .motivation(traits.getMotivation())
                .build();
    }
}
