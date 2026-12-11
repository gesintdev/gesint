package br.com.gesint.modules.gp.collaboratorportal.controller;

import jakarta.validation.Valid;

import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.modules.gp.collaboratorportal.auth.CollaboratorPortalPrincipal;
import br.com.gesint.modules.gp.collaboratorportal.auth.CollaboratorPortalSecurity;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalChangePinRequestDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalMeResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalSessionResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalSessionRevokeReason;
import br.com.gesint.modules.gp.collaboratorportal.service.CollaboratorPortalAuthService;
import br.com.gesint.modules.gp.collaboratorportal.service.CollaboratorPortalSessionService;

/** Rotas do Gesint Ponto com o token do colaborador ({@code ROLE_COLLABORATOR}). */
@RestController
@RequestMapping(CollaboratorPortalSecurity.API_PREFIX)
public class CollaboratorPortalController {

    private final CollaboratorPortalAuthService authService;
    private final CollaboratorPortalSessionService sessionService;

    public CollaboratorPortalController(
            CollaboratorPortalAuthService authService, CollaboratorPortalSessionService sessionService) {
        this.authService = authService;
        this.sessionService = sessionService;
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<Void> logout() {
        authService.logout(CollaboratorPortalSecurity.requirePrincipal());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public ResponseEntity<CollaboratorPortalMeResponseDto> me() {
        return ResponseEntity.ok(authService.me(CollaboratorPortalSecurity.requirePrincipal()));
    }

    @PutMapping("/me/pin")
    public ResponseEntity<Void> changePin(@Valid @RequestBody CollaboratorPortalChangePinRequestDto request) {
        authService.changePin(CollaboratorPortalSecurity.requirePrincipal(), request);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me/sessions")
    public ResponseEntity<List<CollaboratorPortalSessionResponseDto>> sessions() {
        CollaboratorPortalPrincipal principal = CollaboratorPortalSecurity.requirePrincipal();
        return ResponseEntity.ok(sessionService.listActive(principal.accountId(), principal.sessionId()));
    }

    @DeleteMapping("/me/sessions/{sessionId}")
    public ResponseEntity<Void> revokeSession(@PathVariable UUID sessionId) {
        CollaboratorPortalPrincipal principal = CollaboratorPortalSecurity.requirePrincipal();
        sessionService.revoke(principal.accountId(), sessionId, CollaboratorPortalSessionRevokeReason.USER_REVOKED);
        return ResponseEntity.noContent().build();
    }
}
