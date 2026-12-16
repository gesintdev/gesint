package br.com.gesint.modules.talent.account.dto;

import jakarta.validation.constraints.Size;

/**
 * Pedido de conta por e-mail e senha (a conta so nasce com o codigo confirmado).
 *
 * @param company empresa cuja pagina de vaga abriu o login, para o e-mail levar o nome dela; opcional
 */
public record TalentSignupRequestDto(
        @Size(max = 200) String fullName,
        @Size(max = 200) String email,
        @Size(max = 200) String password,
        @Size(max = 100) String company) {}
