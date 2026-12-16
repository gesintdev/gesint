package br.com.gesint.modules.talent.account.dto;

/**
 * Volta ao portal da empresa. O codigo vai no fragmento ({@code #code=...}): o navegador nao o manda ao servidor
 * da empresa nem o coloca no Referer.
 */
public record TalentHandoffDto(String redirectUrl) {}
