package br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

/** Tracos do perfil comportamental (0 a 100 entre os dois polos). Vai aninhado no cadastro do cargo. */
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class JobPositionBehavioralTraitsDto {

    @NotNull @Min(0) @Max(100) private Integer decisionMaking;

    @NotNull @Min(0) @Max(100) private Integer workPace;

    @NotNull @Min(0) @Max(100) private Integer workStyle;

    @NotNull @Min(0) @Max(100) private Integer autonomy;

    @NotNull @Min(0) @Max(100) private Integer riskManagement;

    @NotNull @Min(0) @Max(100) private Integer socialInteraction;

    @NotNull @Min(0) @Max(100) private Integer communication;

    @NotNull @Min(0) @Max(100) private Integer relationship;

    @NotNull @Min(0) @Max(100) private Integer motivation;
}
