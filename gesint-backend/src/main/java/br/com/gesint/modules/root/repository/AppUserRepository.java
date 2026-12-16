package br.com.gesint.modules.root.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.root.entity.AppUser;

public interface AppUserRepository extends IBaseRepository<AppUser> {

    @Query(
            "SELECT u FROM AppUser u LEFT JOIN FETCH u.roles r LEFT JOIN FETCH r.permissions WHERE u.username = :username AND u.status <> :deleted")
    Optional<AppUser> findActiveByUsername(String username, StatusEnum deleted);

    @Query(
            """
            SELECT u
            FROM AppUser u
            LEFT JOIN FETCH u.roles r
            LEFT JOIN FETCH r.permissions
            WHERE u.status <> :deleted
              AND (LOWER(u.username) = LOWER(:login) OR LOWER(u.email) = LOWER(:login))
            """)
    Optional<AppUser> findActiveByLogin(String login, StatusEnum deleted);

    @Query(
            "SELECT u FROM AppUser u LEFT JOIN FETCH u.roles r LEFT JOIN FETCH r.permissions WHERE u.id = :id AND u.status <> :deleted")
    Optional<AppUser> findActiveByIdWithRoles(UUID id, StatusEnum deleted);

    @Query("SELECT u FROM AppUser u LEFT JOIN FETCH u.roles WHERE u.id = :id AND u.status <> :deleted")
    Optional<AppUser> findByIdWithRoles(UUID id, StatusEnum deleted);

    @Query(
            """
            SELECT DISTINCT u.collaboratorId
            FROM AppUser u
            JOIN u.roles r
            WHERE u.status <> :deleted
              AND u.collaboratorId IS NOT NULL
              AND r.systemRole = true
              AND LOWER(r.name) = 'admin'
              AND r.status <> :deleted
            """)
    List<UUID> findCollaboratorIdsLinkedToSystemAdmin(@Param("deleted") StatusEnum deleted);

    boolean existsByUsername(String username);

    boolean existsByUsernameAndIdNot(String username, UUID id);

    Optional<AppUser> findByUsername(String username);

    @Query(
            "SELECT u FROM AppUser u LEFT JOIN FETCH u.roles WHERE u.username = :username AND u.status = :status")
    Optional<AppUser> findByUsernameAndStatus(
            @Param("username") String username, @Param("status") StatusEnum status);

    boolean existsByEmail(String email);

    boolean existsByEmailAndIdNot(String email, UUID id);

    Optional<AppUser> findByEmailIgnoreCase(String email);

    @Query(
            """
            SELECT u FROM AppUser u
            LEFT JOIN FETCH u.roles
            WHERE LOWER(u.email) = LOWER(:email) AND u.status = :status
            """)
    Optional<AppUser> findByEmailIgnoreCaseAndStatus(
            @Param("email") String email, @Param("status") StatusEnum status);

    boolean existsByCollaboratorIdAndStatusNot(UUID collaboratorId, StatusEnum status);

    boolean existsByCollaboratorIdAndIdNotAndStatusNot(UUID collaboratorId, UUID id, StatusEnum status);

    Optional<AppUser> findFirstByCollaboratorIdAndStatusNot(UUID collaboratorId, StatusEnum status);

    /**
     * Conta uma conferencia do codigo de acesso e devolve o total. Atomico (UPDATE ... RETURNING): pedidos
     * em paralelo nao conseguem passar do limite de tentativas. Tabela do schema do tenant via search_path.
     */
    @Query(
            value = """
                    UPDATE app_user
                    SET access_token_attempts = access_token_attempts + 1
                    WHERE id = :id
                    RETURNING access_token_attempts
                    """,
            nativeQuery = true)
    Integer registerAccessCodeAttempt(@Param("id") UUID id);

    @Query(
            """
            SELECT u FROM AppUser u
            WHERE LOWER(u.email) = LOWER(:email) AND u.status <> :deleted
            """)
    Optional<AppUser> findActiveByEmail(@Param("email") String email, @Param("deleted") StatusEnum deleted);

    @Query(
            """
            SELECT DISTINCT u FROM AppUser u
            JOIN u.roles r
            JOIN r.permissions p
            WHERE u.status <> :deleted
              AND r.status <> :deleted
              AND p.authority IN ('admission:write', 'jobvacancyapplication:write')
            """)
    List<AppUser> findRecruitingNotificationRecipients(@Param("deleted") StatusEnum deleted);

    @Query("""
            SELECT u FROM AppUser u
            WHERE u.status <> :deleted
              AND (
                   LOWER(FUNCTION('unaccent', u.name)) LIKE LOWER(FUNCTION('unaccent', :pattern))
                OR LOWER(FUNCTION('unaccent', u.username)) LIKE LOWER(FUNCTION('unaccent', :pattern))
                OR LOWER(u.email) LIKE LOWER(:pattern)
              )
            ORDER BY u.name ASC
            """)
    List<AppUser> searchForGlobal(
            @Param("deleted") StatusEnum deleted, @Param("pattern") String pattern, Pageable pageable);
}
