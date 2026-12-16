import type { SystemEnum } from "@/modules/root/enum/SystemEnum";
import type { AppIcon } from "@/shared/components/icons";
import type { WorkspaceEntityKey } from "@/shared/workspace/workspace-tab-id";

/** Grupo de abas da trilha: um sistema do rail ou o CFG (Configurações, que não é `SystemEnum`). */
export type WorkspaceTabGroupKey = SystemEnum | "cfg";

export type WorkspaceTab = {
    id: string;
    routeId: string;
    href: string;
    routeLabel: string;
    shortLabel: string;
    entityKey: WorkspaceEntityKey;
    titleSuffix?: string;
    icon?: AppIcon;
    /** Abas fixadas ficam à esquerda e só reordenam entre si. */
    pinned?: boolean;
    /**
     * Sistema (DP, RH, GP...) em que a aba foi aberta: agrupa as abas na trilha. Rota compartilhada
     * (ex.: Admissão em DP e RH) fica com o sistema do rail na hora de abrir; rota do menu CFG fica com "cfg".
     */
    system?: WorkspaceTabGroupKey;
};

export type OpenWorkspaceTabInput = {
    routeId: string;
    href: string;
    routeLabel: string;
    shortLabel?: string;
    icon?: AppIcon;
    titleSuffix?: string;
    entityKey?: string;
    /** Sistema da aba quando quem abre já sabe (ex.: Admissão aberta no DP a partir do GP, sem trocar o rail). */
    system?: SystemEnum;
};

export type OpenWorkspaceRecordInput = OpenWorkspaceTabInput & {
    entityKey: WorkspaceEntityKey;
};

/** Mesma regra de `defaultShortLabel` (primeira palavra): rótulo curto que ninguém configurou. */
function isDerivedShortLabel(shortLabel: string, routeLabel: string): boolean {
    const first = routeLabel.trim().split(/\s+/)[0] ?? routeLabel;
    const derived = first.length > 12 ? `${first.slice(0, 10)}…` : first;
    return shortLabel.trim() === derived;
}

/**
 * Nome da aba sem o grupo do menu: a listagem mostra o nome completo da tela; o registro usa o rótulo
 * curto configurado na rota (ex.: "Vaga - Analista"), ou o nome completo quando não há um.
 */
function tabBaseLabel(tab: WorkspaceTab): string {
    const routeLabel = tab.routeLabel.trim();
    const shortLabel = tab.shortLabel?.trim();
    if (tab.entityKey === "list" || !shortLabel || isDerivedShortLabel(shortLabel, routeLabel)) {
        return routeLabel || shortLabel || "";
    }
    return shortLabel;
}

function appendTabTitleSuffix(base: string, suffix?: string): string {
    const normalizedBase = base.trim();
    const normalizedSuffix = suffix?.trim();
    if (!normalizedSuffix) return normalizedBase;
    if (normalizedSuffix.toLowerCase() === normalizedBase.toLowerCase()) return normalizedBase;
    return `${normalizedBase} - ${normalizedSuffix}`;
}

export function formatWorkspaceTabTitle(tab: WorkspaceTab): string {
    const base = tabBaseLabel(tab);
    if (tab.entityKey === "list") {
        return appendTabTitleSuffix(base, tab.titleSuffix);
    }

    if (tab.entityKey === "new") {
        return appendTabTitleSuffix(base, tab.titleSuffix ?? "Novo");
    }
    return appendTabTitleSuffix(base, tab.titleSuffix);
}
