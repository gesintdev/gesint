"use client";

import clsx from "clsx";

import {Sparkles} from "@/shared/components/icons";
import {Button} from "@/shared/components/ui/Button";

type HeaderAiAssistantProps = {
    open?: boolean;
    onClick?: () => void;
};

/**
 * Ação do assistente na topbar: ícone + rótulo "Assistente", na mesma altura (24px)
 * da trilha de ícones, para ser encontrado sem depender do `title`.
 */
export function HeaderAiAssistant({open = false, onClick}: HeaderAiAssistantProps) {
    return (
        <Button
            variant="ghost"
            aria-label="Assistente IA"
            title="Assistente IA"
            aria-expanded={open}
            aria-controls="ai-assistant-panel"
            onClick={onClick}
            className={clsx("header-ai-assistant", open && "header-ai-assistant--open")}
            leftIcon={<Sparkles className="size-4" strokeWidth={2} />}
        >
            Assistente
        </Button>
    );
}
