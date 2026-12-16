package br.com.gesint.modules.talent.account.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Pedido do site para levar o login ao portal de uma empresa.
 *
 * @param empresa endereco da empresa (o mesmo do portal dela)
 * @param destino pagina do portal da empresa para onde o candidato volta
 */
public record TalentHandoffRequestDto(@NotBlank @Size(max = 100) String empresa, @Size(max = 600) String destino) {}
