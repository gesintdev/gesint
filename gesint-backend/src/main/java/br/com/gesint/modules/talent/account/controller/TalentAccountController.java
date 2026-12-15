package br.com.gesint.modules.talent.account.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.modules.talent.account.dto.TalentApplicationDto;
import br.com.gesint.modules.talent.account.dto.TalentGoogleLoginRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentMeDto;
import br.com.gesint.modules.talent.account.dto.TalentSessionDto;
import br.com.gesint.modules.talent.account.service.TalentAccountService;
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

    public TalentAccountController(TalentAccountService service) {
        this.service = service;
    }

    @PostMapping("/google")
    public ResponseEntity<TalentSessionDto> loginWithGoogle(@Valid @RequestBody TalentGoogleLoginRequestDto request) {
        return ResponseEntity.ok(service.loginWithGoogle(request));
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
