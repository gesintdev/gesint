"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { notifyTabClosed } from "@/shared/workspace/dirty-tab-guard";
import type { OpenWorkspaceRecordInput, OpenWorkspaceTabInput, WorkspaceTab } from "@/shared/workspace/workspace.types";
import {
    DASHBOARD_ROUTE_ID,
    DASHBOARD_TAB_ID,
    isDashboardTabId,
    stripDashboardTabs,
} from "@/shared/workspace/workspace-dashboard";
import { defaultShortLabel, findRouteById } from "@/shared/workspace/workspace-routes";
import { arrangeWorkspaceTabs, resolveWorkspaceTabSystem, workspaceTabSystem } from "@/shared/workspace/workspace-tab-groups";
import { buildWorkspaceTabId, parseWorkspaceTabId } from "@/shared/workspace/workspace-tab-id";

/** Abas de uma filial que nao esta ativa no momento. */
type WorkspaceTabGroup = {
    tabs: WorkspaceTab[];
    activeTabId: string | null;
};

type WorkspaceState = {
    tabs: WorkspaceTab[];
    activeTabId: string | null;
    /** Filial dona das abas atualmente em `tabs`. */
    activeBranchId: string | null;
    /** Abas das demais filiais, preservadas para quando o usuario voltar a elas. */
    branchGroups: Record<string, WorkspaceTabGroup>;
    /**
     * Troca o grupo de abas ao mudar de filial, como grupos de guias do navegador: as abas da
     * filial anterior ficam guardadas e as da nova voltam onde pararam. Sem isso, abas abertas
     * apontariam para registros de outra filial.
     */
    switchBranchGroup: (branchId: string) => void;
    _hasHydrated: boolean;
    setHasHydrated: (value: boolean) => void;
    openModuleTab: (input: OpenWorkspaceTabInput) => void;
    openRecordTab: (input: OpenWorkspaceRecordInput, options?: { insertAfterTabId?: string }) => void;
    focusTab: (tabId: string) => void;
    closeTab: (tabId: string) => void;
    closeAllTabs: () => void;
    /** Fecha só abas não fixadas. */
    closeUnpinnedTabs: () => void;
    /** Fecha todas as abas de módulo exceto a informada. */
    closeOtherTabs: (keepTabId: string) => void;
    togglePinTab: (tabId: string) => void;
    /** Reordena abas pelo array de ids (mantém pin: fixadas só entre si). */
    reorderTabs: (orderedIds: string[]) => void;
    retainTabsByRouteIds: (allowedRouteIds: ReadonlySet<string>) => void;
    /** Troca de domínio — substitui abas pela rota inicial do sistema (sem injetar dashboard). */
    replaceWorkspaceModule: (input: OpenWorkspaceTabInput) => void;
    setTitleSuffix: (tabId: string, titleSuffix: string) => void;
    clearTitleSuffix: (tabId: string) => void;
};

export { DASHBOARD_TAB_ID };

function createDashboardTab(): WorkspaceTab {
    return {
        id: DASHBOARD_TAB_ID,
        routeId: DASHBOARD_ROUTE_ID,
        href: "/dashboard",
        routeLabel: "Painel",
        shortLabel: defaultShortLabel("Painel"),
        entityKey: "list",
    };
}

export function getDashboardTab(): WorkspaceTab {
    return createDashboardTab();
}

function buildTab(input: OpenWorkspaceRecordInput, existing?: WorkspaceTab): WorkspaceTab {
    const shortLabel = input.shortLabel ?? defaultShortLabel(input.routeLabel);
    const titleSuffix = "titleSuffix" in input ? input.titleSuffix : existing?.titleSuffix;
    return {
        id: buildWorkspaceTabId(input.routeId, input.entityKey),
        routeId: input.routeId,
        href: input.href,
        routeLabel: input.routeLabel,
        shortLabel,
        entityKey: input.entityKey,
        titleSuffix,
        icon: input.icon,
        pinned: existing?.pinned ?? false,
        system: existing?.system ?? input.system ?? resolveWorkspaceTabSystem(input.href),
    };
}

