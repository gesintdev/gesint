package br.com.gesint.admin.modules.adminuser.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.Query;

import br.com.gesint.admin.core.base.repository.IBaseRepository;
import br.com.gesint.admin.core.entity.StatusEnum;
import br.com.gesint.admin.modules.adminuser.entity.AdminUser;

public interface AdminUserRepository extends IBaseRepository<AdminUser> {

    @Query("SELECT u FROM AdminUser u WHERE u.username = :username AND u.status <> :deleted")
    Optional<AdminUser> findActiveByUsername(String username, StatusEnum deleted);

    @Query("SELECT u FROM AdminUser u WHERE u.id = :id AND u.status <> :deleted")
    Optional<AdminUser> findActiveById(java.util.UUID id, StatusEnum deleted);

    @Query("SELECT COUNT(u) > 0 FROM AdminUser u WHERE u.username = :username AND u.status <> :deleted")
    boolean existsActiveByUsername(String username, StatusEnum deleted);

    @Query("SELECT COUNT(u) > 0 FROM AdminUser u WHERE u.email = :email AND u.status <> :deleted")
    boolean existsActiveByEmail(String email, StatusEnum deleted);

    /** Conta uma conferencia do codigo de acesso e devolve o total (atomico: pedidos em paralelo nao passam do limite). */
    @Query(
            value = """
                    UPDATE admin.admin_user
                    SET access_token_attempts = access_token_attempts + 1
                    WHERE id = :id
                    RETURNING access_token_attempts
                    """,
            nativeQuery = true)
    Integer registerAccessCodeAttempt(UUID id);

    @Query(
            """
            SELECT u FROM AdminUser u
            WHERE LOWER(u.email) = LOWER(:email) AND u.status <> :deleted
            """)
    Optional<AdminUser> findActiveByEmail(String email, StatusEnum deleted);
}
