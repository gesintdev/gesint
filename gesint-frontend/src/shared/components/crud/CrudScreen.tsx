"use client";

import clsx from "clsx";
import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import {
    permissionsForSystem,
    useSessionPermissions,
    useSessionSystemPermissions,
} from "@/shared/auth/permissions";
import { canAccessExtraTab, canWriteRoute, type RoutePublicAccess } from "@/shared/auth/route-access";
import { CrudFormDirtyProvider } from "@/shared/components/crud/CrudFormDirtyContext";
import { QueryRefreshButton } from "@/shared/components/data/QueryRefreshButton";
import { QueryRefreshHostProvider } from "@/shared/components/data/QueryRefreshContext";
import { Plus } from "@/shared/components/icons";
import { Button } from "@/shared/components/ui/Button";
import { LineContainer } from "@/shared/components/ui/line-container/LineContainer";
import { useActiveBranch } from "@/shared/context/ActiveBranchContext";
import { useOptionalActiveSystem } from "@/shared/context/ActiveSystemContext";
import { confirmDiscardUnsavedChanges } from "@/shared/workspace/dirty-tab-guard";
import { useTabbedCrudConfigOptional } from "@/shared/workspace/TabbedCrudConfigContext";
import { useWorkspaceNavigation } from "@/shared/workspace/useWorkspaceNavigation";
import { useWorkspaceStore } from "@/shared/workspace/workspace.store";
import { useWorkspaceHistoryCommit } from "@/shared/workspace/workspace-history";
import {
    locationsEqual,
    readBrowserLocationKey,
    type WorkspaceHistoryMode,
} from "@/shared/workspace/workspace-location";
import { findRouteById } from "@/shared/workspace/workspace-routes";
import { isModuleListTab } from "@/shared/workspace/workspace-tab-id";
import { useWorkspaceTabOptional } from "@/shared/workspace/WorkspaceTabContext";

export const CRUD_TAB_LIST = "list";
export const CRUD_TAB_FORM = "form";
const READ_ONLY_FORM_TAB_LABEL = "Visualizar";

export type CrudExtraTab = {
    id: string;
    label: string;
    content: ReactNode;
    permission?: string;
    publicAccess?: RoutePublicAccess;
    badge?: number;
    /** Só exibe a aba quando há registro em edição (ex.: histórico do colaborador). */
    visibleWhenEditing?: boolean;
    /** Aba visível, mas não clicável (ex.: processo sem candidato selecionado). */
    disabled?: boolean;
    /**
     * Posição na régua de abas.
     * - leading: antes da Listagem
     * - afterList: entre Listagem e Cadastro
     * - trailing (padrão): depois de Listagem/Cadastro
     */
    placement?: CrudExtraTabPlacement;
    /**
     * Abre esta aba no lugar da Listagem ao entrar no módulo. Só vale na entrada pela listagem:
     * link direto para um registro continua abrindo o formulário.
     */
    initial?: boolean;
};

export type CrudExtraTabPlacement = "leading" | "afterList" | "trailing";

type CrudScreenContextValue = {
    activeTab: string;
    editingId: string | null;
    isEditing: boolean;
    /**
     * Quem tem só a leitura do menu abre o registro para consulta: campos e botões do formulário
     * ficam desativados e o Salvar / Novo cadastro somem (ver CrudFormShell).
     */
    readOnly: boolean;
    /** Volta à listagem com confirmação se houver alterações não salvas (cancelar, etc.). */
    goToList: () => void | Promise<void>;
    /**
     * Cancela a edição/cadastro (com confirmação de dirty) e fecha a aba do workspace.
     * Sem aba de workspace, equivale a {@link goToList}.
     */
    cancelAndClose: () => void | Promise<void>;
    /**
     * Após salvar, mantém o formulário aberto em edição do registro retornado pela API —
     * sem voltar à listagem e sem confirmação de descarte.
     */
    showSavedRecord: (id: string, record?: object) => void | Promise<void>;
    goToForm: () => void;
    goToTab: (tabId: string) => void | Promise<void>;
    startCreate: () => void | Promise<void>;
    /**
     * Abre o formulário em edição.
     * `skipDirtyCheck` evita o modal de descarte (ex.: save parcial que continua na mesma sessão).
     */
    startEdit: (
        id: string,
        record?: object,
        options?: { skipDirtyCheck?: boolean; history?: WorkspaceHistoryMode },
    ) => void | Promise<void>;
};

