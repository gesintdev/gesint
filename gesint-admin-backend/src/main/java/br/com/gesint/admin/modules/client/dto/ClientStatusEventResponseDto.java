package br.com.gesint.admin.modules.client.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

import br.com.gesint.admin.modules.client.entity.ClientStatusActionEnum;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClientStatusEventResponseDto {

    private UUID id;
    private ClientStatusActionEnum action;
    private String reason;
    private LocalDate startDate;
    private LocalDate endDate;
    private String createdByName;
    private OffsetDateTime createdAt;
}
