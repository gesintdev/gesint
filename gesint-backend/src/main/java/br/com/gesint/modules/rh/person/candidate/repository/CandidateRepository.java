package br.com.gesint.modules.rh.person.candidate.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.rh.person.candidate.entity.Candidate;

public interface CandidateRepository extends IBaseRepository<Candidate> {

    @Query("""
            SELECT c FROM Candidate c
            WHERE c.status <> :deleted
              AND LOWER(FUNCTION('unaccent', c.fullName)) LIKE LOWER(FUNCTION('unaccent', :pattern))
            ORDER BY c.fullName ASC
            """)
    List<Candidate> searchForGlobal(
            @Param("deleted") StatusEnum deleted, @Param("pattern") String pattern, Pageable pageable);
    Optional<Candidate> findByCpfAndStatusNot(String cpf, StatusEnum status);

    Optional<Candidate> findFirstByEmailIgnoreCaseAndStatusNotOrderByCreatedAtAsc(String email, StatusEnum status);

    /** Todos os cadastros com o e-mail (conta unica do Portal de Vagas vincula pelo e-mail verificado). */
    List<Candidate> findByEmailIgnoreCaseAndStatusNot(String email, StatusEnum status);
}
