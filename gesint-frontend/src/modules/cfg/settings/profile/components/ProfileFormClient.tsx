"use client";

import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {useSession} from "next-auth/react";
import {type SubmitEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from "react";
import {toast} from "sonner";

import {
    collectPermissionLeafRoutes,
    collectPermissionLeafRoutesFromSections,
    derivedAccessAuthorities,
    findFirstPermissionRoute,
    getPermissionNavSections,
    isDerivedAccessRoute,
    resolveGrantModulesForRouteTree,
} from "@/modules/cfg/settings/lib/access-menu-catalog";
import {ProfilePermissionAssignmentPanel} from "@/modules/cfg/settings/profile/components/ProfilePermissionAssignmentPanel";
import {isSensitivePermissionAuthority} from "@/modules/cfg/settings/profile/components/ProfilePermissionPanel";
import {SensitivePermissionJustificationDialog} from "@/modules/cfg/settings/profile/components/SensitivePermissionJustificationDialog";
import type {ProfileCreateDto, SystemScope} from "@/modules/cfg/settings/profile/dto/profile.dto";
import {useProfileScopeAccess} from "@/modules/cfg/settings/profile/hooks/useProfileScopeAccess";
import {clearProfileFormDraft, createEmptyProfileDraft, type ProfileDraftItem, readProfileFormDraft, writeProfileFormDraft} from "@/modules/cfg/settings/profile/lib/profile-form-draft";
import {filterNavSectionsByPermission} from "@/modules/cfg/settings/profile/lib/profile-scope-access";
import {profileKeys} from "@/modules/cfg/settings/profile/profile.query";
import {permissionCatalogService} from "@/modules/cfg/settings/profile/services/permission-catalog.service";
import {profileService} from "@/modules/cfg/settings/profile/services/profile.service";
import type {AppRoute, NavSection} from "@/modules/root/enum/ModuleEnum";
import {hasPermission} from "@/shared/auth/permissions";
import {CrudFormShell} from "@/shared/components/crud/CrudFormShell";
import {useCrudScreen} from "@/shared/components/crud/CrudScreen";
import {useCrudFormDirty} from "@/shared/components/crud/useCrudFormDirty";
import {useFormDirtyByComparison} from "@/shared/components/crud/useFormDirtyByComparison";
import {FormSection} from "@/shared/components/ui/FormSection";
import {type CheckboxState} from "@/shared/components/ui/input/index";
import { SkeletonStack } from "@/shared/components/ui/SkeletonStack";
import {ExceptionCapture} from "@/shared/exceptions";
import {useBranchScopedQueryKey} from "@/shared/hooks/useBranchScopedQueryKey";
import {SystemAlert} from "@/shared/system-alert";

function findRouteById(sections: NavSection[], routeId?: string | null): AppRoute | null {
    if (!routeId) return null;
    const walk = (routes: AppRoute[]): AppRoute | null => {
        for (const route of routes) {
            if (route.id === routeId) return route;
            if (route.children?.length) {
                const nested = walk(route.children);
                if (nested) return nested;
            }
        }
        return null;
    };
    for (const section of sections) {
        const found = walk(section.routes);
        if (found) return found;
    }
    return null;
}

function collectCatalogPermissionIds(
    groups: Array<{module: string; permissions: Array<{id: string}>}> | undefined,
): string[] {
    if (!groups?.length) return [];
    return groups.flatMap((group) => group.permissions.map((permission) => permission.id));
}

function permissionIdsForModules(
    modules: string[],
    groups: Array<{module: string; permissions: Array<{id: string}>}> | undefined,
): string[] {
    if (!groups?.length || modules.length === 0) return [];
    const moduleSet = new Set(modules);
    return groups
        .filter((group) => moduleSet.has(group.module))
        .flatMap((group) => group.permissions.map((permission) => permission.id));
}

/**
 * Estado do checkbox de um menu. Só as ações comuns decidem se está "cheio": as sensíveis exigem
 * justificativa, são marcadas uma a uma e nunca entram na marcação em massa.
 */
function grantAccessState(all: string[], common: string[], selected: ReadonlySet<string>): CheckboxState {
    if (!all.some((id) => selected.has(id))) return "unchecked";
    const base = common.length > 0 ? common : all;
    return base.every((id) => selected.has(id)) ? "checked" : "indeterminate";
}

function draftHasContent(draft: ProfileDraftItem): boolean {
    return Boolean(draft.name.trim()) || draft.permissionIds.length > 0 || Boolean(draft.description.trim());
}

type ProfileDirtySnapshot = {
    drafts: Array<{
        system: SystemScope;
        name: string;
        description: string;
        permissionIds: string[];
    }>;
};

function toProfileDirtySnapshot(drafts: ProfileDraftItem[]): ProfileDirtySnapshot {
    return {
        drafts: drafts.map(({system, name, description, permissionIds}) => ({
            system,
            name,
            description,
            permissionIds: [...permissionIds].sort(),
        })),
    };
}

/** Sobreviave a remount (Strict Mode) — evita toast duplicado do mesmo rascunho. */
const shownProfileDraftRestoreToasts = new Set<string>();

export function ProfileFormClient() {
    const {editingId, isEditing, goToList, showSavedRecord, startCreate} = useCrudScreen();
    const queryClient = useQueryClient();
    const {data: session} = useSession();
    const tenantSlug = session?.tenantSlug?.trim() || "default";
    const username = session?.user?.username?.trim() || session?.user?.email?.trim() || "anonymous";

    const {scopes: allowedSystems, granted, unrestricted, ready: scopeReady} = useProfileScopeAccess();
    const defaultSystem = allowedSystems[0] ?? "CFG";

    const [activeSystem, setActiveSystem] = useState<SystemScope>("CFG");
    const [drafts, setDrafts] = useState<ProfileDraftItem[]>([]);
    const [activeClientId, setActiveClientId] = useState<string | null>(null);
    /** Erro do campo Nome por rascunho (clientId), exibido no próprio input. */
    const [nameErrors, setNameErrors] = useState<Record<string, string>>({});
    const [hydratedDetailId, setHydratedDetailId] = useState<string | null>(null);
    const [draftBootstrapped, setDraftBootstrapped] = useState(false);
    const [profileBaseline, setProfileBaseline] = useState<ProfileDirtySnapshot | null>(null);
    const [pendingSensitivePermissionId, setPendingSensitivePermissionId] = useState<string | null>(null);

    /** Quem gerencia perfis (role:write) ve a arvore completa; senao só o que pode acessar. */
    const permissionSectionsFor = useCallback(
        (scope: SystemScope) => {
            const sections = getPermissionNavSections(scope);
            const canManageProfiles = unrestricted || hasPermission(granted, "role:write");
            return filterNavSectionsByPermission(sections, granted, canManageProfiles);
        },
        [granted, unrestricted],
    );

    const navSections = useMemo(
        () => permissionSectionsFor(activeSystem),
        [activeSystem, permissionSectionsFor],
    );
    const activeDraft = useMemo(
        () => drafts.find((draft) => draft.clientId === activeClientId) ?? null,
        [activeClientId, drafts],
    );
    const draftsForSystem = useMemo(
        () => drafts.filter((draft) => draft.system === activeSystem),
        [activeSystem, drafts],
    );
    const selectedRoute = useMemo(() => {
        if (!activeDraft?.selectedRouteId) return null;
        return findRouteById(navSections, activeDraft.selectedRouteId);
    }, [activeDraft, navSections]);
    const detailQueryKey = useBranchScopedQueryKey(profileKeys.detail(editingId ?? ""));
    const systemCatalogQueryKey = useBranchScopedQueryKey(["permission-catalog", activeSystem, "all"]);

    const detailQuery = useQuery({
        queryKey: detailQueryKey,
        queryFn: () => profileService.getById(editingId!),
        enabled: isEditing && Boolean(editingId),
    });
    // Um catálogo por sistema alimenta a árvore e o painel de ações (sem requisição por menu).
    const systemCatalogQuery = useQuery({
        queryKey: systemCatalogQueryKey,
        queryFn: () => permissionCatalogService.getBySystem(activeSystem),
    });
    const catalogGroups = systemCatalogQuery.data;

    const isSystemAdminProfile = isEditing && detailQuery.data?.roleType === "ADMIN";

    const allCatalogPermissionIds = useMemo(() => collectCatalogPermissionIds(catalogGroups), [catalogGroups]);

    const catalogPermissionById = useMemo(() => {
        const map = new Map<string, {id: string; authority: string}>();
        for (const group of catalogGroups ?? []) {
            for (const permission of group.permissions) {
                map.set(permission.id, permission);
            }
        }
        return map;
    }, [catalogGroups]);
    const catalogAuthorities = useMemo(
        () => new Set([...catalogPermissionById.values()].map((permission) => permission.authority)),
        [catalogPermissionById],
    );
    const sensitivePermissionIds = useMemo(
        () =>
            new Set(
                [...catalogPermissionById.values()]
                    .filter((permission) => isSensitivePermissionAuthority(permission.authority))
                    .map((permission) => permission.id),
            ),
        [catalogPermissionById],
    );

    /** Permissões que marcar o menu concede: todas e só as comuns (as sensíveis vão uma a uma). */
    const grantIdsFor = useCallback(
        (route: AppRoute) => {
            const all = permissionIdsForModules(resolveGrantModulesForRouteTree(route), catalogGroups);
            return {all, common: all.filter((id) => !sensitivePermissionIds.has(id))};
        },
        [catalogGroups, sensitivePermissionIds],
    );

    const selectedPermissionIds = useMemo(() => {
        // ADMIN: acesso total dinamico — UI mostra o catalogo inteiro marcado.
        if (isSystemAdminProfile) {
            return new Set(allCatalogPermissionIds);
        }
        return new Set(activeDraft?.permissionIds ?? []);
    }, [activeDraft?.permissionIds, allCatalogPermissionIds, isSystemAdminProfile]);

    const grantedAuthorities = useMemo(() => {
        const set = new Set<string>();
        for (const id of selectedPermissionIds) {
            const authority = catalogPermissionById.get(id)?.authority;
            if (authority) set.add(authority);
        }
        return set;
    }, [catalogPermissionById, selectedPermissionIds]);

    const derivedAccessRouteIds = useMemo(
        () =>
            new Set(
                collectPermissionLeafRoutesFromSections(navSections)
                    .filter(isDerivedAccessRoute)
                    .map((route) => route.id),
            ),
        [navSections],
    );

    const routeAccessStateById = useMemo(() => {
        const map = new Map<string, CheckboxState>();
        const walk = (routes: AppRoute[]) => {
            for (const route of routes) {
                if (isDerivedAccessRoute(route)) {
                    // Liberado se o perfil tem qualquer uma das permissões que abrem o menu.
                    const unlocked = derivedAccessAuthorities(route).some((authority) =>
                        grantedAuthorities.has(authority),
                    );
                    map.set(route.id, unlocked ? "checked" : "unchecked");
                } else {
                    const {all, common} = grantIdsFor(route);
                    map.set(route.id, grantAccessState(all, common, selectedPermissionIds));
                }
                if (route.children?.length) {
                    walk(route.children);
                }
            }
        };
        for (const section of navSections) {
            walk(section.routes);
        }
        return map;
    }, [grantIdsFor, grantedAuthorities, navSections, selectedPermissionIds]);

    /** Permissões dos menus visíveis (o que "Adicionar todos" e "Remover todos" alcançam). */
    const visibleGrantIds = useMemo(() => {
        const modules = [
            ...new Set(navSections.flatMap((section) => section.routes.flatMap(resolveGrantModulesForRouteTree))),
        ];
        const all = permissionIdsForModules(modules, catalogGroups);
        return {all, common: all.filter((id) => !sensitivePermissionIds.has(id))};
    }, [catalogGroups, navSections, sensitivePermissionIds]);
    const canAddAllMenus = visibleGrantIds.common.some((id) => !selectedPermissionIds.has(id));
    const canRemoveAllMenus = visibleGrantIds.all.some((id) => selectedPermissionIds.has(id));

    const selectedRouteIsDerived = selectedRoute ? isDerivedAccessRoute(selectedRoute) : false;

    const modulePermissions = useMemo(() => {
        if (!selectedRoute || selectedRouteIsDerived) return [];
        const modules = new Set(resolveGrantModulesForRouteTree(selectedRoute));
        return (catalogGroups ?? [])
            .filter((group) => modules.has(group.module))
            .flatMap((group) => group.permissions);
    }, [catalogGroups, selectedRoute, selectedRouteIsDerived]);

    const derivedFrom = useMemo(() => {
        if (!selectedRoute || !selectedRouteIsDerived) return null;
        return derivedAccessAuthorities(selectedRoute).map((authority) => ({
            authority,
            granted: catalogAuthorities.has(authority) ? grantedAuthorities.has(authority) : null,
        }));
    }, [catalogAuthorities, grantedAuthorities, selectedRoute, selectedRouteIsDerived]);

    /** Menus que usam os mesmos módulos do selecionado: marcar um libera os outros. */
    const sharedWith = useMemo(() => {
        if (!selectedRoute || selectedRouteIsDerived) return [];
        const modules = new Set(resolveGrantModulesForRouteTree(selectedRoute));
        return collectPermissionLeafRoutesFromSections(navSections)
            .filter(
                (route) =>
                    route.id !== selectedRoute.id &&
                    resolveGrantModulesForRouteTree(route).some((module) => modules.has(module)),
            )
            .map((route) => route.label);
    }, [navSections, selectedRoute, selectedRouteIsDerived]);
    const systemProfileCountByScope = useMemo(() => {
        const map: Partial<Record<SystemScope, number>> = {};
        for (const draft of drafts) {
            map[draft.system] = (map[draft.system] ?? 0) + 1;
        }
        return map;
    }, [drafts]);

    const draftMode = isEditing ? "edit" : "create";

    const profileDirtySnapshot = useMemo(
        () => (draftBootstrapped ? toProfileDirtySnapshot(drafts) : null),
        [draftBootstrapped, drafts],
    );
    useCrudFormDirty(useFormDirtyByComparison(profileDirtySnapshot, profileBaseline));

    useEffect(() => {
        if (!scopeReady || allowedSystems.length === 0) return;
        if (!allowedSystems.includes(activeSystem)) {
            setActiveSystem(defaultSystem);
        }
    }, [activeSystem, allowedSystems, defaultSystem, scopeReady]);

    useEffect(() => {
        setDraftBootstrapped(false);
        setProfileBaseline(null);
        setHydratedDetailId(null);
        setNameErrors({});

        if (isEditing) return;

        if (!scopeReady) return;

        const stored = readProfileFormDraft(tenantSlug, username, "create");
        // Rascunhos de sistemas nao contratados / sem acesso do usuario sao descartados.
        const storedDrafts = stored?.drafts.filter((draft) => allowedSystems.includes(draft.system)) ?? [];
        let nextDrafts: ProfileDraftItem[];
        if (storedDrafts.length > 0) {
            nextDrafts = storedDrafts;
            setDrafts(nextDrafts);
            setActiveSystem(
                allowedSystems.includes(stored!.activeSystem) ? stored!.activeSystem : defaultSystem,
            );
            setActiveClientId(
                stored?.activeClientId &&
                    storedDrafts.some((draft) => draft.clientId === stored.activeClientId)
                    ? stored.activeClientId
                    : storedDrafts[0]?.clientId ?? null,
            );
            const toastKey = `create:${tenantSlug}:${username}`;
            if (!shownProfileDraftRestoreToasts.has(toastKey)) {
                shownProfileDraftRestoreToasts.add(toastKey);
                toast.message("Rascunho de perfis restaurado");
            }
        } else {
            const first = createEmptyProfileDraft(
                defaultSystem,
                findFirstPermissionRoute(permissionSectionsFor(defaultSystem))?.id ?? null,
            );
            nextDrafts = [first];
            setDrafts(nextDrafts);
            setActiveSystem(defaultSystem);
            setActiveClientId(first.clientId);
        }
        setProfileBaseline(toProfileDirtySnapshot(nextDrafts));
        setDraftBootstrapped(true);
    }, [
        allowedSystems,
        defaultSystem,
        editingId,
        isEditing,
        permissionSectionsFor,
        scopeReady,
        tenantSlug,
        username,
    ]);

    useEffect(() => {
        if (!isEditing || !detailQuery.data || hydratedDetailId === detailQuery.data.id) return;

        const stored = readProfileFormDraft(tenantSlug, username, "edit", detailQuery.data.id);
        let nextDrafts: ProfileDraftItem[];
        if (stored && stored.drafts.length === 1 && stored.drafts[0]?.system === detailQuery.data.system) {
            nextDrafts = stored.drafts;
            setDrafts(nextDrafts);
            setActiveSystem(stored.activeSystem);
            setActiveClientId(stored.drafts[0].clientId);
            const toastKey = `edit:${tenantSlug}:${username}:${detailQuery.data.id}`;
            if (!shownProfileDraftRestoreToasts.has(toastKey)) {
                shownProfileDraftRestoreToasts.add(toastKey);
                toast.message("Rascunho restaurado");
            }
        } else {
            const system = detailQuery.data.system;
            const draft: ProfileDraftItem = {
                ...createEmptyProfileDraft(
                    system,
                    findFirstPermissionRoute(permissionSectionsFor(system))?.id ?? null,
                ),
                name: detailQuery.data.name,
                description: detailQuery.data.description ?? "",
                permissionIds: detailQuery.data.permissions?.map((permission) => permission.id) ?? [],
            };
            nextDrafts = [draft];
            setDrafts(nextDrafts);
            setActiveSystem(system);
            setActiveClientId(draft.clientId);
        }
        setProfileBaseline(toProfileDirtySnapshot(nextDrafts));
        setHydratedDetailId(detailQuery.data.id);
        setDraftBootstrapped(true);
        setNameErrors({});
    }, [detailQuery.data, hydratedDetailId, isEditing, permissionSectionsFor, tenantSlug, username]);

    useEffect(() => {
        if (!draftBootstrapped) return;
        if (isEditing && !editingId) return;

        const timer = window.setTimeout(() => {
            writeProfileFormDraft(
                tenantSlug,
                username,
                draftMode,
                {
                    activeSystem,
                    activeClientId,
                    drafts,
                },
                editingId,
            );
        }, 400);
        return () => window.clearTimeout(timer);
    }, [
        activeClientId,
        activeSystem,
        draftBootstrapped,
        draftMode,
        drafts,
        editingId,
        isEditing,
        tenantSlug,
        username,
    ]);

    /** Rascunhos já gravados na tentativa atual (criação em lote para no primeiro erro). */
    const createdClientIdsRef = useRef<string[]>([]);

    const saveMutation = useMutation({
        mutationFn: async (items: Array<{clientId: string; dto: ProfileCreateDto}>) => {
            if (isEditing && editingId) {
                return profileService.update(editingId, items[0]!.dto);
            }
            createdClientIdsRef.current = [];
            const created = [];
            for (const item of items) {
                created.push(await profileService.create(item.dto));
                createdClientIdsRef.current.push(item.clientId);
            }
            return created;
        },
        onSuccess: async (result) => {
            clearProfileFormDraft(tenantSlug, username, draftMode, editingId);
            shownProfileDraftRestoreToasts.delete(
                isEditing
                    ? `edit:${tenantSlug}:${username}:${editingId}`
                    : `create:${tenantSlug}:${username}`,
            );
            await queryClient.invalidateQueries({queryKey: profileKeys.all});
            toast.success(
                isEditing
                    ? "Perfil atualizado"
                    : drafts.filter((draft) => draft.name.trim()).length > 1
                      ? "Perfis cadastrados"
                      : "Perfil cadastrado",
            );
            const saved = Array.isArray(result) ? result[0] : result;
            if (saved) void showSavedRecord(saved.id, saved);
        },
        onError: (err: unknown) => {
            const saved = createdClientIdsRef.current;
            createdClientIdsRef.current = [];
            const ex = ExceptionCapture.handle(err, {
                fallbackMessage: "Não foi possível salvar o perfil.",
                toast: saved.length === 0,
            });
            if (saved.length > 0) {
                // Os que já foram gravados saem do rascunho: salvar de novo não pode duplicá-los.
                const savedSet = new Set(saved);
                const remaining = drafts.filter((draft) => !savedSet.has(draft.clientId));
                setDrafts(remaining);
                if (activeClientId && savedSet.has(activeClientId)) {
                    setActiveClientId(remaining.find((draft) => draft.system === activeSystem)?.clientId ?? null);
                }
                void queryClient.invalidateQueries({queryKey: profileKeys.all});
                void SystemAlert.warning.alert({
                    title: "Alguns perfis não foram salvos",
                    message:
                        `${saved.length === 1 ? "1 perfil foi salvo" : `${saved.length} perfis foram salvos`} e saiu ` +
                        `do cadastro. Os demais continuam aqui para corrigir: ${ex.displayMessage}`,
                });
            }
        },
    });

    const updateActiveDraft = useCallback(
        (patch: Partial<ProfileDraftItem>) => {
            if (!activeClientId) return;
            setDrafts((prev) =>
                prev.map((draft) => (draft.clientId === activeClientId ? {...draft, ...patch} : draft)),
            );
        },
        [activeClientId],
    );

    // Estado lido nos callbacks estáveis da árvore (memo) sem recriá-los a cada marcação.
    const routeAccessCtxRef = useRef({activeClientId, routeAccessStateById, grantIdsFor});
    useLayoutEffect(() => {
        routeAccessCtxRef.current = {activeClientId, routeAccessStateById, grantIdsFor};
    }, [activeClientId, grantIdsFor, routeAccessStateById]);

    const selectRoute = useCallback((clientId: string, routeId: string) => {
        setDrafts((prev) =>
            prev.map((draft) => (draft.clientId === clientId ? {...draft, selectedRouteId: routeId} : draft)),
        );
    }, []);

    /** Clicar no nome do menu só mostra as ações dele (clicar de novo não esvazia o painel). */
    const handleRouteSelect = useCallback(
        (route: AppRoute) => {
            const clientId = routeAccessCtxRef.current.activeClientId;
            if (clientId) selectRoute(clientId, route.id);
        },
        [selectRoute],
    );

    const handleSystemChange = (nextSystem: SystemScope) => {
        if (isEditing) return;
        if (nextSystem === activeSystem) return;
        if (!allowedSystems.includes(nextSystem)) return;
        setActiveSystem(nextSystem);
        const existing = drafts.filter((draft) => draft.system === nextSystem);
        if (existing.length > 0) {
            setActiveClientId(existing[0]!.clientId);
            return;
        }
        const created = createEmptyProfileDraft(
            nextSystem,
            findFirstPermissionRoute(permissionSectionsFor(nextSystem))?.id ?? null,
        );
        setDrafts((prev) => [...prev, created]);
        setActiveClientId(created.clientId);
    };

    const handleAddDraft = () => {
        if (isEditing) return;
        const created = createEmptyProfileDraft(
            activeSystem,
            findFirstPermissionRoute(permissionSectionsFor(activeSystem))?.id ?? null,
        );
        setDrafts((prev) => [...prev, created]);
        setActiveClientId(created.clientId);
    };

    const handleRemoveDraft = (clientId: string) => {
        if (isEditing) return;
        const target = drafts.find((draft) => draft.clientId === clientId);
        if (!target) return;
        const next = drafts.filter((draft) => draft.clientId !== clientId);
        const remainingInSystem = next.filter((draft) => draft.system === target.system);
        if (remainingInSystem.length === 0) {
            const replacement = createEmptyProfileDraft(
                target.system,
                findFirstPermissionRoute(permissionSectionsFor(target.system))?.id ?? null,
            );
            setDrafts([...next, replacement]);
            setActiveClientId(replacement.clientId);
            return;
        }
        setDrafts(next);
        if (activeClientId === clientId) {
            setActiveClientId(remainingInSystem[0]!.clientId);
        }
    };

    const applyPermissionToggle = (permissionId: string, checked: boolean, justification?: string) => {
        if (!activeDraft) return;
        const current = new Set(activeDraft.permissionIds);
        const justifications = {...(activeDraft.sensitiveJustifications ?? {})};
        if (checked) {
            current.add(permissionId);
            if (justification?.trim()) {
                justifications[permissionId] = justification.trim();
            }
        } else {
            current.delete(permissionId);
            delete justifications[permissionId];
        }
        updateActiveDraft({
            permissionIds: Array.from(current),
            sensitiveJustifications: justifications,
        });
    };

    const togglePermission = (permissionId: string, checked: boolean) => {
        if (!activeDraft) return;
        const permission = modulePermissions.find((item) => item.id === permissionId);
        if (checked && permission && isSensitivePermissionAuthority(permission.authority)) {
            setPendingSensitivePermissionId(permissionId);
            return;
        }
        applyPermissionToggle(permissionId, checked);
    };

    const handleSensitiveJustificationConfirm = (justification: string) => {
        if (!pendingSensitivePermissionId) return;
        applyPermissionToggle(pendingSensitivePermissionId, true, justification);
        setPendingSensitivePermissionId(null);
    };

    /** Retira as permissões \`ids\` do rascunho ativo, com as justificativas delas. */
    const revokeFromActiveDraft = useCallback((ids: readonly string[]) => {
        const clientId = routeAccessCtxRef.current.activeClientId;
        if (!clientId) return;
        const revoke = new Set(ids);
        setDrafts((prev) =>
            prev.map((draft) => {
                if (draft.clientId !== clientId) return draft;
                const justifications = {...(draft.sensitiveJustifications ?? {})};
                for (const id of revoke) delete justifications[id];
                return {
                    ...draft,
                    permissionIds: draft.permissionIds.filter((id) => !revoke.has(id)),
                    sensitiveJustifications: justifications,
                };
            }),
        );
    }, []);

    /** Concede as permissões \`ids\` (só comuns: as sensíveis exigem justificativa uma a uma). */
    const grantToActiveDraft = useCallback((ids: readonly string[]) => {
        const clientId = routeAccessCtxRef.current.activeClientId;
        if (!clientId) return;
        setDrafts((prev) =>
            prev.map((draft) =>
                draft.clientId === clientId
                    ? {...draft, permissionIds: [...new Set([...draft.permissionIds, ...ids])]}
                    : draft,
            ),
        );
    }, []);

    /**
     * Checkbox do menu: vazio ou parcial → libera as ações comuns; cheio → retira tudo (inclusive as
     * sensíveis). Menu de acesso derivado não tem o que conceder: só mostra a explicação.
     */
    const handleRouteAccessToggle = useCallback(
        (route: AppRoute) => {
            const ctx = routeAccessCtxRef.current;
            if (!ctx.activeClientId) return;
            const leaf = collectPermissionLeafRoutes([route])[0];
            selectRoute(ctx.activeClientId, leaf?.id ?? route.id);
            if (isDerivedAccessRoute(route)) return;
            const {all, common} = ctx.grantIdsFor(route);
            if (all.length === 0) return;
            if ((ctx.routeAccessStateById.get(route.id) ?? "unchecked") === "checked") {
                revokeFromActiveDraft(all);
                return;
            }
            if (common.length === 0) {
                toast.message("Este menu só tem ações sensíveis: marque-as uma a uma, com justificativa.");
                return;
            }
            grantToActiveDraft(common);
        },
        [grantToActiveDraft, revokeFromActiveDraft, selectRoute],
    );

    const handleAddAllMenus = () => grantToActiveDraft(visibleGrantIds.common);
    const handleRemoveAllMenus = () => revokeFromActiveDraft(visibleGrantIds.all);

    const handleCancel = () => {
        clearProfileFormDraft(tenantSlug, username, draftMode, editingId);
        goToList();
    };

    const resetToEmptyCreate = () => {
        const first = createEmptyProfileDraft(
            defaultSystem,
            findFirstPermissionRoute(permissionSectionsFor(defaultSystem))?.id ?? null,
        );
        const nextDrafts = [first];
        setDrafts(nextDrafts);
        setActiveSystem(defaultSystem);
        setActiveClientId(first.clientId);
        setProfileBaseline(toProfileDirtySnapshot(nextDrafts));
        setNameErrors({});
        setHydratedDetailId(null);
        setDraftBootstrapped(true);
        shownProfileDraftRestoreToasts.delete(`create:${tenantSlug}:${username}`);
    };

    const handleNewCadastro = () => {
        clearProfileFormDraft(tenantSlug, username, draftMode, editingId);
        clearProfileFormDraft(tenantSlug, username, "create");
        if (isEditing) {
            startCreate();
            return;
        }
        resetToEmptyCreate();
    };

    /** Marca o campo Nome dos rascunhos e leva a tela para o primeiro deles. */
    const showNameErrors = (targets: ProfileDraftItem[], message: string) => {
        const first = targets[0];
        if (!first) return;
        setNameErrors(Object.fromEntries(targets.map((draft) => [draft.clientId, message])));
        setActiveSystem(first.system);
        setActiveClientId(first.clientId);
    };

    const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        setNameErrors({});

        const candidates = isEditing ? drafts : drafts.filter(draftHasContent);

        // Perfil com menus marcados mas sem nome era descartado em silêncio: agora o campo aponta.
        const unnamed = candidates.filter((draft) => !draft.name.trim());
        if (unnamed.length > 0) {
            showNameErrors(unnamed, "Informe o nome do perfil.");
            return;
        }

        const toSave = candidates.map((draft) => {
            const justifications: Record<string, string> = {};
            for (const [permissionId, reason] of Object.entries(draft.sensitiveJustifications ?? {})) {
                if (draft.permissionIds.includes(permissionId) && reason.trim()) {
                    justifications[permissionId] = reason.trim();
                }
            }
            const dto: ProfileCreateDto = {
                name: draft.name.trim(),
                description: draft.description.trim() || undefined,
                system: draft.system,
                permissionIds: draft.permissionIds,
                ...(Object.keys(justifications).length > 0 ? {sensitivePermissionJustifications: justifications} : {}),
            };
            return {clientId: draft.clientId, dto};
        });

        if (toSave.length === 0) {
            if (activeDraft) showNameErrors([activeDraft], "Informe o nome do perfil.");
            return;
        }

        const seen = new Set<string>();
        for (const {clientId, dto} of toSave) {
            const key = `${dto.system}::${dto.name.toLowerCase()}`;
            if (seen.has(key)) {
                const duplicate = drafts.find((draft) => draft.clientId === clientId);
                if (duplicate) showNameErrors([duplicate], "Já existe outro perfil com este nome neste sistema.");
                return;
            }
            seen.add(key);
        }

        saveMutation.mutate(toSave);
    };

    if (isEditing && detailQuery.isLoading) {
        return (
            <SkeletonStack count={4} padded />
        );
    }

    return (
        <>
        <CrudFormShell
            onSubmit={handleSubmit}
            bodyClassName="!flex !min-h-0 !flex-1 !flex-col !overflow-hidden !p-0"
            submitting={saveMutation.isPending}
            crudActions={
                isSystemAdminProfile
                    ? {
                        cancel: {label: "Voltar", onClick: handleCancel},
                        new: false,
                        save: false,
                    }
                    : {
                        cancel: {onClick: handleCancel},
                        new: {onClick: handleNewCadastro},
                        save: {
                            label: isEditing
                                ? "Salvar perfil"
                                : drafts.filter((draft) => draft.name.trim()).length > 1
                                    ? "Salvar perfis"
                                    : "Salvar perfil",
                        },
                    }
            }
        >
            <FormSection
                id="permissoes"
                title="Perfis por sistema"
                className="flex min-h-0 flex-1 flex-col overflow-hidden !rounded-none !border-0 !shadow-none"
                bodyClassName="!flex !min-h-0 !flex-1 !flex-col !overflow-hidden !p-0 !gap-0"
            >
                <ProfilePermissionAssignmentPanel
                    system={activeSystem}
                    availableSystems={allowedSystems}
                    onSystemChange={handleSystemChange}
                    systemProfileCountByScope={systemProfileCountByScope}
                    systemsLocked={isEditing}
                    draftsForSystem={draftsForSystem}
                    activeDraft={activeDraft}
                    onSelectDraft={setActiveClientId}
                    onAddDraft={handleAddDraft}
                    onRemoveDraft={handleRemoveDraft}
                    allowMultipleDrafts={!isEditing}
                    name={activeDraft?.name ?? ""}
                    description={activeDraft?.description ?? ""}
                    nameError={activeDraft ? nameErrors[activeDraft.clientId] : undefined}
                    onNameChange={(value) => {
                        updateActiveDraft({name: value});
                        if (activeDraft && nameErrors[activeDraft.clientId]) {
                            setNameErrors(({[activeDraft.clientId]: _cleared, ...rest}) => rest);
                        }
                    }}
                    onDescriptionChange={(value) => updateActiveDraft({description: value})}
                    navSections={navSections}
                    selectedRoute={selectedRoute}
                    markedRouteIds={undefined}
                    routeAccessStateById={routeAccessStateById}
                    onRouteAccessToggle={handleRouteAccessToggle}
                    derivedAccessRouteIds={derivedAccessRouteIds}
                    onAddAllMenus={handleAddAllMenus}
                    onRemoveAllMenus={handleRemoveAllMenus}
                    canAddAllMenus={canAddAllMenus}
                    canRemoveAllMenus={canRemoveAllMenus}
                    onRouteSelect={handleRouteSelect}
                    permissions={modulePermissions}
                    selectedPermissionIds={selectedPermissionIds}
                    onTogglePermission={togglePermission}
                    permissionsLoading={systemCatalogQuery.isLoading}
                    derivedFrom={derivedFrom}
                    sharedWith={sharedWith}
                    readOnly={isSystemAdminProfile}
                />
            </FormSection>
        </CrudFormShell>
            <SensitivePermissionJustificationDialog
                open={pendingSensitivePermissionId != null}
                onClose={() => setPendingSensitivePermissionId(null)}
                onConfirm={handleSensitiveJustificationConfirm}
            />
        </>
    );
}
