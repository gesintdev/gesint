package br.com.gesint.modules.root.assistant.service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.core.llm.LlmClient;
import br.com.gesint.core.llm.LlmMessage;
import br.com.gesint.core.llm.LlmPurpose;
import br.com.gesint.core.llm.LlmRequest;
import br.com.gesint.core.llm.LlmResponse;
import br.com.gesint.core.llm.LlmTokenUsage;
import br.com.gesint.core.llm.LlmTool;
import br.com.gesint.core.llm.LlmToolCall;
import br.com.gesint.core.llm.LlmUsageSnapshot;
import br.com.gesint.core.llm.LlmUsageTracker;
import br.com.gesint.core.tenant.ClientPublicUrl;
import br.com.gesint.core.tenant.MultiTenantProperties;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.core.tenant.TenantContractedSystemsLookup;
import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;
import br.com.gesint.modules.cfg.access.security.AccessScopePolicy;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.modules.root.assistant.activity.AssistantActivity;
import br.com.gesint.modules.root.assistant.security.AssistantAuthorities;
import br.com.gesint.modules.root.assistant.dto.AssistantChatMessageDto;
import br.com.gesint.modules.root.assistant.dto.AssistantChatRequestDto;
import br.com.gesint.modules.root.assistant.dto.AssistantChatResponseDto;
import br.com.gesint.modules.root.assistant.dto.AssistantDeepLinkDto;
import br.com.gesint.modules.root.assistant.dto.AssistantLlmUsageDto;
import br.com.gesint.modules.root.assistant.dto.AssistantMenuFocusDto;
import br.com.gesint.modules.root.assistant.exception.AssistantException;
import br.com.gesint.modules.root.assistant.guard.AssistantJailbreakDetector;
import br.com.gesint.modules.root.assistant.knowledge.AssistantCatalogComplexity;
import br.com.gesint.modules.root.assistant.knowledge.AssistantCatalogItem;
import br.com.gesint.modules.root.assistant.knowledge.AssistantContextSelector;
import br.com.gesint.modules.root.assistant.knowledge.ClockAccessCodeQuestion;
import br.com.gesint.modules.root.assistant.knowledge.AssistantKnowledgeCatalogLoader;
import br.com.gesint.modules.root.assistant.knowledge.AssistantKnowledgeLoader;
import br.com.gesint.modules.root.assistant.log.AssistantErrorLogWriter;
import br.com.gesint.modules.root.assistant.skill.AssistantSkill;
import br.com.gesint.modules.root.assistant.skill.AssistantSkillRegistry;
import br.com.gesint.modules.root.assistant.skill.AssistantSkillResult;
import br.com.gesint.modules.root.assistant.knowledge.AttendanceListingQuestion;
import br.com.gesint.modules.root.assistant.knowledge.TimeManagementQuestion;
import br.com.gesint.modules.root.assistant.knowledge.UncontractedSystemQuestion;
import br.com.gesint.modules.root.assistant.knowledge.VacationListingQuestion;
import br.com.gesint.modules.root.assistant.skill.DiagnoseAttendanceListingSkill;
import br.com.gesint.modules.root.assistant.skill.DiagnoseVacationListingSkill;

@Service
public class AssistantChatService implements IAssistantChatService {

    private static final Logger log = LoggerFactory.getLogger(AssistantChatService.class);
    private static final int MAX_HISTORY_MESSAGES = 12;
    private static final int MAX_TOOL_ROUNDS = 3;
    private static final Set<String> TIME_MANAGEMENT_SKILLS =
            Set.of("consult_collaborator_attendance", "consult_attendance_status");

    private final LlmClient llmClient;
    private final AssistantKnowledgeLoader knowledgeLoader;
    private final AssistantKnowledgeCatalogLoader catalogLoader;
    private final AssistantContextSelector contextSelector;
    private final LlmUsageTracker usageTracker;
    private final AssistantSkillRegistry skillRegistry;
    private final AssistantJailbreakDetector jailbreakDetector;
    private final AssistantErrorLogWriter errorLogWriter;
    private final TenantContractedSystemsLookup contractedSystemsLookup;
    private final MultiTenantProperties multiTenantProperties;
    private final ClientPublicUrl clientPublicUrl;
    private final AdmissionDeadlineAssistant admissionDeadlineAssistant;
    private final DiagnoseVacationListingSkill diagnoseVacationListingSkill;
    private final DiagnoseAttendanceListingSkill diagnoseAttendanceListingSkill;
    private final AccessScopePolicy accessScopePolicy;
    private final ClockAccessCodeAssistant clockAccessCodeAssistant;

