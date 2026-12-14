package br.com.gesint.modules.root.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginRequestDto {

    @NotBlank private String username;

    @NotBlank private String password;

    private String companyCode;

    /**
     * "Lembrar de mim": a sessao sobrevive a meia-noite e vale por gesint.security.jwt.remember-me-days.
     * Objeto e nao primitivo: nulo (app mobile, clientes antigos) quebraria o login com 500.
     */
    private Boolean rememberMe;

    public boolean rememberSession() {
        return Boolean.TRUE.equals(rememberMe);
    }
}
