package br.com.gesint.modules.root.assistant.knowledge;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.core.io.ClassPathResource;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Component;
import org.springframework.util.StreamUtils;

import br.com.gesint.core.security.AuthorityWildcards;

/**
 * Carrega prompts/conhecimento do assistente a partir de arquivos em classpath
 * ({@code resources/assistant/*.md}). Assim o conteúdo evolui sem hardcode em Java.
 */
@Component
public class AssistantKnowledgeLoader {

    private static final String SYSTEM_PROMPT_PATH = "assistant/system-prompt.md";
    private static final String ROUTE_GUIDE_PATH = "assistant/route-guide.md";
    private static final String TIME_MANAGEMENT_PATH = "assistant/time-management.md";
    private static final Pattern SECTION_MARKER = Pattern.compile("(?m)^<!--\\s*auth:\\s*([^>]+?)\\s*-->\\s*$");

    private final ConcurrentHashMap<String, String> cache = new ConcurrentHashMap<>();

    public String systemPrompt() {
        return load(SYSTEM_PROMPT_PATH).trim();
    }

    public String routeGuide() {
        return load(ROUTE_GUIDE_PATH).trim();
    }

    /** Regras da Gestão de Ponto. Só entra no prompt quando a conversa é sobre ponto. */
    public String timeManagementGuide() {
        return load(TIME_MANAGEMENT_PATH).trim();
    }

    /**
     * Trechos do guia de ponto que a sessão pode ver. Cada bloco do arquivo declara a authority
     * ({@code <!-- auth: attendance:read -->}); {@code *} vale para quem já entrou no assunto.
     */
    public String timeManagementGuideFor(Collection<? extends GrantedAuthority> authorities) {
        String raw = timeManagementGuide();
        Matcher matcher = SECTION_MARKER.matcher(raw);
        List<Integer> starts = new ArrayList<>();
        List<Integer> ends = new ArrayList<>();
        List<String> specs = new ArrayList<>();
        while (matcher.find()) {
            starts.add(matcher.start());
            ends.add(matcher.end());
            specs.add(matcher.group(1).trim());
        }
        if (specs.isEmpty()) {
            return "";
        }
        StringBuilder guide = new StringBuilder();
        for (int index = 0; index < specs.size(); index++) {
            if (!sectionAllowed(specs.get(index), authorities)) {
                continue;
            }
            int contentEnd = index + 1 < starts.size() ? starts.get(index + 1) : raw.length();
            String chunk = raw.substring(ends.get(index), contentEnd).trim();
            if (chunk.isEmpty()) {
                continue;
            }
            if (!guide.isEmpty()) {
                guide.append("\n\n");
            }
            guide.append(chunk);
        }
        return guide.toString();
    }

    private static boolean sectionAllowed(String spec, Collection<? extends GrantedAuthority> authorities) {
        if ("*".equals(spec)) {
            return true;
        }
        for (String part : spec.split("\\|")) {
            String authority = part.trim();
            if (!authority.isEmpty() && AuthorityWildcards.allows(authorities, authority)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Monta a instrução de sistema. O mapa de rotas só entra quando necessário.
     */
    public String systemInstruction(boolean includeRouteGuide) {
        if (!includeRouteGuide) {
            return systemPrompt();
        }
        return systemPrompt()
                + "\n\n## MAPA DE NAVEGAÇÃO (use somente o que for relevante)\n\n"
                + routeGuide();
    }

    private String load(String classpathLocation) {
        return cache.computeIfAbsent(classpathLocation, this::readClasspath);
    }

    private String readClasspath(String classpathLocation) {
        ClassPathResource resource = new ClassPathResource(classpathLocation);
        if (!resource.exists()) {
            throw new IllegalStateException(
                    "Arquivo de conhecimento do assistente não encontrado: " + classpathLocation);
        }
        try (InputStream input = resource.getInputStream()) {
            return StreamUtils.copyToString(input, StandardCharsets.UTF_8);
        } catch (IOException ex) {
            throw new IllegalStateException(
                    "Falha ao ler conhecimento do assistente: " + classpathLocation, ex);
        }
    }
}