    public AssistantChatService(
            LlmClient llmClient,
            AssistantKnowledgeLoader knowledgeLoader,
            AssistantKnowledgeCatalogLoader catalogLoader,
            AssistantContextSelector contextSelector,
            LlmUsageTracker usageTracker,
            AssistantSkillRegistry skillRegistry,
            AssistantJailbreakDetector jailbreakDetector,
            AssistantErrorLogWriter errorLogWriter,
            TenantContractedSystemsLookup contractedSystemsLookup,
            MultiTenantProperties multiTenantProperties,
            ClientPublicUrl clientPublicUrl,
            AdmissionDeadlineAssistant admissionDeadlineAssistant,
            DiagnoseVacationListingSkill diagnoseVacationListingSkill,
            DiagnoseAttendanceListingSkill diagnoseAttendanceListingSkill,
            AccessScopePolicy accessScopePolicy,
            ClockAccessCodeAssistant clockAccessCodeAssistant) {
        this.llmClient = llmClient;
        this.knowledgeLoader = knowledgeLoader;
        this.catalogLoader = catalogLoader;
        this.contextSelector = contextSelector;
        this.usageTracker = usageTracker;
        this.skillRegistry = skillRegistry;
        this.jailbreakDetector = jailbreakDetector;
        this.errorLogWriter = errorLogWriter;
        this.contractedSystemsLookup = contractedSystemsLookup;
        this.multiTenantProperties = multiTenantProperties;
        this.clientPublicUrl = clientPublicUrl;
        this.admissionDeadlineAssistant = admissionDeadlineAssistant;
        this.diagnoseVacationListingSkill = diagnoseVacationListingSkill;
        this.diagnoseAttendanceListingSkill = diagnoseAttendanceListingSkill;
        this.accessScopePolicy = accessScopePolicy;
        this.clockAccessCodeAssistant = clockAccessCodeAssistant;
    }