/** Fixadas à esquerda; as demais agrupadas por sistema (ver `arrangeWorkspaceTabs`). */
function partitionPinnedTabs(tabs: WorkspaceTab[]): WorkspaceTab[] {
    return arrangeWorkspaceTabs(tabs);
}

function upsertTab(tabs: WorkspaceTab[], tab: WorkspaceTab): WorkspaceTab[] {
    const idx = tabs.findIndex((t) => t.id === tab.id);
    if (idx === -1) return partitionPinnedTabs([...tabs, tab]);
    const next = [...tabs];
    next[idx] = { ...next[idx], ...tab, pinned: next[idx].pinned ?? tab.pinned };
    return partitionPinnedTabs(next);
}

/** Insere a aba após `afterTabId`, ou move se ela já existir. Sem after, faz upsert no final. */
function placeTabBeside(tabs: WorkspaceTab[], tab: WorkspaceTab, afterTabId?: string): WorkspaceTab[] {
    if (!afterTabId || afterTabId === tab.id) {
        return upsertTab(tabs, tab);
    }
    const without = tabs.filter((t) => t.id !== tab.id);
    const afterIdx = without.findIndex((t) => t.id === afterTabId);
    if (afterIdx === -1) {
        return partitionPinnedTabs([...without, tab]);
    }
    const next = [...without];
    next.splice(afterIdx + 1, 0, tab);
    return partitionPinnedTabs(next);
}

/**
 * Aba nova entra logo depois da aba ativa quando as duas são do mesmo grupo (sistema), como no
 * navegador. Ativa de outro grupo, fixada ou painel: segue a regra geral (fim do próprio grupo).
 * Aba que já existe mantém a posição.
 */
function placeNewTab(tabs: WorkspaceTab[], tab: WorkspaceTab, activeTabId: string | null): WorkspaceTab[] {
    if (tabs.some((t) => t.id === tab.id)) return upsertTab(tabs, tab);
    const active = activeTabId ? tabs.find((t) => t.id === activeTabId) : undefined;
    const group = workspaceTabSystem(tab);
    if (!active || active.pinned || !group || workspaceTabSystem(active) !== group) {
        return upsertTab(tabs, tab);
    }
    return placeTabBeside(tabs, tab, active.id);
}

function resolveActiveTabId(activeRaw: string | null, moduleTabs: WorkspaceTab[]): string {
    if (isDashboardTabId(activeRaw)) return DASHBOARD_TAB_ID;
    if (activeRaw && moduleTabs.some((tab) => tab.id === activeRaw)) return activeRaw;
    return DASHBOARD_TAB_ID;
}

function isRenderableIcon(icon: WorkspaceTab["icon"]): icon is NonNullable<WorkspaceTab["icon"]> {
    return typeof icon === "function";
}

/** Icones de componente nao sobrevivem ao JSON; remove lixo reidratado do sessionStorage. */
function stripTabIcon(tab: WorkspaceTab): WorkspaceTab {
    const { icon, ...rest } = tab;
    void icon;
    return rest;
}

function sanitizeTabIcon(tab: WorkspaceTab): WorkspaceTab {
    if (!tab.icon || isRenderableIcon(tab.icon)) {
        return tab;
    }
    const { icon, ...rest } = tab;
    void icon;
    return rest;
}

function normalizeTabs(tabs: WorkspaceTab[]): WorkspaceTab[] {
    return partitionPinnedTabs(
        tabs.map((tab) => {
            const { routeId, entityKey } = parseWorkspaceTabId(tab.id);
            const route = findRouteById(routeId);
            return sanitizeTabIcon({
                ...tab,
                id: buildWorkspaceTabId(routeId, entityKey),
                routeId,
                entityKey,
                pinned: Boolean(tab.pinned),
                system: tab.system ?? resolveWorkspaceTabSystem(route?.href ?? tab.href),
                href: route?.href ?? tab.href,
                routeLabel: route?.label ?? tab.routeLabel,
                shortLabel:
                    route?.tabShortLabel ??
                    (route?.label ? defaultShortLabel(route.label) : tab.shortLabel),
            });
        }),
    );
}