const CrudScreenContext = createContext<CrudScreenContextValue | null>(null);
const CrudExtraTabsSetterContext = createContext<((tabs: CrudExtraTab[] | null) => void) | null>(null);
const CrudListToolbarSetterContext = createContext<((content: ReactNode | null) => void) | null>(
    null,
);

export function useCrudScreen(): CrudScreenContextValue {
    const ctx = useContext(CrudScreenContext);
    if (!ctx) throw new Error("useCrudScreen deve ser usado dentro de CrudScreen");
    return ctx;
}

/** Igual a {@link useCrudScreen}, mas devolve null fora de um CrudScreen. */
export function useCrudScreenOptional(): CrudScreenContextValue | null {
    return useContext(CrudScreenContext);
}

/** Escopo aninhado de CRUD (ex.: formulário de outro módulo dentro de uma aba extra). */
export function CrudScreenScope({
    value,
    children,
}: {
    value: CrudScreenContextValue;
    children: ReactNode;
}) {
    return <CrudScreenContext.Provider value={value}>{children}</CrudScreenContext.Provider>;
}

/** Publica abas extras dinâmicas a partir do `editingId` interno do CrudScreen. */
export function useCrudExtraTabs(tabs: CrudExtraTab[] | null) {
    const setExtraTabs = useContext(CrudExtraTabsSetterContext);
    if (!setExtraTabs) throw new Error("useCrudExtraTabs deve ser usado dentro de CrudScreen");
    // Layout: a aba precisa existir no CrudScreen antes de efeitos que chamam goToTab.
    useLayoutEffect(() => {
        setExtraTabs(tabs);
    }, [setExtraTabs, tabs]);
    useLayoutEffect(() => {
        return () => setExtraTabs(null);
    }, [setExtraTabs]);
}

/** Publica conteúdo à esquerda da toolbar da listagem (ex.: filtros de período). */
export function useCrudListToolbar(content: ReactNode | null) {
    const setListToolbarContent = useContext(CrudListToolbarSetterContext);
    if (!setListToolbarContent) {
        throw new Error("useCrudListToolbar deve ser usado dentro de CrudScreen");
    }
    useLayoutEffect(() => {
        setListToolbarContent(content);
    }, [setListToolbarContent, content]);
    useLayoutEffect(() => {
        return () => setListToolbarContent(null);
    }, [setListToolbarContent]);
}

export type CrudScreenProps = {
    list: ReactNode;
    form: ReactNode;
    extraTabs?: CrudExtraTab[];
    /**
     * Host montado dentro do CrudScreen (com acesso a `useCrudScreen` / `useCrudExtraTabs`)
     * para publicar abas extras com base no registro em edição.
     */
    extraTabsController?: ReactNode;
    listTabLabel?: string;
    formTabLabel?: string;
    formTabLabelEdit?: string;
    /** Cadastro direto bloqueado no backend — entrada via admissão. */
    editOnly?: boolean;
    /** Botão principal da listagem (ex.: Nova Admissão) no lugar de “Novo cadastro”. */
    listPrimaryAction?: ReactNode;
    listToolbar?: ReactNode;
    showListToFormButton?: boolean;
    listToFormLabel?: string;
    writePermission?: string;
    defaultTab?: string;
    initialEditingId?: string | null;
    /** Sincroniza título da aba do módulo e URL ao alternar listagem/cadastro. */
    workspaceEnabled?: boolean;
    /**
     * Listagem em painel (colunas com scroll próprio): contem o overflow no card
     * em vez de scroll da página inteira.
     */
    listContained?: boolean;
};

