package br.com.gesint.modules.cfg.access.actingprofile.entity;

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
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.envers.Audited;
import org.hibernate.type.SqlTypes;

import br.com.gesint.core.branch.BranchCatalogEntity;
import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;

@Entity
@Audited
@Table(name = "acting_profile")
// company_id nulo: vale em todas as filiais. Preenchido: so na filial em que foi cadastrado.
@Filter(name = BranchCatalogEntity.FILTER_NAME, condition = BranchCatalogEntity.FILTER_CONDITION)
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class ActingProfile extends BranchCatalogEntity {

    @Column(nullable = false, length = 80)
    private String name;

    @Column(length = 500)
    private String description;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(nullable = false, columnDefinition = "system_scope_enum")
    private SystemScopeEnum system;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "data_scope", nullable = false, columnDefinition = "data_scope_enum")
    private DataScopeEnum dataScope;

    /**
     * Reservado. A abrangência Departamento não guarda um departamento aqui:
     * usa o departamento da admissão de quem recebe o perfil.
     */
    @Column(name = "scope_ref")
    private UUID scopeRef;

    /**
     * Catalogo inserido com a filial: um por sistema e tipo de abrangencia.
     * Nome e descricao seguem editaveis; sistema e abrangencia nao.
     */
    @Column(nullable = false)
    private boolean preset;
}
