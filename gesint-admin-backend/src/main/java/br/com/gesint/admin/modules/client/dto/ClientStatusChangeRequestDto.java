package br.com.gesint.admin.modules.client.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

import br.com.gesint.admin.modules.client.entity.ClientStatusActionEnum;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClientStatusChangeRequestDto {

    @NotNull private ClientStatusActionEnum action;

    @NotBlank @Size(max = 2000) private String reason;

    /** Opcional: sem valor, vale o dia de hoje (America/Sao_Paulo). */
    private LocalDate startDate;

    /** Opcional e inclusivo. Sem valor, a acao vale ate a proxima acao do mesmo eixo. */
    private LocalDate endDate;
}
