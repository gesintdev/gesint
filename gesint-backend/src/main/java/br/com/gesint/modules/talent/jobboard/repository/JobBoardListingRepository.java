package br.com.gesint.modules.talent.jobboard.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import br.com.gesint.modules.talent.jobboard.dto.JobBoardListing;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardLocationDto;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardSearchCriteria;

/**
 * Acesso a {@code talent.job_board_listing}. Nomes sempre qualificados com o schema: a conexao pode
 * estar com o search_path de qualquer empresa. Todo filtro vai por parametro, nunca concatenado.
 */
@Repository
public class JobBoardListingRepository {

    private static final String TABLE = "talent.job_board_listing";

    private static final String SALARY_REF = "COALESCE(salary_max, salary_min)";

    private final NamedParameterJdbcTemplate jdbc;

    public JobBoardListingRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Vaga de uma empresa no indice (para "Minhas candidaturas"); vazio quando saiu do portal. */
    public Optional<JobBoardListing> findByClientAndVacancy(UUID clientId, UUID vacancyId) {
        return jdbc.query(
                        "SELECT * FROM " + TABLE + " WHERE client_id = :clientId AND vacancy_id = :vacancyId",
                        new MapSqlParameterSource().addValue("clientId", clientId).addValue("vacancyId", vacancyId),
                        (rs, rowNum) -> map(rs))
                .stream()
                .findFirst();
    }

    public Optional<String> findPublicSlug(UUID clientId, UUID vacancyId) {
        return jdbc.query(
                        "SELECT public_slug FROM " + TABLE + " WHERE client_id = :clientId AND vacancy_id = :vacancyId",
                        new MapSqlParameterSource().addValue("clientId", clientId).addValue("vacancyId", vacancyId),
                        (rs, rowNum) -> rs.getString(1))
                .stream()
                .findFirst();
    }

    public void upsert(JobBoardListing row) {
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("publicSlug", row.publicSlug())
                .addValue("clientId", row.clientId())
                .addValue("tenantSlug", row.tenantSlug())
                .addValue("vacancyId", row.vacancyId())
                .addValue("vacancySlug", row.vacancySlug())
                .addValue("confidential", row.confidential())
                .addValue("companyName", row.companyName())
                .addValue("companySlug", row.companySlug())
                .addValue("logo", row.companyLogoObjectId())
                .addValue("jobTitle", row.jobTitle())
                .addValue("department", row.department())
                .addValue("locationText", row.locationText())
                .addValue("cityName", row.cityName())
                .addValue("stateCode", row.stateCode())
                .addValue("workModality", row.workModality())
                .addValue("contractType", row.contractType())
                .addValue("seniorityLevel", row.seniorityLevel())
                .addValue("workSchedule", row.workSchedule())
                .addValue("salaryMin", row.salaryMin())
                .addValue("salaryMax", row.salaryMax())
                .addValue("pcd", row.affirmativePcd())
                .addValue("googleJobs", row.publishGoogleJobs())
                .addValue("sla", row.returnSlaDays())
                .addValue("description", row.description())
                .addValue("activities", row.activities())
                .addValue("assignments", row.assignments())
                .addValue("requirements", row.requirements())
                .addValue("benefits", row.benefits())
                .addValue("publishedAt", row.publishedAt())
                .addValue("expectedCompletion", row.expectedCompletionDate())
                .addValue("searchText", row.searchText());
        jdbc.update(
                """
                INSERT INTO talent.job_board_listing (
                    public_slug, client_id, tenant_slug, vacancy_id, vacancy_slug, confidential, company_name,
                    company_slug, company_logo_object_id, job_title, department, location_text, city_name,
                    state_code, work_modality, contract_type, seniority_level, work_schedule, salary_min,
                    salary_max, affirmative_pcd, publish_google_jobs, return_sla_days, description, activities,
                    assignments, requirements, benefits, published_at, expected_completion_date, search_text,
                    indexed_at)
                VALUES (
                    :publicSlug, :clientId, :tenantSlug, :vacancyId, :vacancySlug, :confidential, :companyName,
                    :companySlug, :logo, :jobTitle, :department, :locationText, :cityName,
                    :stateCode, :workModality, :contractType, :seniorityLevel, :workSchedule, :salaryMin,
                    :salaryMax, :pcd, :googleJobs, :sla, :description, :activities,
                    :assignments, :requirements, :benefits, :publishedAt, :expectedCompletion, :searchText,
                    now())
                ON CONFLICT (client_id, vacancy_id) DO UPDATE SET
                    tenant_slug = EXCLUDED.tenant_slug,
                    vacancy_slug = EXCLUDED.vacancy_slug,
                    confidential = EXCLUDED.confidential,
                    company_name = EXCLUDED.company_name,
                    company_slug = EXCLUDED.company_slug,
                    company_logo_object_id = EXCLUDED.company_logo_object_id,
                    job_title = EXCLUDED.job_title,
                    department = EXCLUDED.department,
                    location_text = EXCLUDED.location_text,
                    city_name = EXCLUDED.city_name,
                    state_code = EXCLUDED.state_code,
                    work_modality = EXCLUDED.work_modality,
                    contract_type = EXCLUDED.contract_type,
                    seniority_level = EXCLUDED.seniority_level,
                    work_schedule = EXCLUDED.work_schedule,
                    salary_min = EXCLUDED.salary_min,
                    salary_max = EXCLUDED.salary_max,
                    affirmative_pcd = EXCLUDED.affirmative_pcd,
                    publish_google_jobs = EXCLUDED.publish_google_jobs,
                    return_sla_days = EXCLUDED.return_sla_days,
                    description = EXCLUDED.description,
                    activities = EXCLUDED.activities,
                    assignments = EXCLUDED.assignments,
                    requirements = EXCLUDED.requirements,
                    benefits = EXCLUDED.benefits,
                    published_at = EXCLUDED.published_at,
                    expected_completion_date = EXCLUDED.expected_completion_date,
                    search_text = EXCLUDED.search_text,
                    indexed_at = now()
                """,
                params);
    }

