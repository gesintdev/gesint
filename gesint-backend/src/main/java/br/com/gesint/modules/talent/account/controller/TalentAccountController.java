package br.com.gesint.modules.talent.account.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.modules.talent.account.dto.TalentApplicationDto;
import br.com.gesint.modules.talent.account.dto.TalentCodeRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentEmailRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentGoogleLoginRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentHandoffDto;
import br.com.gesint.modules.talent.account.dto.TalentHandoffRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentHandoffTargetDto;
import br.com.gesint.modules.talent.account.dto.TalentMeDto;
import br.com.gesint.modules.talent.account.dto.TalentPasswordLoginRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentPasswordResetRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentSessionDto;
import br.com.gesint.modules.talent.account.dto.TalentSignupRequestDto;
import br.com.gesint.modules.talent.account.service.TalentAccountService;
import br.com.gesint.modules.talent.account.service.TalentEmailAccountService;
import br.com.gesint.modules.talent.account.service.TalentHandoffService;
import jakarta.validation.Valid;

/**
 * Conta unica do candidato, chamada so pelo servidor do gesint-site. A sessao vem em {@value #SESSION_HEADER}
 * (nunca em Authorization, que e a sessao de empresa); o id da conta sai sempre do token, nunca do pedido.
 */
@RestController
@RequestMapping("/api/v1/public/talent/account")
public class TalentAccountController {

    public static final String SESSION_HEADER = "X-Talent-Session";

    private final TalentAccountService service;
    private final TalentEmailAccountService emailAccountService;
    private final TalentHandoffService handoffService;

    public TalentAccountController(
            TalentAccountService service,
            TalentEmailAccountService emailAccountService,
            TalentHandoffService handoffService) {
        this.service = service;
        this.emailAccountService = emailAccountService;
        this.handoffService = handoffService;
    }

    /** Criar conta por e-mail: manda o codigo. Mesma resposta exista ou nao conta com o e-mail. */
    @PostMapping("/signup")
    public ResponseEntity<Void> signup(@Valid @RequestBody TalentSignupRequestDto request) {
        emailAccountService.startSignup(
                request.fullName(), request.email(), request.password(), handoffService.brand(request.company()));
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/signup/resend")
    public ResponseEntity<Void> resendSignup(@Valid @RequestBody TalentEmailRequestDto request) {
        emailAccountService.resendSignup(request.email(), handoffService.brand(request.company()));
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/signup/confirm")
    public ResponseEntity<TalentSessionDto> confirmSignup(@Valid @RequestBody TalentCodeRequestDto request) {
        return ResponseEntity.ok(emailAccountService.confirmSignup(request.email(), request.code()));
    }

    @PostMapping("/login")
    public ResponseEntity<TalentSessionDto> login(@Valid @RequestBody TalentPasswordLoginRequestDto request) {
        return ResponseEntity.ok(emailAccountService.login(request.email(), request.password()));
    }

    @PostMapping("/password/forgot")
    public ResponseEntity<Void> forgotPassword(@Valid @RequestBody TalentEmailRequestDto request) {
        emailAccountService.forgotPassword(request.email(), handoffService.brand(request.company()));
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/password/reset")
    public ResponseEntity<TalentSessionDto> resetPassword(@Valid @RequestBody TalentPasswordResetRequestDto request) {
        return ResponseEntity.ok(emailAccountService.resetPassword(request.email(), request.code(), request.password()));
    }

    @PostMapping("/google")
    public ResponseEntity<TalentSessionDto> loginWithGoogle(@Valid @RequestBody TalentGoogleLoginRequestDto request) {
        return ResponseEntity.ok(service.loginWithGoogle(request));
    }

    /** Empresa em que o candidato vai entrar ("para continuar em ..." na tela de login do site). */
    @GetMapping("/handoff/target")
    public ResponseEntity<TalentHandoffTargetDto> handoffTarget(@RequestParam String company) {
        return ResponseEntity.ok(handoffService.target(company));
    }

    /** Codigo de uso unico para levar o login ao portal da empresa. */
    @PostMapping("/handoff")
    public ResponseEntity<TalentHandoffDto> handoff(
            @RequestHeader(value = SESSION_HEADER, required = false) String session,
            @Valid @RequestBody TalentHandoffRequestDto request) {
        return ResponseEntity.ok(handoffService.create(session, request));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestHeader(value = SESSION_HEADER, required = false) String session) {
        service.logout(session);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public ResponseEntity<TalentMeDto> me(@RequestHeader(value = SESSION_HEADER, required = false) String session) {
        return ResponseEntity.ok(service.me(session));
    }

    @GetMapping("/applications")
    public ResponseEntity<List<TalentApplicationDto>> applications(
            @RequestHeader(value = SESSION_HEADER, required = false) String session) {
        return ResponseEntity.ok(service.applications(session));
    }
}
