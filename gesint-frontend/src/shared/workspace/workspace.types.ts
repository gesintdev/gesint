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

function tabBaseLabel(tab: WorkspaceTab, groupShortLabel?: string): string {
    const label = (tab.shortLabel || tab.routeLabel).trim();
    return groupShortLabel ? `${groupShortLabel} › ${label}` : label;
}

function appendTabTitleSuffix(base: string, suffix?: string): string {
    const normalizedBase = base.trim();
    const normalizedSuffix = suffix?.trim();
    if (!normalizedSuffix) return normalizedBase;
    if (normalizedSuffix.toLowerCase() === normalizedBase.toLowerCase()) return normalizedBase;
    return `${normalizedBase} - ${normalizedSuffix}`;
}

/** `groupShortLabel`: abreviação do grupo de menu da rota, exibida como breadcrumb. */
export function formatWorkspaceTabTitle(tab: WorkspaceTab, groupShortLabel?: string): string {
    const base = tabBaseLabel(tab, groupShortLabel);
    if (tab.entityKey === "list") {
        return appendTabTitleSuffix(base, tab.titleSuffix);
    }

    if (tab.entityKey === "new") {
        return appendTabTitleSuffix(base, tab.titleSuffix ?? "Novo");
    }
    return appendTabTitleSuffix(base, tab.titleSuffix);
}
