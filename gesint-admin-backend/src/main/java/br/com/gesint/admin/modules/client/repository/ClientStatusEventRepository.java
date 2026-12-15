package br.com.gesint.admin.modules.client.repository;

import java.util.List;
import java.util.UUID;

import br.com.gesint.admin.core.base.repository.IBaseRepository;
import br.com.gesint.admin.core.entity.StatusEnum;
import br.com.gesint.admin.modules.client.entity.ClientStatusEvent;

public interface ClientStatusEventRepository extends IBaseRepository<ClientStatusEvent> {

    List<ClientStatusEvent> findAllByClientIdAndStatusNotOrderByCreatedAtDesc(UUID clientId, StatusEnum status);
}
