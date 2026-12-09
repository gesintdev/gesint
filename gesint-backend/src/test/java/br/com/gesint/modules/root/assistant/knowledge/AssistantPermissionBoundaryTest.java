package br.com.gesint.modules.root.assistant.knowledge;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import tools.jackson.databind.ObjectMapper;

import br.com.gesint.core.llm.LlmTool;
import br.com.gesint.modules.root.assistant.skill.AssistantSkill;
import br.com.gesint.modules.root.assistant.skill.AssistantSkillRegistry;
import br.com.gesint.modules.root.assistant.skill.AssistantSkillResult;

class AssistantPermissionBoundaryTest {

    private AssistantKnowledgeCatalogLoader catalog;

    @BeforeEach
    void loadCatalog() {
        catalog = new AssistantKnowledgeCatalogLoader(new ObjectMapper());
        catalog.load();
    }

    @AfterEach
    void clearSession() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void questionAboutAScreenOutsideTheProfileIsNotGuided() {
        signIn("collaborator:read");

        AssistantCatalogItem hidden = catalog.leadingHiddenItem("como cadastrar uma vaga");

        assertThat(hidden).isNotNull();
        assertThat(hidden.getPermission()).isEqualTo("jobvacancy:read");
        assertThat(catalog.search("como cadastrar uma vaga", 5))
                .noneMatch(item -> "jobvacancy:read".equals(item.getPermission()));
    }

    @Test
    void theSameQuestionIsVisibleWhenTheProfileHasTheScreen() {
        signIn("jobvacancy:read");

        assertThat(catalog.leadingHiddenItem("como cadastrar uma vaga")).isNull();
        assertThat(catalog.search("como cadastrar uma vaga", 3))
                .anyMatch(item -> "rh-job-vacancy".equals(item.getId()));
    }

    @Test
    void uncontractedDetectionStillSeesScreensTheProfileCannotOpen() {
        signIn("collaborator:read");

        assertThat(catalog.bestScoreBySystem("como cadastrar uma vaga")).containsKey("RH");
    }

    @Test
    void timeGuideOnlyIncludesSectionsTheProfileCanSee() {
        AssistantKnowledgeLoader loader = new AssistantKnowledgeLoader();

        String hourBank = loader.timeManagementGuideFor(List.of(new SimpleGrantedAuthority("hourbank:read")));
        assertThat(hourBank).contains("Saldo anterior");
        assertThat(hourBank).doesNotContain("Reabrir");
        assertThat(hourBank).doesNotContain("Tolerância diária");

        String open = loader.timeManagementGuideFor(List.of());
        assertThat(open).contains("Gesint Tick");
        assertThat(open).doesNotContain("Saldo anterior");
        assertThat(open).doesNotContain("Reabrir");
    }

    @Test
    void registryHidesASkillTheProfileCannotUse() {
        AssistantSkill vacancySkill = new AssistantSkill() {
            @Override
            public List<String> requiredAnyAuthority() {
                return List.of("jobvacancy:read");
            }

            @Override
            public String name() {
                return "vacancy_probe";
            }

            @Override
            public LlmTool toolDefinition() {
                return LlmTool.builder().name(name()).description("probe").build();
            }

            @Override
            public AssistantSkillResult execute(String argumentsJson) {
                return null;
            }
        };
        AssistantSkillRegistry registry = new AssistantSkillRegistry(List.of(vacancySkill));

        assertThat(registry.toolDefinitions()).isEmpty();
        assertThat(registry.get("vacancy_probe")).isNull();

        signIn("jobvacancy:read");
        assertThat(registry.toolDefinitions()).extracting(LlmTool::getName).contains("vacancy_probe");
        assertThat(registry.get("vacancy_probe")).isNotNull();
    }

    private static void signIn(String... authorities) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                "user",
                "n/a",
                Arrays.stream(authorities).map(SimpleGrantedAuthority::new).toList()));
    }
}
