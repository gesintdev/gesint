package br.com.gesint.admin.modules.client.service;

import java.util.UUID;

import br.com.gesint.admin.modules.client.dto.ClientPurgeRequestDto;

/** Exclusao fisica do cliente e de todos os dados vinculados a ele. Nao ha como desfazer. */
public interface IClientPurgeService {

    void purge(UUID clientId, ClientPurgeRequestDto request);
}
