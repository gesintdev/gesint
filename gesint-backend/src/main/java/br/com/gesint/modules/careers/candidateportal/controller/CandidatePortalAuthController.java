package br.com.gesint.modules.careers.candidateportal.controller;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalGoogleLoginRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalLoginRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalRefreshRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalTokenResponseDto;
import br.com.gesint.modules.careers.candidateportal.service.CandidatePortalAccountService;
import br.com.gesint.modules.careers.candidateportal.service.CandidatePortalAuthService;
import br.com.gesint.modules.talent.account.dto.TalentCodeRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentEmailRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentPasswordResetRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentSignupRequestDto;

@RestController
@RequestMapping("/api/v1/public/candidate/auth")
public class CandidatePortalAuthController {

    private final CandidatePortalAuthService authService;
    private final CandidatePortalAccountService accountService;

    public CandidatePortalAuthController(
            CandidatePortalAuthService authService,
            CandidatePortalAccountService accountService) {
        this.authService = authService;
        this.accountService = accountService;
    }

    /** Conta Gesint (e quem so tinha senha no portal antigo desta empresa). */
    @PostMapping("/login")
    public ResponseEntity<CandidatePortalTokenResponseDto> login(
            @Valid @RequestBody CandidatePortalLoginRequestDto request) {
        return ResponseEntity.ok(accountService.login(request.getEmail(), request.getPassword()));
    }

    /** Cria a conta na propria pagina da empresa: manda o codigo ao e-mail (resposta igual exista ou nao a conta). */
    @PostMapping("/signup")
    public ResponseEntity<Void> signup(@Valid @RequestBody TalentSignupRequestDto request) {
        accountService.startSignup(request.fullName(), request.email(), request.password());
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/signup/resend")
    public ResponseEntity<Void> resendSignup(@Valid @RequestBody TalentEmailRequestDto request) {
        accountService.resendSignup(request.email());
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/signup/confirm")
    public ResponseEntity<CandidatePortalTokenResponseDto> confirmSignup(@Valid @RequestBody TalentCodeRequestDto request) {
        return ResponseEntity.ok(accountService.confirmSignup(request.email(), request.code()));
    }

    @PostMapping("/password/forgot")
    public ResponseEntity<Void> forgotPassword(@Valid @RequestBody TalentEmailRequestDto request) {
        accountService.forgotPassword(request.email());
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/password/reset")
    public ResponseEntity<CandidatePortalTokenResponseDto> resetPassword(
            @Valid @RequestBody TalentPasswordResetRequestDto request) {
        return ResponseEntity.ok(accountService.resetPassword(request.email(), request.code(), request.password()));
    }

    @PostMapping("/google")
    public ResponseEntity<CandidatePortalTokenResponseDto> google(
            @Valid @RequestBody CandidatePortalGoogleLoginRequestDto request) {
        return ResponseEntity.ok(authService.loginWithGoogle(request));
    }

    @PostMapping("/refresh")
    public ResponseEntity<CandidatePortalTokenResponseDto> refresh(
            @Valid @RequestBody CandidatePortalRefreshRequestDto request) {
        return ResponseEntity.ok(authService.refresh(request));
    }
}
