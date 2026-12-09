package br.com.gesint.modules.root.assistant.security;

import java.util.Collection;
import java.util.List;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import br.com.gesint.core.security.AuthorityWildcards;

/**
 * Permissões da sessão vistas pelo assistente. Ele só orienta, consulta ou explica o que o usuário
 * acessaria na própria tela: uma authority que falta vale como "assunto fora do perfil".
 */
public final class AssistantAuthorities {

    private AssistantAuthorities() {}

    public static Collection<? extends GrantedAuthority> current() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null ? authentication.getAuthorities() : List.of();
    }

    /** True when the session holds the authority (wildcards of admin profiles included). */
    public static boolean holds(String authority) {
        return authority != null && !authority.isBlank() && AuthorityWildcards.allows(current(), authority);
    }

    /** True when the list is empty or the session holds at least one of the authorities. */
    public static boolean holdsAny(Collection<String> authorities) {
        if (authorities == null || authorities.isEmpty()) {
            return true;
        }
        Collection<? extends GrantedAuthority> granted = current();
        return authorities.stream()
                .anyMatch(authority -> authority != null && AuthorityWildcards.allows(granted, authority));
    }
}
