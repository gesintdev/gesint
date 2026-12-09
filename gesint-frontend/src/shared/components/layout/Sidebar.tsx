import clsx from "clsx";
import {AnimatePresence, motion} from "framer-motion";
import {ChevronRight, CopyMinus, CopyPlus, Search} from "lucide-react";
import {usePathname} from "next/navigation";
import {useSession} from "next-auth/react";
import {type MouseEvent, useCallback, useEffect, useMemo, useRef, useState} from "react";

import {type AppRoute, flattenRoutes, type NavSection} from "@/config/routes";
import {useAssistantChat} from "@/shared/components/assistant/assistant-chat";
import {useAssistantLaunch} from "@/shared/components/assistant/assistant-launch";
import {assistantUserLabel} from "@/shared/components/assistant/assistant-menu-prompt";
import {NavRouteContextMenu, type NavRouteContextMenuState} from "@/shared/components/layout/NavRouteContextMenu";
import {RouteLinkedProfilesModal} from "@/shared/components/layout/RouteLinkedProfilesModal";
import {SidebarCollapseTrigger} from "@/shared/components/layout/SidebarCollapseTrigger";
import {SidebarFlyout} from "@/shared/components/layout/SidebarFlyout";
import {SystemRail} from "@/shared/components/layout/SystemRail";
import {useAppBootstrap} from "@/shared/components/providers/AppBootstrapProvider";
import {FieldClearButton} from "@/shared/components/ui/input/FieldClearButton";
import {useActiveSystem, useActiveSystemRoutes} from "@/shared/context/ActiveSystemContext";
import {routeMatchesSearch} from "@/shared/routing/route-search-keywords";
import {SIDEBAR_REVEAL_ROUTE_EVENT, type SidebarRevealRouteDetail} from "@/shared/workspace/sidebar-reveal";
import {useWorkspaceNavigation} from "@/shared/workspace/useWorkspaceNavigation";
import {findRouteByHref} from "@/shared/workspace/workspace-routes";

/** Alinhado a `.sidebar-submenu` / `--sidebar-transition-duration`. */
const SUBMENU_CLOSE_MS = 140;
const SIDEBAR_WIDTH_MS = 280;
const FLYOUT_HOVER_CLOSE_MS = 160;

type SidebarProps = {
    collapsed: boolean;
    onCollapsedToggle?: () => void;
    mobileOpen?: boolean;
    onMobileCloseAction?: () => void;
};

function wait(ms: number) {
    return new Promise<void>((resolve) => {
        window.setTimeout(resolve, ms);
    });
}

/** Ids dos grupos de menu acima da rota (vazio se ela está na raiz); `null` se não está no menu. */
function findRouteAncestorIds(sections: NavSection[], routeId: string): string[] | null {
    const walk = (routes: AppRoute[], trail: string[]): string[] | null => {
        for (const route of routes) {
            if (route.id === routeId) return trail;
            if (route.children?.length) {
                const found = walk(route.children, [...trail, route.id]);
                if (found) return found;
            }
        }
        return null;
    };
    for (const section of sections) {
        const found = walk(section.routes, []);
        if (found) return found;
    }
    return null;
}

function routeIsActive(route: AppRoute, highlightRouteId: string | null): boolean {
    if (!highlightRouteId) return false;
    if (route.id === highlightRouteId) return true;
    return route.children?.some((c) => c.id === highlightRouteId) ?? false;
}

function SidebarCollapseControl({
                                    desktop,
                                    collapsed,
                                    onToggle,
                                }: {
    desktop: boolean;
    collapsed: boolean;
    onToggle?: () => void;
}) {
    if (!desktop || !onToggle) return null;

    return <SidebarCollapseTrigger collapsed={collapsed} onToggle={onToggle}/>;
}

