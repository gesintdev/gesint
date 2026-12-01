package br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.OffsetDateTime;
import java.util.UUID;

import br.com.gesint.core.entity.StatusEnum;

@Getter
@Builder
public class JobPositionBehavioralProfileResponseDto {

    private final UUID id;
    private final Integer code;
    private final StatusEnum status;
    private final UUID jobPositionId;
    private final UUID companyId;
    private final Integer decisionMaking;
    private final Integer workPace;
    private final Integer workStyle;
    private final Integer autonomy;
    private final Integer riskManagement;
    private final Integer socialInteraction;
    private final Integer communication;
    private final Integer relationship;
    private final Integer motivation;
    private final OffsetDateTime createdAt;
    private final OffsetDateTime updatedAt;
}
