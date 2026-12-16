package br.com.gesint.modules.careers.candidateportal.controller;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalHandoffRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalRefreshRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalTokenResponseDto;
import br.com.gesint.modules.careers.candidateportal.service.CandidatePortalAuthService;

/**
 * Sessao do portal do candidato desta empresa. Entrar, criar conta e recuperar a senha acontecem na conta Gesint,
 * no site; aqui so se troca o codigo de uso unico pelo token e se renova a sessao.
 */
@RestController
@RequestMapping("/api/v1/public/candidate/auth")
public class CandidatePortalAuthController {

    private final CandidatePortalAuthService authService;

    public CandidatePortalAuthController(CandidatePortalAuthService authService) {
        this.authService = authService;
    }

    /** Troca o codigo de uso unico emitido pelo site (login com a conta Gesint) pelo token desta empresa. */
    @PostMapping("/handoff")
    public ResponseEntity<CandidatePortalTokenResponseDto> handoff(
            @Valid @RequestBody CandidatePortalHandoffRequestDto request) {
        return ResponseEntity.ok(authService.loginWithHandoff(request.getCode()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<CandidatePortalTokenResponseDto> refresh(
            @Valid @RequestBody CandidatePortalRefreshRequestDto request) {
        return ResponseEntity.ok(authService.refresh(request));
    }
}
