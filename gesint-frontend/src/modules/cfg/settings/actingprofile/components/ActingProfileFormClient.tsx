"use client";

import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {type FormEvent, useEffect, useState} from "react";
import {toast} from "sonner";

import {actingProfileKeys} from "@/modules/cfg/settings/actingprofile/actingprofile.query";
import {ActingProfileScopeFields} from "@/modules/cfg/settings/actingprofile/components/ActingProfileScopeFields";
import type {
    ActingProfileCreateDto,
    SystemScope,
} from "@/modules/cfg/settings/actingprofile/dto/acting-profile.dto";
import {
    actingProfileToFormDto,
    emptyActingProfileForm,
    normalizeActingProfileDto,
} from "@/modules/cfg/settings/actingprofile/lib/acting-profile.mapper";
import {actingProfileService} from "@/modules/cfg/settings/actingprofile/services/acting-profile.service";
import {
    systemScopeInfos,
    systemScopeLabel,
    systemScopeShortLabel,
} from "@/modules/cfg/settings/lib/access-menu-catalog";
import {useProfileScopeAccess} from "@/modules/cfg/settings/profile/hooks/useProfileScopeAccess";
import {CrudFormLoadError} from "@/shared/components/crud/CrudFormLoadError";
import {CrudFormShell} from "@/shared/components/crud/CrudFormShell";
import {useCrudScreen} from "@/shared/components/crud/CrudScreen";
import {useTrackedCrudFormDirty} from "@/shared/components/crud/useTrackedCrudFormDirty";
import {FormSection} from "@/shared/components/ui/FormSection";
import {InputString} from "@/shared/components/ui/input/index";
import {PanelColumn, PanelColumnEmpty, PanelColumnList} from "@/shared/components/ui/panel-column/PanelColumn";
import {SelectableCard, SelectableCardCount} from "@/shared/components/ui/panel-column/SelectableCard";
import { SkeletonStack } from "@/shared/components/ui/SkeletonStack";
import {useActiveBranch} from "@/shared/context/ActiveBranchContext";
import {ExceptionCapture} from "@/shared/exceptions";

