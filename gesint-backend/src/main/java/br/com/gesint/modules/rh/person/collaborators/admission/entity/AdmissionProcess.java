package br.com.gesint.modules.rh.person.collaborators.admission.entity;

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
import br.com.gesint.modules.cfg.access.security.DepartmentScope;
import br.com.gesint.modules.rh.person.collaborators.address.entity.City;
import br.com.gesint.modules.rh.person.collaborators.address.entity.State;
import br.com.gesint.modules.rh.person.collaborators.admission.dto.AdmissionDependentDto;
import br.com.gesint.modules.rh.person.collaborators.admission.dto.AdmissionEmergencyContactDto;
import br.com.gesint.modules.rh.person.collaborators.people.entity.GenderEnum;
import br.com.gesint.modules.rh.person.collaborators.people.entity.MaritalStatusEnum;
import br.com.gesint.modules.rh.person.contract.entity.ContractTypeEnum;
import br.com.gesint.modules.rh.person.contract.recess.entity.RecessFinancialModeEnum;

@Entity
@Audited
@Table(name = "admission_process")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Filter(name = BranchScopedEntity.FILTER_NAME, condition = BranchScopedEntity.FILTER_CONDITION)
@Filter(name = DepartmentScope.FILTER_NAME, condition = DepartmentScope.ADMISSION_CONDITION)
public class AdmissionProcess extends BranchScopedEntity {

    @Column(name = "collaborator_id")
    private UUID collaboratorId;