    @Override
    public AssistantChatResponseDto chat(AssistantChatRequestDto request) {
        ensureAssistantEnabled();
        List<LlmMessage> messages = toLlmMessages(request.getMessages());
        if (messages.isEmpty()) {
            throw AssistantException.invalidMessage();
        }
        while (!messages.isEmpty() && !"user".equals(messages.getFirst().getRole())) {
            messages.removeFirst();
        }
        boolean hasUser = messages.stream().anyMatch(message -> "user".equals(message.getRole()));
        if (!hasUser) {
            throw AssistantException.invalidMessage();
        }

        String latestUser = latestUserContent(messages);
        if (jailbreakDetector.isJailbreakAttempt(latestUser)) {
            return AssistantChatResponseDto.builder()
                    .reply(
                            "Não posso ajudar com pedidos para ignorar regras, fingir permissões ou contornar o sistema. "
                                    + "Use o Gesint com o perfil que você tem.")
                    .links(List.of())
                    .build();
        }

        // Prazo da esteira com CPF: explica o caso sem mandar o documento ao modelo e sem repeti-lo.
        if (contextSelector.hasCpfNumber(latestUser) && contextSelector.isAdmissionDeadlineQuestion(latestUser)) {
            return admissionDeadlineReply(latestUser);
        }

        // Consulta por CPF: não devolve dado sensível no chat; orienta a tela certa.
        if (contextSelector.looksLikeCpfLookup(latestUser)) {
            return sensitiveLookupReply();
        }

        // Caso de uma pessoa (pelo nome) segue para a skill. Regra geral da tela fica no catálogo.
        boolean specificAdmissionCase = contextSelector.isAdmissionDeadlineQuestion(latestUser)
                && contextSelector.mentionsAdmissionPerson(latestUser);

        // Código de uma pessoa: devolve o código, não o passo a passo genérico da página de ponto.
        // Sem permissão para ver o cadastro, não informa o código nem orienta a tela.
        String menuLabel = request.getMenuFocus() != null ? request.getMenuFocus().getLabel() : null;
        if (ClockAccessCodeQuestion.matches(latestUser)) {
            if (!ClockAccessCodeQuestion.isSelf(latestUser)
                    && !AssistantAuthorities.holdsAny(ClockAccessCodeQuestion.VIEW_AUTHORITIES)) {
                return outOfProfileReply();
            }
            return clockAccessCodeAssistant.reply(latestUser);
        }

        // Registrar o próprio ponto vale para todo cliente (relógio do cabeçalho ou Portal do Colaborador).
        // O Gestão de Ponto é o gerenciamento e continua no filtro de contrato.
        AssistantCatalogItem openAccess = catalogLoader.leadingOpenAccessItem(latestUser);
        if (openAccess != null && "gp-clock-in".equals(openAccess.getId())) {
            return clockInReply();
        }

        // Sistema não contratado: indica o produto e o site, sem explicar o módulo.
        AssistantChatResponseDto uncontracted = replyForUncontractedSystem(userContents(messages));
        if (uncontracted != null) {
            return uncontracted;
        }

        // Sistema contratado, mas a tela da pergunta está fora do perfil: não orienta sobre ela.
        if (catalogLoader.leadingHiddenItem(latestUser) != null) {
            return outOfProfileReply();
        }

        // "Por que fulano não aparece?" consulta a regra da tela em que a conversa está.
        AssistantChatResponseDto attendanceListing =
                diagnoseAttendanceListingSkill.tryDirect(latestUser, menuLabel);
        if (attendanceListing != null) {
            return attendanceListing;
        }
        AssistantChatResponseDto vacationListing = diagnoseVacationListingSkill.tryDirect(latestUser, menuLabel);
        if (vacationListing != null) {
            return vacationListing;
        }
        if (TimeManagementQuestion.asksForPublicPageLink(latestUser)) {
            return collaboratorPortalLinkReply();
        }

        // Só a abertura do menu é texto do catálogo. A pergunta seguinte vai para a I.A.
        boolean focusedFollowUp = isFocusedFollowUp(request.getMenuFocus());
        if (!specificAdmissionCase && !focusedFollowUp) {
            AssistantChatResponseDto focused = replyForFocusedMenu(request.getMenuFocus());
            if (focused != null) {
                return focused;
            }
        }

        // Ponto tem cálculo e caso de pessoa: só o pedido de caminho fica com o texto fixo do catálogo.
        boolean timeManagement = TimeManagementQuestion.isAbout(userContents(messages), menuLabel);
        boolean catalogShortcut = !specificAdmissionCase && !focusedFollowUp
                && (!timeManagement || contextSelector.isWhereQuestion(latestUser));

        // Orientação de tela pelo catálogo (determinística): navegação ou "por que a tela é assim".
        // Na conversa do menu isso não vale: a pergunta já é sobre a tela escolhida.
        if (catalogShortcut && contextSelector.needsRouteGuide(latestUser)) {
            AssistantChatResponseDto catalogGuide = guideFromCatalog(latestUser, true, false);
            if (catalogGuide != null) {
                return catalogGuide;
            }
        }
        if (catalogShortcut && contextSelector.needsModuleGuidance(latestUser)) {
            AssistantChatResponseDto catalogGuide = guideFromCatalog(latestUser, true, true);
            if (catalogGuide != null) {
                return catalogGuide;
            }
        }

        List<LlmMessage> history = trimHistory(messages, MAX_HISTORY_MESSAGES);
        List<AssistantDeepLinkDto> collectedLinks = new ArrayList<>();
        Map<String, AssistantDeepLinkDto> linkByHref = new LinkedHashMap<>();
        List<String> skillSummaries = new ArrayList<>();

        try {
            LlmResponse response = null;
            for (int round = 0; round <= MAX_TOOL_ROUNDS; round++) {
                AssistantActivity.report(round == 0 ? "Pensando..." : "Escrevendo a resposta...");
                try {
                    response = llmClient.complete(LlmRequest.builder()
                            .purpose(LlmPurpose.SUPPORT_CHAT)
                            .systemInstruction(systemInstruction(request.getMenuFocus(), focusedFollowUp, timeManagement))
                            .messages(history)
                            .tools(toolsFor(latestUser, menuLabel, focusedFollowUp, timeManagement))
                            .build());
                } catch (RuntimeException ex) {
                    if (!linkByHref.isEmpty() || !skillSummaries.isEmpty()) {
                        log.warn("Assistant follow-up LLM failed after skills; using skill fallback: {}", ex.getMessage());
                        collectedLinks.addAll(linkByHref.values());
                        return AssistantChatResponseDto.builder()
                                .reply(fallbackReplyFromSkills(skillSummaries, linkByHref.values()))
                                .links(collectedLinks)
                                .build();
                    }
                    if (!focusedFollowUp) {
                        AssistantChatResponseDto catalogFallback = guideFromCatalog(latestUser, false, false);
                        if (catalogFallback != null) {
                            log.warn("Assistant LLM failed; using catalog guide fallback: {}", ex.getMessage());
                            return catalogFallback;
                        }
                    }
                    throw ex;
                }

                if (!response.hasToolCalls()) {
                    break;
                }
                if (round == MAX_TOOL_ROUNDS) {
                    break;
                }

                history.add(LlmMessage.builder()
                        .role("assistant")
                        .content(StringUtils.hasText(response.getContent()) ? response.getContent() : null)
                        .toolCalls(response.getToolCalls())
                        .build());

                for (LlmToolCall call : response.getToolCalls()) {
                    AssistantSkillResult skillResult = executeSkill(call);
                    if (skillResult.getLinks() != null) {
                        for (AssistantDeepLinkDto link : skillResult.getLinks()) {
                            if (link != null && StringUtils.hasText(link.getHref())) {
                                linkByHref.putIfAbsent(link.getHref(), link);
                            }
                        }
                    }
                    if (StringUtils.hasText(skillResult.getContentForModel())) {
                        skillSummaries.add(skillResult.getContentForModel());
                    }
                    if (skillResult.isDirectReply()) {
                        collectedLinks.addAll(linkByHref.values());
                        String direct = skillResult.getContentForModel();
                        return AssistantChatResponseDto.builder()
                                .reply(StringUtils.hasText(direct) ? direct.trim() : "Não consegui concluir a consulta.")
                                .links(collectedLinks)
                                .build();
                    }
                    history.add(LlmMessage.builder()
                            .role("tool")
                            .toolCallId(call.getId())
                            .name(call.getName())
                            .content(
                                    StringUtils.hasText(skillResult.getContentForModel())
                                            ? skillResult.getContentForModel()
                                            : "{\"ok\":false}")
                            .build());
                }
            }

            collectedLinks.addAll(linkByHref.values());
            String reply = response != null && StringUtils.hasText(response.getContent())
                    ? response.getContent().trim()
                    : "Posso ajudar a orientar o fluxo na tela. O que você precisa fazer?";

            LlmUsageSnapshot snapshot = usageTracker.snapshot(
                    response != null ? response.getProvider() : null,
                    response != null ? response.getModel() : null);
            return AssistantChatResponseDto.builder()
                    .reply(reply)
                    .provider(response != null ? response.getProvider() : null)
                    .model(response != null ? response.getModel() : null)
                    .usage(toUsageDto(snapshot))
                    .links(collectedLinks)
                    .build();
        } catch (BusinessException ex) {
            if (isAssistantGate(ex) || focusedFollowUp) {
                throw ex;
            }
            AssistantChatResponseDto catalogFallback = guideFromCatalog(latestUser, false, false);
            if (catalogFallback != null) {
                log.warn("Assistant business failure; using catalog guide fallback: {}", ex.getMessage());
                return catalogFallback;
            }
            logAndMask(ex);
            throw AssistantException.genericFailure();
        } catch (RuntimeException ex) {
            if (!focusedFollowUp) {
                AssistantChatResponseDto catalogFallback = guideFromCatalog(latestUser, false, false);
                if (catalogFallback != null) {
                    log.warn("Assistant runtime failure; using catalog guide fallback: {}", ex.getMessage());
                    return catalogFallback;
                }
            }
            logAndMask(ex);
            throw AssistantException.genericFailure();
        }
    }

