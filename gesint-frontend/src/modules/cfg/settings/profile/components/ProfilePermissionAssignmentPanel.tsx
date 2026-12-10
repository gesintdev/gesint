"use client";

import clsx from "clsx";

import {
    type SystemScope,
    systemScopeInfos,
    systemScopeLabel,
    systemScopeShortLabel,
} from "@/modules/cfg/settings/lib/access-menu-catalog";
import {ProfilePermissionPanel} from "@/modules/cfg/settings/profile/components/ProfilePermissionPanel";
import type {PermissionSummary} from "@/modules/cfg/settings/profile/dto/profile.dto";
import type {ProfileDraftItem} from "@/modules/cfg/settings/profile/lib/profile-form-draft";
import type {AppRoute, NavSection} from "@/modules/root/enum/ModuleEnum";
import {ListChecks, ListX, Plus, Trash2} from "@/shared/components/icons";
import {NavRouteTree} from "@/shared/components/layout/NavRouteTree";
import {Button} from "@/shared/components/ui/Button";
import {type CheckboxState, InputString} from "@/shared/components/ui/input/index";
import {LineContainer} from "@/shared/components/ui/line-container/LineContainer";
import {
    PanelColumn,
    PanelColumnEmpty,
    PanelColumnList,
} from "@/shared/components/ui/panel-column/PanelColumn";
import {SelectableCard, SelectableCardCount} from "@/shared/components/ui/panel-column/SelectableCard";

/** Divisória entre colunas (empilhadas no mobile, lado a lado a partir de lg). */
const COLUMN_BORDER_CLASS = "border-b border-base-content/8 lg:border-r lg:border-b-0";

function profileCountLabel(count: number): string {
    if (count === 0) return "Nenhum perfil";
    return count === 1 ? "1 perfil" : `${count} perfis`;
}

type ProfilePermissionAssignmentPanelProps = {
    system: SystemScope;
    /** Sistemas contratados pelo cliente e acessiveis ao usuario logado. */
    availableSystems: SystemScope[];
    onSystemChange: (system: SystemScope) => void;
    systemProfileCountByScope: Partial<Record<SystemScope, number>>;
    systemsLocked?: boolean;
    draftsForSystem: ProfileDraftItem[];
    activeDraft: ProfileDraftItem | null;
    onSelectDraft: (clientId: string) => void;
    onAddDraft: () => void;
    onRemoveDraft: (clientId: string) => void;
    allowMultipleDrafts: boolean;
    name: string;
    description: string;
    /** Erro de validação do campo Nome (obrigatório, duplicado). */
    nameError?: string;
    onNameChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
    navSections: NavSection[];
    selectedRoute: AppRoute | null;
    markedRouteIds?: ReadonlySet<string>;
    routeAccessStateById: ReadonlyMap<string, CheckboxState>;
    onRouteAccessToggle: (route: AppRoute) => void;
    /** Menus de acesso derivado (checkbox só leitura na árvore). */
    derivedAccessRouteIds: ReadonlySet<string>;
    onAddAllMenus: () => void;
    onRemoveAllMenus: () => void;
    /** Há ação comum de algum menu ainda não concedida. */
    canAddAllMenus: boolean;
    /** Há alguma permissão concedida neste perfil. */
    canRemoveAllMenus: boolean;
    onRouteSelect: (route: AppRoute) => void;
    permissions: PermissionSummary[];
    selectedPermissionIds: Set<string>;
    onTogglePermission: (permissionId: string, checked: boolean) => void;
    permissionsLoading?: boolean;
    /** Ver `ProfilePermissionPanel`. */
    derivedFrom?: Array<{authority: string; granted: boolean | null}> | null;
    sharedWith?: string[];
    /** Perfil ADMIN do sistema: visualizacao com tudo marcado e desabilitado. */
    readOnly?: boolean;
};

