package br.com.gesint.modules.talent.account.dto;

import java.util.UUID;

/** Identidade trazida por um codigo de login unico ja gasto (uso interno). */
public record TalentHandoffIdentity(UUID id, String email, String fullName, String googleSub) {

    public TalentIdentity identity() {
        return new TalentIdentity(id, email, fullName, "ACTIVE");
    }
}