    private AssistantChatResponseDto admissionDeadlineReply(String latestUser) {
        AssistantSkillResult result = admissionDeadlineAssistant.explainByDocument(latestUser);
        List<AssistantDeepLinkDto> links = result.getLinks() == null ? List.of() : result.getLinks();
        String reply = StringUtils.hasText(result.getContentForModel())
                ? result.getContentForModel().trim()
                : "Não consegui explicar o prazo desta admissão.";
        return AssistantChatResponseDto.builder().reply(reply).links(links).build();
    }

    /**
     * Recusa determinística de consulta por CPF no chat (PII), com deep link para a tela.
     */
    private AssistantChatResponseDto sensitiveLookupReply() {
        AssistantCatalogItem people = catalogLoader.findById("dp-people");
        String href = people != null && StringUtils.hasText(people.getHref())
                ? people.getHref()
                : "/collaborator/people";
        String reply =
                "Por segurança, não consulto nem resumo cadastro por **CPF** no chat.\n\n"
                        + "Abra **Colaboradores**, busque pelo CPF ou nome e veja os dados na tela.";
        return AssistantChatResponseDto.builder()
                .reply(reply)
                .links(List.of(AssistantDeepLinkDto.builder()
                        .label("Abrir Colaboradores")
                        .href(href)
                        .build()))
                .build();
    }