    /** Tira do indice as vagas da empresa que nao estao mais na vitrine. */
    public int deleteClientExcept(UUID clientId, Collection<UUID> keepVacancyIds) {
        MapSqlParameterSource params = new MapSqlParameterSource().addValue("clientId", clientId);
        if (keepVacancyIds.isEmpty()) {
            return jdbc.update("DELETE FROM " + TABLE + " WHERE client_id = :clientId", params);
        }
        params.addValue("keep", keepVacancyIds);
        return jdbc.update(
                "DELETE FROM " + TABLE + " WHERE client_id = :clientId AND vacancy_id NOT IN (:keep)", params);
    }

    /** Tira do indice empresas que deixaram de estar liberadas (bloqueio, inativacao, exclusao). */
    public int deleteClientsNotIn(Collection<UUID> activeClientIds) {
        if (activeClientIds.isEmpty()) {
            return jdbc.update("DELETE FROM " + TABLE, new MapSqlParameterSource());
        }
        return jdbc.update(
                "DELETE FROM " + TABLE + " WHERE client_id NOT IN (:ids)",
                new MapSqlParameterSource("ids", activeClientIds));
    }

    public Optional<JobBoardListing> findByPublicSlug(String publicSlug) {
        return jdbc.query(
                        "SELECT * FROM " + TABLE + " WHERE public_slug = :slug",
                        new MapSqlParameterSource("slug", publicSlug),
                        (rs, rowNum) -> map(rs))
                .stream()
                .findFirst();
    }

    /** Logo de uma empresa com vaga aberta e nao confidencial. */
    public Optional<JobBoardListing> findAnyByCompanySlug(String companySlug) {
        return jdbc.query(
                        "SELECT * FROM " + TABLE
                                + " WHERE company_slug = :slug AND confidential = false ORDER BY published_at DESC LIMIT 1",
                        new MapSqlParameterSource("slug", companySlug),
                        (rs, rowNum) -> map(rs))
                .stream()
                .findFirst();
    }

    public long countByCompanySlug(String companySlug) {
        Long count = jdbc.queryForObject(
                "SELECT count(*) FROM " + TABLE + " WHERE company_slug = :slug AND confidential = false",
                new MapSqlParameterSource("slug", companySlug),
                Long.class);
        return count == null ? 0 : count;
    }

