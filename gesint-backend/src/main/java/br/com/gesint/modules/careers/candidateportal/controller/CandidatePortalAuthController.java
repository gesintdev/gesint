package br.com.gesint.modules.careers.candidateportal.controller;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.core.tenant.ClientPublicUrl;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.modules.careers.candidateportal.config.CandidatePortalProperties;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalGoogleLoginRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalHandoffRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalLoginRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalRefreshRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalRegisterRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalTokenResponseDto;
import br.com.gesint.modules.careers.candidateportal.service.CandidatePortalAuthService;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/public/candidate/auth")
public class CandidatePortalAuthController {

    private final CandidatePortalAuthService authService;
    private final CandidatePortalProperties properties;
    private final ClientPublicUrl clientPublicUrl;

    public CandidatePortalAuthController(
            CandidatePortalAuthService authService,
            CandidatePortalProperties properties,
            ClientPublicUrl clientPublicUrl) {
        this.authService = authService;
        this.properties = properties;
        this.clientPublicUrl = clientPublicUrl;
    }

    @GetMapping("/providers")
    public ResponseEntity<Map<String, Object>> providers() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("password", true);
        body.put("google", properties.isGoogleConfigured());
        body.put("googleClientId", properties.isGoogleConfigured() ? properties.getGoogleClientId() : "");
        // Login unico: o botao principal leva ao site, que devolve o candidato a esta empresa.
        TenantContextHolder.getOptional().map(TenantContext::slug).filter(slug -> !slug.isBlank()).ifPresent(slug ->
                body.put("siteLoginUrl", clientPublicUrl.siteBase() + "/vagas/entrar?empresa="
                        + URLEncoder.encode(slug, StandardCharsets.UTF_8)));
        return ResponseEntity.ok(body);
    }

    @PostMapping("/register")
    public ResponseEntity<CandidatePortalTokenResponseDto> register(
            @Valid @RequestBody CandidatePortalRegisterRequestDto request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    public ResponseEntity<CandidatePortalTokenResponseDto> login(
            @Valid @RequestBody CandidatePortalLoginRequestDto request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/google")
    public ResponseEntity<CandidatePortalTokenResponseDto> google(
            @Valid @RequestBody CandidatePortalGoogleLoginRequestDto request) {
        return ResponseEntity.ok(authService.loginWithGoogle(request));
    }

    /** Login unico: troca o codigo de uso unico do site pelo token de candidato desta empresa. */
    @PostMapping("/handoff")
    public ResponseEntity<CandidatePortalTokenResponseDto> handoff(
            @Valid @RequestBody CandidatePortalHandoffRequestDto request) {
        return ResponseEntity.ok(authService.loginWithHandoff(request.code()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<CandidatePortalTokenResponseDto> refresh(
            @Valid @RequestBody CandidatePortalRefreshRequestDto request) {
        return ResponseEntity.ok(authService.refresh(request));
    }
}
