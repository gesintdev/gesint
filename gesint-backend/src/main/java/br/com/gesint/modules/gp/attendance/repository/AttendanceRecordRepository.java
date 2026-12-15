package br.com.gesint.modules.gp.attendance.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.gp.attendance.entity.AttendanceOccurrenceOriginEnum;
import br.com.gesint.modules.gp.attendance.entity.AttendanceRecord;

@Repository
public interface AttendanceRecordRepository extends IBaseRepository<AttendanceRecord> {

    @Query(
            """
            SELECT a FROM AttendanceRecord a
            WHERE a.status <> :deletedStatus
              AND a.collaboratorId = :collaboratorId
              AND a.workDate BETWEEN :periodStart AND :periodEnd
            ORDER BY a.workDate
            """)
    List<AttendanceRecord> findByCollaboratorAndPeriod(
            @Param("collaboratorId") UUID collaboratorId,
            @Param("periodStart") LocalDate periodStart,
            @Param("periodEnd") LocalDate periodEnd,
            @Param("deletedStatus") StatusEnum deletedStatus);

    @Query(
            """
            SELECT a FROM AttendanceRecord a
            WHERE a.status <> :deletedStatus
              AND a.collaboratorId = :collaboratorId
              AND a.workDate BETWEEN :periodStart AND :periodEnd
            ORDER BY a.workDate DESC
            """)
    List<AttendanceRecord> findWorkdayByCollaboratorAndPeriod(
            @Param("collaboratorId") UUID collaboratorId,
            @Param("periodStart") LocalDate periodStart,
            @Param("periodEnd") LocalDate periodEnd,
            @Param("deletedStatus") StatusEnum deletedStatus);

    List<AttendanceRecord> findByOccurrenceOriginAndReferenceIdAndStatusNot(
            AttendanceOccurrenceOriginEnum occurrenceOrigin, UUID referenceId, StatusEnum status);

    Optional<AttendanceRecord> findByCollaboratorIdAndWorkDateAndStatusNot(
            UUID collaboratorId, LocalDate workDate, StatusEnum status);

    Page<AttendanceRecord> findByCollaboratorIdAndStatusNotOrderByWorkDateDesc(
            UUID collaboratorId, StatusEnum status, Pageable pageable);

    @Query(
            """
            SELECT a FROM AttendanceRecord a
            WHERE a.status <> :deletedStatus
              AND a.workDate BETWEEN :periodStart AND :periodEnd
            ORDER BY a.workDate DESC, a.createdAt DESC
            """)
    List<AttendanceRecord> findByWorkDateBetweenAndStatusNot(
            @Param("periodStart") LocalDate periodStart,
            @Param("periodEnd") LocalDate periodEnd,
            @Param("deletedStatus") StatusEnum deletedStatus);

    @Query(
            """
            SELECT DISTINCT a.collaboratorId FROM AttendanceRecord a
            WHERE a.status <> :deletedStatus
              AND a.collaboratorId IS NOT NULL
              AND a.workDate BETWEEN :periodStart AND :periodEnd
            """)
    List<UUID> findDistinctCollaboratorIdsByWorkDateBetween(
            @Param("periodStart") LocalDate periodStart,
            @Param("periodEnd") LocalDate periodEnd,
            @Param("deletedStatus") StatusEnum deletedStatus);

    /** Qualquer registro, de qualquer filial e status, com esta foto (sem filtro de filial: consulta nativa). */
    @Query(value = "SELECT EXISTS (SELECT 1 FROM attendance_record WHERE photo_object_id = :objectId)", nativeQuery = true)
    boolean existsAnyByPhotoObjectId(@Param("objectId") UUID objectId);
}
