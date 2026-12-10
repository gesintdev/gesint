"use client";

import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {useEffect, useMemo, useState} from "react";
import {toast} from "sonner";

import {actingProfileKeys} from "@/modules/cfg/settings/actingprofile/actingprofile.query";
import {ActingProfileScopeFields} from "@/modules/cfg/settings/actingprofile/components/ActingProfileScopeFields";
import type {SystemScope} from "@/modules/cfg/settings/actingprofile/dto/acting-profile.dto";
import {actingProfileService} from "@/modules/cfg/settings/actingprofile/services/acting-profile.service";
import {
    ASSIGNABLE_SYSTEM_SCOPES,
    systemScopeInfos,
    systemScopeLabel,
    systemScopeShortLabel,
} from "@/modules/cfg/settings/lib/access-menu-catalog";
import {useProfileScopeAccess} from "@/modules/cfg/settings/profile/hooks/useProfileScopeAccess";
import {useHasPermission} from "@/shared/auth/permissions";
import {useCrudScreen} from "@/shared/components/crud/CrudScreen";
import {Check, Plus, Trash2} from "@/shared/components/icons";
import {Button} from "@/shared/components/ui/Button";
import {LineContainer} from "@/shared/components/ui/line-container/LineContainer";
import {PanelColumn, PanelColumnEmpty, PanelColumnList} from "@/shared/components/ui/panel-column/PanelColumn";
import {SelectableCard} from "@/shared/components/ui/panel-column/SelectableCard";
import {useActiveBranch} from "@/shared/context/ActiveBranchContext";
import {ExceptionCapture} from "@/shared/exceptions";
import {useBranchScopedQueryKey} from "@/shared/hooks/useBranchScopedQueryKey";
import {preventMultiClickSelection} from "@/shared/lib/dom/prevent-multi-click-selection";
import {SystemAlert} from "@/shared/system-alert";

function profileCountLabel(count: number): string {
    if (count === 0) return "Nenhum perfil";
    return count === 1 ? "1 perfil" : `${count} perfis`;
}