export function ProfilePermissionAssignmentPanel({
    system,
    availableSystems,
    onSystemChange,
    systemProfileCountByScope,
    systemsLocked = false,
    draftsForSystem,
    activeDraft,
    onSelectDraft,
    onAddDraft,
    onRemoveDraft,
    allowMultipleDrafts,
    name,
    description,
    nameError,
    onNameChange,
    onDescriptionChange,
    navSections,
    selectedRoute,
    markedRouteIds,
    routeAccessStateById,
    onRouteAccessToggle,
    derivedAccessRouteIds,
    onAddAllMenus,
    onRemoveAllMenus,
    canAddAllMenus,
    canRemoveAllMenus,
    onRouteSelect,
    permissions,
    selectedPermissionIds,
    onTogglePermission,
    permissionsLoading,
    derivedFrom,
    sharedWith,
    readOnly = false,
}: ProfilePermissionAssignmentPanelProps) {
    return (
        <div className="grid h-full min-h-0 w-full grid-cols-1 overflow-hidden sm:col-span-12 lg:grid-cols-[minmax(16rem,19rem)_minmax(0,1fr)_minmax(18rem,24rem)]">
            <PanelColumn
                muted
                title="Sistemas"
                description="Selecione o sistema para configurar perfis"
                className={COLUMN_BORDER_CLASS}
            >
                <PanelColumnList>
                    {availableSystems.length === 0 ? (
                        <PanelColumnEmpty>Nenhum sistema disponível para o seu acesso.</PanelColumnEmpty>
                    ) : null}
                    {availableSystems.map((scope) => {
                        const infos = systemScopeInfos(scope);
                        const active = scope === system;
                        const profileCount = systemProfileCountByScope[scope] ?? 0;
                        return (
                            <li key={scope}>
                                <SelectableCard
                                    icon={infos.icon}
                                    hint={systemScopeLabel(scope)}
                                    title={infos.name}
                                    meta={
                                        <>
                                            <span className="font-medium tracking-wide uppercase">
                                                {systemScopeShortLabel(scope)}
                                            </span>
                                            <span className="text-base-content/25">·</span>
                                            <span>{profileCountLabel(profileCount)}</span>
                                        </>
                                    }
                                    trailing={<SelectableCardCount count={profileCount} active={active} />}
                                    active={active}
                                    disabled={systemsLocked && !active}
                                    onSelect={() => onSystemChange(scope)}
                                />
                            </li>
                        );
                    })}
                </PanelColumnList>
            </PanelColumn>

            <PanelColumn
                title={<>Menus — {systemScopeLabel(system)}</>}
                description="Identifique o perfil e escolha os menus"
                action={
                    allowMultipleDrafts ? (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            leftIcon={<Plus className="size-3.5" />}
                            onClick={onAddDraft}
                        >
                            Perfil
                        </Button>
                    ) : null
                }
                className={COLUMN_BORDER_CLASS}
            >
                <div className="flex shrink-0 flex-col gap-gesint border-b border-base-content/8 px-gesint pb-gesint">
                    {allowMultipleDrafts && draftsForSystem.length > 0 ? (
                        <ul className="flex flex-wrap gap-gesint">
                            {draftsForSystem.map((draft, index) => {
                                const active = draft.clientId === activeDraft?.clientId;
                                const label = draft.name.trim() || `Perfil ${index + 1}`;
                                return (
                                    <li key={draft.clientId} className="flex items-center gap-0.5">
                                        <button
                                            type="button"
                                            onClick={() => onSelectDraft(draft.clientId)}
                                            className={clsx(
                                                "max-w-[10rem] truncate rounded-(--gesint-control-radius) border px-2.5 py-1 text-xs font-medium transition-colors",
                                                active
                                                    ? "border-primary/40 bg-primary/10 text-primary"
                                                    : "border-base-content/10 bg-base-100 text-base-content/70 hover:border-base-content/20",
                                            )}
                                            title={label}
                                        >
                                            {label}
                                        </button>
                                        {draftsForSystem.length > 1 ? (
                                            <button
                                                type="button"
                                                aria-label={`Remover ${label}`}
                                                onClick={() => onRemoveDraft(draft.clientId)}
                                                className="rounded-md p-1 text-base-content/35 hover:bg-error/10 hover:text-error"
                                            >
                                                <Trash2 className="size-3.5" />
                                            </button>
                                        ) : null}
                                    </li>
                                );
                            })}
                        </ul>
                    ) : null}

                    {activeDraft ? (
                        <div className="grid grid-cols-1 gap-gesint sm:grid-cols-2">
                            <InputString
                                label="Nome do perfil"
                                value={name}
                                onValueChange={onNameChange}
                                error={nameError}
                                required
                                disabled={readOnly}
                                wrapperClassName="min-w-0"
                            />
                            <InputString
                                label="Descrição"
                                value={description}
                                onValueChange={onDescriptionChange}
                                disabled={readOnly}
                                wrapperClassName="min-w-0"
                            />
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-gesint rounded-(--radius-gesint-card) border border-dashed border-base-content/15 p-gesint text-center">
                            <p className="text-sm text-base-content/55">Nenhum perfil neste sistema.</p>
                            {allowMultipleDrafts ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    leftIcon={<Plus className="size-3.5" />}
                                    onClick={onAddDraft}
                                >
                                    Adicionar perfil
                                </Button>
                            ) : null}
                        </div>
                    )}
                </div>

                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                    {activeDraft ? (
                        <>
                            <div className="flex shrink-0 items-center justify-between gap-gesint border-b border-base-content/8 p-gesint">
                                <p className="min-w-0 text-[11px] text-base-content/45">
                                    {readOnly
                                        ? "Perfil administrativo: acesso total ao sistema (somente visualização)"
                                        : "Marque o menu para liberar as ações comuns"}
                                </p>
                                {!readOnly ? (
                                    <LineContainer wrap={false}>
                                        <Button
                                            type="button"
                                            variant="success"
                                            size="xs"
                                            leftIcon={<ListChecks />}
                                            title="Adicionar todos: libera as ações comuns de todos os menus"
                                            aria-label="Adicionar todos os menus"
                                            disabled={!canAddAllMenus}
                                            onClick={onAddAllMenus}
                                        />
                                        <Button
                                            type="button"
                                            variant="danger"
                                            size="xs"
                                            leftIcon={<ListX />}
                                            title="Remover todos: retira todas as permissões deste perfil"
                                            aria-label="Remover todos os menus"
                                            disabled={!canRemoveAllMenus}
                                            onClick={onRemoveAllMenus}
                                        />
                                    </LineContainer>
                                ) : null}
                            </div>
                            <NavRouteTree
                                sections={navSections}
                                selectedRouteId={selectedRoute?.id ?? null}
                                markedRouteIds={markedRouteIds}
                                showAccessCheckbox
                                accessCheckboxesReadOnly={readOnly}
                                routeAccessStateById={routeAccessStateById}
                                onRouteAccessToggle={readOnly ? undefined : onRouteAccessToggle}
                                derivedAccessRouteIds={derivedAccessRouteIds}
                                onRouteSelect={onRouteSelect}
                                embedded
                            />
                        </>
                    ) : (
                        <p className="p-gesint text-xs text-base-content/40">
                            Adicione um perfil para configurar menus e permissões.
                        </p>
                    )}
                </div>
            </PanelColumn>

            <PanelColumn title="Ações" description="Marque as ações liberadas neste menu">
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                    {activeDraft ? (
                        <ProfilePermissionPanel
                            menuLabel={selectedRoute?.label ?? null}
                            permissions={permissions}
                            selectedIds={selectedPermissionIds}
                            onToggle={onTogglePermission}
                            loading={permissionsLoading}
                            readOnly={readOnly}
                            derivedFrom={derivedFrom}
                            sharedWith={sharedWith}
                        />
                    ) : (
                        <p className="p-gesint text-xs text-base-content/40">
                            Selecione ou adicione um perfil para liberar permissões.
                        </p>
                    )}
                </div>
            </PanelColumn>
        </div>
    );
}
