package br.com.gesint.admin.modules.client.controller;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.admin.core.base.controller.BaseController;
import br.com.gesint.admin.modules.client.dto.ClientPurgeRequestDto;
import br.com.gesint.admin.modules.client.dto.ClientRequestDto;
import br.com.gesint.admin.modules.client.dto.ClientResponseDto;
import br.com.gesint.admin.modules.client.dto.ClientStatusChangeRequestDto;
import br.com.gesint.admin.modules.client.dto.ClientStatusEventResponseDto;
import br.com.gesint.admin.modules.client.dto.TenantDatabaseTestResultDto;
import br.com.gesint.admin.modules.client.dto.TenantSchemaSyncResultDto;
import br.com.gesint.admin.modules.client.service.IClientAccessService;
import br.com.gesint.admin.modules.client.service.IClientPurgeService;
import br.com.gesint.admin.modules.client.service.IClientService;

@RestController
@RequestMapping("/api/v1/clients")
public class ClientController extends BaseController<ClientRequestDto, ClientResponseDto> {

    private final IClientService clientService;
    private final IClientAccessService clientAccessService;
    private final IClientPurgeService clientPurgeService;

    public ClientController(
            IClientService clientService,
            IClientAccessService clientAccessService,
            IClientPurgeService clientPurgeService) {
        super(clientService);
        this.clientService = clientService;
        this.clientAccessService = clientAccessService;
        this.clientPurgeService = clientPurgeService;
    }

    /** Bloquear, desbloquear, inativar ou ativar, com motivo e vigencia. Devolve o cliente com o estado vigente. */
    @PostMapping("/{id}/actions/status")
    public ResponseEntity<ClientResponseDto> changeStatus(
            @PathVariable UUID id, @Valid @RequestBody ClientStatusChangeRequestDto request) {
        clientAccessService.changeStatus(id, request);
        return ResponseEntity.ok(clientService.findById(id));
    }

    @GetMapping("/{id}/status-events")
    public ResponseEntity<List<ClientStatusEventResponseDto>> findStatusEvents(@PathVariable UUID id) {
        return ResponseEntity.ok(clientAccessService.findStatusEvents(id));
    }

    /** Exclusao fisica do cliente e de tudo o que e dele. Exige o slug digitado e a senha do operador. */
    @PostMapping("/{id}/actions/purge")
    public ResponseEntity<Void> purge(@PathVariable UUID id, @Valid @RequestBody ClientPurgeRequestDto request) {
        clientPurgeService.purge(id, request);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/actions/test-database-connection")
    public ResponseEntity<TenantDatabaseTestResultDto> testDatabaseConnection(@PathVariable UUID id) {
        return ResponseEntity.ok(clientService.testDatabaseConnection(id));
    }

    @PostMapping("/{id}/actions/start-provisioning")
    public ResponseEntity<ClientResponseDto> startProvisioning(@PathVariable UUID id) {
        return ResponseEntity.ok(clientService.startProvisioning(id));
    }

    @PostMapping("/{id}/actions/sync-schema")
    public ResponseEntity<TenantSchemaSyncResultDto> syncSchema(@PathVariable UUID id) {
        return ResponseEntity.ok(clientService.syncSchema(id));
    }

    @PostMapping("/actions/sync-schemas")
    public ResponseEntity<List<TenantSchemaSyncResultDto>> syncAllSchemas() {
        return ResponseEntity.ok(clientService.syncAllSchemas());
    }
}
