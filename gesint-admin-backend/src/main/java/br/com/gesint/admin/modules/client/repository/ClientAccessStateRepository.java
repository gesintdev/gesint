package br.com.gesint.admin.modules.client.repository;

import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** Le a view {@code admin.client_access_state}: estado de bloqueio/inativacao vigente hoje. */
@Repository
public class ClientAccessStateRepository {

    public record AccessState(
            boolean blocked,
            String blockReason,
            LocalDate blockEndDate,
            boolean inactive,
            String inactiveReason,
            LocalDate inactiveEndDate) {

        public static final AccessState RELEASED = new AccessState(false, null, null, false, null, null);
    }

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public ClientAccessStateRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public AccessState find(UUID clientId) {
        return findAll(List.of(clientId)).getOrDefault(clientId, AccessState.RELEASED);
    }

    public Map<UUID, AccessState> findAll(Collection<UUID> clientIds) {
        Map<UUID, AccessState> result = new HashMap<>();
        if (clientIds == null || clientIds.isEmpty()) {
            return result;
        }
        jdbcTemplate.query(
                """
                SELECT client_id, blocked, block_reason, block_end_date,
                       inactive, inactive_reason, inactive_end_date
                FROM admin.client_access_state
                WHERE client_id IN (:ids)
                """,
                new MapSqlParameterSource("ids", clientIds),
                rs -> {
                    result.put(rs.getObject("client_id", UUID.class), map(rs));
                });
        return result;
    }

    private static AccessState map(ResultSet rs) throws SQLException {
        return new AccessState(
                rs.getBoolean("blocked"),
                rs.getString("block_reason"),
                toLocalDate(rs.getDate("block_end_date")),
                rs.getBoolean("inactive"),
                rs.getString("inactive_reason"),
                toLocalDate(rs.getDate("inactive_end_date")));
    }

    private static LocalDate toLocalDate(Date date) {
        return date == null ? null : date.toLocalDate();
    }
}
