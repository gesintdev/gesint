package br.com.gesint.modules.rh.person.collaborators.people.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

import java.time.LocalDate;
import java.util.UUID;

import org.hibernate.annotations.Filter;
import org.hibernate.annotations.FilterDef;
import org.hibernate.annotations.ParamDef;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.envers.Audited;
import org.hibernate.type.SqlTypes;

import br.com.gesint.core.branch.BranchScopedEntity;
import br.com.gesint.modules.cfg.access.security.DepartmentScope;

@Entity
@Audited
@Table(name = "collaborator")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Filter(name = BranchScopedEntity.FILTER_NAME, condition = BranchScopedEntity.FILTER_CONDITION)
@FilterDef(
        name = DepartmentScope.FILTER_NAME,
        parameters = @ParamDef(name = DepartmentScope.FILTER_PARAM, type = UUID.class))
@Filter(
        name = DepartmentScope.FILTER_NAME,
        condition = DepartmentScope.COLLABORATOR_CONDITION,
        deduceAliasInjectionPoints = false)
public class Collaborator extends BranchScopedEntity {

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

    @Column(name = "birth_date")
    private LocalDate birthDate;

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

    @Column(name = "photo_object_id")
    private UUID photoObjectId;

    /** Codigo unico para app mobile e registro de ponto web (enviado por e-mail futuramente). */
    @Column(name = "access_code", length = 9)
    private String accessCode;

    /** Gestor direto — base da abrangência TEAM (RN-03). */
    @Column(name = "manager_collaborator_id")
    private UUID managerCollaboratorId;
}
