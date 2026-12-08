package br.com.gesint.modules.dp.organization.jobposition.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;
import java.util.UUID;

import br.com.gesint.modules.dp.organization.jobposition.entity.JobPositionNatureEnum;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralTraitsDto;
import br.com.gesint.modules.dp.organization.jobpositioncompetency.dto.JobPositionCompetencyInputDto;
import br.com.gesint.modules.dp.organization.jobpositionsalarytable.dto.JobPositionSalaryTableInputDto;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobPositionRequestDto {

    private UUID departmentId;

    /** Quando true, o registro vale em todas as filiais ({@code company_id} nulo). Legado — preferir {@link #companyId}. */
    private Boolean sharedAcrossBranches;

    /** Filial do cadastro; nulo = disponivel em todas as filiais (Total). */
    private UUID companyId;

    @NotBlank @Size(max = 120) private String title;

    @Size(max = 10) private String cboCode;

    private JobPositionNatureEnum nature;

    private String description;

    @Size(max = 4000) private String responsibilities;

    @Size(max = 4000) private String requirements;

    /** Perfil comportamental requerido; nulo = nao altera o perfil do cargo. */
    @Valid private JobPositionBehavioralTraitsDto behavioralProfile;

    /**
     * Competências do cadastro novo. Nulo ou vazio não grava competência.
     * Só é aplicado na criação do cargo, na mesma transação.
     */
    @Valid private List<JobPositionCompetencyInputDto> competencies;

    /**
     * Tabela salarial do cadastro novo. Nulo não grava tabela.
     * Só é aplicada na criação do cargo, na mesma transação.
     */
    @Valid private JobPositionSalaryTableInputDto salaryTable;
}
