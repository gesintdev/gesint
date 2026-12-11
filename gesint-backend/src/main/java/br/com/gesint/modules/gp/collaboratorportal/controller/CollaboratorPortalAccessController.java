package br.com.gesint.modules.gp.collaboratorportal.controller;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalAccessResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.service.CollaboratorPortalAccessService;

/** Acesso ao Gesint Ponto no cadastro do colaborador (ERP, token de usuario). */
@RestController
@RequestMapping("/api/v1/collaborators/{collaboratorId}/portal-access")
public class CollaboratorPortalAccessController {

    private final CollaboratorPortalAccessService accessService;

    public CollaboratorPortalAccessController(CollaboratorPortalAccessService accessService) {
        this.accessService = accessService;
    }

    @GetMapping
    public ResponseEntity<CollaboratorPortalAccessResponseDto> status(@PathVariable UUID collaboratorId) {
        return ResponseEntity.ok(accessService.status(collaboratorId));
    }

    @PostMapping("/reset")
    public ResponseEntity<CollaboratorPortalAccessResponseDto> reset(@PathVariable UUID collaboratorId) {
        return ResponseEntity.ok(accessService.reset(collaboratorId));
    }
}