    /**
     * Pergunta sobre um sistema comercial que a empresa não contratou. Não explica a tela:
     * diz que o recurso existe naquele sistema e aponta o site para contratar.
     */
    private AssistantChatResponseDto replyForUncontractedSystem(List<String> userMessages) {
        String systemName = accessScopePolicy.uncontractedProductName(subjectSystem(userMessages));
        if (systemName == null) {
            return null;
        }
        String site = "https://www." + multiTenantProperties.getProductionBaseDomain();
        String reply = "Temos o que você precisa no sistema **"
                + systemName
                + "**.\n\n"
                + "Para contratar esse sistema, entre em contato com a Gesint.\n\n"
                + "Se quiser entrar, o site é "
                + site;
        return AssistantChatResponseDto.builder()
                .reply(reply)
                .links(List.of(AssistantDeepLinkDto.builder()
                        .label("Site da Gesint")
                        .href(site)
                        .build()))
                .build();
    }

    /**
     * Pergunta sobre uma tela que o perfil do usuário não acessa. Não diz como a tela funciona nem
     * onde ela fica: só que o assunto está fora do perfil e quem pode liberar.
     */
    private static AssistantChatResponseDto outOfProfileReply() {
        String reply = "Esse assunto fica numa área do Gesint que o seu perfil não acessa, então não consigo "
                + "orientar sobre ele.\n\n"
                + "Se você precisa desse acesso, fale com o administrador do Gesint na sua empresa.";
        return AssistantChatResponseDto.builder().reply(reply).links(List.of()).build();
    }

    /** Placar de cada fala recente, da mais antiga para a atual. A fala atual vem por último. */
    private List<Map<String, Integer>> subjectScores(List<String> userMessages) {
        if (userMessages == null || userMessages.isEmpty()) {
            return List.of();
        }
        int from = Math.max(0, userMessages.size() - 4);
        List<Map<String, Integer>> scores = new ArrayList<>();
        for (String message : userMessages.subList(from, userMessages.size())) {
            scores.add(catalogLoader.bestScoreBySystem(message));
        }
        return scores;
    }

    private String subjectSystem(List<String> userMessages) {
        return UncontractedSystemQuestion.subject(subjectScores(userMessages));
    }

    private AssistantChatResponseDto clockInReply() {
        String url = clientPublicUrl.collaboratorPortalPage();
        String reply = "O ponto é registrado pelo relógio no cabeçalho do Gesint ou pelo Portal do Colaborador:\n\n"
                + url
                + "\n\nNo cabeçalho, clique no relógio e confirme. "
                + "No portal, o colaborador entra com o código da empresa, o CPF e o PIN dele e registra com a selfie. "
                + "O aplicativo Gesint Tick também registra.";
        return AssistantChatResponseDto.builder()
                .reply(reply)
                .links(List.of(AssistantDeepLinkDto.builder()
                        .label("Abrir Portal do Colaborador")
                        .href(url)
                        .build()))
                .build();
    }

    private AssistantChatResponseDto collaboratorPortalLinkReply() {
        String url = clientPublicUrl.collaboratorPortalPage();
        String reply = "O colaborador registra o ponto pelo Portal do Colaborador:\n\n"
                + url
                + "\n\nNo primeiro acesso ele usa o código da empresa, o Código do Colaborador e a data de nascimento, "
                + "e cria um PIN. Depois entra com o código da empresa, o CPF e o PIN. Não precisa de usuário no Gesint.";
        return AssistantChatResponseDto.builder()
                .reply(reply)
                .links(List.of(AssistantDeepLinkDto.builder()
                        .label("Abrir Portal do Colaborador")
                        .href(url)
                        .build()))
                .build();
    }

    /** Abertura pelo menu. As mensagens seguintes não usam o guia fixo de caminho. */
    private static boolean isFocusedFollowUp(AssistantMenuFocusDto focus) {
        return focus != null
                && !focus.isOpening()
                && (StringUtils.hasText(focus.getRouteId()) || StringUtils.hasText(focus.getLabel()));
    }

