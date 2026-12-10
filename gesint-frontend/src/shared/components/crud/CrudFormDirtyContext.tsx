"use client";

import { createContext, type ReactNode, useCallback, useEffect, useMemo, useState } from "react";

import { registerTabDirtyGuard } from "@/shared/workspace/dirty-tab-guard";
import { useWorkspaceTabOptional } from "@/shared/workspace/WorkspaceTabContext";

type CrudFormDirtyContextValue = {
    /**
     * Cada formulário (ou seção com estado próprio) publica com o seu `sourceId`. A aba está suja
     * enquanto qualquer um deles estiver: um formulário limpo não apaga o aviso de outro.
     */
    setFormDirty: (_sourceId: string, _dirty: boolean) => void;
};

export const CrudFormDirtyContext = createContext<CrudFormDirtyContextValue | null>(null);

export function CrudFormDirtyProvider({ children }: { children: ReactNode }) {
    const workspaceTabCtx = useWorkspaceTabOptional();
    const [dirtySources, setDirtySources] = useState<ReadonlySet<string>>(() => new Set());
    const isFormDirty = dirtySources.size > 0;

    const setFormDirty = useCallback((sourceId: string, dirty: boolean) => {
        setDirtySources((current) => {
            if (current.has(sourceId) === dirty) return current;
            const next = new Set(current);
            if (dirty) next.add(sourceId);
            else next.delete(sourceId);
            return next;
        });
    }, []);

    useEffect(() => {
        const tabId = workspaceTabCtx?.tab.id;
        if (!tabId) return;
        return registerTabDirtyGuard(tabId, () => isFormDirty);
    }, [isFormDirty, workspaceTabCtx?.tab.id]);

    const value = useMemo(() => ({ setFormDirty }), [setFormDirty]);

    return <CrudFormDirtyContext.Provider value={value}>{children}</CrudFormDirtyContext.Provider>;
}
