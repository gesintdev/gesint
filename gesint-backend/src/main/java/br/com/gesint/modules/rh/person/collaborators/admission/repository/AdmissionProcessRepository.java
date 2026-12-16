package br.com.gesint.modules.rh.person.collaborators.admission.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionProcess;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionStatusEnum;

@Repository
public interface AdmissionProcessRepository extends IBaseRepository<AdmissionProcess> {

    Optional<AdmissionProcess> findByCpfAndStatusNot(String cpf, StatusEnum status);

    Optional<AdmissionProcess> findByCpfAndStatusNotAndIdNot(String cpf, StatusEnum status, UUID id);

    Optional<AdmissionProcess> findByProviderCnpjAndStatusNot(String providerCnpj, StatusEnum status);

    Optional<AdmissionProcess> findByCollaboratorIdAndStatusNot(UUID collaboratorId, StatusEnum status);

    List<AdmissionProcess> findAllByCollaboratorIdAndStatusNot(UUID collaboratorId, StatusEnum status);

    Optional<AdmissionProcess> findByPreAdmissionTokenAndStatusNot(String preAdmissionToken, StatusEnum status);

    Optional<AdmissionProcess> findFirstBySourceCandidateIdAndStatusNotOrderByCreatedAtDesc(
            UUID sourceCandidateId, StatusEnum status);

    Optional<AdmissionProcess> findBySourceApplicationIdAndStatusNot(UUID sourceApplicationId, StatusEnum status);

    List<AdmissionProcess> findByCollaboratorIdAndAdmissionStatusAndStatusNot(
            UUID collaboratorId, AdmissionStatusEnum admissionStatus, StatusEnum status);

    @Query(
            """
            SELECT DISTINCT a.collaboratorId FROM AdmissionProcess a
            WHERE a.admissionStatus = :completed
            AND a.collaboratorId IS NOT NULL
            AND a.status <> :deleted
            """)
    List<UUID> findCollaboratorIdsFromCompletedAdmissions(
            @Param("completed") AdmissionStatusEnum completed, @Param("deleted") StatusEnum deleted);

    List<AdmissionProcess> findByAdmissionStatusAndCollaboratorIdIsNotNullAndStatusNot(
            AdmissionStatusEnum admissionStatus, StatusEnum status);

    @Query(
            """
            SELECT a FROM AdmissionProcess a
            WHERE a.status <> :deleted
              AND a.admissionStatus <> :cancelled
              AND COALESCE(a.contractStartDate, a.expectedStartDate, a.completedAt, a.startedAt)
                  BETWEEN :startDate AND :endDate
            ORDER BY COALESCE(a.contractStartDate, a.expectedStartDate, a.completedAt, a.startedAt), a.fullName
            """)
    List<AdmissionProcess> findForReport(
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate,
            @Param("cancelled") AdmissionStatusEnum cancelled,
            @Param("deleted") StatusEnum deleted);

    @Query(
            """
            SELECT a FROM AdmissionProcess a
            WHERE a.status <> :deleted
              AND a.admissionStatus <> :cancelled
              AND (
                   LOWER(FUNCTION('unaccent', a.fullName)) LIKE LOWER(FUNCTION('unaccent', :pattern))
                OR (a.socialName IS NOT NULL AND LOWER(FUNCTION('unaccent', a.socialName)) LIKE LOWER(FUNCTION('unaccent', :pattern)))
                OR LOWER(a.cpf) LIKE LOWER(:pattern)
              )
            ORDER BY a.fullName ASC
            """)
    List<AdmissionProcess> searchForGlobal(
            @Param("deleted") StatusEnum deleted,
            @Param("cancelled") AdmissionStatusEnum cancelled,
            @Param("pattern") String pattern,
            Pageable pageable);

    /** Qualquer registro, de qualquer filial e status, com esta foto (sem filtro de filial: consulta nativa). */
    @Query(value = "SELECT EXISTS (SELECT 1 FROM admission_process WHERE photo_object_id = :objectId)", nativeQuery = true)
    boolean existsAnyByPhotoObjectId(@Param("objectId") UUID objectId);
}
