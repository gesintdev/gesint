package br.com.gesint.modules.root.assistant.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.root.entity.AppUser;
import br.com.gesint.modules.root.repository.AppUserRepository;

@ExtendWith(MockitoExtension.class)
class ClockAccessCodeAssistantTest {

    @Mock
    private CollaboratorRepository collaboratorRepository;

    @Mock
    private AppUserRepository appUserRepository;

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void returnsTheNamedPersonsClockCode() {
        Collaborator flavio = person("Flavio Henrique", "435491139");
        when(collaboratorRepository.searchForGlobal(eq(StatusEnum.DELETED), eq("%flavio henrique%"), any(Pageable.class)))
                .thenReturn(List.of(flavio));

        String reply = assistant()
                .reply("qual o codigo de registro de ponto do flavio henrique?")
                .getReply();

        assertThat(reply).contains("Flavio Henrique").contains("435491139");
        assertThat(reply).doesNotContain("página de ponto");
    }

    @Test
    void asksWhichPersonWhenSeveralMatch() {
        when(collaboratorRepository.searchForGlobal(eq(StatusEnum.DELETED), eq("%ana%"), any(Pageable.class)))
                .thenReturn(List.of(person("Ana Lima", "111111111"), person("Ana Souza", "222222222")));

        String reply = assistant().reply("qual o código de ponto da ana?").getReply();

        assertThat(reply).contains("Ana Lima").contains("Ana Souza").doesNotContain("111111111");
    }

    @Test
    void returnsTheSignedInUsersOwnCode() {
        UUID userId = UUID.randomUUID();
        UUID collaboratorId = UUID.randomUUID();
        SecurityContextHolder.getContext()
                .setAuthentication(new UsernamePasswordAuthenticationToken(userId, "n/a", List.of()));
        AppUser user = new AppUser();
        user.setCollaboratorId(collaboratorId);
        when(appUserRepository.findByIdAndStatusNot(userId, StatusEnum.DELETED)).thenReturn(Optional.of(user));
        when(collaboratorRepository.findByIdAndStatusNot(collaboratorId, StatusEnum.DELETED))
                .thenReturn(Optional.of(person("Eu Mesmo", "998877665")));

        String reply = assistant().reply("qual o meu código de ponto?").getReply();

        assertThat(reply).contains("998877665").doesNotContain("Eu Mesmo");
    }

    private ClockAccessCodeAssistant assistant() {
        return new ClockAccessCodeAssistant(collaboratorRepository, appUserRepository);
    }

    private static Collaborator person(String name, String code) {
        Collaborator collaborator = new Collaborator();
        collaborator.setFullName(name);
        collaborator.setAccessCode(code);
        return collaborator;
    }
}
