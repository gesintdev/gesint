"use client";

import {type Ref, useEffect} from "react";

import {buildUsageFooter, useAssistantChat} from "@/shared/components/assistant/assistant-chat";
import {SendHorizontal, Square} from "@/shared/components/icons";

function resizeComposerField(field: HTMLTextAreaElement) {
    const maxHeight = 160;
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, maxHeight)}px`;
    field.style.overflowY = field.scrollHeight > maxHeight ? "auto" : "hidden";
}

type AssistantComposerProps = {
    inputRef?: Ref<HTMLTextAreaElement>;
    autoFocus?: boolean;
};

export function AssistantComposer({inputRef, autoFocus = false}: AssistantComposerProps) {
    const {draft, setDraft, sending, selectionMode, usage, sendMessage, stopReply} = useAssistantChat();

    useEffect(() => {
        const field = typeof inputRef === "object" && inputRef ? inputRef.current : null;
        if (!field) return;
        resizeComposerField(field);
    }, [draft, inputRef]);

    return (
        <div>
            <div className="flex items-start gap-2 rounded-2xl border border-base-content/10 bg-base-200/60 p-2">
                <textarea
                    ref={inputRef}
                    value={draft}
                    rows={1}
                    autoFocus={autoFocus}
                    placeholder="Pergunte ao assistente"
                    className="max-h-40 min-h-9 flex-1 resize-none overflow-y-hidden bg-transparent px-2 py-1.5 text-[13px] leading-5 text-base-content outline-none placeholder:text-base-content/40 disabled:opacity-60"
                    disabled={sending || selectionMode}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                            event.preventDefault();
                            void sendMessage();
                        }
                    }}
                />
                {sending ? (
                    <button
                        type="button"
                        aria-label="Parar"
                        onClick={stopReply}
                        className="gesint-btn gesint-btn--primary gesint-btn--icon-only shrink-0 self-start"
                    >
                        <Square className="size-3.5" strokeWidth={2} fill="currentColor"/>
                    </button>
                ) : (
                    <button
                        type="button"
                        aria-label="Enviar"
                        disabled={!draft.trim() || selectionMode}
                        onClick={() => void sendMessage()}
                        className="gesint-btn gesint-btn--primary gesint-btn--icon-only shrink-0 self-start disabled:opacity-40"
                    >
                        <SendHorizontal className="size-4" strokeWidth={2}/>
                    </button>
                )}
            </div>
            <p className="mt-2 text-center text-[10px] text-base-content/35">
                Enter envia. Shift+Enter quebra a linha. Posso orientar fluxos e abrir telas.
            </p>
            {process.env.NODE_ENV === "development" ? (
                <p
                    className="mt-1 text-center text-[10px] tabular-nums text-base-content/40"
                    title="Uso de tokens desta sessão do backend. A Google não expõe cota restante só com API key."
                >
                    {buildUsageFooter(usage) ?? "Dev · envie uma mensagem para ver o uso de tokens"}
                </p>
            ) : null}
        </div>
    );
}
