package br.com.gesint.modules.talent.account.dto;

import java.util.UUID;

/** Identidade do candidato ja autenticada (uso interno; nunca sai na resposta com o id). */
public record TalentIdentity(UUID id, String email, String fullName, String status) {

    public boolean active() {
        return "ACTIVE".equals(status);
    }
}
