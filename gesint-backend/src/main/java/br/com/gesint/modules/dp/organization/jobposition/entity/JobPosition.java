package br.com.gesint.modules.dp.organization.jobposition.entity;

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

import java.util.UUID;

import org.hibernate.annotations.Filter;
import org.hibernate.envers.Audited;

import br.com.gesint.core.branch.BranchCatalogEntity;
import br.com.gesint.modules.dp.organization.jobposition.entity.JobPositionNatureEnum;

@Entity
@Audited
@Table(name = "job_position")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Filter(name = BranchCatalogEntity.FILTER_NAME, condition = BranchCatalogEntity.FILTER_CONDITION)
public class JobPosition extends BranchCatalogEntity {

    @Column(name = "department_id")
    private UUID departmentId;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(name = "cbo_code", length = 10)
    private String cboCode;

    @Enumerated(EnumType.STRING)
    @Column(length = 32)
    private JobPositionNatureEnum nature;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(columnDefinition = "TEXT")
    private String responsibilities;

    @Column(columnDefinition = "TEXT")
    private String requirements;
}
