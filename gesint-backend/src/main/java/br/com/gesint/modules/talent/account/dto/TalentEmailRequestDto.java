package br.com.gesint.modules.talent.account.dto;

import jakarta.validation.constraints.Size;

/**
 * So o e-mail: reenviar o codigo ou pedir nova senha.
 *
 * @param company empresa cuja pagina de vaga abriu o login, para o e-mail levar o nome dela; opcional
 */
public record TalentEmailRequestDto(@Size(max = 200) String email, @Size(max = 100) String company) {}
