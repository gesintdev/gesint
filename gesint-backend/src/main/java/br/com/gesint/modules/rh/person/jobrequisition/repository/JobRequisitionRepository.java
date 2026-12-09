package br.com.gesint.modules.rh.person.jobrequisition.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.rh.person.jobrequisition.entity.JobRequisition;

@Repository
public interface JobRequisitionRepository extends IBaseRepository<JobRequisition> {

    @Query("""
            SELECT r FROM JobRequisition r
            WHERE r.status <> :deleted
              AND r.jobPositionTitle IS NOT NULL
              AND LOWER(FUNCTION('unaccent', r.jobPositionTitle)) LIKE LOWER(FUNCTION('unaccent', :pattern))
            ORDER BY r.jobPositionTitle ASC
            """)
    List<JobRequisition> searchForGlobal(
            @Param("deleted") StatusEnum deleted, @Param("pattern") String pattern, Pageable pageable);
    boolean existsByOffboardingIdAndStatusNot(UUID offboardingId, StatusEnum status);

    java.util.Optional<JobRequisition> findFirstByJobVacancyIdAndStatusNotOrderByCreatedAtDesc(
            UUID jobVacancyId, StatusEnum status);
}