function SidebarToolbar({
                            panelCollapsed,
                            desktop,
                            collapsed,
                            onCollapsedToggle,
                            query,
                            onQueryChange,
                        }: {
    panelCollapsed: boolean;
    desktop: boolean;
    collapsed: boolean;
    onCollapsedToggle?: () => void;
    query: string;
    onQueryChange: (_value: string) => void;
}) {
    return (
        <div
            className={clsx("sidebar-toolbar", panelCollapsed && "sidebar-toolbar--collapsed")}
        >
            {/* Busca permanece no DOM (só some visualmente) — evita salto de altura no collapse. */}
            <div className="sidebar-toolbar-search" aria-hidden={panelCollapsed}>
                <label className="gesint-field sidebar-shell-control relative w-full cursor-text">
                    <Search className="size-4 shrink-0 text-primary/55" strokeWidth={2}/>
                    <input
                        type="search"
                        placeholder="Buscar no menu..."
                        value={query}
                        onChange={(e) => onQueryChange(e.target.value)}
                        tabIndex={panelCollapsed ? -1 : undefined}
                        className="pe-2 placeholder:text-base-content/32"
                    />
                    {query.trim() ? <FieldClearButton onClick={() => onQueryChange("")}/> : null}
                </label>
            </div>
            <SidebarCollapseControl desktop={desktop} collapsed={collapsed} onToggle={onCollapsedToggle}/>
        </div>
    );
}