    private String systemInstruction(AssistantMenuFocusDto focus, boolean focusedFollowUp, boolean timeManagement) {
        StringBuilder instruction = new StringBuilder(knowledgeLoader.systemPrompt());
        if (timeManagement && accessScopePolicy.isSystemContracted(SystemScopeEnum.PONTO)) {
            LocalDate today = LocalDate.now(AttendanceEvaluationService.BUSINESS_ZONE);
            instruction.append("\n\n## GESTÃO DE PONTO\n\nHoje é ")
                    .append(today.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")))
                    .append(" (")
                    .append(today.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.forLanguageTag("pt-BR")))
                    .append("). Use esta data para converter ontem, esta semana, mês passado etc. em datas AAAA-MM-DD.\n\n")
                    .append(knowledgeLoader.timeManagementGuideFor(AssistantAuthorities.current()))
                    .append("\n\nO colaborador registra o ponto no Portal do Colaborador: ")
                    .append(clientPublicUrl.collaboratorPortalPage())
                    .append(". Quando pedirem o link ou o endereço para bater o ponto, responda com ele por extenso. ")
                    .append("Não existe mais página pública de ponto no endereço da empresa. ")
                    .append("Controle de ponto é a tela interna da equipe, não o portal.");
        }
        if (focusedFollowUp) {
            AssistantCatalogItem item = catalogLoader.findForMenu(focus.getRouteId(), focus.getLabel());
            instruction.append("\n\n").append(AssistantMenuReply.modelContext(item, focus.getLabel()));
        }
        return instruction.toString();
    }

    private List<LlmTool> toolsFor(
            String latestUser, String menuLabel, boolean focusedFollowUp, boolean timeManagement) {
        boolean vacation = VacationListingQuestion.matches(latestUser, menuLabel);
        boolean attendance = AttendanceListingQuestion.matches(latestUser, menuLabel);
        return skillRegistry.toolDefinitions().stream()
                .filter(tool -> tool != null)
                .filter(tool -> !focusedFollowUp || !"guide_flow".equals(tool.getName()))
                .filter(tool -> vacation || !"diagnose_vacation_listing".equals(tool.getName()))
                .filter(tool -> attendance || !"diagnose_attendance_listing".equals(tool.getName()))
                .filter(tool -> (timeManagement && accessScopePolicy.isSystemContracted(SystemScopeEnum.PONTO))
                        || !TIME_MANAGEMENT_SKILLS.contains(tool.getName()))
                .toList();
    }

    private static List<String> userContents(List<LlmMessage> messages) {
        return messages.stream()
                .filter(message -> "user".equals(message.getRole()))
                .map(LlmMessage::getContent)
                .toList();
    }

    /**
     * Só a primeira fala do menu. "Pra que serve?" nessa abertura explica a tela, sem o caminho.
     */
    private AssistantChatResponseDto replyForFocusedMenu(AssistantMenuFocusDto focus) {
        if (focus == null || !focus.isOpening()) {
            return null;
        }
        if (!StringUtils.hasText(focus.getRouteId()) && !StringUtils.hasText(focus.getLabel())) {
            return null;
        }
        AssistantCatalogItem item = catalogLoader.findForMenu(focus.getRouteId(), focus.getLabel());
        return AssistantMenuReply.build(item, focus.getLabel(), focus.getUserName(), true);
    }

