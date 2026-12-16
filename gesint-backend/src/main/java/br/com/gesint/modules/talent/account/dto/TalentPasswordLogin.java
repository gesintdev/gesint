package br.com.gesint.modules.talent.account.dto;

/** Conta e hash da senha para conferir o login por e-mail (uso interno). */
public record TalentPasswordLogin(TalentIdentity identity, String passwordHash) {}
