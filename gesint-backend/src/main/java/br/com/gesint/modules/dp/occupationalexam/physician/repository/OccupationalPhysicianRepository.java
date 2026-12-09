package br.com.gesint.modules.dp.occupationalexam.physician.repository;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.dp.occupationalexam.physician.entity.OccupationalPhysician;

@Repository
public interface OccupationalPhysicianRepository extends IBaseRepository<OccupationalPhysician> {

    @Query("""
            SELECT p FROM OccupationalPhysician p
            WHERE p.status <> :deleted
              AND (
                   LOWER(FUNCTION('unaccent', p.fullName)) LIKE LOWER(FUNCTION('unaccent', :pattern))
                OR LOWER(p.crm) LIKE LOWER(:pattern)
              )
            ORDER BY p.fullName ASC
            """)
    List<OccupationalPhysician> searchForGlobal(
            @Param("deleted") StatusEnum deleted, @Param("pattern") String pattern, Pageable pageable);
}