export const useWorkspaceStore = create<WorkspaceState>()(
    persist(
        (set, get) => ({
            tabs: [],
            activeTabId: null,
            activeBranchId: null,
            branchGroups: {},
            switchBranchGroup: (branchId) => {
                const { activeBranchId, tabs, activeTabId, branchGroups } = get();
                if (activeBranchId === branchId) return;

                const nextGroups = { ...branchGroups };
                if (activeBranchId) {
                    nextGroups[activeBranchId] = { tabs, activeTabId };
                }
                const target = nextGroups[branchId];
                delete nextGroups[branchId];

                const nextTabs = target ? stripDashboardTabs(normalizeTabs(target.tabs)) : [];
                set({
                    activeBranchId: branchId,
                    branchGroups: nextGroups,
                    tabs: nextTabs,
                    activeTabId: resolveActiveTabId(target?.activeTabId ?? null, nextTabs),
                });
            },
            _hasHydrated: false,
            setHasHydrated: (value) => {
                if (!value) {
                    set({ _hasHydrated: false });
                    return;
                }
                const tabs = stripDashboardTabs(normalizeTabs(get().tabs));
                const activeId = resolveActiveTabId(get().activeTabId, tabs);
                const branchGroups = Object.fromEntries(
                    Object.entries(get().branchGroups).map(([branchId, group]) => [
                        branchId,
                        {
                            tabs: stripDashboardTabs(normalizeTabs(group.tabs)),
                            activeTabId: group.activeTabId,
                        },
                    ]),
                );
                set({ _hasHydrated: true, tabs, activeTabId: activeId, branchGroups });
            },
            openModuleTab: (input) => {
                if (input.routeId === DASHBOARD_ROUTE_ID) {
                    set({ activeTabId: DASHBOARD_TAB_ID });
                    return;
                }
                const existing = get().tabs.find(
                    (t) => t.id === buildWorkspaceTabId(input.routeId, "list"),
                );
                if (existing) {
                    set({ activeTabId: existing.id });
                    return;
                }
                const tab = buildTab({ ...input, entityKey: "list" });
                set({
                    tabs: placeNewTab(get().tabs, tab, get().activeTabId),
                    activeTabId: tab.id,
                });
            },
            openRecordTab: (input, options) => {
                const existing = get().tabs.find(
                    (t) => t.id === buildWorkspaceTabId(input.routeId, input.entityKey),
                );
                const tab = buildTab(input, existing);
                set({
                    tabs: options?.insertAfterTabId
                        ? placeTabBeside(get().tabs, tab, options.insertAfterTabId)
                        : placeNewTab(get().tabs, tab, get().activeTabId),
                    activeTabId: tab.id,
                });
            },
            focusTab: (tabId) => {
                if (isDashboardTabId(tabId)) {
                    set({ activeTabId: DASHBOARD_TAB_ID });
                    return;
                }

                if (get().tabs.some((t) => t.id === tabId)) {
                    set({ activeTabId: tabId });
                }
            },
            closeTab: (tabId) => {
                if (isDashboardTabId(tabId)) return;
                const { tabs, activeTabId } = get();
                if (!tabs.some((t) => t.id === tabId)) return;
                notifyTabClosed(tabId);
                const nextTabs = tabs.filter((t) => t.id !== tabId);
                let nextActive = activeTabId;
                if (activeTabId === tabId) {
                    const closedIndex = tabs.findIndex((t) => t.id === tabId);
                    const neighbor = nextTabs[closedIndex] ?? nextTabs[closedIndex - 1] ?? null;
                    nextActive = neighbor?.id ?? DASHBOARD_TAB_ID;
                }
                set({ tabs: nextTabs, activeTabId: nextActive });
            },
            closeAllTabs: () => {
                for (const tab of get().tabs) {
                    notifyTabClosed(tab.id);
                }
                set({ tabs: [], activeTabId: DASHBOARD_TAB_ID });
            },
            closeUnpinnedTabs: () => {
                const { tabs, activeTabId } = get();
                const nextTabs = tabs.filter((t) => t.pinned);
                for (const tab of tabs) {
                    if (!tab.pinned) {
                        notifyTabClosed(tab.id);
                    }
                }
                const nextActive = resolveActiveTabId(activeTabId, nextTabs);
                set({ tabs: nextTabs, activeTabId: nextActive });
            },
            closeOtherTabs: (keepTabId) => {
                if (isDashboardTabId(keepTabId)) {
                    get().closeAllTabs();
                    return;
                }
                const { tabs } = get();
                if (!tabs.some((t) => t.id === keepTabId)) return;
                const nextTabs = tabs.filter((t) => t.id === keepTabId);
                for (const tab of tabs) {
                    if (tab.id !== keepTabId) {
                        notifyTabClosed(tab.id);
                    }
                }
                set({ tabs: nextTabs, activeTabId: keepTabId });
            },
            togglePinTab: (tabId) => {
                if (isDashboardTabId(tabId)) return;
                const tabs = get().tabs;
                if (!tabs.some((t) => t.id === tabId)) return;
                set({
                    tabs: partitionPinnedTabs(
                        tabs.map((t) => (t.id === tabId ? { ...t, pinned: !t.pinned } : t)),
                    ),
                });
            },
            reorderTabs: (orderedIds) => {
                const { tabs } = get();
                if (orderedIds.length !== tabs.length) return;
                const byId = new Map(tabs.map((t) => [t.id, t]));
                if (orderedIds.some((id) => !byId.has(id))) return;

                // Impede misturar fixadas com não fixadas na reordenação.
                const pinnedCount = tabs.filter((t) => t.pinned).length;
                for (let i = 0; i < orderedIds.length; i++) {
                    const tab = byId.get(orderedIds[i])!;
                    const shouldBePinned = i < pinnedCount;
                    if (Boolean(tab.pinned) !== shouldBePinned) return;
                }

                // Arrastar não tira a aba do grupo do sistema dela.
                set({
                    tabs: arrangeWorkspaceTabs(orderedIds.map((id) => byId.get(id)!)),
                });
            },
            retainTabsByRouteIds: (allowedRouteIds) => {
                const { tabs, activeTabId } = get();
                const nextTabs = tabs.filter((tab) => allowedRouteIds.has(tab.routeId));
                const nextActive = resolveActiveTabId(activeTabId, nextTabs);
                set({ tabs: nextTabs, activeTabId: nextActive });
            },
            replaceWorkspaceModule: (input) => {
                const tab = buildTab({ ...input, entityKey: "list" });
                set({ tabs: [tab], activeTabId: tab.id });
            },
            setTitleSuffix: (tabId, titleSuffix) => {
                const tabs = get().tabs;
                const current = tabs.find((t) => t.id === tabId);
                if (!current || current.titleSuffix === titleSuffix) return;
                set({
                    tabs: tabs.map((t) => (t.id === tabId ? { ...t, titleSuffix } : t)),
                });
            },
            clearTitleSuffix: (tabId) => {
                const tabs = get().tabs;
                const current = tabs.find((t) => t.id === tabId);
                if (!current?.titleSuffix) return;
                set({
                    tabs: tabs.map((t) => (t.id === tabId ? { ...t, titleSuffix: undefined } : t)),
                });
            },
        }),
        {
            name: "gesint-workspace-tabs",
            storage: createJSONStorage(() => sessionStorage),
            partialize: (state) => ({
                tabs: stripDashboardTabs(state.tabs).map(stripTabIcon),
                activeTabId: state.activeTabId,
                activeBranchId: state.activeBranchId,
                branchGroups: Object.fromEntries(
                    Object.entries(state.branchGroups).map(([branchId, group]) => [
                        branchId,
                        {
                            tabs: stripDashboardTabs(group.tabs).map(stripTabIcon),
                            activeTabId: group.activeTabId,
                        },
                    ]),
                ),
            }),
            onRehydrateStorage: () => (state) => {
                state?.setHasHydrated(true);
            },
        },
    ),
);
