package br.com.gesint.admin.modules.client.service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.admin.core.entity.StatusEnum;
import br.com.gesint.admin.modules.adminuser.entity.AdminUser;
import br.com.gesint.admin.modules.adminuser.repository.AdminUserRepository;
import br.com.gesint.admin.modules.client.dto.ClientStatusChangeRequestDto;
import br.com.gesint.admin.modules.client.dto.ClientStatusEventResponseDto;
import br.com.gesint.admin.modules.client.entity.ClientStatusEvent;
import br.com.gesint.admin.modules.client.exception.ClientException;
import br.com.gesint.admin.modules.client.repository.ClientRepository;
import br.com.gesint.admin.modules.client.repository.ClientStatusEventRepository;

/**
 * Grava cada acao como evento em {@code admin.client_status_event}. O estado vigente sai da view
 * {@code admin.client_access_state}, que o Client le em toda requisicao: nao ha status materializado
 * para manter em dia, e a data fim devolve o estado anterior sozinha.
 */
@Service
public class ClientAccessService implements IClientAccessService {

    private static final Logger log = LoggerFactory.getLogger(ClientAccessService.class);
    private static final ZoneId APP_ZONE = ZoneId.of("America/Sao_Paulo");

    private final ClientRepository clientRepository;
    private final ClientStatusEventRepository eventRepository;
    private final AdminUserRepository adminUserRepository;

    public ClientAccessService(
            ClientRepository clientRepository,
            ClientStatusEventRepository eventRepository,
            AdminUserRepository adminUserRepository) {
        this.clientRepository = clientRepository;
        this.eventRepository = eventRepository;
        this.adminUserRepository = adminUserRepository;
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('platform:admin')")
    public void changeStatus(UUID clientId, ClientStatusChangeRequestDto request) {
        ensureClientExists(clientId);
        LocalDate startDate = request.getStartDate() != null ? request.getStartDate() : LocalDate.now(APP_ZONE);
        LocalDate endDate = request.getEndDate();
        if (endDate != null && endDate.isBefore(startDate)) {
            throw ClientException.statusPeriodInvalid();
        }
        ClientStatusEvent saved = eventRepository.save(ClientStatusEvent.builder()
                .clientId(clientId)
                .action(request.getAction())
                .reason(request.getReason().trim())
                .startDate(startDate)
                .endDate(endDate)
                .status(StatusEnum.ACTIVE)
                .build());
        log.info(
                "Cliente {}: acao {} de {} ate {} (evento #{})",
                clientId,
                saved.getAction(),
                startDate,
                endDate,
                saved.getCode());
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('platform:admin')")
    public List<ClientStatusEventResponseDto> findStatusEvents(UUID clientId) {
        ensureClientExists(clientId);
        List<ClientStatusEvent> events =
                eventRepository.findAllByClientIdAndStatusNotOrderByCreatedAtDesc(clientId, StatusEnum.DELETED);
        List<UUID> authorIds = events.stream()
                .map(ClientStatusEvent::getCreatedBy)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        Map<UUID, String> authors = adminUserRepository.findAllById(authorIds).stream()
                .collect(Collectors.toMap(AdminUser::getId, ClientAccessService::displayName, (a, b) -> a));
        return events.stream()
                .map(event -> ClientStatusEventResponseDto.builder()
                        .id(event.getId())
                        .action(event.getAction())
                        .reason(event.getReason())
                        .startDate(event.getStartDate())
                        .endDate(event.getEndDate())
                        .createdByName(event.getCreatedBy() == null ? null : authors.get(event.getCreatedBy()))
                        .createdAt(event.getCreatedAt())
                        .build())
                .toList();
    }

    private void ensureClientExists(UUID clientId) {
        clientRepository.findByIdAndStatusNot(clientId, StatusEnum.DELETED).orElseThrow(ClientException::notFound);
    }

    private static String displayName(AdminUser user) {
        String fullName = user.getFullName();
        return fullName != null && !fullName.isBlank() ? fullName : user.getUsername();
    }
}
