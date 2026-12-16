package br.com.gesint.modules.cfg.settings.notification.repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.cfg.settings.notification.entity.SystemNotification;

@Repository
public interface SystemNotificationRepository extends IBaseRepository<SystemNotification> {

    @Query(
            """
            SELECT n FROM SystemNotification n
            WHERE n.status <> :deletedStatus
              AND n.recipientUserId IS NULL
              AND (n.notificationType IN :readableTypes
                   OR (:includeUnowned = true AND n.notificationType NOT IN :ownedTypes))
            ORDER BY n.createdAt DESC
            """)
    List<SystemNotification> findHrInbox(
            @Param("deletedStatus") StatusEnum deletedStatus,
            @Param("readableTypes") Collection<String> readableTypes,
            @Param("includeUnowned") boolean includeUnowned,
            @Param("ownedTypes") Collection<String> ownedTypes,
            Pageable pageable);

    @Query(
            """
            SELECT COUNT(n) FROM SystemNotification n
            WHERE n.status <> :deletedStatus
              AND n.recipientUserId IS NULL
              AND n.readAt IS NULL
              AND (n.notificationType IN :readableTypes
                   OR (:includeUnowned = true AND n.notificationType NOT IN :ownedTypes))
            """)
    long countHrUnread(
            @Param("deletedStatus") StatusEnum deletedStatus,
            @Param("readableTypes") Collection<String> readableTypes,
            @Param("includeUnowned") boolean includeUnowned,
            @Param("ownedTypes") Collection<String> ownedTypes);

    @Query(
            """
            SELECT n FROM SystemNotification n
            WHERE n.status <> :deletedStatus
              AND n.recipientUserId = :recipientUserId
            ORDER BY n.createdAt DESC
            """)
    List<SystemNotification> findByRecipientUserId(
            @Param("recipientUserId") UUID recipientUserId,
            @Param("deletedStatus") StatusEnum deletedStatus,
            Pageable pageable);

    @Query(
            """
            SELECT COUNT(n) FROM SystemNotification n
            WHERE n.status <> :deletedStatus
              AND n.recipientUserId = :recipientUserId
              AND n.readAt IS NULL
            """)
    long countByRecipientUserIdAndUnread(
            @Param("recipientUserId") UUID recipientUserId, @Param("deletedStatus") StatusEnum deletedStatus);

    Optional<SystemNotification> findByNotificationTypeAndReferenceTypeAndReferenceIdAndReferenceDueDateAndStatusNot(
            String notificationType,
            String referenceType,
            UUID referenceId,
            LocalDate referenceDueDate,
            StatusEnum status);

    List<SystemNotification> findByNotificationTypeAndReferenceTypeAndStatusNot(
            String notificationType, String referenceType, StatusEnum status);

    List<SystemNotification> findByNotificationTypeAndReferenceTypeAndReferenceIdAndStatusNot(
            String notificationType, String referenceType, UUID referenceId, StatusEnum status);
}