    /**
     * Resposta de orientação a partir do catálogo (Sistema → Menu → Tópico), com passos e deep link.
     *
     * @param guideOnly when true, ignora itens EXECUTABLE (skills) — só orientação de tela.
     * @param requireGuidance when true, só responde se o item tiver explicações de negócio (guidance).
     */
    private AssistantChatResponseDto guideFromCatalog(
            String query, boolean guideOnly, boolean requireGuidance) {
        if (!StringUtils.hasText(query)) {
            return null;
        }
        List<AssistantCatalogItem> matches = catalogLoader.search(query, guideOnly ? 5 : 2);
        if (matches == null || matches.isEmpty()) {
            return null;
        }
        if (guideOnly) {
            matches = matches.stream()
                    .filter(item -> item.getComplexity() != AssistantCatalogComplexity.EXECUTABLE)
                    .limit(2)
                    .toList();
            if (matches.isEmpty()) {
                return null;
            }
        }
        AssistantCatalogItem primary = matches.getFirst();
        boolean hasGuidance = primary.getGuidance() != null
                && primary.getGuidance().stream().anyMatch(StringUtils::hasText);
        if (requireGuidance && !hasGuidance) {
            return null;
        }
        List<AssistantDeepLinkDto> links = new ArrayList<>();
        StringBuilder reply = new StringBuilder();
        if (hasGuidance) {
            reply.append("Sobre **")
                    .append(nullToDash(primary.getTopic()))
                    .append("** (")
                    .append(nullToDash(primary.getSystem()))
                    .append(" → ")
                    .append(nullToDash(primary.getMenu()))
                    .append("):\n\n");
            for (String line : primary.getGuidance()) {
                if (!StringUtils.hasText(line)) {
                    continue;
                }
                reply.append("- ").append(line.trim()).append('\n');
            }
            if (primary.getSteps() != null && !primary.getSteps().isEmpty()) {
                reply.append("\nComo usar:\n");
                int step = 1;
                for (String line : primary.getSteps()) {
                    if (!StringUtils.hasText(line)) {
                        continue;
                    }
                    reply.append(step++).append(". ").append(line.trim()).append('\n');
                }
            }
        } else {
            reply.append("Para **")
                    .append(StringUtils.hasText(primary.getAction()) ? primary.getAction() : primary.getTopic())
                    .append("**, siga este caminho no Gesint:\n\n");
            reply.append("- Sistema: **")
                    .append(nullToDash(primary.getSystem()))
                    .append("**\n");
            reply.append("- Menu: **")
                    .append(nullToDash(primary.getMenu()))
                    .append("**\n");
            reply.append("- Tela: **")
                    .append(nullToDash(primary.getTopic()))
                    .append("**\n");

            if (primary.getSteps() != null && !primary.getSteps().isEmpty()) {
                reply.append("\nPassos:\n");
                int step = 1;
                for (String line : primary.getSteps()) {
                    if (!StringUtils.hasText(line)) {
                        continue;
                    }
                    reply.append(step++).append(". ").append(line.trim()).append('\n');
                }
            }
        }

        if (StringUtils.hasText(primary.getHref())) {
            reply.append("\nUse o botão abaixo para abrir a tela.");
            links.add(AssistantDeepLinkDto.builder()
                    .label("Abrir " + nullToDash(primary.getTopic()))
                    .href(primary.getHref())
                    .build());
        } else {
            reply.append("\nEssa ação é feita na própria tela do módulo.");
        }

        return AssistantChatResponseDto.builder()
                .reply(reply.toString().trim())
                .links(links)
                .build();
    }

    private static String nullToDash(String value) {
        return StringUtils.hasText(value) ? value.trim() : "—";
    }

    private static String fallbackReplyFromSkills(
            List<String> skillSummaries, Iterable<AssistantDeepLinkDto> links) {
        if (skillSummaries != null) {
            for (String summary : skillSummaries) {
                if (StringUtils.hasText(summary) && !summary.trim().startsWith("{")) {
                    return summary.trim();
                }
            }
        }
        StringBuilder sb = new StringBuilder();
        sb.append(
                "Encontrei o fluxo correspondente no Gesint. Use o botão abaixo para abrir a tela "
                        + "e concluir por lá — ações complexas (como criar admissão) são feitas no módulo.");
        for (AssistantDeepLinkDto link : links) {
            if (link != null && StringUtils.hasText(link.getLabel())) {
                sb.append("\n\n→ **").append(link.getLabel()).append("**");
            }
        }
        if ((links == null || !links.iterator().hasNext())
                && skillSummaries != null
                && !skillSummaries.isEmpty()) {
            sb.append("\n\nConsulte a busca global do header se precisar localizar outra tela.");
        }
        return sb.toString();
    }

    private void ensureAssistantEnabled() {
        if (!multiTenantProperties.isEnabled()) {
            return;
        }
        TenantContext tenant = TenantContextHolder.getOptional().orElse(null);
        if (tenant == null || tenant.isPlatformAccess() || tenant.isDevelopmentPublic()) {
            return;
        }
        UUID clientId = tenant.clientId();
        if (!contractedSystemsLookup.isAssistantEnabled(clientId)) {
            throw AssistantException.notEnabled();
        }
    }

