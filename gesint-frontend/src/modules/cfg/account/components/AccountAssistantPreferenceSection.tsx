"use client";

import { useAccountPreferences } from "@/modules/cfg/account/hooks/useAccountPreferences";
import { useUpdateAccountPreference } from "@/modules/cfg/account/hooks/useUpdateAccountPreference";
import { type AssistantOpenMode, DEFAULT_ASSISTANT_OPEN_MODE } from "@/modules/cfg/account/services/account.service";
import { AppWindow, PanelRight, PanelTop } from "@/shared/components/icons";
import { ChoiceCardGroup, type ChoiceCardOption } from "@/shared/components/ui/ChoiceCardGroup";
import { FormSection } from "@/shared/components/ui/FormSection";

const OPTIONS: ReadonlyArray<ChoiceCardOption<AssistantOpenMode>> = [
    { value: "SIDE", label: "Janela lateral", description: "Abre o assistente ao lado da tela", icon: PanelRight },
    { value: "MODAL", label: "Modal", description: "Abre o assistente em uma janela", icon: AppWindow },
    { value: "TAB", label: "Aba", description: "Abre o assistente em uma aba do workspace", icon: PanelTop },
];

export function AccountAssistantPreferenceSection() {
    const preferences = useAccountPreferences();
    const mutation = useUpdateAccountPreference("Preferência do assistente atualizada");

    return (
        <FormSection title="Assistente IA">
            <ChoiceCardGroup
                label="Como o assistente abre"
                options={OPTIONS}
                value={preferences.data?.assistantOpenMode ?? DEFAULT_ASSISTANT_OPEN_MODE}
                onChange={(assistantOpenMode) => mutation.mutate({ assistantOpenMode })}
                disabled={preferences.isLoading || mutation.isPending}
            />
        </FormSection>
    );
}
