"use client";

import {useMutation, useQueries, useQueryClient} from "@tanstack/react-query";
import {type SubmitEvent, useCallback, useEffect, useMemo, useState} from "react";
import {toast} from "sonner";

import {actingProfileKeys} from "@/modules/cfg/settings/actingprofile/actingprofile.query";
import type {ActingProfile} from "@/modules/cfg/settings/actingprofile/dto/acting-profile.dto";
import {actingProfileService} from "@/modules/cfg/settings/actingprofile/services/acting-profile.service";
import {appUserKeys} from "@/modules/cfg/settings/appuser/appuser.query";
import {AppUserProfileAssignmentPanel} from "@/modules/cfg/settings/appuser/components/AppUserProfileAssignmentPanel";
import type {AppUser, AppUserCreateDto, RoleIdsByBranch} from "@/modules/cfg/settings/appuser/dto/appuser.dto";
import {APP_USER_CLIENT_MESSAGES} from "@/modules/cfg/settings/appuser/exceptions/appuser.messages";
import {
    suggestEmailFromCollaborator,
    suggestUsernameFromCollaborator,
} from "@/modules/cfg/settings/appuser/lib/collaborator-credentials";
import {appUserService} from "@/modules/cfg/settings/appuser/services/appuser.service";
import {
    ASSIGNABLE_SYSTEM_SCOPES,
    type SystemScope,
} from "@/modules/cfg/settings/lib/access-menu-catalog";
import type {Profile} from "@/modules/cfg/settings/profile/dto/profile.dto";
import {profileKeys} from "@/modules/cfg/settings/profile/profile.query";
import {profileService} from "@/modules/cfg/settings/profile/services/profile.service";
import {collaboratorService} from "@/modules/rh/person/collaborators/people/services/collaborator.service";
import {showAccessTokenReveal} from "@/shared/access-token-reveal";
import {CollaboratorPickerField} from "@/shared/components/crud/CollaboratorPickerField";
import {CrudFormLoadError} from "@/shared/components/crud/CrudFormLoadError";
import {CrudFormShell} from "@/shared/components/crud/CrudFormShell";
import {useCrudScreen} from "@/shared/components/crud/CrudScreen";
import {useCrudFormDirty} from "@/shared/components/crud/useCrudFormDirty";
import {useFormDirtyByComparison} from "@/shared/components/crud/useFormDirtyByComparison";
import {KeyRound} from "@/shared/components/icons";
import {Button} from "@/shared/components/ui/Button";
import {FormSection} from "@/shared/components/ui/FormSection";
import {InputString} from "@/shared/components/ui/input/index";
import {SkeletonStack} from "@/shared/components/ui/SkeletonStack";
import {useActiveBranch} from "@/shared/context/ActiveBranchContext";
import {ExceptionCapture} from "@/shared/exceptions";
import {useBranchScopedDetailQuery} from "@/shared/hooks/useBranchScopedDetailQuery";
import {useBranchScopedQueryKey} from "@/shared/hooks/useBranchScopedQueryKey";
import {SystemAlert} from "@/shared/system-alert";

function emptyRoleIdsBySystem(): Partial<Record<SystemScope, string[]>> {
    return Object.fromEntries(ASSIGNABLE_SYSTEM_SCOPES.map((scope) => [scope, []])) as Partial<
        Record<SystemScope, string[]>
    >;
}

/** O backend espera o mapa completo filial -> sistema -> perfis, inclusive filiais sem perfil. */
function toSavePayload(dto: AppUserCreateDto, branchIds: string[]): AppUserCreateDto {
    const roleIdsByBranch: RoleIdsByBranch = {};
    const actingProfileIdsByBranch: RoleIdsByBranch = {};
    const allBranchIds = new Set([
        ...branchIds,
        ...Object.keys(dto.roleIdsByBranch ?? {}),
        ...Object.keys(dto.actingProfileIdsByBranch ?? {}),
    ]);
    for (const branchId of allBranchIds) {
        const bySystem = emptyRoleIdsBySystem();
        const actingBySystem = emptyRoleIdsBySystem();
        for (const scope of ASSIGNABLE_SYSTEM_SCOPES) {
            bySystem[scope] = dto.roleIdsByBranch?.[branchId]?.[scope] ?? [];
            actingBySystem[scope] = dto.actingProfileIdsByBranch?.[branchId]?.[scope] ?? [];
        }
        roleIdsByBranch[branchId] = bySystem;
        actingProfileIdsByBranch[branchId] = actingBySystem;
    }
    return {
        ...dto,
        roleIdsByBranch,
        actingProfileIdsByBranch,
    };
}

