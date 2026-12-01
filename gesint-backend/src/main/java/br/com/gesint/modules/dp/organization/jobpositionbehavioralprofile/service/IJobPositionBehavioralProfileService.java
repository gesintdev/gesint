package br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.service;

import java.util.Optional;
import java.util.UUID;

import br.com.gesint.core.base.service.IBaseService;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralProfileRequestDto;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralProfileResponseDto;
public interface IJobPositionBehavioralProfileService
        extends IBaseService<JobPositionBehavioralProfileRequestDto, JobPositionBehavioralProfileResponseDto> {

    Optional<JobPositionBehavioralProfileResponseDto> findByJobPositionId(UUID jobPositionId);
}
