package br.com.gesint.modules.gp.collaboratorportal.controller;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.modules.gp.collaboratorportal.auth.CollaboratorPortalSecurity;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalCompanyResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalFirstAccessRequestDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalLoginRequestDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalRefreshRequestDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalTokenResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.service.CollaboratorPortalAuthService;
import br.com.gesint.modules.gp.collaboratorportal.service.CollaboratorPortalSessionService;

/**
 * Rotas sem token do Gesint Ponto. A empresa chega em {@code X-Tenant-Slug}: o codigo da empresa
 * no login e no primeiro acesso, ou o {@code tenantSlug} devolvido no login nas demais chamadas.
 */
@RestController
@RequestMapping(CollaboratorPortalSecurity.PUBLIC_API_PREFIX)
public class CollaboratorPortalPublicController {

    private final CollaboratorPortalAuthService authService;
    private final CollaboratorPortalSessionService sessionService;

    public CollaboratorPortalPublicController(
            CollaboratorPortalAuthService authService, CollaboratorPortalSessionService sessionService) {
        this.authService = authService;
        this.sessionService = sessionService;
    }

    @GetMapping("/company")
    public ResponseEntity<CollaboratorPortalCompanyResponseDto> company() {
        return ResponseEntity.ok(authService.company());
    }

    @PostMapping("/auth/first-access")
    public ResponseEntity<CollaboratorPortalTokenResponseDto> firstAccess(
            @Valid @RequestBody CollaboratorPortalFirstAccessRequestDto request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.firstAccess(request));
    }

    @PostMapping("/auth/login")
    public ResponseEntity<CollaboratorPortalTokenResponseDto> login(
            @Valid @RequestBody CollaboratorPortalLoginRequestDto request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/auth/refresh")
    public ResponseEntity<CollaboratorPortalTokenResponseDto> refresh(
            @Valid @RequestBody CollaboratorPortalRefreshRequestDto request) {
        return ResponseEntity.ok(sessionService.refresh(request.getRefreshToken()));
    }
}
