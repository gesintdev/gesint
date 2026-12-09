package br.com.gesint.modules.root.assistant.service;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.util.TextSearchUtils;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.root.assistant.activity.AssistantActivity;
import br.com.gesint.modules.root.assistant.dto.AssistantChatResponseDto;
import br.com.gesint.modules.root.assistant.dto.AssistantDeepLinkDto;
import br.com.gesint.modules.root.assistant.knowledge.ClockAccessCodeQuestion;
import br.com.gesint.modules.root.assistant.security.AssistantAuthorities;
import br.com.gesint.modules.root.entity.AppUser;
import br.com.gesint.modules.root.repository.AppUserRepository;

/**
 * Responde com o código de registro de ponto de uma pessoa. Só quem vê esse código na admissão
 * ou no cadastro recebe o de outra pessoa. O próprio código vale para o usuário da sessão.
 */
@Service
public class ClockAccessCodeAssistant {

    private static final String ADMISSION_HREF = "/collaborator/admission";

    private final CollaboratorRepository collaboratorRepository;
    private final AppUserRepository appUserRepository;

    public ClockAccessCodeAssistant(
            CollaboratorRepository collaboratorRepository, AppUserRepository appUserRepository) {
        this.collaboratorRepository = collaboratorRepository;
        this.appUserRepository = appUserRepository;
    }

    @Transactional(readOnly = true)
    public AssistantChatResponseDto reply(String message) {
        AssistantActivity.report("Consultando o código de ponto...");
        if (ClockAccessCodeQuestion.isSelf(message)) {
            return selfReply();
        }
        return namedReply(ClockAccessCodeQuestion.personName(message));
    }

    private AssistantChatResponseDto selfReply() {
        Collaborator person = currentCollaborator();
        if (person == null) {
            return text("Seu usuário não está vinculado a um colaborador, então não há um código de ponto seu.");
        }
        String name = displayName(person);
        if (!StringUtils.hasText(person.getAccessCode())) {
            return missingCode(name, true);
        }
        return text("Seu código de registro de ponto é **" + person.getAccessCode().trim() + "**.");
    }

    private AssistantChatResponseDto namedReply(String query) {
        String pattern = TextSearchUtils.toLikePattern(query);
        List<Collaborator> found = pattern == null
                ? List.of()
                : collaboratorRepository.searchForGlobal(StatusEnum.DELETED, pattern, PageRequest.of(0, 8));
        if (found.isEmpty()) {
            return text("Não encontrei colaborador com o nome **" + query + "**.");
        }
        String foldedQuery = fold(query);
        List<Collaborator> exact = found.stream()
                .filter(person -> fold(person.getFullName()).equals(foldedQuery)
                        || fold(person.getSocialName()).equals(foldedQuery))
                .toList();
        List<Collaborator> matches = exact.isEmpty() ? found : exact;
        if (matches.size() > 1) {
            String names = matches.stream()
                    .map(this::displayName)
                    .map(name -> "**" + name + "**")
                    .reduce((left, right) -> left + ", " + right)
                    .orElse(query);
            return text("Encontrei mais de um cadastro para **" + query + "**: " + names
                    + ". Me diga o nome completo.");
        }
        Collaborator person = matches.getFirst();
        String name = displayName(person);
        if (!StringUtils.hasText(person.getAccessCode())) {
            return missingCode(name, false);
        }
        return text("**" + name + "** registra o ponto com o código **" + person.getAccessCode().trim() + "**.");
    }

    private AssistantChatResponseDto missingCode(String name, boolean self) {
        String who = self ? "Seu cadastro" : "**" + name + "**";
        String reply = who + " ainda não tem código de registro de ponto.";
        if (AssistantAuthorities.holds("admission:read") || AssistantAuthorities.holds("admission:pipeline")) {
            reply += " Ele é gerado na admissão.";
            return AssistantChatResponseDto.builder()
                    .reply(reply)
                    .links(List.of(AssistantDeepLinkDto.builder()
                            .label("Abrir admissão")
                            .href(ADMISSION_HREF)
                            .build()))
                    .build();
        }
        return text(reply);
    }

    private Collaborator currentCollaborator() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UUID userId)) {
            return null;
        }
        UUID collaboratorId = appUserRepository
                .findByIdAndStatusNot(userId, StatusEnum.DELETED)
                .map(AppUser::getCollaboratorId)
                .orElse(null);
        if (collaboratorId == null) {
            return null;
        }
        return collaboratorRepository.findByIdAndStatusNot(collaboratorId, StatusEnum.DELETED).orElse(null);
    }

    private String displayName(Collaborator person) {
        if (StringUtils.hasText(person.getFullName())) {
            return person.getFullName().trim();
        }
        if (StringUtils.hasText(person.getSocialName())) {
            return person.getSocialName().trim();
        }
        return "Esse colaborador";
    }

    private static AssistantChatResponseDto text(String reply) {
        return AssistantChatResponseDto.builder().reply(reply).links(List.of()).build();
    }

    private static String fold(String value) {
        if (!StringUtils.hasText(value)) {
            return "";
        }
        String withoutMarks = Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return withoutMarks.toLowerCase(Locale.ROOT).trim();
    }
}
