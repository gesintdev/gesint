"use client";

import clsx from "clsx";
import {useEffect, useMemo, useState} from "react";

import type {ActingProfile} from "@/modules/cfg/settings/actingprofile/dto/acting-profile.dto";
import {ActingProfileRolePicker} from "@/modules/cfg/settings/appuser/components/ActingProfileRolePicker";
import {ProfileRolePicker} from "@/modules/cfg/settings/appuser/components/ProfileRolePicker";
import type {RoleIdsByBranch} from "@/modules/cfg/settings/appuser/dto/appuser.dto";
import {
    ASSIGNABLE_SYSTEM_SCOPES,
    type SystemScope,
    systemScopeInfos,
    systemScopeLabel,
    systemScopeShortLabel,
} from "@/modules/cfg/settings/lib/access-menu-catalog";
import type {Profile} from "@/modules/cfg/settings/profile/dto/profile.dto";
import {useProfileScopeAccess} from "@/modules/cfg/settings/profile/hooks/useProfileScopeAccess";
import {Building2} from "@/shared/components/icons";
import {PanelColumn, PanelColumnBody, PanelColumnList} from "@/shared/components/ui/panel-column/PanelColumn";
import {SelectableCard, SelectableCardCount} from "@/shared/components/ui/panel-column/SelectableCard";
import {useActiveBranch} from "@/shared/context/ActiveBranchContext";

/** Mesma chave do backend: cliente sem filial grava o vínculo sem company. */
const UNSCOPED_BRANCH_ID = "00000000-0000-0000-0000-000000000000";

/** Divisória entre colunas (empilhadas no mobile, lado a lado a partir de lg). */
const COLUMN_BORDER_CLASS = "border-b border-base-content/8 lg:border-r lg:border-b-0";

function profileCountLabel(count: number): string {
    if (count === 0) return "Nenhum perfil";
    return count === 1 ? "1 perfil" : `${count} perfis`;
}

type AppUserProfileAssignmentPanelProps = {
    profilesBySystem: Partial<Record<SystemScope, Profile[]>>;
    actingProfilesBySystem: Partial<Record<SystemScope, ActingProfile[]>>;
    selectedIdsByBranch: RoleIdsByBranch;
    selectedActingIdsByBranch: RoleIdsByBranch;
    loadingBySystem: Partial<Record<SystemScope, boolean>>;
    actingLoadingBySystem: Partial<Record<SystemScope, boolean>>;
    onChange: (branchId: string, scope: SystemScope, ids: string[]) => void;
    onActingChange: (branchId: string, scope: SystemScope, ids: string[]) => void;
};