const emptyForm = (): AppUserCreateDto => ({
    collaboratorId: "",
    username: "",
    email: "",
    roleIdsByBranch: {},
    actingProfileIdsByBranch: {},
});

function roleIdsFromProfilesByBranch(
    rolesByBranch: AppUser["rolesByBranch"] | AppUser["actingProfilesByBranch"],
): RoleIdsByBranch {
    const roleIdsByBranch: RoleIdsByBranch = {};
    for (const [branchId, rolesBySystem] of Object.entries(rolesByBranch ?? {})) {
        const bySystem = emptyRoleIdsBySystem();
        for (const scope of ASSIGNABLE_SYSTEM_SCOPES) {
            bySystem[scope] = rolesBySystem?.[scope]?.map((profile: { id: string }) => profile.id) ?? [];
        }
        roleIdsByBranch[branchId] = bySystem;
    }
    return roleIdsByBranch;
}

const DELETED_USER_CONFLICT_CODE = "APP_USER_DELETED_EXISTS";

export function AppUserFormClient() {
    const {editingId, isEditing, showSavedRecord, goToList} = useCrudScreen();
    const {branches} = useActiveBranch();
    const queryClient = useQueryClient();
    const [form, setForm] = useState<AppUserCreateDto>(emptyForm());
    const [error, setError] = useState<string | null>(null);
    const detailQuery = useBranchScopedDetailQuery(
        appUserKeys.detail(editingId ?? ""),
        () => appUserService.getById(editingId!),
        {enabled: isEditing && Boolean(editingId)},
    );
    // Os perfis listados dependem da filial ativa (sistemas a que o usuario logado tem acesso nela).
    const branchScope = useBranchScopedQueryKey([]);
    const profileQueries = useQueries({
        queries: ASSIGNABLE_SYSTEM_SCOPES.map((scope) => ({
            queryKey: [...profileKeys.list(scope), ...branchScope],
            queryFn: () => profileService.getAll(scope),
        })),
    });
    const actingProfileQueries = useQueries({
        queries: ASSIGNABLE_SYSTEM_SCOPES.map((scope) => ({
            queryKey: [...actingProfileKeys.list(scope), ...branchScope],
            queryFn: () => actingProfileService.getAll(scope),
        })),
    });

    const profilesBySystem = useMemo(() => {
        const map = {} as Partial<Record<SystemScope, Profile[]>>;
        ASSIGNABLE_SYSTEM_SCOPES.forEach((scope, index) => {
            map[scope] = profileQueries[index]?.data ?? [];
        });
        return map;
    }, [profileQueries]);

    const actingProfilesBySystem = useMemo(() => {
        const map = {} as Partial<Record<SystemScope, ActingProfile[]>>;
        ASSIGNABLE_SYSTEM_SCOPES.forEach((scope, index) => {
            map[scope] = (actingProfileQueries[index]?.data ?? []).filter(
                (row) => row.status === "ACTIVE" || row.status == null,
            );
        });
        return map;
    }, [actingProfileQueries]);

    const loadingBySystem = useMemo(() => {
        const map = {} as Partial<Record<SystemScope, boolean>>;
        ASSIGNABLE_SYSTEM_SCOPES.forEach((scope, index) => {
            map[scope] = profileQueries[index]?.isLoading ?? false;
        });
        return map;
    }, [profileQueries]);

    const actingLoadingBySystem = useMemo(() => {
        const map = {} as Partial<Record<SystemScope, boolean>>;
        ASSIGNABLE_SYSTEM_SCOPES.forEach((scope, index) => {
            map[scope] = actingProfileQueries[index]?.isLoading ?? false;
        });
        return map;
    }, [actingProfileQueries]);

    useEffect(() => {
        if (!isEditing) {
            setForm(emptyForm());
            setError(null);
            return;
        }

        if (detailQuery.data) {
            setForm({
                collaboratorId: detailQuery.data.collaboratorId,
                username: detailQuery.data.username,
                email: detailQuery.data.email,
                roleIdsByBranch: roleIdsFromProfilesByBranch(detailQuery.data.rolesByBranch),
                actingProfileIdsByBranch: roleIdsFromProfilesByBranch(
                    detailQuery.data.actingProfilesByBranch,
                ),
            });
            setError(null);
        }
    }, [isEditing, detailQuery.data]);

    const appUserBaseline = useMemo((): AppUserCreateDto => {
        if (!isEditing || !detailQuery.data) return emptyForm();
        return {
            collaboratorId: detailQuery.data.collaboratorId,
            username: detailQuery.data.username,
            email: detailQuery.data.email,
            roleIdsByBranch: roleIdsFromProfilesByBranch(detailQuery.data.rolesByBranch),
            actingProfileIdsByBranch: roleIdsFromProfilesByBranch(
                detailQuery.data.actingProfilesByBranch,
            ),
        };
    }, [detailQuery.data, isEditing]);
    useCrudFormDirty(useFormDirtyByComparison(form, appUserBaseline));

    const handleCollaboratorChange = useCallback(async (collaboratorId: string) => {
        if (!collaboratorId) {
            setForm((prev) => ({...prev, collaboratorId: ""}));
            return;
        }
        try {
            const collaborator = await collaboratorService.getById(collaboratorId);
            setForm((prev) => ({
                ...prev,
                collaboratorId,
                username: suggestUsernameFromCollaborator(collaborator),
                email: suggestEmailFromCollaborator(collaborator),
            }));
        } catch {
            setForm((prev) => ({...prev, collaboratorId}));
        }
    }, []);

    const handleSaveSuccess = useCallback(
        async (saved: AppUser, mode: "create" | "update" | "reactivate") => {
            await queryClient.invalidateQueries({queryKey: appUserKeys.all});
            if (mode === "create" && saved.accessToken) {
                await showAccessTokenReveal(saved.accessToken, "create");
            } else if (mode === "reactivate") {
                toast.success("Usuário reativado e atualizado");
            } else {
                toast.success(mode === "update" ? "Usuário atualizado" : "Usuário cadastrado");
            }
            void showSavedRecord(saved.id, saved);
        },
        [queryClient, showSavedRecord],
    );

    const branchIds = useMemo(() => branches.map((branch) => branch.id), [branches]);

    const reactivateMutation = useMutation({
        mutationFn: async (dto: AppUserCreateDto) => appUserService.reactivate(toSavePayload(dto, branchIds)),
        onSuccess: async (saved: AppUser) => {
            await handleSaveSuccess(saved, "reactivate");
        },
        onError: (err: unknown) => {
            const ex = ExceptionCapture.handle(err, {
                fallbackMessage: APP_USER_CLIENT_MESSAGES.APP_USER_REACTIVATE_FAILED,
            });
            setError(ex.displayMessage);
        },
    });

    const offerReactivate = useCallback(
        async (dto: AppUserCreateDto) => {
            const confirmed = await SystemAlert.warning.confirm({
                title: "Usuário já existe",
                message:
                    "Já existe um usuário excluído com estes dados. Deseja reativá-lo e aplicar as informações preenchidas neste cadastro?",
                confirmLabel: "Reativar",
                cancelLabel: "Cancelar",
            });
            if (!confirmed) return;
            reactivateMutation.mutate(dto);
        },
        [reactivateMutation],
    );

    const saveMutation = useMutation({
        mutationFn: async (dto: AppUserCreateDto) => {
            const payload = toSavePayload(dto, branchIds);
            if (isEditing && editingId) return appUserService.update(editingId, payload);
            return appUserService.create(payload);
        },
        onSuccess: async (saved: AppUser) => {
            await handleSaveSuccess(saved, isEditing ? "update" : "create");
        },
        onError: (err: unknown, dto: AppUserCreateDto) => {
            const ex = ExceptionCapture.fromUnknown(err, APP_USER_CLIENT_MESSAGES.APP_USER_SAVE_FAILED);
            if (!isEditing && ex.code === DELETED_USER_CONFLICT_CODE) {
                void offerReactivate(dto);
                return;
            }
            ExceptionCapture.handle(err, {
                fallbackMessage: APP_USER_CLIENT_MESSAGES.APP_USER_SAVE_FAILED,
            });
            setError(ex.displayMessage);
        },
    });

    const resetAccessMutation = useMutation({
        mutationFn: async () => {
            if (!editingId) throw new Error("Usuário ainda não foi salvo.");
            return appUserService.resetAccess(editingId);
        },
        onSuccess: async (saved) => {
            if (saved.accessToken) {
                await showAccessTokenReveal(saved.accessToken, "reset");
            } else {
                toast.success("Novo código gerado");
            }
        },
        onError: (err: unknown) => {
            const ex = ExceptionCapture.handle(err, {fallbackMessage: "Não foi possível gerar um novo código."});
            toast.error(ex.displayMessage);
        },
    });

    const handleResetAccess = async () => {
        if (!isEditing || !editingId) {
            toast.message("Salve o usuário antes de gerar um novo código.");
            return;
        }
        const confirmed = await SystemAlert.confirm({
            title: "Gerar novo código de acesso",
            message:
                "A senha atual será removida e um novo código de acesso será enviado para o e-mail do usuário. O código anterior deixará de valer. Deseja continuar?",
            confirmLabel: "Gerar novo código",
            cancelLabel: "Cancelar",
        });
        if (!confirmed) return;
        resetAccessMutation.mutate();
    };

    const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        saveMutation.mutate(form);
    };

    const saving = saveMutation.isPending || reactivateMutation.isPending;

    // Usuario de outra filial (ou o proprio logado) nao e devolvido pela API.
    if (isEditing && detailQuery.isError && !saving) {
        return (
            <CrudFormLoadError message={ExceptionCapture.displayMessage(detailQuery.error, APP_USER_CLIENT_MESSAGES.APP_USER_LOAD_FAILED)} onBack={goToList} />
        );
    }

    if (isEditing && detailQuery.isLoading) {
        return (
            <SkeletonStack count={4} padded />
        );
    }

    return (
        <CrudFormShell
            onSubmit={handleSubmit}
            submitting={saving}
            crudActions={{
                new: false,
                save: {label: "Salvar usuário"},
            }}
        >
            <FormSection id="dados" title="Dados do usuário">
                {/* Aviso em linha própria: abaixo do campo ele desalinhava o botão do código. */}
                <p className="gesint-hint mt-0 sm:col-span-12">
                    Somente colaboradores com admissão concluída podem receber usuário.
                </p>
                <CollaboratorPickerField
                    value={form.collaboratorId}
                    onValueChange={handleCollaboratorChange}
                    required
                    hint=""
                    wrapperClassName="sm:col-span-6 xl:col-span-3"
                />
                <InputString
                    label="Nome de usuário"
                    value={form.username}
                    onValueChange={(value) => setForm((prev) => ({...prev, username: value}))}
                    required
                    wrapperClassName="sm:col-span-6 xl:col-span-3"
                />
                <InputString
                    label="E-mail"
                    value={form.email}
                    onValueChange={(value) => setForm((prev) => ({...prev, email: value}))}
                    required
                    wrapperClassName="sm:col-span-6 xl:col-span-3"
                />
                <div className="flex items-end min-w-0 gap-gesint sm:col-span-6 xl:col-span-3">
                    <Button
                        type="button"
                        className="w-full justify-center"
                        leftIcon={<KeyRound className="size-4"/>}
                        disabled={!isEditing || resetAccessMutation.isPending}
                        loading={resetAccessMutation.isPending}
                        onClick={handleResetAccess}
                        title={isEditing ? "Gerar novo código de acesso" : "Disponível após salvar o usuário"}
                    >
                        Gerar novo código
                    </Button>
                </div>
            </FormSection>
            <FormSection
                id="perfis"
                title={branches.length > 1 ? "Perfis por filial e sistema" : "Perfis por sistema"}
                // Ocupa a altura que sobra na tela; abaixo do mínimo, o formulário rola.
                className="flex min-h-[28rem] flex-1 flex-col"
                bodyClassName="!flex !min-h-0 !flex-1 !flex-col !p-0 !gap-0"
            >
                <AppUserProfileAssignmentPanel
                    profilesBySystem={profilesBySystem}
                    actingProfilesBySystem={actingProfilesBySystem}
                    selectedIdsByBranch={form.roleIdsByBranch ?? {}}
                    selectedActingIdsByBranch={form.actingProfileIdsByBranch ?? {}}
                    loadingBySystem={loadingBySystem}
                    actingLoadingBySystem={actingLoadingBySystem}
                    onChange={(branchId, scope, ids) =>
                        setForm((prev) => ({
                            ...prev,
                            roleIdsByBranch: {
                                ...prev.roleIdsByBranch,
                                [branchId]: {
                                    ...prev.roleIdsByBranch?.[branchId],
                                    [scope]: ids,
                                },
                            },
                        }))
                    }
                    onActingChange={(branchId, scope, ids) =>
                        setForm((prev) => ({
                            ...prev,
                            actingProfileIdsByBranch: {
                                ...prev.actingProfileIdsByBranch,
                                [branchId]: {
                                    ...prev.actingProfileIdsByBranch?.[branchId],
                                    [scope]: ids,
                                },
                            },
                        }))
                    }
                />
            </FormSection>
            {error ? <p className="px-gesint pb-gesint text-sm font-medium text-error">{error}</p> : null}
        </CrudFormShell>
    );
}
