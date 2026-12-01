package br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

/**
 * Perfil comportamental requerido do cargo. Um por cargo; cada traco e uma posicao de 0 a 100 entre
 * os dois polos (ex.: tomada de decisao 0 = cauteloso, 100 = destemido).
 */
@Entity
@Audited
@Table(name = "job_position_behavioral_profile")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Filter(name = BranchCatalogEntity.FILTER_NAME, condition = BranchCatalogEntity.FILTER_CONDITION)
public class JobPositionBehavioralProfile extends BranchCatalogEntity {

    @Column(name = "job_position_id", nullable = false)
    private UUID jobPositionId;

    /** Cauteloso (0) a destemido (100). */
    @Column(name = "decision_making", nullable = false)
    private Integer decisionMaking;

    /** Calmo (0) a dinamico (100). */
    @Column(name = "work_pace", nullable = false)
    private Integer workPace;

    /** Concentrado (0) a multitarefas (100). */
    @Column(name = "work_style", nullable = false)
    private Integer workStyle;

    /** Prefere orientacao (0) a toma iniciativa (100). */
    @Column(name = "autonomy", nullable = false)
    private Integer autonomy;

    /** Evita riscos (0) a assume riscos (100). */
    @Column(name = "risk_management", nullable = false)
    private Integer riskManagement;

    /** Introvertido (0) a extrovertido (100). */
    @Column(name = "social_interaction", nullable = false)
    private Integer socialInteraction;

    /** Formal (0) a informal (100). */
    @Column(name = "communication", nullable = false)
    private Integer communication;

    /** Critico (0) a amigavel (100). */
    @Column(name = "relationship", nullable = false)
    private Integer relationship;

    /** Realizacao pelo trabalho (0) a realizacao pelos relacionamentos (100). */
    @Column(name = "motivation", nullable = false)
    private Integer motivation;
}