export function ActingProfileListClient() {
    const {startCreate, startEdit} = useCrudScreen();
    const canWrite = useHasPermission("actingprofile:write");
    const canDelete = useHasPermission("actingprofile:delete");
    const queryClient = useQueryClient();
    // Como em Perfis: a filial e a ativa do header; trocar de filial e trocar no header.
    const {branches, activeBranchId} = useActiveBranch();
    const {scopes: availableSystems} = useProfileScopeAccess();
    const [selectedSystem, setSelectedSystem] = useState<SystemScope>(ASSIGNABLE_SYSTEM_SCOPES[0] ?? "DP");
    const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

    useEffect(() => {
        if (availableSystems.length === 0) return;
        if (availableSystems.includes(selectedSystem)) return;
        setSelectedSystem(availableSystems[0]!);
    }, [availableSystems, selectedSystem]);

    const listQueryKey = useBranchScopedQueryKey(actingProfileKeys.list());
    const listQuery = useQuery({
        queryKey: listQueryKey,
        queryFn: () => actingProfileService.getAll(undefined, true),
    });

    const profiles = useMemo(
        () => (listQuery.data ?? []).filter((row) => row.status !== "DELETED"),
        [listQuery.data],
    );

    const profilesForSystem = useMemo(
        () => profiles.filter((row) => row.system === selectedSystem && row.status === "ACTIVE"),
        [profiles, selectedSystem],
    );

    const countBySystem = useMemo(() => {
        const counts = {} as Record<SystemScope, number>;
        for (const scope of availableSystems) {
            counts[scope] = profiles.filter((row) => row.system === scope && row.status === "ACTIVE").length;
        }
        return counts;
    }, [availableSystems, profiles]);

    const selectedProfile = profilesForSystem.find((row) => row.id === selectedProfileId) ?? null;

    useEffect(() => {
        if (profilesForSystem.length === 0) {
            setSelectedProfileId(null);
            return;
        }
        if (selectedProfileId && profilesForSystem.some((row) => row.id === selectedProfileId)) {
            return;
        }
        setSelectedProfileId(profilesForSystem[0]!.id);
    }, [profilesForSystem, selectedProfileId]);

    const deleteMutation = useMutation({
        mutationFn: (id: string) => actingProfileService.remove(id),
        onSuccess: async () => {
            await queryClient.invalidateQueries({queryKey: actingProfileKeys.all});
            setSelectedProfileId(null);
            toast.success("Perfil de atuação excluído");
        },
        onError: (err: unknown) =>
            ExceptionCapture.handle(err, {fallbackMessage: "Não foi possível excluir o perfil."}),
    });

    const activeBranch = branches.find((branch) => branch.id === activeBranchId) ?? null;

    return (
        <div className="grid h-full min-h-0 w-full grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1.35fr)_minmax(20rem,28rem)] lg:overflow-hidden">
            <div className="grid min-h-0 min-w-0 grid-cols-1 border-b border-base-content/8 lg:h-full lg:grid-cols-2 lg:border-r lg:border-b-0">
                <PanelColumn
                    muted
                    title="Sistemas"
                    description={activeBranch ? `Atrelados à filial: ${activeBranch.name}` : "Selecione um sistema"}
                    className="max-h-52 border-b border-base-content/8 sm:max-h-64 lg:h-full lg:max-h-none lg:border-r lg:border-b-0"
                >
                    <PanelColumnList>
                        {availableSystems.map((scope) => {
                            const infos = systemScopeInfos(scope);
                            const active = scope === selectedSystem;
                            const count = countBySystem[scope] ?? 0;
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
                                                <span>{profileCountLabel(count)}</span>
                                            </>
                                        }
                                        active={active}
                                        onSelect={() => {
                                            setSelectedSystem(scope);
                                            setSelectedProfileId(null);
                                        }}
                                    />
                                </li>
                            );
                        })}
                    </PanelColumnList>
                </PanelColumn>

                <PanelColumn
                    title={<>Perfis — {systemScopeLabel(selectedSystem)}</>}
                    description="Selecione um perfil para ver a abrangência"
                    action={
                        canWrite ? (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="shrink-0"
                                aria-label="Novo perfil de atuação"
                                title="Novo perfil de atuação"
                                onClick={() => startCreate()}
                            >
                                <Plus className="size-4" />
                            </Button>
                        ) : null
                    }
                    className="min-h-64 bg-base-100 lg:h-full lg:min-h-0"
                >
                    <PanelColumnList>
                        {listQuery.isLoading
                            ? [0, 1, 2].map((index) => (
                                  <li key={index} className="skeleton-shimmer h-14 w-full rounded-(--radius-gesint-card)" />
                              ))
                            : null}
                        {!listQuery.isLoading && profilesForSystem.length === 0 ? (
                            <PanelColumnEmpty>Nenhum perfil de atuação neste sistema.</PanelColumnEmpty>
                        ) : null}
                        {profilesForSystem.map((profile) => {
                            const active = profile.id === selectedProfileId;
                            return (
                                <li key={profile.id}>
                                    <SelectableCard
                                        title={profile.name}
                                        meta={
                                            profile.description ? (
                                                <span className="line-clamp-2">{profile.description}</span>
                                            ) : null
                                        }
                                        trailing={
                                            active ? (
                                                <Check className="size-4 shrink-0 text-primary" strokeWidth={2.5} aria-hidden />
                                            ) : null
                                        }
                                        active={active}
                                        onSelect={() => setSelectedProfileId(profile.id)}
                                        onOpen={() => startEdit(profile.id, profile)}
                                        onMouseDown={preventMultiClickSelection}
                                    />
                                </li>
                            );
                        })}
                    </PanelColumnList>
                </PanelColumn>
            </div>

            <div className="flex h-full min-h-0 min-w-0 flex-col gap-gesint bg-base-200/15 p-gesint">
                {selectedProfile ? (
                    <>
                        <ActingProfileScopeFields
                            radioGroupName={`acting-profile-scope-${selectedProfile.id}`}
                            dataScope={selectedProfile.dataScope}
                            scopeRef={selectedProfile.scopeRef}
                            onDataScopeChange={() => undefined}
                            onScopeRefChange={() => undefined}
                            disabled
                            showPreview={false}
                            profileName={selectedProfile.name}
                            branchName={activeBranch?.name}
                            systemLabel={systemScopeShortLabel(selectedSystem)}
                        />
                        {canWrite || canDelete ? (
                            <LineContainer className="shrink-0 border-t border-base-content/8 pt-gesint">
                                {canWrite ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => startEdit(selectedProfile.id, selectedProfile)}
                                    >
                                        Editar cadastro
                                    </Button>
                                ) : null}
                                {canDelete ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="text-error"
                                        disabled={deleteMutation.isPending}
                                        onClick={async () => {
                                            if (
                                                !(await SystemAlert.confirmDelete(
                                                    "Deseja excluir este perfil de atuação?",
                                                ))
                                            ) {
                                                return;
                                            }
                                            deleteMutation.mutate(selectedProfile.id);
                                        }}
                                    >
                                        <Trash2 className="size-4" />
                                        Excluir
                                    </Button>
                                ) : null}
                            </LineContainer>
                        ) : null}
                    </>
                ) : (
                    <div className="flex flex-1 items-center justify-center rounded-(--radius-gesint-card) border border-dashed border-base-content/15 p-gesint text-center text-sm text-base-content/50">
                        Selecione um perfil na listagem ou cadastre um novo.
                    </div>
                )}
            </div>
        </div>
    );
}
