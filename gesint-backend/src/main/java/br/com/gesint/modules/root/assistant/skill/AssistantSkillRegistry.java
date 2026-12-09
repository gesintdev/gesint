package br.com.gesint.modules.root.assistant.skill;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;

import br.com.gesint.core.llm.LlmTool;
import br.com.gesint.modules.root.assistant.security.AssistantAuthorities;

@Component
public class AssistantSkillRegistry {

    private final Map<String, AssistantSkill> byName = new LinkedHashMap<>();

    public AssistantSkillRegistry(List<AssistantSkill> skills) {
        if (skills != null) {
            for (AssistantSkill skill : skills) {
                if (skill != null) {
                    byName.put(skill.name(), skill);
                }
            }
        }
    }

    public List<LlmTool> toolDefinitions() {
        List<LlmTool> tools = new ArrayList<>();
        for (AssistantSkill skill : byName.values()) {
            if (isAvailable(skill)) {
                tools.add(skill.toolDefinition());
            }
        }
        return tools;
    }

    public AssistantSkill get(String name) {
        AssistantSkill skill = name == null ? null : byName.get(name);
        return skill != null && isAvailable(skill) ? skill : null;
    }

    private static boolean isAvailable(AssistantSkill skill) {
        return AssistantAuthorities.holdsAny(skill.requiredAnyAuthority());
    }
}