function CrudListToolbarActions({
    canWrite,
    showListToFormButton,
    listToFormLabel,
    listPrimaryAction,
    onStartCreate,
}: {
    canWrite: boolean;
    showListToFormButton: boolean;
    listToFormLabel: string;
    listPrimaryAction?: ReactNode;
    onStartCreate: () => void | Promise<void>;
}) {
    return (
        <LineContainer wrap={false}>
            <QueryRefreshButton />
            {showListToFormButton && canWrite ? (
                <Button
                    leftIcon={<Plus className="size-4" strokeWidth={2} />}
                    onClick={() => void onStartCreate()}
                >
                    {listToFormLabel}
                </Button>
            ) : (
                listPrimaryAction
            )}
        </LineContainer>
    );
}

export function CrudScreen({
    list,
    form,
    extraTabs = [],
    extraTabsController = null,
    listTabLabel = "Listagem",
    formTabLabel = "Cadastro",
    formTabLabelEdit = "Editar",
    listToolbar,
    showListToFormButton = true,
    editOnly = false,
    listPrimaryAction,
    listToFormLabel = "Novo cadastro",
    writePermission,
    defaultTab = CRUD_TAB_LIST,
    initialEditingId = null,
    workspaceEnabled = false,
    listContained = false,
}: CrudScreenProps) {
    const [activeTab, setActiveTab] = useState(defaultTab);
    const [editingId, setEditingId] = useState<string | null>(initialEditingId);
    const [formEpoch, setFormEpoch] = useState(0);
    /**
     * Cadastro novo não tem editingId. Sem este latch, sair da aba Cadastro tornava
     * formSessionActive falso e desmontava o formulário — o que foi digitado sumia.
     * Só solta em resetToList (Cancelar, troca de filial). Novo cadastro remonta pela epoch.
     */
    const [formSessionLatched, setFormSessionLatched] = useState(
        () => initialEditingId != null || defaultTab === CRUD_TAB_FORM,
    );
    const [overrideExtraTabs, setOverrideExtraTabs] = useState<CrudExtraTab[] | null>(null);
    const [listToolbarContent, setListToolbarContent] = useState<ReactNode | null>(null);
    const [initialExtraTabResolved, setInitialExtraTabResolved] = useState(false);
    const hadExtraTabsRef = useRef(false);
    const flatPermissions = useSessionPermissions();
    const systemPermissions = useSessionSystemPermissions();
    const activeSystemCtx = useOptionalActiveSystem();
    const activeSystem = activeSystemCtx?.activeSystem;
    const isSettingsMode = Boolean(activeSystemCtx?.isSettingsMode);
    /** Flat + escopo do rail (ou CFG em modo Configuracoes). Wildcard {@code *} = GLOBAL_ADMIN. */
    const permissions = useMemo(() => {
        if (!systemPermissions) return flatPermissions;
        if (flatPermissions.includes("*")) return flatPermissions;

        const scopeKey = isSettingsMode ? ("CFG" as const) : activeSystem;
        if (!scopeKey) return flatPermissions;

        const scoped = permissionsForSystem(flatPermissions, systemPermissions, scopeKey);
        if (scoped.includes("*")) return scoped;
        return Array.from(new Set([...flatPermissions, ...scoped]));
    }, [activeSystem, flatPermissions, isSettingsMode, systemPermissions]);
    const { activeBranchId } = useActiveBranch();
    const crudConfig = useTabbedCrudConfigOptional();
    const workspaceTabCtx = useWorkspaceTabOptional();
    const { syncCrudUrl, focusTabById } = useWorkspaceNavigation();
    const clearTitleSuffix = useWorkspaceStore((s) => s.clearTitleSuffix);
    const setTitleSuffix = useWorkspaceStore((s) => s.setTitleSuffix);
    const closeTab = useWorkspaceStore((s) => s.closeTab);
    const isEditing = editingId != null;
    const workspaceRoute = workspaceTabCtx ? findRouteById(workspaceTabCtx.tab.routeId) : undefined;
    const canWrite = canWriteRoute(workspaceRoute, permissions, writePermission);
    const formSessionActive = canWrite
        ? formSessionLatched || isEditing || activeTab === CRUD_TAB_FORM
        : isEditing;
    useLayoutEffect(() => {
        if (!canWrite) return;
        if (isEditing || activeTab === CRUD_TAB_FORM) {
            setFormSessionLatched(true);
        }
    }, [activeTab, canWrite, isEditing]);
    const isListInstance = workspaceTabCtx == null || isModuleListTab(workspaceTabCtx.tab.entityKey);
    const syncWorkspace = useCallback(
        (
            crud: { editingId?: string | null; isNew?: boolean; titleSuffix?: string | null },
            history: WorkspaceHistoryMode = "push",
        ) => {
            if (!workspaceEnabled || !workspaceTabCtx) return;
            const tabId = workspaceTabCtx.tab.id;
            if (crud.titleSuffix) setTitleSuffix(tabId, crud.titleSuffix);
            else clearTitleSuffix(tabId);
            // URL so espelha edit/new na aba de listagem do modulo; abas de registro mantem o modelo proprio.
            // Aba em segundo plano (ex.: todas voltam para a listagem ao trocar de filial) nao mexe na
            // URL: ela e sempre da aba ativa.
            if (isListInstance && useWorkspaceStore.getState().activeTabId === tabId) {
                syncCrudUrl(tabId, { editingId: crud.editingId, isNew: crud.isNew }, history);
            }
        },
        [clearTitleSuffix, isListInstance, setTitleSuffix, syncCrudUrl, workspaceEnabled, workspaceTabCtx],
    );
    const resolvedExtraTabs = overrideExtraTabs ?? extraTabs;
    const visibleExtraTabs = useMemo(
        () =>
            resolvedExtraTabs.filter((tab) => {
                if (tab.visibleWhenEditing && !isEditing) return false;
                return canAccessExtraTab(tab, permissions);
            }),
        [isEditing, permissions, resolvedExtraTabs],
    );
    const tabs = useMemo(() => {
        const toItem = (t: CrudExtraTab) => ({
            id: t.id,
            label: t.label,
            badge: t.badge,
            disabled: t.disabled,
        });
        const items: { id: string; label: string; badge?: number; disabled?: boolean }[] = [
            ...visibleExtraTabs.filter((t) => t.placement === "leading").map(toItem),
            { id: CRUD_TAB_LIST, label: listTabLabel },
            ...visibleExtraTabs.filter((t) => t.placement === "afterList").map(toItem),
        ];
        const showFormTab = canWrite ? !editOnly || isEditing || activeTab === CRUD_TAB_FORM : isEditing;
        if (showFormTab) {
            items.push({
                id: CRUD_TAB_FORM,
                label: !canWrite ? READ_ONLY_FORM_TAB_LABEL : isEditing ? formTabLabelEdit : formTabLabel,
            });
        }
        items.push(
            ...visibleExtraTabs
                .filter((t) => t.placement !== "leading" && t.placement !== "afterList")
                .map(toItem),
        );
        return items;
    }, [activeTab, canWrite, editOnly, formTabLabel, formTabLabelEdit, isEditing, listTabLabel, visibleExtraTabs]);
    const confirmDiscardFormChanges = useCallback(async (): Promise<boolean> => {
        const tabId = workspaceTabCtx?.tab.id;
        if (!tabId) return true;
        return confirmDiscardUnsavedChanges(tabId);
    }, [workspaceTabCtx?.tab.id]);
    const resetToList = useCallback(() => {
        setFormSessionLatched(false);
        setEditingId(null);
        setActiveTab(CRUD_TAB_LIST);
        syncWorkspace({});
    }, [syncWorkspace]);
    const goToList = useCallback(async () => {
        if (!(await confirmDiscardFormChanges())) return;
        resetToList();
    }, [confirmDiscardFormChanges, resetToList]);
    const cancelAndClose = useCallback(async () => {
        const tabId = workspaceTabCtx?.tab.id;
        if (!tabId) {
            await goToList();
            return;
        }
        if (!(await confirmDiscardFormChanges())) return;
        closeTab(tabId);
        const nextActiveId = useWorkspaceStore.getState().activeTabId;
        if (nextActiveId) {
            focusTabById(nextActiveId, "replace");
        }
    }, [closeTab, confirmDiscardFormChanges, focusTabById, goToList, workspaceTabCtx?.tab.id]);
    const goToForm = useCallback(() => setActiveTab(CRUD_TAB_FORM), []);
    const startCreate = useCallback(async () => {
        if (editOnly || !canWrite) return;
        if (formSessionActive && !(await confirmDiscardFormChanges())) return;
        setEditingId(null);
        setFormEpoch((n) => n + 1);
        setActiveTab(CRUD_TAB_FORM);
        syncWorkspace({ isNew: true });
    }, [canWrite, confirmDiscardFormChanges, editOnly, formSessionActive, syncWorkspace]);
    const startEdit = useCallback(
        async (id: string, record?: object, options?: { skipDirtyCheck?: boolean; history?: WorkspaceHistoryMode }) => {
            // Sem escrita o registro abre do mesmo jeito, so para consulta (readOnly).
            if (
                !options?.skipDirtyCheck &&
                editingId !== id &&
                !(await confirmDiscardFormChanges())
            ) {
                return;
            }
            const titleSuffix =
                crudConfig?.fieldTabName && record
                    ? String((record as Record<string, unknown>)[crudConfig.fieldTabName] ?? "")
                    : undefined;
            setEditingId(id);
            setActiveTab(CRUD_TAB_FORM);
            syncWorkspace(
                {
                    editingId: id,
                    titleSuffix: titleSuffix || undefined,
                },
                options?.history ?? "push",
            );
        },
        [confirmDiscardFormChanges, crudConfig, editingId, syncWorkspace],
    );
    const showSavedRecord = useCallback(
        (id: string, record?: object) => startEdit(id, record, { skipDirtyCheck: true, history: "replace" }),
        [startEdit],
    );
    /**
     * Troca de aba interna nao descarta o formulario (ele permanece montado).
     * Confirmacao de dirty fica para Cancelar/goToList, Novo cadastro, troca de registro,
     * fechar aba do workspace e troca de filial.
     */
    const goToTab = useCallback(async (tabId: string) => {
        setActiveTab(tabId);
    }, []);
    const historyCommit = useWorkspaceHistoryCommit();
    const workspaceActiveTabId = useWorkspaceStore((s) => s.activeTabId);
    const historyAppliedEpochRef = useRef(0);

    // Voltar/avançar do navegador: a URL da listagem manda no formulário aberto nesta aba.
    useEffect(() => {
        if (!workspaceEnabled || !isListInstance || !workspaceTabCtx || !historyCommit) return;
        if (historyAppliedEpochRef.current === historyCommit.epoch) return;
        if (workspaceActiveTabId !== workspaceTabCtx.tab.id) return;
        let url: URL;
        try {
            url = new URL(historyCommit.key, "http://local");
        } catch {
            return;
        }
        if (url.pathname !== workspaceTabCtx.tab.href) return;
        historyAppliedEpochRef.current = historyCommit.epoch;
        // Passo de histórico antigo (a URL já mudou depois dele) não vale para a aba recém-montada:
        // sem isso, fechar a aba e reabrir pelo menu voltava com o registro que estava em edição.
        const browserKey = readBrowserLocationKey();
        if (browserKey && !locationsEqual(browserKey, historyCommit.key)) return;
        const edit = url.searchParams.get("edit");
        const isNew = url.searchParams.has("new");
        if (edit) {
            if (editingId === edit && activeTab === CRUD_TAB_FORM) return;
            void startEdit(edit, undefined, { skipDirtyCheck: true, history: "none" });
            return;
        }
        if (isNew) {
            if (editingId == null && activeTab === CRUD_TAB_FORM) return;
            setEditingId(null);
            setFormEpoch((n) => n + 1);
            setFormSessionLatched(true);
            setActiveTab(CRUD_TAB_FORM);
            return;
        }
        if (editingId == null && activeTab !== CRUD_TAB_FORM && !formSessionLatched) return;
        void (async () => {
            if (!(await confirmDiscardFormChanges())) {
                syncWorkspace(
                    editingId ? { editingId, isNew: false } : { isNew: true },
                    "push",
                );
                return;
            }
            setFormSessionLatched(false);
            setEditingId(null);
            setActiveTab(CRUD_TAB_LIST);
            clearTitleSuffix(workspaceTabCtx.tab.id);
        })();
    }, [
        activeTab,
        clearTitleSuffix,
        confirmDiscardFormChanges,
        editingId,
        formSessionLatched,
        historyCommit,
        isListInstance,
        startEdit,
        syncWorkspace,
        workspaceActiveTabId,
        workspaceEnabled,
        workspaceTabCtx,
    ]);
    const prevBranchIdRef = useRef<string | null>(null);

    // A aba do modulo (ex.: job-positions::list) permanece montada ao trocar de filial; sem isso o
    // editingId interno sobrevive e o formulario continua apontando para registro da filial anterior.
    useLayoutEffect(() => {
        const previous = prevBranchIdRef.current;
        prevBranchIdRef.current = activeBranchId;
        if (previous != null && activeBranchId != null && previous !== activeBranchId) {
            resetToList();
        }
    }, [activeBranchId, resetToList]);

    useEffect(() => {
        if (!canWrite && !isEditing && activeTab === CRUD_TAB_FORM) {
            setActiveTab(CRUD_TAB_LIST);
        }
    }, [activeTab, canWrite, isEditing]);

    // Abas extras chegam depois da montagem, entao a aba inicial e escolhida quando elas aparecem.
    // Roda uma vez so: sem isso, cada clique em Listagem seria desfeito pelo proprio efeito.
    useEffect(() => {
        if (initialExtraTabResolved) return;
        if (defaultTab !== CRUD_TAB_LIST || isEditing) {
            setInitialExtraTabResolved(true);
            return;
        }
        const initialTab = visibleExtraTabs.find((tab) => tab.initial && !tab.disabled);
        if (!initialTab) return;
        setInitialExtraTabResolved(true);
        setActiveTab((current) => (current === CRUD_TAB_LIST ? initialTab.id : current));
    }, [defaultTab, initialExtraTabResolved, isEditing, visibleExtraTabs]);

    useEffect(() => {
        if (visibleExtraTabs.length > 0) hadExtraTabsRef.current = true;
    }, [visibleExtraTabs]);

    useEffect(() => {
        const isCoreTab = activeTab === CRUD_TAB_LIST || activeTab === CRUD_TAB_FORM;
        if (isCoreTab) return;
        const activeExtra = visibleExtraTabs.find((tab) => tab.id === activeTab);
        if (activeExtra && !activeExtra.disabled) return;
        // Lista vazia e ambigua: pode ser o estado antes das abas extras serem publicadas (voltar
        // para Listagem daria bounce) ou a ultima aba extra tendo sumido, por troca de sistema ou de
        // permissao. So o segundo caso precisa de fallback, e o ref distingue os dois.
        if (visibleExtraTabs.length === 0 && !hadExtraTabsRef.current) return;
        setActiveTab(isEditing ? CRUD_TAB_FORM : CRUD_TAB_LIST);
    }, [activeTab, isEditing, visibleExtraTabs]);

    const ctx = useMemo(
        () => ({
            activeTab,
            editingId,
            isEditing,
            readOnly: !canWrite,
            goToList,
            cancelAndClose,
            showSavedRecord,
            goToForm,
            startCreate,
            startEdit,
            goToTab,
        }),
        [
            activeTab,
            canWrite,
            cancelAndClose,
            editingId,
            goToForm,
            goToList,
            goToTab,
            isEditing,
            showSavedRecord,
            startCreate,
            startEdit,
        ],
    );
    const extraTabPanel = visibleExtraTabs.find((t) => t.id === activeTab)?.content ?? null;

    return (
        <CrudScreenContext.Provider value={ctx}>
            <CrudExtraTabsSetterContext.Provider value={setOverrideExtraTabs}>
            <CrudListToolbarSetterContext.Provider value={setListToolbarContent}>
                <CrudFormDirtyProvider>
                <QueryRefreshHostProvider>
                    {extraTabsController}
                    <div className="flex min-h-0 flex-1 flex-col">
                        <div className="gesint-crud-tablist" role="tablist" aria-label="Seções do cadastro">
                            {tabs.map((tab) => {
                                const selected = activeTab === tab.id;
                                const disabled = Boolean(tab.disabled);
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={selected}
                                        aria-controls={`crud-panel-${tab.id}`}
                                        id={`crud-tab-${tab.id}`}
                                        disabled={disabled}
                                        onClick={() => {
                                            if (disabled) return;
                                            if (tab.id === CRUD_TAB_LIST) {
                                                // Só troca a aba; nao limpa editingId (Cancelar usa goToList; Salvar mantém o formulário via showSavedRecord).
                                                void goToTab(CRUD_TAB_LIST);
                                                return;
                                            }
                                            if (tab.id === CRUD_TAB_FORM) {
                                                if (!canWrite && !editingId) return;
                                                if (editOnly && !editingId) return;
                                                void (async () => {
                                                    await goToTab(CRUD_TAB_FORM);
                                                    if (workspaceEnabled && !editingId && !editOnly) {
                                                        syncWorkspace({ isNew: true });
                                                    }
                                                })();
                                                return;
                                            }
                                            void goToTab(tab.id);
                                        }}
                                        className={clsx(
                                            "gesint-crud-tab",
                                            selected && "gesint-crud-tab--active",
                                            disabled && "gesint-crud-tab--disabled",
                                        )}
                                    >
                                        <span>{tab.label}</span>
                                        {tab.badge != null && tab.badge > 0 ? (
                                            <span className="gesint-crud-tab-badge">{tab.badge}</span>
                                        ) : null}
                                    </button>
                                );
                            })}
                        </div>
                        <div
                            id={`crud-panel-${activeTab}`}
                            role="tabpanel"
                            aria-labelledby={`crud-tab-${activeTab}`}
                            className="flex min-h-0 flex-1 flex-col overflow-hidden"
                        >
                            {activeTab === CRUD_TAB_LIST && (
                                <div
                                    className={clsx(
                                        "crud-list-toolbar flex flex-wrap items-center gap-2 border-b px-4 py-1.5",
                                        listToolbarContent ? "justify-between" : "justify-end lg:justify-between",
                                    )}
                                >
                                    {listToolbarContent ? (
                                        <div className="min-w-0 flex-[1_1_auto]">{listToolbarContent}</div>
                                    ) : (
                                        <div className="hidden min-w-0 flex-1 text-xs text-base-content/55 lg:block">
                                            {listToolbar ??
                                                "Consulte os registros ou inicie um novo cadastro."}
                                        </div>
                                    )}
                                    <CrudListToolbarActions
                                        canWrite={canWrite}
                                        showListToFormButton={showListToFormButton}
                                        listToFormLabel={listToFormLabel}
                                        listPrimaryAction={listPrimaryAction}
                                        onStartCreate={startCreate}
                                    />
                                </div>
                            )}
                            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                                <div
                                    className={clsx(
                                        "min-h-0 min-w-0 flex-1 flex-col",
                                        activeTab === CRUD_TAB_LIST ? "flex" : "hidden",
                                        listContained && "overflow-hidden",
                                    )}
                                    aria-hidden={activeTab !== CRUD_TAB_LIST}
                                >
                                    {list}
                                </div>
                                {activeTab !== CRUD_TAB_LIST && activeTab !== CRUD_TAB_FORM ? (
                                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                                        {extraTabPanel}
                                    </div>
                                ) : null}
                                {formSessionActive ? (
                                    <div
                                        className={clsx(
                                            "min-h-0 flex-1 flex flex-col overflow-hidden",
                                            activeTab !== CRUD_TAB_FORM && "hidden",
                                        )}
                                        aria-hidden={activeTab !== CRUD_TAB_FORM}
                                    >
                                        <div
                                            key={`${editingId ?? "new"}:${formEpoch}:${activeBranchId ?? "none"}`}
                                            className="flex min-h-0 flex-1 flex-col"
                                        >
                                            {form}
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    </div>
                </QueryRefreshHostProvider>
                </CrudFormDirtyProvider>
            </CrudListToolbarSetterContext.Provider>
            </CrudExtraTabsSetterContext.Provider>
        </CrudScreenContext.Provider>
    );
}
