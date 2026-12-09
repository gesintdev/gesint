package br.com.gesint.modules.root.assistant.knowledge;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

import jakarta.annotation.PostConstruct;

import org.springframework.core.io.ClassPathResource;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import br.com.gesint.core.security.AuthorityWildcards;

/**
 * Catálogo estruturado Sistema → Menu → Tópico → Ação. Filtrado pelas authorities da sessão.
 */
@Component
public class AssistantKnowledgeCatalogLoader {

    private static final String CATALOG_PATH = "assistant/knowledge-catalog.json";

    /** Folga do item fora do perfil sobre o melhor item visível (mesma do sistema não contratado). */
    private static final int HIDDEN_LEAD = 10;

    private final ObjectMapper objectMapper;
    private volatile List<AssistantCatalogItem> items = List.of();

    public AssistantKnowledgeCatalogLoader(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    void load() {
        ClassPathResource resource = new ClassPathResource(CATALOG_PATH);
        if (!resource.exists()) {
            throw new IllegalStateException("Catálogo do assistente não encontrado: " + CATALOG_PATH);
        }
        try (InputStream input = resource.getInputStream()) {
            JsonNode root = objectMapper.readTree(input);
            List<AssistantCatalogItem> parsed = new ArrayList<>();
            JsonNode array = root.path("items");
            if (array.isArray()) {
                for (JsonNode node : array) {
                    parsed.add(mapItem(node));
                }
            }
            items = List.copyOf(parsed);
        } catch (IOException ex) {
            throw new IllegalStateException("Falha ao ler catálogo do assistente", ex);
        }
    }

    public List<AssistantCatalogItem> allItems() {
        return items;
    }

    /** Itens visíveis para o usuário autenticado (sem permissão = público autenticado). */
    public List<AssistantCatalogItem> visibleForCurrentUser() {
        Collection<? extends GrantedAuthority> authorities = currentAuthorities();
        return items.stream().filter(item -> isAllowed(item, authorities)).toList();
    }

    /**
     * Maior pontuação de cada sistema no catálogo inteiro, sem filtrar permissão.
     * Serve para saber de qual sistema é a pergunta, mesmo quando o cliente não contratou
     * o módulo e o usuário não tem a authority da tela.
     */
    public Map<String, Integer> bestScoreBySystem(String query) {
        String normalized = normalize(query);
        Map<String, Integer> best = new LinkedHashMap<>();
        if (!StringUtils.hasText(normalized)) {
            return best;
        }
        if (leadingOpenAccessItem(query) != null) {
            return best;
        }
        for (AssistantCatalogItem item : items) {
            if (item.isAvailableWithoutContract() || !StringUtils.hasText(item.getSystem())) {
                continue;
            }
            int score = score(item, normalized);
            best.merge(item.getSystem().trim(), score, Math::max);
        }
        best.values().removeIf(score -> score <= 0);
        return best;
    }

    /**
     * Item de uso geral quando a frase casa com ele pelo menos tanto quanto com as telas
     * do produto. Registrar o próprio ponto não identifica o Gestão de Ponto.
     */
    public AssistantCatalogItem leadingOpenAccessItem(String query) {
        String normalized = normalize(query);
        if (!StringUtils.hasText(normalized)) {
            return null;
        }
        AssistantCatalogItem bestOpen = null;
        int openScore = 0;
        int productScore = 0;
        for (AssistantCatalogItem item : items) {
            int score = score(item, normalized);
            if (score <= 0) {
                continue;
            }
            if (item.isAvailableWithoutContract()) {
                if (score > openScore) {
                    openScore = score;
                    bestOpen = item;
                }
            } else if (score > productScore) {
                productScore = score;
            }
        }
        if (bestOpen == null || openScore < UncontractedSystemQuestion.keywordHit() || openScore < productScore) {
            return null;
        }
        return bestOpen;
    }

    /**
     * Tela da pergunta quando ela fica fora do perfil: a frase casa com um item cuja authority o
     * usuário não tem, com folga sobre tudo o que ele pode ver. Nulo quando a pergunta é de algo
     * visível, ambígua ou geral. Quem não tem acesso não recebe orientação sobre a tela.
     */
    public AssistantCatalogItem leadingHiddenItem(String query) {
        String normalized = normalize(query);
        if (!StringUtils.hasText(normalized)) {
            return null;
        }
        Collection<? extends GrantedAuthority> authorities = currentAuthorities();
        AssistantCatalogItem bestHidden = null;
        int hiddenScore = 0;
        int visibleScore = 0;
        for (AssistantCatalogItem item : items) {
            int score = score(item, normalized);
            if (score <= 0) {
                continue;
            }
            if (isAllowed(item, authorities) || item.isAvailableWithoutContract()) {
                visibleScore = Math.max(visibleScore, score);
            } else if (score > hiddenScore) {
                hiddenScore = score;
                bestHidden = item;
            }
        }
        if (bestHidden == null
                || hiddenScore < UncontractedSystemQuestion.keywordHit()
                || hiddenScore < visibleScore + HIDDEN_LEAD) {
            return null;
        }
        return bestHidden;
    }

    public List<AssistantCatalogItem> search(String query, int limit) {
        String normalized = normalize(query);
        List<AssistantCatalogItem> visible = visibleForCurrentUser();
        if (!StringUtils.hasText(normalized)) {
            return visible.stream().limit(Math.max(1, limit)).toList();
        }
        List<Scored> scored = new ArrayList<>();
        for (AssistantCatalogItem item : visible) {
            int score = score(item, normalized);
            if (score > 0) {
                scored.add(new Scored(item, score));
            }
        }
        scored.sort((a, b) -> Integer.compare(b.score(), a.score()));
        return scored.stream().limit(Math.max(1, limit)).map(Scored::item).toList();
    }

    /**
     * Item de orientação do menu clicado. Prefere o guia da tela e ignora skills executáveis.
     */
    public AssistantCatalogItem findForMenu(String routeId, String menuLabel) {
        List<AssistantCatalogItem> visible = visibleForCurrentUser().stream()
                .filter(item -> item.getComplexity() != AssistantCatalogComplexity.EXECUTABLE)
                .toList();
        List<AssistantCatalogItem> byRoute = StringUtils.hasText(routeId)
                ? visible.stream().filter(item -> routeId.equals(item.getRouteId())).toList()
                : List.of();
        if (StringUtils.hasText(menuLabel)) {
            String wanted = menuLabel.trim();
            List<AssistantCatalogItem> labeled = byRoute.stream()
                    .filter(item -> wanted.equalsIgnoreCase(item.getMenu()))
                    .toList();
            if (!labeled.isEmpty()) {
                return labeled.getFirst();
            }
            AssistantCatalogItem byLabel = visible.stream()
                    .filter(item -> wanted.equalsIgnoreCase(item.getMenu()))
                    .findFirst()
                    .orElse(null);
            if (byLabel != null) {
                return byLabel;
            }
        }
        return byRoute.isEmpty() ? null : byRoute.getFirst();
    }

    public AssistantCatalogItem findById(String id) {
        if (!StringUtils.hasText(id)) {
            return null;
        }
        return visibleForCurrentUser().stream()
                .filter(item -> id.equals(item.getId()))
                .findFirst()
                .orElse(null);
    }

    private static Collection<? extends GrantedAuthority> currentAuthorities() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null ? authentication.getAuthorities() : List.of();
    }

