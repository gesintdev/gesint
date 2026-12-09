package br.com.gesint.modules.dp.occupationalexam.clinic.repository;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.dp.occupationalexam.clinic.entity.MedicalClinic;

@Repository
public interface MedicalClinicRepository extends IBaseRepository<MedicalClinic> {

    @Query("""
            SELECT c FROM MedicalClinic c
            WHERE c.status <> :deleted
              AND LOWER(FUNCTION('unaccent', c.corporateName)) LIKE LOWER(FUNCTION('unaccent', :pattern))
            ORDER BY c.corporateName ASC
            """)
    List<MedicalClinic> searchForGlobal(
            @Param("deleted") StatusEnum deleted, @Param("pattern") String pattern, Pageable pageable);
}
