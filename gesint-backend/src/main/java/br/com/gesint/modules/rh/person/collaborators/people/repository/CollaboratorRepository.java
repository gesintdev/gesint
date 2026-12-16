package br.com.gesint.modules.rh.person.collaborators.people.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;

@Repository
public interface CollaboratorRepository extends IBaseRepository<Collaborator> {

    Optional<Collaborator> findByCpfAndStatusNot(String cpf, StatusEnum status);

    Optional<Collaborator> findByAccessCodeAndStatusNot(String accessCode, StatusEnum status);

    boolean existsByAccessCodeAndStatusNot(String accessCode, StatusEnum status);

    /**
     * Colaborador ativo pelo CPF so com digitos (login do Gesint Ponto). O CPF pode estar gravado
     * com mascara; a expressao bate com o indice {@code idx_collaborator_cpf_digits}.
     */
    @Query(
            value =
                    """
                    SELECT * FROM collaborator
                    WHERE regexp_replace(cpf, '\\D', '', 'g') = :cpfDigits
                      AND status = 'ACTIVE'
                    ORDER BY created_at
                    LIMIT 1
                    """,
            nativeQuery = true)
    Optional<Collaborator> findActiveByCpfDigits(@Param("cpfDigits") String cpfDigits);

    List<Collaborator> findByStatusNotOrderByFullNameAsc(StatusEnum status);

    List<Collaborator> findByStatusOrderByFullNameAsc(StatusEnum status);

    @Query(
            """
            SELECT c FROM Collaborator c
            WHERE c.status <> :deleted
              AND (
                   LOWER(FUNCTION('unaccent', c.fullName)) LIKE LOWER(FUNCTION('unaccent', :pattern))
                OR (c.socialName IS NOT NULL AND LOWER(FUNCTION('unaccent', c.socialName)) LIKE LOWER(FUNCTION('unaccent', :pattern)))
                OR LOWER(c.cpf) LIKE LOWER(:pattern)
              )
            ORDER BY c.fullName ASC
            """)
    List<Collaborator> searchForGlobal(
            @Param("deleted") StatusEnum deleted, @Param("pattern") String pattern, Pageable pageable);

    /** Qualquer registro, de qualquer filial e status, com esta foto (sem filtro de filial: consulta nativa). */
    @Query(value = "SELECT EXISTS (SELECT 1 FROM collaborator WHERE photo_object_id = :objectId)", nativeQuery = true)
    boolean existsAnyByPhotoObjectId(@Param("objectId") UUID objectId);
}