    public List<JobBoardListing> search(JobBoardSearchCriteria criteria) {
        MapSqlParameterSource params = new MapSqlParameterSource();
        String where = where(criteria, params, null);
        params.addValue("limit", criteria.size());
        params.addValue("offset", (long) criteria.page() * criteria.size());
        return jdbc.query(
                "SELECT * FROM " + TABLE + where + " ORDER BY " + orderBy(criteria)
                        + " LIMIT :limit OFFSET :offset",
                params,
                (rs, rowNum) -> map(rs));
    }

    public long count(JobBoardSearchCriteria criteria) {
        MapSqlParameterSource params = new MapSqlParameterSource();
        Long total = jdbc.queryForObject("SELECT count(*) FROM " + TABLE + where(criteria, params, null), params, Long.class);
        return total == null ? 0 : total;
    }

    /**
     * Quantas vagas cada opcao de um filtro traz, com os demais filtros aplicados (a propria dimensao
     * fica de fora, como nos grandes portais).
     */
    public Map<String, Long> facet(JobBoardSearchCriteria criteria, String column) {
        if (!List.of("work_modality", "contract_type", "seniority_level", "state_code").contains(column)) {
            throw new IllegalArgumentException("coluna de filtro invalida");
        }
        MapSqlParameterSource params = new MapSqlParameterSource();
        String where = where(criteria, params, column);
        String sql = "SELECT " + column + " AS value, count(*) AS total FROM " + TABLE + where
                + (where.isEmpty() ? " WHERE " : " AND ") + column + " IS NOT NULL GROUP BY " + column
                + " ORDER BY total DESC";
        Map<String, Long> result = new LinkedHashMap<>();
        jdbc.query(sql, params, rs -> {
            result.put(rs.getString("value"), rs.getLong("total"));
        });
        return result;
    }

    public List<JobBoardLocationDto> locations() {
        return jdbc.query(
                """
                SELECT city_name, state_code, count(*) AS total
                FROM talent.job_board_listing
                WHERE city_name IS NOT NULL AND state_code IS NOT NULL
                GROUP BY city_name, state_code
                ORDER BY total DESC, city_name
                LIMIT 500
                """,
                new MapSqlParameterSource(),
                (rs, rowNum) -> new JobBoardLocationDto(rs.getString(1), rs.getString(2), rs.getLong(3)));
    }

    /** Vagas parecidas: mesmo cargo-chave ou mesma empresa, mais recentes primeiro. */
    public List<JobBoardListing> similar(JobBoardListing base, String titleTerm, int limit) {
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("id", base.id())
                .addValue("term", "%" + titleTerm + "%")
                .addValue("company", base.companySlug())
                .addValue("limit", limit);
        return jdbc.query(
                "SELECT * FROM " + TABLE
                        + " WHERE id <> :id AND (lower(public.unaccent(job_title)) LIKE :term"
                        + (base.companySlug() == null ? "" : " OR company_slug = :company")
                        + ") ORDER BY published_at DESC NULLS LAST LIMIT :limit",
                params,
                (rs, rowNum) -> map(rs));
    }

    private static String where(JobBoardSearchCriteria c, MapSqlParameterSource params, String skipColumn) {
        List<String> clauses = new ArrayList<>();
        if (c.terms() != null) {
            for (int i = 0; i < c.terms().size(); i++) {
                clauses.add("search_text LIKE :term" + i);
                params.addValue("term" + i, "%" + c.terms().get(i) + "%");
            }
        }
        if (c.stateCode() != null && !"state_code".equals(skipColumn)) {
            clauses.add("state_code = :stateCode");
            params.addValue("stateCode", c.stateCode());
        }
        if (c.city() != null) {
            clauses.add("lower(public.unaccent(city_name)) = :city");
            params.addValue("city", c.city());
        }
        addIn(clauses, params, "work_modality", c.workModalities(), skipColumn);
        addIn(clauses, params, "contract_type", c.contractTypes(), skipColumn);
        addIn(clauses, params, "seniority_level", c.seniorityLevels(), skipColumn);
        if (c.salaryMin() != null) {
            clauses.add(SALARY_REF + " >= :salaryMin");
            params.addValue("salaryMin", c.salaryMin());
        }
        if (c.withSalaryOnly()) {
            clauses.add(SALARY_REF + " IS NOT NULL");
        }
        if (c.postedWithinDays() != null) {
            clauses.add("published_at >= :postedSince");
            params.addValue("postedSince", OffsetDateTime.now().minusDays(c.postedWithinDays()));
        }
        if (c.affirmativePcdOnly()) {
            clauses.add("affirmative_pcd = true");
        }
        if (c.companySlug() != null) {
            clauses.add("company_slug = :companySlug AND confidential = false");
            params.addValue("companySlug", c.companySlug());
        }
        return clauses.isEmpty() ? "" : " WHERE " + String.join(" AND ", clauses);
    }