    @Column(name = "photo_object_id")
    private UUID photoObjectId;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "admission_status", nullable = false, columnDefinition = "admission_status_enum")
    private AdmissionStatusEnum admissionStatus;

    @Column(name = "started_at")
    private LocalDate startedAt;

    @Column(name = "completed_at")
    private LocalDate completedAt;

    /** Aprovacao manual na esteira, mesmo com etapas ainda pendentes. */
    @Column(name = "manually_approved_at")
    private OffsetDateTime manuallyApprovedAt;

    @Column(name = "manually_approved_by")
    private UUID manuallyApprovedBy;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "full_name", nullable = false, length = 200)
    private String fullName;

    @Column(name = "social_name", length = 200)
    private String socialName;

    @Column(nullable = false, length = 14)
    private String cpf;

    @Column(length = 20)
    private String rg;

    @Column(name = "rg_issuer", length = 20)
    private String rgIssuer;

    @Column(name = "rg_state_code", length = 2)
    private String rgStateCode;

    /** Pode ficar nulo ate a pre-admissao (candidatos da pagina publica). */
    @Column(name = "birth_date")
    private LocalDate birthDate;

    @Column(name = "source_application_id")
    private UUID sourceApplicationId;

    @Column(name = "source_candidate_id")
    private UUID sourceCandidateId;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(columnDefinition = "gender_enum")
    private GenderEnum gender;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "marital_status", columnDefinition = "marital_status_enum")
    private MaritalStatusEnum maritalStatus;

    @Column(name = "mother_name", length = 200)
    private String motherName;

    @Column(name = "father_name", length = 200)
    private String fatherName;

    @Column(length = 60)
    private String nationality;

    @Column(name = "pis_pasep", length = 20)
    private String pisPasep;

    @Column(length = 200)
    private String email;

    @Column(length = 20)
    private String phone;

    @Column(name = "zip_code", length = 10)
    private String zipCode;

    @Column(length = 200)
    private String street;

    @Column(length = 20)
    private String number;

    @Column(length = 100)
    private String complement;

    @Column(length = 100)
    private String district;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "city_id")
    @Audited(targetAuditMode = RelationTargetAuditMode.NOT_AUDITED)
    private City city;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "state_id")
    @Audited(targetAuditMode = RelationTargetAuditMode.NOT_AUDITED)
    private State state;

    @Column(name = "expected_start_date")
    private LocalDate expectedStartDate;

    @Column(name = "department_id")
    private UUID departmentId;

    @Column(name = "job_position_id")
    private UUID jobPositionId;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "contract_type", nullable = false, columnDefinition = "contract_type_enum")
    private ContractTypeEnum contractType;

    @Column(name = "base_salary", precision = 14, scale = 2)
    private BigDecimal baseSalary;

    @Column(name = "workload_schedule", length = 32)
    private String workloadSchedule;

    @Column(name = "work_schedule_id")
    private UUID workScheduleId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "emergency_contacts", columnDefinition = "jsonb", nullable = false)
    private List<AdmissionEmergencyContactDto> emergencyContacts = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "dependents", columnDefinition = "jsonb", nullable = false)
    @Builder.Default
    private List<AdmissionDependentDto> dependents = new ArrayList<>();

    @Column(name = "race_color", length = 30)
    private String raceColor;

    @Column(name = "education_level", length = 30)
    private String educationLevel;

    /** Texto livre / observacoes PCD (persistido em jsonb). */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "disability_info", columnDefinition = "jsonb")
    private java.util.Map<String, String> disabilityInfo;

    @Column(name = "contract_start_date")
    private LocalDate contractStartDate;

    @Column(name = "contract_end_date")
    private LocalDate contractEndDate;

    /** Período de experiência (RN-13 / RN-41): NONE, DAYS_30_60, DAYS_45_45, DAYS_90. */
    @Column(name = "experience_period", length = 32)
    private String experiencePeriod;

    @Column(name = "experience_extension_used", nullable = false)
    private boolean experienceExtensionUsed;

    @Column(name = "experience_milestone_days")
    private Integer experienceMilestoneDays;

    @Column(name = "experience_due_date")
    private LocalDate experienceDueDate;

    /** NONE enquanto não há período de experiência vigente. */
    @Builder.Default
    @Column(name = "experience_status", nullable = false, length = 32)
    private String experienceStatus = "NONE";

    /** CNPJ da empresa prestadora (quando contract_type = PJ). */
    @Column(name = "provider_cnpj", length = 14)
    private String providerCnpj;

    @Column(name = "provider_legal_name", length = 200)
    private String providerLegalName;

    @Column(name = "provider_trade_name", length = 200)
    private String providerTradeName;

    @Column(name = "recess_enabled", nullable = false)
    private boolean recessEnabled;

    @Column(name = "recess_total_days_per_cycle")
    private Integer recessTotalDaysPerCycle;

    @Column(name = "recess_cycle_months")
    private Integer recessCycleMonths;

    @Column(name = "recess_eligibility_after_months")
    private Integer recessEligibilityAfterMonths;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "recess_financial_mode", columnDefinition = "recess_financial_mode_enum")
    private RecessFinancialModeEnum recessFinancialMode;

    @Column(name = "recess_paid_percentage", precision = 5, scale = 2)
    private BigDecimal recessPaidPercentage;

    @Column(name = "recess_allow_split", nullable = false)
    private boolean recessAllowSplit;

    @Column(name = "recess_max_split_periods")
    private Integer recessMaxSplitPeriods;

    @Column(name = "recess_minimum_split_days")
    private Integer recessMinimumSplitDays;

    @Column(name = "recess_advance_notice_days", nullable = false)
    private int recessAdvanceNoticeDays;

    @Column(name = "recess_notes", columnDefinition = "TEXT")
    private String recessNotes;

    @Column(name = "bank_code", length = 10)
    private String bankCode;

    @Column(name = "bank_agency", length = 20)
    private String bankAgency;

    @Column(name = "bank_account", length = 30)
    private String bankAccount;

    @Column(name = "bank_account_digit", length = 5)
    private String bankAccountDigit;

    @Column(name = "bank_account_type", length = 20)
    private String bankAccountType;

    @Column(name = "pix_key", length = 120)
    private String pixKey;

    @Column(name = "pre_admission_token", length = 64)
    private String preAdmissionToken;

    @Column(name = "pre_admission_token_expires_at")
    private OffsetDateTime preAdmissionTokenExpiresAt;

    @Column(name = "pre_admission_link_sent_at")
    private OffsetDateTime preAdmissionLinkSentAt;

    @Column(name = "pre_admission_completed_at")
    private OffsetDateTime preAdmissionCompletedAt;

    /**
     * Autodeclaração PCD (RN-02): opcional na pré-admissão de vaga afirmativa.
     * Não deve ser exposta em views de entrevista/kanban.
     */
    @Column(name = "pcd_self_declared")
    private Boolean pcdSelfDeclared;

    @Column(name = "pcd_self_declared_at")
    private OffsetDateTime pcdSelfDeclaredAt;
}