export function ActingProfileFormClient() {
    const {editingId, isEditing, goToList, showSavedRecord} = useCrudScreen();
    const queryClient = useQueryClient();
    const {scopes: availableSystems} = useProfileScopeAccess();
    const [form, setForm] = useState<ActingProfileCreateDto>(() =>
        emptyActingProfileForm(availableSystems[0] ?? "RH"),
    );
    const [error, setError] = useState<string | null>(null);
    const {branches, activeBranch, hasBranches} = useActiveBranch();

    const detailQuery = useQuery({
        queryKey: actingProfileKeys.detail(editingId ?? ""),
        queryFn: () => actingProfileService.getById(editingId!),
        enabled: isEditing && Boolean(editingId),
    });

    useEffect(() => {
        if (!isEditing) {
            setForm(emptyActingProfileForm(availableSystems[0] ?? "RH"));
            setError(null);
            return;
        }
        if (detailQuery.data) {
            setForm(actingProfileToFormDto(detailQuery.data));
            setError(null);
        }
    }, [isEditing, detailQuery.data, availableSystems]);

    // Cadastro novo nasce na filial do header; na edicao, mostra a filial gravada no perfil.
    const branchLabel = (() => {
        if (!hasBranches) return null;
        if (!isEditing) return activeBranch ? `Filial: ${activeBranch.name}` : null;
        const companyId = detailQuery.data?.companyId;
        if (!companyId) return "Todas as filiais";
        return `Filial: ${branches.find((branch) => branch.id === companyId)?.name ?? "—"}`;
    })();

    useTrackedCrudFormDirty({
        form,
        isEditing,
        detailData: detailQuery.data,
        toFormDto: actingProfileToFormDto,
        getEmptyForm: () => emptyActingProfileForm(availableSystems[0] ?? "RH"),
    });

    const saveMutation = useMutation({
        mutationFn: async (dto: ActingProfileCreateDto) => {
            const payload = normalizeActingProfileDto(dto);
            if (isEditing && editingId) {
                return actingProfileService.update(editingId, payload);
            }
            return actingProfileService.create(payload);
        },
        onSuccess: async (saved) => {
            await queryClient.invalidateQueries({queryKey: actingProfileKeys.all});
            if (editingId) {
                await queryClient.invalidateQueries({
                    queryKey: actingProfileKeys.detail(editingId),
                });
            }
            toast.success(isEditing ? "Perfil de atuação atualizado" : "Perfil de atuação cadastrado");
            void showSavedRecord(saved.id, saved);
        },
        onError: (err: unknown) => {
            const ex = ExceptionCapture.handle(err, {
                fallbackMessage: "Não foi possível salvar o perfil de atuação.",
            });
            setError(ex.displayMessage);
        },
    });

    const update = <K extends keyof ActingProfileCreateDto>(field: K, value: ActingProfileCreateDto[K]) => {
        setForm((prev) => ({...prev, [field]: value}));
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!form.name.trim()) {
            setError("Informe o nome do perfil.");
            return;
        }
        if (form.dataScope === "DEPARTMENT" && !form.scopeRef) {
            setError("Informe o departamento quando a abrangência for Departamento.");
            return;
        }
        setError(null);
        saveMutation.mutate(form);
    };

    const systemsLocked = isEditing;

    if (isEditing && detailQuery.isLoading) {
        return (
            <SkeletonStack count={3} padded />
        );
    }

    if (isEditing && detailQuery.isError) {
        return (
            <CrudFormLoadError message={ExceptionCapture.displayMessage(
                        detailQuery.error,
                        "Não foi possível carregar o perfil de atuação.",
                    )} onBack={goToList} />
        );
    }

    return (
        <CrudFormShell
            onSubmit={handleSubmit}
            bodyClassName="!flex !min-h-0 !flex-1 !flex-col !overflow-hidden"
            submitting={saveMutation.isPending}
        >
            <FormSection
                id="atuacao"
                title="Perfil de atuação"
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
                bodyClassName="!flex !min-h-0 !flex-1 !flex-col !overflow-hidden !p-0 !gap-0"
            >
                <div className="grid h-full min-h-0 w-full grid-cols-1 overflow-hidden sm:col-span-12 lg:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)]">
                    <PanelColumn
                        muted
                        title="Sistemas"
                        description="Selecione o sistema do perfil de atuação"
                        className="border-b border-base-content/8 lg:border-r lg:border-b-0"
                    >
                        <PanelColumnList>
                            {availableSystems.length === 0 ? (
                                <PanelColumnEmpty>Nenhum sistema disponível para o seu acesso.</PanelColumnEmpty>
                            ) : null}
                            {availableSystems.map((scope) => {
                                const infos = systemScopeInfos(scope);
                                const active = form.system === scope;
                                return (
                                    <li key={scope}>
                                        <SelectableCard
                                            icon={infos.icon}
                                            hint={systemScopeLabel(scope)}
                                            title={infos.name}
                                            meta={
                                                <span className="font-medium tracking-wide uppercase">
                                                    {systemScopeShortLabel(scope)}
                                                </span>
                                            }
                                            trailing={<SelectableCardCount count={0} active={active} />}
                                            active={active}
                                            disabled={systemsLocked && !active}
                                            onSelect={() => update("system", scope as SystemScope)}
                                        />
                                    </li>
                                );
                            })}
                        </PanelColumnList>
                    </PanelColumn>

                    <div className="flex min-h-0 min-w-0 flex-col overflow-hidden">
                        <div className="flex shrink-0 flex-col gap-gesint border-b border-base-content/8 p-gesint">
                            <div>
                                <h3 className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                                    Identificação — {systemScopeLabel(form.system)}
                                </h3>
                                <p className="mt-0.5 text-[11px] text-base-content/45">
                                    Nome e descrição do perfil de atuação
                                    {branchLabel ? ` · ${branchLabel}` : ""}
                                </p>
                            </div>
                            <div className="grid grid-cols-1 gap-gesint sm:grid-cols-2">
                                <InputString
                                    label="Nome do perfil"
                                    required
                                    value={form.name}
                                    onValueChange={(value) => update("name", value)}
                                    wrapperClassName="min-w-0"
                                />
                                <InputString
                                    label="Descrição"
                                    value={form.description ?? ""}
                                    onValueChange={(value) => update("description", value)}
                                    wrapperClassName="min-w-0"
                                />
                            </div>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto p-gesint">
                            <ActingProfileScopeFields
                                dataScope={form.dataScope}
                                scopeRef={form.scopeRef}
                                onDataScopeChange={(value) => update("dataScope", value)}
                                onScopeRefChange={(value) => update("scopeRef", value)}
                                showPreview
                            />
                        </div>
                    </div>
                </div>
            </FormSection>
            {error ? <p className="shrink-0 p-gesint text-sm font-medium text-error">{error}</p> : null}
        </CrudFormShell>
    );
}
