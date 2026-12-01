package br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Repository;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.entity.JobPositionBehavioralProfile;

@Repository
public interface JobPositionBehavioralProfileRepository extends IBaseRepository<JobPositionBehavioralProfile> {

    Optional<JobPositionBehavioralProfile> findFirstByJobPositionIdAndStatusNot(UUID jobPositionId, StatusEnum status);

    boolean existsByJobPositionIdAndStatusNot(UUID jobPositionId, StatusEnum status);
}
