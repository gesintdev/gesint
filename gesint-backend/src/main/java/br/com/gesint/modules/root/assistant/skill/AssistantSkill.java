package br.com.gesint.modules.root.assistant.skill;

import java.util.List;

import br.com.gesint.core.llm.LlmTool;

public interface AssistantSkill {

    /**
     * Authorities that unlock the skill (any of them). Empty means every signed-in user.
     * The registry hides and refuses a skill the session cannot use, so the model never consults
     * or explains data of a screen the user does not access.
     */
    default List<String> requiredAnyAuthority() {
        return List.of();
    }

    String name();

    LlmTool toolDefinition();

    AssistantSkillResult execute(String argumentsJson);
}
