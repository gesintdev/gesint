package br.com.gesint.admin.modules.client.service;

import java.util.List;
import java.util.UUID;

import br.com.gesint.admin.modules.client.dto.ClientStatusChangeRequestDto;
import br.com.gesint.admin.modules.client.dto.ClientStatusEventResponseDto;

/** Bloqueio, desbloqueio, inativacao e ativacao do cliente, sempre com motivo e vigencia. */
public interface IClientAccessService {

    void changeStatus(UUID clientId, ClientStatusChangeRequestDto request);

    List<ClientStatusEventResponseDto> findStatusEvents(UUID clientId);
}