    private static void addIn(
            List<String> clauses, MapSqlParameterSource params, String column, List<String> values, String skipColumn) {
        if (values == null || values.isEmpty() || column.equals(skipColumn)) {
            return;
        }
        clauses.add(column + " IN (:" + column + ")");
        params.addValue(column, values);
    }

    private static String orderBy(JobBoardSearchCriteria c) {
        return switch (c.sort() == null ? "" : c.sort()) {
            case "recentes" -> "published_at DESC NULLS LAST, id";
            case "salario" -> SALARY_REF + " DESC NULLS LAST, published_at DESC NULLS LAST, id";
            default -> {
                if (c.terms() == null || c.terms().isEmpty()) {
                    yield "published_at DESC NULLS LAST, id";
                }
                // Relevancia: termo no titulo vem antes do termo so na descricao.
                List<String> titleChecks = new ArrayList<>();
                for (int i = 0; i < c.terms().size(); i++) {
                    titleChecks.add("lower(public.unaccent(job_title)) LIKE :term" + i);
                }
                yield "(CASE WHEN " + String.join(" AND ", titleChecks)
                        + " THEN 0 ELSE 1 END), published_at DESC NULLS LAST, id";
            }
        };
    }

    private static JobBoardListing map(ResultSet rs) throws SQLException {
        java.sql.Date expected = rs.getDate("expected_completion_date");
        return JobBoardListing.builder()
                .id(rs.getObject("id", UUID.class))
                .publicSlug(rs.getString("public_slug"))
                .clientId(rs.getObject("client_id", UUID.class))
                .tenantSlug(rs.getString("tenant_slug"))
                .vacancyId(rs.getObject("vacancy_id", UUID.class))
                .vacancySlug(rs.getString("vacancy_slug"))
                .confidential(rs.getBoolean("confidential"))
                .companyName(rs.getString("company_name"))
                .companySlug(rs.getString("company_slug"))
                .companyLogoObjectId(rs.getObject("company_logo_object_id", UUID.class))
                .jobTitle(rs.getString("job_title"))
                .department(rs.getString("department"))
                .locationText(rs.getString("location_text"))
                .cityName(rs.getString("city_name"))
                .stateCode(rs.getString("state_code"))
                .workModality(rs.getString("work_modality"))
                .contractType(rs.getString("contract_type"))
                .seniorityLevel(rs.getString("seniority_level"))
                .workSchedule(rs.getString("work_schedule"))
                .salaryMin(rs.getBigDecimal("salary_min"))
                .salaryMax(rs.getBigDecimal("salary_max"))
                .affirmativePcd(rs.getBoolean("affirmative_pcd"))
                .publishGoogleJobs(rs.getBoolean("publish_google_jobs"))
                .returnSlaDays((Integer) rs.getObject("return_sla_days"))
                .description(rs.getString("description"))
                .activities(rs.getString("activities"))
                .assignments(rs.getString("assignments"))
                .requirements(rs.getString("requirements"))
                .benefits(rs.getString("benefits"))
                .publishedAt(rs.getObject("published_at", OffsetDateTime.class))
                .expectedCompletionDate(expected == null ? null : expected.toLocalDate())
                .searchText(rs.getString("search_text"))
                .build();
    }
}