    private boolean isAllowed(AssistantCatalogItem item, Collection<? extends GrantedAuthority> authorities) {
        if (!StringUtils.hasText(item.getPermission())) {
            return true;
        }
        return AuthorityWildcards.allows(authorities, item.getPermission());
    }

    private static int score(AssistantCatalogItem item, String query) {
        int score = 0;
        score += containsScore(item.getTopic(), query, 8);
        score += containsScore(item.getAction(), query, 6);
        score += containsScore(item.getMenu(), query, 4);
        score += containsScore(item.getSystem(), query, 2);
        score += containsScore(item.getId(), query, 3);
        if (item.getKeywords() != null) {
            for (String keyword : item.getKeywords()) {
                score += containsScore(keyword, query, 10);
                if (query.contains(normalize(keyword))) {
                    score += 12;
                }
            }
        }
        return score;
    }

    private static int containsScore(String field, String query, int weight) {
        if (!StringUtils.hasText(field)) {
            return 0;
        }
        String normalized = normalize(field);
        if (normalized.equals(query)) {
            return weight * 3;
        }
        if (normalized.contains(query) || query.contains(normalized)) {
            return weight;
        }
        return 0;
    }

    private static String normalize(String value) {
        if (!StringUtils.hasText(value)) {
            return "";
        }
        String lower = value.trim().toLowerCase(Locale.ROOT);
        // Comparação sem acento: "admissão" ↔ "admissao"
        return java.text.Normalizer.normalize(lower, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "");
    }

    private AssistantCatalogItem mapItem(JsonNode node) {
        List<String> keywords = readStringList(node.path("keywords"));
        List<String> steps = readStringList(node.path("steps"));
        List<String> guidance = readStringList(node.path("guidance"));
        String complexityRaw = text(node, "complexity");
        AssistantCatalogComplexity complexity = "EXECUTABLE".equalsIgnoreCase(complexityRaw)
                ? AssistantCatalogComplexity.EXECUTABLE
                : AssistantCatalogComplexity.GUIDE_ONLY;
        return AssistantCatalogItem.builder()
                .id(text(node, "id"))
                .system(text(node, "system"))
                .menu(text(node, "menu"))
                .topic(text(node, "topic"))
                .action(text(node, "action"))
                .href(nullableText(node, "href"))
                .routeId(nullableText(node, "routeId"))
                .permission(nullableText(node, "permission"))
                .complexity(complexity)
                .availableWithoutContract(node.path("availableWithoutContract").asBoolean(false))
                .keywords(keywords)
                .steps(steps)
                .guidance(guidance)
                .build();
    }

    private static List<String> readStringList(JsonNode node) {
        if (node == null || !node.isArray()) {
            return List.of();
        }
        List<String> values = new ArrayList<>();
        for (JsonNode item : node) {
            String value = item.asString(null);
            if (StringUtils.hasText(value)) {
                values.add(value.trim());
            }
        }
        return List.copyOf(values);
    }

    private static String text(JsonNode node, String field) {
        return Objects.requireNonNullElse(nullableText(node, field), "");
    }

    private static String nullableText(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) {
            return null;
        }
        String text = value.asString(null);
        return StringUtils.hasText(text) ? text.trim() : null;
    }

    private record Scored(AssistantCatalogItem item, int score) {}
}