export function AppUserProfileAssignmentPanel({
    profilesBySystem,
    actingProfilesBySystem,
    selectedIdsByBranch,
    selectedActingIdsByBranch,
    loadingBySystem,
    actingLoadingBySystem,
    onChange,
    onActingChange,
}: AppUserProfileAssignmentPanelProps) {
    const {branches, activeBranchId} = useActiveBranch();
    const {scopes: availableSystems} = useProfileScopeAccess();
    const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
    const [selectedSystem, setSelectedSystem] = useState<SystemScope>(ASSIGNABLE_SYSTEM_SCOPES[0] ?? "DP");

    useEffect(() => {
        if (branches.length === 0) {
            setSelectedBranchId(null);
            return;
        }
        if (selectedBranchId && branches.some((branch) => branch.id === selectedBranchId)) {
            return;
        }
        const fallback =
            branches.find((branch) => branch.id === activeBranchId) ??
            branches.find((branch) => branch.headquarters) ??
            branches[0];
        setSelectedBranchId(fallback.id);
    }, [branches, activeBranchId, selectedBranchId]);

    useEffect(() => {
        if (availableSystems.length === 0) return;
        if (availableSystems.includes(selectedSystem)) return;
        setSelectedSystem(availableSystems[0]!);
    }, [availableSystems, selectedSystem]);

    const unscoped = branches.length === 0;
    const effectiveBranchId = selectedBranchId ?? (unscoped ? UNSCOPED_BRANCH_ID : null);

    // Perfil de atuacao de uma filial so aparece nela; os gerais (sem filial) aparecem em todas.
    const actingProfilesForBranch = useMemo(() => {
        if (!effectiveBranchId) return [];
        return (actingProfilesBySystem[selectedSystem] ?? []).filter(
            (profile) => !profile.companyId || profile.companyId === effectiveBranchId,
        );
    }, [actingProfilesBySystem, effectiveBranchId, selectedSystem]);

    const selectedIdsBySystem = useMemo(
        () => (effectiveBranchId ? (selectedIdsByBranch[effectiveBranchId] ?? {}) : {}),
        [effectiveBranchId, selectedIdsByBranch],
    );
    const selectedActingIdsBySystem = useMemo(
        () => (effectiveBranchId ? (selectedActingIdsByBranch[effectiveBranchId] ?? {}) : {}),
        [effectiveBranchId, selectedActingIdsByBranch],
    );

    const selectedCountBySystem = useMemo(() => {
        const counts = {} as Record<SystemScope, number>;
        for (const scope of availableSystems) {
            counts[scope] =
                (selectedIdsBySystem[scope]?.length ?? 0) + (selectedActingIdsBySystem[scope]?.length ?? 0);
        }
        return counts;
    }, [availableSystems, selectedActingIdsBySystem, selectedIdsBySystem]);

    const selectedCountByBranch = useMemo(() => {
        const counts: Record<string, number> = {};
        for (const branch of branches) {
            const bySystem = selectedIdsByBranch[branch.id] ?? {};
            const actingBySystem = selectedActingIdsByBranch[branch.id] ?? {};
            counts[branch.id] = availableSystems.reduce(
                (total, scope) =>
                    total + (bySystem[scope]?.length ?? 0) + (actingBySystem[scope]?.length ?? 0),
                0,
            );
        }
        return counts;
    }, [availableSystems, branches, selectedActingIdsByBranch, selectedIdsByBranch]);

    const showBranchColumn = branches.length > 1;
    const selectedBranch = branches.find((branch) => branch.id === selectedBranchId) ?? null;
    const pickerKey = `${effectiveBranchId ?? "none"}:${selectedSystem}`;

    return (
        <div
            className={clsx(
                "grid min-h-0 w-full flex-1 grid-cols-1 overflow-hidden sm:col-span-12",
                showBranchColumn
                    ? "lg:grid-cols-[minmax(15rem,18rem)_minmax(12rem,14rem)_minmax(0,1fr)_minmax(0,1fr)]"
                    : "lg:grid-cols-[minmax(15rem,18rem)_minmax(0,1fr)_minmax(0,1fr)]",
            )}
        >
            {showBranchColumn ? (
                <PanelColumn
                    muted
                    title="Filiais"
                    description="Selecione uma filial para vincular perfis"
                    className={COLUMN_BORDER_CLASS}
                >
                    <PanelColumnList>
                        {branches.map((branch) => {
                            const active = branch.id === selectedBranchId;
                            const selectedCount = selectedCountByBranch[branch.id] ?? 0;
                            return (
                                <li key={branch.id}>
                                    <SelectableCard
                                        icon={Building2}
                                        hint={branch.name}
                                        title={branch.name}
                                        meta={
                                            <>
                                                {branch.headquarters ? (
                                                    <>
                                                        <span className="font-medium tracking-wide uppercase">Matriz</span>
                                                        <span className="text-base-content/25">·</span>
                                                    </>
                                                ) : null}
                                                <span>{profileCountLabel(selectedCount)}</span>
                                            </>
                                        }
                                        trailing={<SelectableCardCount count={selectedCount} active={active} />}
                                        active={active}
                                        onSelect={() => setSelectedBranchId(branch.id)}
                                    />
                                </li>
                            );
                        })}
                    </PanelColumnList>
                </PanelColumn>
            ) : null}
            <PanelColumn muted title="Sistemas" description="Vincular perfis" className={COLUMN_BORDER_CLASS}>
                <PanelColumnList>
                    {availableSystems.map((scope) => {
                        const active = scope === selectedSystem;
                        const selectedCount = selectedCountBySystem[scope] ?? 0;
                        return (
                            <li key={scope}>
                                <SelectableCard
                                    icon={systemScopeInfos(scope).icon}
                                    hint={systemScopeLabel(scope)}
                                    title={systemScopeShortLabel(scope)}
                                    meta={profileCountLabel(selectedCount)}
                                    trailing={<SelectableCardCount count={selectedCount} active={active} />}
                                    active={active}
                                    onSelect={() => setSelectedSystem(scope)}
                                />
                            </li>
                        );
                    })}
                </PanelColumnList>
            </PanelColumn>

            <PanelColumn
                title={
                    <>
                        Menus e Ações — {systemScopeLabel(selectedSystem)}
                        {showBranchColumn && selectedBranch ? ` · ${selectedBranch.name}` : ""}
                    </>
                }
                description={
                    unscoped
                        ? "Sem filial cadastrada, o perfil vale para o cliente inteiro"
                        : selectedBranch
                          ? "Marque os perfis de menus e ações neste sistema, nesta filial"
                          : "Cadastre uma filial para vincular perfis a este usuário"
                }
                className={COLUMN_BORDER_CLASS}
            >
                <PanelColumnBody>
                    <ProfileRolePicker
                        key={`menus:${pickerKey}`}
                        system={selectedSystem}
                        profiles={effectiveBranchId ? (profilesBySystem[selectedSystem] ?? []) : []}
                        selectedIds={selectedIdsBySystem[selectedSystem] ?? []}
                        onChange={(ids) => {
                            if (!effectiveBranchId) return;
                            onChange(effectiveBranchId, selectedSystem, ids);
                        }}
                        loading={loadingBySystem[selectedSystem]}
                        fillHeight
                    />
                </PanelColumnBody>
            </PanelColumn>

            <PanelColumn
                title={
                    <>
                        Atuações — {systemScopeLabel(selectedSystem)}
                        {showBranchColumn && selectedBranch ? ` · ${selectedBranch.name}` : ""}
                    </>
                }
                description={
                    selectedSystem === "CFG"
                        ? "Configurações não usa perfil de atuação"
                        : unscoped
                          ? "Sem filial cadastrada, a atuação vale para o cliente inteiro"
                          : selectedBranch
                            ? "Marque os perfis de atuação neste sistema, nesta filial"
                            : "Cadastre uma filial para vincular atuações a este usuário"
                }
            >
                <PanelColumnBody>
                    <ActingProfileRolePicker
                        key={`acting:${pickerKey}`}
                        system={selectedSystem}
                        profiles={selectedSystem === "CFG" ? [] : actingProfilesForBranch}
                        emptyLabel={
                            selectedSystem === "CFG" ? "Configurações não usa perfil de atuação." : undefined
                        }
                        selectedIds={selectedActingIdsBySystem[selectedSystem] ?? []}
                        onChange={(ids) => {
                            if (!effectiveBranchId) return;
                            onActingChange(effectiveBranchId, selectedSystem, ids);
                        }}
                        loading={actingLoadingBySystem[selectedSystem]}
                        fillHeight
                        branchName={selectedBranch?.name}
                    />
                </PanelColumnBody>
            </PanelColumn>
        </div>
    );
}
