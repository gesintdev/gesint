package br.com.gesint.modules.root.assistant.skill;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import br.com.gesint.core.llm.LlmTool;
import br.com.gesint.modules.dp.organization.department.service.IDepartmentService;
import br.com.gesint.modules.rh.person.collaborators.people.dto.CollaboratorPickerDiagnosis;
import br.com.gesint.modules.root.assistant.activity.AssistantActivity;
import br.com.gesint.modules.root.assistant.dto.AssistantDeepLinkDto;

/**
 * Gestor responsavel do departamento: quem e o gestor de alguem, qual a equipe e os departamentos
 * de um gestor e por que uma pessoa nao aparece para ser escolhida como gestora.
 * So le; definir gestor e feito na tela de Departamentos.
 */
@Component
public class ConsultDepartmentManagersSkill implements AssistantSkill {

    private static final Logger log = LoggerFactory.getLogger(ConsultDepartmentManagersSkill.class);

    static final String MANAGER_OF = "MANAGER_OF";
    static final String TEAM_OF = "TEAM_OF";
    static final String WHY_NOT_LISTED = "WHY_NOT_LISTED";

    private final IDepartmentService departmentService;
    private final ObjectMapper objectMapper;

    public ConsultDepartmentManagersSkill(IDepartmentService departmentService, ObjectMapper objectMapper) {
        this.departmentService = departmentService;
        this.objectMapper = objectMapper;
    }

    @Override
    public List<String> requiredAnyAuthority() {
        return List.of("department:read", "admission:read");
    }

    @Override
    public String name() {
        return "consult_department_managers";
    }

    @Override
    public LlmTool toolDefinition() {
        Map<String, Object> properties = new LinkedHashMap<>();
        properties.put(
                "question",
                Map.of(
                        "type", "string",
                        "enum", List.of(MANAGER_OF, TEAM_OF, WHY_NOT_LISTED),
                        "description",
                        MANAGER_OF + ": quem é o gestor (ou chefe, líder) de uma pessoa. "
                                + TEAM_OF + ": qual a equipe de um gestor e de quais departamentos ele é gestor. "
                                + WHY_NOT_LISTED + ": por que a pessoa não aparece para ser escolhida como "
                                + "gestor responsável no cadastro de departamento."));
        properties.put(
                "nameQuery",
                Map.of("type", "string", "description", "Nome do colaborador ou do usuário citado na pergunta"));
        return LlmTool.builder()
                .name(name())
                .description(
                        "Consulta o gestor responsável definido no cadastro de departamento. Use para: quem é o "
                                + "gestor de fulano, qual a equipe de fulano, de quais departamentos fulano é gestor "
                                + "e por que fulano não aparece na lista de gestores do departamento. O texto "
                                + "devolvido já está pronto: repita esse texto.")
                .parameters(Map.of(
                        "type", "object",
                        "properties", properties,
                        "required", List.of("question", "nameQuery")))
                .build();
    }

    @Override
    public AssistantSkillResult execute(String argumentsJson) {
        JsonNode args = readArgs(argumentsJson);
        String question = args.path("question").asString("").trim().toUpperCase(Locale.ROOT);
        String name = args.path("nameQuery").asString("").trim();
        if (name.length() < 2) {
            return ready("Me diga o nome da pessoa que você quer consultar.", null, null);
        }
        AssistantActivity.report("Consultando departamentos de " + name + "...");
        try {
            CollaboratorPickerDiagnosis answer = switch (question) {
                case TEAM_OF -> departmentService.describeTeamOf(name);
                case WHY_NOT_LISTED -> departmentService.explainManagerCandidate(name);
                default -> departmentService.describeManagerOf(name);
            };
            if (answer == null || !StringUtils.hasText(answer.text())) {
                return ready("Não consegui consultar os gestores agora.", null, null);
            }
            return ready(answer.text(), answer.linkLabel(), answer.href());
        } catch (AccessDeniedException ex) {
            return ready("Você não tem permissão para consultar os gestores dos departamentos.", null, null);
        } catch (RuntimeException ex) {
            log.warn("Department manager consult failed: {}", ex.getMessage());
            return ready("Não consegui consultar os gestores agora.", null, null);
        }
    }

    private AssistantSkillResult ready(String text, String linkLabel, String href) {
        AssistantSkillResult.AssistantSkillResultBuilder builder = AssistantSkillResult.builder()
                .success(true)
                .directReply(true)
                .contentForModel(text);
        if (StringUtils.hasText(href) && StringUtils.hasText(linkLabel)) {
            builder.links(List.of(AssistantDeepLinkDto.builder().label(linkLabel).href(href).build()));
        }
        return builder.build();
    }

    private JsonNode readArgs(String argumentsJson) {
        try {
            return objectMapper.readTree(StringUtils.hasText(argumentsJson) ? argumentsJson : "{}");
        } catch (RuntimeException ex) {
            return objectMapper.createObjectNode();
        }
    }
}
