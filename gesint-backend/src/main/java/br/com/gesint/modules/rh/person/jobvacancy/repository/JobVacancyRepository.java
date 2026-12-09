package br.com.gesint.modules.rh.person.jobvacancy.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancy;

@Repository
public interface JobVacancyRepository extends IBaseRepository<JobVacancy> {

    @Query("""
            SELECT v FROM JobVacancy v
            WHERE v.status <> :deleted
              AND v.jobTitle IS NOT NULL
              AND LOWER(FUNCTION('unaccent', v.jobTitle)) LIKE LOWER(FUNCTION('unaccent', :pattern))
            ORDER BY v.jobTitle ASC
            """)
    List<JobVacancy> searchForGlobal(
            @Param("deleted") StatusEnum deleted, @Param("pattern") String pattern, Pageable pageable);
    Optional<JobVacancy> findBySlugAndStatusNot(String slug, StatusEnum status);

    Optional<JobVacancy> findBySlugAndStatusNotAndIdNot(String slug, StatusEnum status, UUID id);

    Optional<JobVacancy> findBySlugAndIsPublicTrueAndStatus(String slug, StatusEnum status);

    List<JobVacancy> findAllByIsPublicTrueAndStatusOrderByPublishedAtDesc(StatusEnum status);
}
