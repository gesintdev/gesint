package br.com.gesint.modules.rh.person.jobvacancy.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.hibernate.annotations.Filter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.envers.Audited;
import org.hibernate.envers.RelationTargetAuditMode;
import org.hibernate.type.SqlTypes;

import br.com.gesint.core.branch.BranchScopedEntity;
import br.com.gesint.modules.rh.person.collaborators.address.entity.City;
import br.com.gesint.modules.rh.person.collaborators.address.entity.State;

@Entity
@Audited
@Table(name = "job_vacancy")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Filter(name = BranchScopedEntity.FILTER_NAME, condition = BranchScopedEntity.FILTER_CONDITION)
public class JobVacancy extends BranchScopedEntity {
    @Column(name = "job_position_id")
    private UUID jobPositionId;

    @Column(name = "job_title", nullable = false, length = 200)
    private String jobTitle;

    @Column(name = "positions_count", nullable = false)
    private Integer positionsCount;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(columnDefinition = "TEXT")
    private String activities;

    @Column(columnDefinition = "TEXT")
    private String assignments;

    @Column(columnDefinition = "TEXT")
    private String requirements;

    @Builder.Default
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "requirement_items", columnDefinition = "jsonb", nullable = false)
    private List<String> requirementItems = new ArrayList<>();

    @Column(columnDefinition = "TEXT")
    private String benefits;

    @Column(length = 200)
    private String department;

    @Column(length = 200)
    private String location;

    @Enumerated(EnumType.STRING)
    @Column(name = "work_modality", length = 32)
    private JobVacancyWorkModalityEnum workModality;

    @Enumerated(EnumType.STRING)
    @Column(name = "contract_type", length = 32)
    private JobVacancyContractTypeEnum contractType;

    @Column(name = "work_schedule", length = 80)
    private String workSchedule;

    @Enumerated(EnumType.STRING)
    @Column(name = "seniority_level", length = 32)
    private JobVacancySeniorityEnum seniorityLevel;

    @Column(name = "salary", precision = 14, scale = 2)
    private BigDecimal salary;

    @Column(name = "salary_max", precision = 14, scale = 2)
    private BigDecimal salaryMax;

    @Column(name = "expected_completion_date")
    private LocalDate expectedCompletionDate;

    @Builder.Default
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "target_boards", columnDefinition = "jsonb", nullable = false)
    private List<String> targetBoards = new ArrayList<>();

    @Column(length = 120)
    private String slug;

    @Builder.Default
    @Column(name = "is_public", nullable = false)
    private Boolean isPublic = false;

    @Column(name = "published_at")
    private OffsetDateTime publishedAt;

    @Column(name = "recruiter_collaborator_id")
    private UUID recruiterCollaboratorId;

    @Column(name = "requesting_manager_collaborator_id")
    private UUID requestingManagerCollaboratorId;

    @Builder.Default
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "interviewer_collaborator_ids", columnDefinition = "jsonb", nullable = false)
    private List<UUID> interviewerCollaboratorIds = new ArrayList<>();

    @Builder.Default
    @Column(name = "candidate_return_sla_business_days", nullable = false)
    private Integer candidateReturnSlaBusinessDays = 5;

    @Builder.Default
    @Column(name = "affirmative_pcd", nullable = false)
    private Boolean affirmativePcd = false;

    @Builder.Default
    @Column(name = "publish_google_jobs", nullable = false)
    private Boolean publishGoogleJobs = true;

    /** Entra no Portal de Vagas do gesint-site (vitrine geral). Default true. */
    @Builder.Default
    @Column(name = "job_board", nullable = false)
    private Boolean jobBoard = true;

    /** Vaga confidencial: o Portal de Vagas nao mostra nome, logo nem link da empresa. */
    @Builder.Default
    @Column(nullable = false)
    private Boolean confidential = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "state_id")
    @Audited(targetAuditMode = RelationTargetAuditMode.NOT_AUDITED)
    private State state;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "city_id")
    @Audited(targetAuditMode = RelationTargetAuditMode.NOT_AUDITED)
    private City city;
}