    private AssistantSkillResult executeSkill(LlmToolCall call) {
        if (call == null || !StringUtils.hasText(call.getName())) {
            return AssistantSkillResult.builder()
                    .success(false)
                    .contentForModel("{\"error\":\"invalid_tool_call\"}")
                    .build();
        }
        AssistantActivity.report(activityLabel(call.getName()));
        AssistantSkill skill = skillRegistry.get(call.getName());
        if (skill == null) {
            return AssistantSkillResult.builder()
                    .success(false)
                    .contentForModel("{\"error\":\"unknown_skill\",\"name\":\"" + call.getName() + "\"}")
                    .build();
        }
        try {
            return skill.execute(call.getArgumentsJson());
        } catch (RuntimeException ex) {
            log.warn("Assistant skill {} failed: {}", call.getName(), ex.getMessage());
            errorLogWriter.write("Skill " + call.getName() + " failed", ex.getClass().getSimpleName());
            return AssistantSkillResult.builder()
                    .success(false)
                    .contentForModel(
                            "{\"error\":\"skill_failed\",\"message\":\"Não foi possível concluir esta ação.\"}")
                    .build();
        }
    }

    private static String activityLabel(String skillName) {
        if (skillName == null) {
            return "Consultando o sistema...";
        }
        return switch (skillName) {
            case "diagnose_vacation_listing" -> "Consultando férias...";
            case "diagnose_attendance_listing", "consult_collaborator_attendance" -> "Consultando ponto...";
            case "consult_attendance_status" -> "Consultando o ponto da equipe...";
            case "summarize_admission" -> "Consultando admissão...";
            case "consult_department_managers" -> "Consultando gestores...";
            case "guide_flow" -> "Consultando o guia...";
            case "create_agenda_event" -> "Registrando na agenda...";
            default -> "Consultando o sistema...";
        };
    }

    private void logAndMask(Exception ex) {
        log.warn("Assistant chat failed: {}", ex.getMessage());
        errorLogWriter.write(
                truncate(ex.getMessage(), 400),
                ex.getClass().getSimpleName());
    }

    private static boolean isAssistantGate(BusinessException ex) {
        return "ASSISTANT_NOT_ENABLED".equals(ex.getCode())
                || "ASSISTANT_INVALID_MESSAGE".equals(ex.getCode())
                || "ASSISTANT_JAILBREAK".equals(ex.getCode())
                || "LLM_NOT_CONFIGURED".equals(ex.getCode());
    }

    private static AssistantLlmUsageDto toUsageDto(LlmUsageSnapshot snapshot) {
        LlmTokenUsage last = snapshot.getLast() != null ? snapshot.getLast() : LlmTokenUsage.empty();
        LlmTokenUsage session = snapshot.getSession() != null ? snapshot.getSession() : LlmTokenUsage.empty();
        return AssistantLlmUsageDto.builder()
                .lastPromptTokens(last.getPromptTokens())
                .lastCompletionTokens(last.getCompletionTokens())
                .lastTotalTokens(last.getTotalTokens())
                .sessionPromptTokens(session.getPromptTokens())
                .sessionCompletionTokens(session.getCompletionTokens())
                .sessionTotalTokens(session.getTotalTokens())
                .sessionRequests(snapshot.getSessionRequests())
                .dailyTokenLimit(snapshot.getDailyTokenLimit())
                .modelInputTokenLimit(snapshot.getModelInputTokenLimit())
                .modelOutputTokenLimit(snapshot.getModelOutputTokenLimit())
                .build();
    }

    private String latestUserContent(List<LlmMessage> messages) {
        for (int i = messages.size() - 1; i >= 0; i--) {
            LlmMessage message = messages.get(i);
            if ("user".equals(message.getRole())) {
                return message.getContent();
            }
        }
        return "";
    }

    private List<LlmMessage> toLlmMessages(List<AssistantChatMessageDto> incoming) {
        List<LlmMessage> messages = new ArrayList<>();
        if (incoming == null) {
            return messages;
        }
        for (AssistantChatMessageDto item : incoming) {
            if (item == null || !StringUtils.hasText(item.getContent()) || !StringUtils.hasText(item.getRole())) {
                continue;
            }
            String role = item.getRole().trim().toLowerCase(Locale.ROOT);
            if (!"user".equals(role) && !"assistant".equals(role)) {
                continue;
            }
            messages.add(LlmMessage.builder().role(role).content(item.getContent().trim()).build());
        }
        return messages;
    }

    private List<LlmMessage> trimHistory(List<LlmMessage> messages, int maxMessages) {
        if (messages.size() <= maxMessages) {
            return new ArrayList<>(messages);
        }
        return new ArrayList<>(messages.subList(messages.size() - maxMessages, messages.size()));
    }

    private static String truncate(String value, int max) {
        if (!StringUtils.hasText(value)) {
            return "assistant_failure";
        }
        String trimmed = value.trim();
        return trimmed.length() > max ? trimmed.substring(0, max) : trimmed;
    }
}