export function Sidebar({collapsed, onCollapsedToggle, mobileOpen = false, onMobileCloseAction}: SidebarProps) {
    const pathname = usePathname();
    const {assistantEnabled} = useAppBootstrap();
    const {data: session} = useSession();
    const {open: openAssistant} = useAssistantLaunch();
    const {startMenuConversation} = useAssistantChat();
    const {activeSystem, navSections} = useActiveSystem();
    const activeSystemRoutes = useActiveSystemRoutes();
    const {openRouteModule} = useWorkspaceNavigation();
    /*
     * Item destacado no menu: o da URL só ao carregar; depois, só muda por clique no menu ou por
     * "Ir para Menu" na aba. Trocar de aba não mexe no menu lateral (antes, enquanto nenhum item
     * tinha sido clicado, o destaque seguia a URL e acompanhava cada aba).
     */
    const [highlightRouteId, setHighlightRouteId] = useState<string | null>(
        () => findRouteByHref(pathname)?.id ?? null,
    );
    const navHighlightRouteId = highlightRouteId;
    const [query, setQuery] = useState("");
    const [openIds, setOpenIds] = useState<Set<string>>(new Set());
    /** Fase 1 do collapse: fecha listas e esconde a trilha expandir/retrair antes de estreitar. */
    const [collapsePrep, setCollapsePrep] = useState(false);
    const [flyout, setFlyout] = useState<{ route: AppRoute; top: number } | null>(null);
    /** Depois do primeiro clique num grupo recolhido, os outros abrem no hover. */
    const [flyoutArmed, setFlyoutArmed] = useState(false);
    const [navContextMenu, setNavContextMenu] = useState<NavRouteContextMenuState | null>(null);
    const [linkedProfilesRoute, setLinkedProfilesRoute] = useState<AppRoute | null>(null);
    /** Botão dispara click também no direito (Firefox). Esse clique não pode navegar. */
    const secondaryPointerRef = useRef(false);
    const savedOpenIdsRef = useRef<Set<string>>(new Set());
    const toggleLockedRef = useRef(false);
    const flyoutCloseTimerRef = useRef<number | null>(null);
    const desktopSidebarRef = useRef<HTMLElement>(null);
    const flyoutRootRef = useRef<HTMLDivElement>(null);
    const flat = useMemo(() => flattenRoutes(activeSystemRoutes), [activeSystemRoutes]);
    const isSearching = query.trim().length > 0;
    const panelCollapsed = collapsed && !mobileOpen;
    const groupActionsHidden = panelCollapsed || collapsePrep;

    const clearFlyoutCloseTimer = useCallback(() => {
        if (flyoutCloseTimerRef.current != null) {
            window.clearTimeout(flyoutCloseTimerRef.current);
            flyoutCloseTimerRef.current = null;
        }
    }, []);

    const openFlyoutAt = useCallback(
        (route: AppRoute, anchor: HTMLElement) => {
            clearFlyoutCloseTimer();
            setFlyout({route, top: anchor.getBoundingClientRect().top});
        },
        [clearFlyoutCloseTimer],
    );

    const disarmFlyout = useCallback(() => {
        clearFlyoutCloseTimer();
        setFlyout(null);
        setFlyoutArmed(false);
    }, [clearFlyoutCloseTimer]);

    const scheduleFlyoutClose = useCallback(() => {
        clearFlyoutCloseTimer();
        flyoutCloseTimerRef.current = window.setTimeout(() => {
            setFlyout(null);
            flyoutCloseTimerRef.current = null;
        }, FLYOUT_HOVER_CLOSE_MS);
    }, [clearFlyoutCloseTimer]);

    const pointerLeftMenu = (next: EventTarget | null) => {
        if (!(next instanceof Node)) return true;
        if (desktopSidebarRef.current?.contains(next)) return false;
        if (flyoutRootRef.current?.contains(next)) return false;
        return true;
    };

    const closeFlyout = useCallback(() => {
        clearFlyoutCloseTimer();
        setFlyout(null);
    }, [clearFlyoutCloseTimer]);

    const askAssistantAboutMenu = useCallback(
        (route: AppRoute) => {
            closeFlyout();
            onMobileCloseAction?.();
            startMenuConversation({
                routeId: route.id,
                label: route.label,
                userName: assistantUserLabel(session?.user?.name, session?.user?.username),
            });
            openAssistant();
        },
        [closeFlyout, onMobileCloseAction, openAssistant, session?.user?.name, session?.user?.username, startMenuConversation],
    );

    useEffect(() => {
        return () => {
            clearFlyoutCloseTimer();
        };
    }, [clearFlyoutCloseTimer]);

    const openRouteFromMenu = (route: AppRoute, event?: MouseEvent) => {
        event?.preventDefault();
        if (!route.href) return;
        setHighlightRouteId(route.id);
        openRouteModule(route);
        onMobileCloseAction?.();
    };

    /**
     * Collapse: 1) fecha grupos + esconde trilha (0.14s) → 2) estreita.
     * Expand: 1) alarga (trilha ainda oculta) → 2) mostra trilha + reabre grupos.
     */
    const handleCollapsedToggle = useCallback(async () => {
        if (!onCollapsedToggle || toggleLockedRef.current) return;
        toggleLockedRef.current = true;
        try {
            if (!collapsed) {
                savedOpenIdsRef.current = new Set(openIds);
                setCollapsePrep(true);
                setQuery("");
                setOpenIds(new Set());
                closeFlyout();
                await wait(SUBMENU_CLOSE_MS);
                onCollapsedToggle();
                await wait(SIDEBAR_WIDTH_MS);
                return;
            }

            // Mantém collapsePrep até o fim da largura — senão a trilha aparece no meio do grow.
            setCollapsePrep(true);
            onCollapsedToggle();
            await wait(SIDEBAR_WIDTH_MS);
            setCollapsePrep(false);
            const restoreIds = savedOpenIdsRef.current;
            if (restoreIds.size > 0) {
                setOpenIds(new Set(restoreIds));
            }
        } finally {
            toggleLockedRef.current = false;
        }
    }, [closeFlyout, collapsed, onCollapsedToggle, openIds]);
    /* "Ir para Menu" (ações da aba): abre os grupos até o item, rola até ele e destaca. */
    const [revealRequest, setRevealRequest] = useState<{ routeId: string; nonce: number } | null>(null);
    const revealTimersRef = useRef<number[]>([]);
    useEffect(() => {
        const onReveal = (event: Event) => {
            const {routeId} = (event as CustomEvent<SidebarRevealRouteDetail>).detail;
            const nonce = Date.now();
            setRevealRequest({routeId, nonce});
            // Rota fora do menu (ex.: sem permissão no sistema): o pedido expira em vez de ficar pendente.
            revealTimersRef.current.push(
                window.setTimeout(
                    () => setRevealRequest((current) => (current?.nonce === nonce ? null : current)),
                    3000,
                ),
            );
        };
        window.addEventListener(SIDEBAR_REVEAL_ROUTE_EVENT, onReveal);
        return () => {
            window.removeEventListener(SIDEBAR_REVEAL_ROUTE_EVENT, onReveal);
            revealTimersRef.current.forEach((timer) => window.clearTimeout(timer));
        };
    }, []);
    useEffect(() => {
        if (!revealRequest) return;
        // Ao trocar de sistema junto, espera o menu do sistema novo chegar.
        const ancestors = findRouteAncestorIds(navSections, revealRequest.routeId);
        if (!ancestors) return;
        const {routeId} = revealRequest;
        setRevealRequest(null);
        setQuery("");
        setHighlightRouteId(routeId);
        if (collapsed) {
            // A sidebar retraída reabre os grupos guardados ao expandir: inclui os do item.
            savedOpenIdsRef.current = new Set([...savedOpenIdsRef.current, ...ancestors]);
            void handleCollapsedToggle();
        } else {
            setOpenIds((prev) => new Set([...prev, ...ancestors]));
        }
        const settleMs = collapsed ? SIDEBAR_WIDTH_MS + 120 : 240;
        revealTimersRef.current.push(
            window.setTimeout(() => {
                const item = document.querySelector<HTMLElement>(`[data-nav-route-id="${routeId}"]`);
                if (!item) return;
                item.scrollIntoView({block: "nearest", behavior: "smooth"});
                item.focus({preventScroll: true});
                item.classList.remove("nav-item--reveal");
                void item.offsetWidth;
                item.classList.add("nav-item--reveal");
                revealTimersRef.current.push(
                    window.setTimeout(() => item.classList.remove("nav-item--reveal"), 1600),
                );
            }, settleMs),
        );
    }, [collapsed, handleCollapsedToggle, navSections, revealRequest]);

    const filteredSections = useMemo(() => {
        if (!isSearching) return navSections;
        const q = query.toLowerCase();
        const matches = flat.filter((r) => routeMatchesSearch(r, q) || r.label.toLowerCase().includes(q));
        const ids = new Set(matches.map((m) => m.id));
        return navSections
            .map((section) => ({
                ...section,
                routes: section.routes.filter(
                    (r) => ids.has(r.id) || r.children?.some((c) => ids.has(c.id)) || r.label.toLowerCase().includes(q),
                ),
            }))
            .filter((s) => s.routes.length > 0);
    }, [query, flat, isSearching, navSections]);
    const onMobileCloseRef = useRef(onMobileCloseAction);

    useEffect(() => {
        onMobileCloseRef.current = onMobileCloseAction;
    }, [onMobileCloseAction]);

    useEffect(() => {
        onMobileCloseRef.current?.();
    }, [pathname]);

    useEffect(() => {
        disarmFlyout();
    }, [pathname, activeSystem, disarmFlyout]);

    useEffect(() => {
        if (!panelCollapsed) {
            disarmFlyout();
            return;
        }
        const onPointerDown = (event: PointerEvent) => {
            const target = event.target;
            if (!(target instanceof Node)) return;
            if (desktopSidebarRef.current?.contains(target)) return;
            if (flyoutRootRef.current?.contains(target)) return;
            disarmFlyout();
        };
        document.addEventListener("pointerdown", onPointerDown);
        return () => document.removeEventListener("pointerdown", onPointerDown);
    }, [disarmFlyout, panelCollapsed]);

    useEffect(() => {
        if (!panelCollapsed || (!flyoutArmed && !flyout)) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            disarmFlyout();
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [disarmFlyout, flyout, flyoutArmed, panelCollapsed]);

    useEffect(() => {
        if (panelCollapsed) {
            setQuery("");
        }
    }, [panelCollapsed]);

    const toggleGroup = (id: string) => {
        setOpenIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const expandableGroupIds = useMemo(() => {
        const ids: string[] = [];
        for (const section of filteredSections) {
            for (const route of section.routes) {
                if (route.children?.length) ids.push(route.id);
            }
        }
        return ids;
    }, [filteredSections]);

    const expandAllGroups = useCallback(() => {
        setOpenIds(new Set(expandableGroupIds));
    }, [expandableGroupIds]);

    const collapseAllGroups = useCallback(() => {
        setOpenIds(new Set());
    }, []);

    /** Expansão só por clique do usuário (ou busca); troca de aba não abre/fecha grupos. */
    const isOpen = (id: string) => isSearching || openIds.has(id);
    const notePointerButton = (event: MouseEvent) => {
        secondaryPointerRef.current = event.button !== 0;
    };
    const isSecondaryActivation = (event: MouseEvent) => {
        const secondary = secondaryPointerRef.current || event.button !== 0;
        secondaryPointerRef.current = false;
        return secondary;
    };
    const openNavContextMenu = (route: AppRoute, event: MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
        setNavContextMenu({route, x: event.clientX, y: event.clientY});
    };
    const renderNavLink = (route: AppRoute, contextMenu: boolean, nested = false) => {
        const Icon = route.icon;
        const active = route.id === navHighlightRouteId;
        const linked = linkedProfilesRoute?.id === route.id;
        const menuOpen = navContextMenu?.route.id === route.id;
        const canContextMenu = Boolean(contextMenu && route.href);

        return (
            <button
                type="button"
                title={route.label}
                data-nav-route-id={route.id}
                onMouseDown={notePointerButton}
                onClick={(event) => {
                    if (isSecondaryActivation(event)) {
                        event.preventDefault();
                        event.stopPropagation();
                        return;
                    }
                    setFlyoutArmed(false);
                    closeFlyout();
                    openRouteFromMenu(route, event);
                }}
                onContextMenu={
                    canContextMenu
                        ? (event) => openNavContextMenu(route, event)
                        : contextMenu
                            ? (event) => {
                                event.preventDefault();
                                event.stopPropagation();
                            }
                            : undefined
                }
                className={clsx(
                    "nav-item group w-full",
                    nested && "nav-item-child",
                    active && "nav-item-active",
                    linked && "nav-item-linked",
                    menuOpen && "nav-item-hover",
                )}
            >
                <Icon
                    className={clsx(
                        "size-4 shrink-0 transition-colors duration-150",
                        active
                            ? "text-primary"
                            : menuOpen
                                ? "text-base-content/65"
                                : "text-base-content/38 group-hover:text-base-content/65",
                    )}
                    strokeWidth={active ? 2.25 : 2}
                />
                <span className="sidebar-copy truncate">{route.label}</span>
            </button>
        );
    };
    const renderRoute = (route: AppRoute, contextMenu: boolean) => {
        const Icon = route.icon;
        const hasChildren = Boolean(route.children?.length);
        const active = routeIsActive(route, navHighlightRouteId);
        const expanded = isOpen(route.id) && !panelCollapsed;

        if (!hasChildren) {
            return (
                <li key={route.id}>
                    {renderNavLink(route, contextMenu)}
                </li>
            );
        }

        /* Mesma árvore expandido/colapsado — evita salto ao trocar DOM no collapse. */
        return (
            <li key={route.id} className="grid gap-0">
                <button
                    type="button"
                    aria-label={route.label}
                    title={panelCollapsed && !flyoutArmed ? route.label : undefined}
                    aria-expanded={panelCollapsed ? flyout?.route.id === route.id : expanded}
                    onMouseDown={notePointerButton}
                    onClick={(event) => {
                        if (isSecondaryActivation(event)) {
                            event.preventDefault();
                            event.stopPropagation();
                            return;
                        }
                        if (panelCollapsed) {
                            setFlyoutArmed(true);
                            openFlyoutAt(route, event.currentTarget);
                            return;
                        }
                        toggleGroup(route.id);
                    }}
                    onContextMenu={
                        contextMenu
                            ? (event) => {
                                event.preventDefault();
                                event.stopPropagation();
                            }
                            : undefined
                    }
                    onMouseEnter={(e) => {
                        if (!panelCollapsed || !flyoutArmed) return;
                        openFlyoutAt(route, e.currentTarget);
                    }}
                    onMouseLeave={(event) => {
                        if (!panelCollapsed || !pointerLeftMenu(event.relatedTarget)) return;
                        scheduleFlyoutClose();
                    }}
                    className={clsx(
                        "nav-item",
                        active && !expanded && "font-semibold text-base-content/80",
                        expanded && "nav-item-expanded",
                        active && panelCollapsed && "nav-item-active",
                    )}
                >
                    <Icon
                        className={clsx(
                            "size-4 shrink-0",
                            active && panelCollapsed ? "text-primary" : "text-base-content/38",
                        )}
                        strokeWidth={2}
                    />
                    <span className="nav-item-group-cue" aria-hidden>
                        <ChevronRight width={10} height={10} strokeWidth={2.25}/>
                    </span>
                    <span className="sidebar-copy truncate text-left">{route.label}</span>
                    <ChevronRight
                        className={clsx(
                            "sidebar-copy size-3.5 shrink-0 text-base-content/30 transition-transform duration-200",
                            expanded && "rotate-90",
                        )}
                    />
                </button>
                <div
                    aria-hidden={!expanded}
                    data-open={expanded ? "true" : "false"}
                    className="sidebar-submenu"
                >
                    <div className="sidebar-submenu__viewport">
                        <div className="sidebar-submenu__reveal">
                            <ul className="nav-group-children flex flex-col gap-0.5">
                                {route.children?.map((child) => (
                                    <li key={child.id}>
                                        {renderNavLink(child, contextMenu, true)}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </li>
        );
    };
    const sidebarPanel = (opts: { desktop: boolean }) => (
        <>
            <SidebarToolbar
                panelCollapsed={panelCollapsed}
                desktop={opts.desktop}
                collapsed={collapsed}
                onCollapsedToggle={() => {
                    void handleCollapsedToggle();
                }}
                query={query}
                onQueryChange={setQuery}
            />
            <div
                className={clsx(
                    "sidebar-group-actions",
                    groupActionsHidden && "sidebar-group-actions--collapsed",
                )}
                aria-hidden={groupActionsHidden}
            >
                <div className="sidebar-group-actions__track">
                    <button
                        type="button"
                        title="Expandir todos"
                        aria-label="Expandir todos"
                        disabled={
                            groupActionsHidden
                            || isSearching
                            || expandableGroupIds.length === 0
                            || expandableGroupIds.every((id) => openIds.has(id))
                        }
                        tabIndex={groupActionsHidden ? -1 : undefined}
                        onClick={expandAllGroups}
                        className="sidebar-group-actions__btn"
                    >
                        <CopyPlus className="size-4 shrink-0" strokeWidth={2}/>
                    </button>
                    <button
                        type="button"
                        title="Recolher todos"
                        aria-label="Recolher todos"
                        disabled={groupActionsHidden || isSearching || openIds.size === 0}
                        tabIndex={groupActionsHidden ? -1 : undefined}
                        onClick={collapseAllGroups}
                        className="sidebar-group-actions__btn"
                    >
                        <CopyMinus className="size-4 shrink-0" strokeWidth={2}/>
                    </button>
                </div>
            </div>
            {/* Nav */}
            <div className="sidebar-nav-wrap min-h-0 flex-1">
                <nav className="sidebar-nav space-y-3 pt-1.5" aria-label="Navegacao principal">
                    {filteredSections.map((section) => (
                        <div key={section.id}>
                            <div className="flex flex-col">
                                <div className="nav-section-head">
                                    <p className="nav-section-label sidebar-copy pl-2">{section.label}</p>
                                    <p className="nav-section-abbr" aria-hidden="true">
                                        {section.shortLabel || section.label.slice(0, 2)}
                                    </p>
                                </div>
                                <ul className="space-y-0.5 px-(--sidebar-nav-list-pad-x)">
                                    {section.routes.map((route) => renderRoute(route, opts.desktop))}
                                </ul>
                            </div>
                        </div>
                    ))}
                </nav>
            </div>
        </>
    );
    const sidebarShell = (opts: { desktop: boolean }) => (
        <div className="flex h-full min-w-0">
            <SystemRail/>
            <div
                className={clsx(
                    "sidebar-routes-panel flex min-w-0 shrink-0 flex-col overflow-hidden border-r transition-[width] duration-(--sidebar-transition-duration) ease-[cubic-bezier(0.22,1,0.36,1)]",
                    opts.desktop && collapsed ? "w-(--sidebar-collapsed)" : "w-(--sidebar-width)",
                    opts.desktop && collapsed && "sidebar-routes-panel--collapsed",
                )}
                data-collapsed={opts.desktop && collapsed ? "true" : undefined}
                style={{
                    background: "var(--sidebar-bg)",
                    borderColor: "var(--sidebar-border)",
                }}
            >
                <div className="sidebar-routes-content">{sidebarPanel(opts)}</div>
            </div>
        </div>
    );
    const sidebarTotalWidth = "calc(var(--system-rail-width) + var(--sidebar-width))";
    const sidebarBodyStyle = {
        top: "var(--header-height)",
        height: "calc(100dvh - var(--header-height))",
    } as const;

    return (
        <>
            {/* Mobile overlay + drawer */}
            <AnimatePresence>
                {mobileOpen && (
                    <>
                        <motion.button
                            type="button"
                            aria-label="Fechar menu"
                            initial={{opacity: 0}}
                            animate={{opacity: 1}}
                            exit={{opacity: 0}}
                            transition={{duration: 0.2}}
                            className="fixed inset-0 z-40 bg-base-content/20 backdrop-blur-[3px] lg:hidden"
                            style={{top: "var(--header-height)"}}
                            onClick={onMobileCloseAction}
                        />
                        <motion.aside
                            initial={{x: "-100%"}}
                            animate={{x: 0}}
                            exit={{x: "-100%"}}
                            transition={{duration: 0.28, ease: [0.22, 1, 0.36, 1]}}
                            className="sidebar-mobile-drawer fixed left-0 z-50 flex overflow-hidden border-r lg:hidden"
                            style={{
                                ...sidebarBodyStyle,
                                width: sidebarTotalWidth,
                                background: "var(--sidebar-bg)",
                                borderColor: "var(--sidebar-border)",
                            }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {sidebarShell({desktop: false})}
                        </motion.aside>
                    </>
                )}
            </AnimatePresence>
            {/* Desktop — abaixo do header: coluna sistemas | coluna rotas */}
            <aside
                ref={desktopSidebarRef}
                data-collapsed={collapsed ? "true" : undefined}
                onMouseEnter={() => {
                    if (!panelCollapsed) return;
                    clearFlyoutCloseTimer();
                }}
                onMouseLeave={(event) => {
                    if (!panelCollapsed || !pointerLeftMenu(event.relatedTarget)) return;
                    scheduleFlyoutClose();
                }}
                className="fixed left-0 z-40 hidden overflow-hidden transition-[width] duration-(--sidebar-transition-duration) ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex"
                style={{
                    ...sidebarBodyStyle,
                    width: collapsed ? "calc(var(--system-rail-width) + var(--sidebar-collapsed))" : sidebarTotalWidth,
                }}
            >
                {sidebarShell({desktop: true})}
            </aside>
            {collapsed && flyout && (
                <div ref={flyoutRootRef}>
                    <SidebarFlyout
                        route={flyout.route}
                        anchorTop={flyout.top}
                        highlightRouteId={navHighlightRouteId}
                        linkedRouteId={linkedProfilesRoute?.id ?? null}
                        contextRouteId={navContextMenu?.route.id ?? null}
                        onSelectRoute={(route) => {
                            setHighlightRouteId(route.id);
                            setFlyoutArmed(false);
                        }}
                        onMouseEnterFlyout={clearFlyoutCloseTimer}
                        onMouseLeaveFlyout={(event) => {
                            if (!pointerLeftMenu(event.relatedTarget)) return;
                            scheduleFlyoutClose();
                        }}
                        onClose={closeFlyout}
                        onContextMenu={openNavContextMenu}
                    />
                </div>
            )}
            <NavRouteContextMenu
                state={navContextMenu}
                onClose={() => setNavContextMenu(null)}
                onLinkedProfiles={setLinkedProfilesRoute}
                onAskAssistant={assistantEnabled ? askAssistantAboutMenu : undefined}
            />
            <RouteLinkedProfilesModal
                route={linkedProfilesRoute}
                onClose={() => setLinkedProfilesRoute(null)}
            />
        </>
    );
}
