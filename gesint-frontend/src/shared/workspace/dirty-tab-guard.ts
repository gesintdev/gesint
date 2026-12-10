import { SystemAlert } from "@/shared/system-alert";

type DirtyChecker = () => boolean;
type TabCloseHandler = () => void;

const dirtyCheckers = new Map<string, DirtyChecker>();
const closeHandlers = new Map<string, Set<TabCloseHandler>>();

function normalizeTabIds(tabIds?: string | readonly string[]): string[] {
    if (tabIds == null) return [...dirtyCheckers.keys()];
    if (typeof tabIds === "string") return [tabIds];
    return [...tabIds];
}

function listDirtyTabIds(tabIds?: string | readonly string[]): string[] {
    return normalizeTabIds(tabIds).filter((tabId) => isTabDirty(tabId));
}

/** Registra se a aba do workspace tem edições pendentes. Retorna disposer. */
export function registerTabDirtyGuard(tabId: string, isDirty: DirtyChecker): () => void {
    dirtyCheckers.set(tabId, isDirty);
    return () => {
        if (dirtyCheckers.get(tabId) === isDirty) {
            dirtyCheckers.delete(tabId);
        }
    };
}

/** Registra cleanup ao fechar a aba (ação explícita). Retorna disposer. */
export function registerTabCloseHandler(tabId: string, onClose: TabCloseHandler): () => void {
    let handlers = closeHandlers.get(tabId);
    if (!handlers) {
        handlers = new Set();
        closeHandlers.set(tabId, handlers);
    }
    handlers.add(onClose);
    return () => {
        const current = closeHandlers.get(tabId);
        if (!current) return;
        current.delete(onClose);
        if (current.size === 0) {
            closeHandlers.delete(tabId);
        }
    };
}

/** Dispara handlers registrados para fechamento intencional da aba. */
export function notifyTabClosed(tabId: string): void {
    const handlers = closeHandlers.get(tabId);
    if (!handlers?.size) return;
    for (const handler of [...handlers]) {
        try {
            handler();
        } catch {
            // Cleanup não pode bloquear o fechamento da aba.
        }
    }
}

export function isTabDirty(tabId: string): boolean {
    return Boolean(dirtyCheckers.get(tabId)?.());
}

export function hasDirtyTabs(tabIds?: string | readonly string[]): boolean {
    return listDirtyTabIds(tabIds).length > 0;
}

/** Pergunta se descarta as alterações não salvas. Use em modal e tela fora de aba do workspace. */
export async function confirmDiscardChanges(): Promise<boolean> {
    return SystemAlert.confirm({
        title: "Alterações não salvas",
        message: "Os dados não salvos serão perdidos. Deseja continuar?",
        confirmLabel: "Continuar",
        cancelLabel: "Cancelar",
        variant: "warning",
    });
}

/** Confirma descarte de alterações não salvas (fechar aba, trocar filial, cancelar, etc.). */
export async function confirmDiscardUnsavedChanges(tabIds?: string | readonly string[]): Promise<boolean> {
    if (!hasDirtyTabs(tabIds)) return true;
    return confirmDiscardChanges();
}

/** Confirma fechamento quando há alterações não salvas. */
export async function confirmCloseDirtyTab(tabId: string): Promise<boolean> {
    return confirmDiscardUnsavedChanges(tabId);
}
