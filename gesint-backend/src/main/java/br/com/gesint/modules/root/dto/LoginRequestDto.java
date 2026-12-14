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

    /** "Lembrar de mim": a sessao sobrevive a meia-noite e vale por gesint.security.jwt.remember-me-days. */
    private boolean rememberMe;
}
