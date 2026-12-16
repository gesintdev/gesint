package br.com.gesint.modules.talent.account.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Pedido do site para levar o login ao portal de uma empresa.
 *
 * @param company endereco da empresa (o mesmo do portal dela)
 * @param next pagina do portal da empresa para onde o candidato volta
 * @param ref marca da aba da empresa que pediu o login: so ela aceita o codigo
 * @param popup o login abriu num popup (o portal entrega o codigo para a aba que o abriu e fecha a janela)
 */
public record TalentHandoffRequestDto(
        @NotBlank @Size(max = 100) String company,
        @Size(max = 600) String next,
        @Size(max = 64) String ref,
        boolean popup) {}
