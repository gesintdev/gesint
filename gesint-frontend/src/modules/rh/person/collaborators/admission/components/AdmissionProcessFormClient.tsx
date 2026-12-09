"use client";

import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import clsx from "clsx";
import {type SubmitEvent, useCallback, useEffect, useMemo, useRef, useState} from "react";
import {toast} from "sonner";

import {useDocumentTypeItems} from "@/modules/cfg/settings/documenttype/hooks/useDocumentTypeItems";
import {workScheduleService} from "@/modules/cfg/settings/workschedule/services/work-schedule.service";
import {workScheduleKeys} from "@/modules/cfg/settings/workschedule/workschedule.query";
import {DepartmentPickerField} from "@/modules/dp/organization/department/components/DepartmentPickerField";
import {JobPositionPickerField} from "@/modules/dp/organization/jobposition/components/JobPositionPickerField";
import {admissionprocessKeys} from "@/modules/rh/person/collaborators/admission/admission.query";
import { AdmissionDependentsField } from "@/modules/rh/person/collaborators/admission/components/AdmissionDependentsField";
import {
    AdmissionEmergencyContactsField
} from "@/modules/rh/person/collaborators/admission/components/AdmissionEmergencyContactsField";
import type {AdmissionProcessCreateDto} from "@/modules/rh/person/collaborators/admission/dto/admission-process.dto";
import {
    ADMISSION_CLIENT_MESSAGES
} from "@/modules/rh/person/collaborators/admission/exceptions/admission-process.messages";
import {consumeAdmissionCandidatePrefill} from "@/modules/rh/person/collaborators/admission/lib/admission-candidate-prefill";
import {isAdmissionPj} from "@/modules/rh/person/collaborators/admission/lib/admission-contract.util";
import {
    ADMISSION_EXPERIENCE_PERIOD_ITEMS,
    CONTRACT_TYPE_ITEMS,
    GENDER_ITEMS,
    MARITAL_ITEMS,
    RECESS_FINANCIAL_ITEMS,
    WORKLOAD_SCHEDULE_ITEMS,
    YES_NO_ITEMS,
} from "@/modules/rh/person/collaborators/admission/lib/admission-form.constants";
import {
    admissionFormToPayload,
    admissionprocessToFormDto,
    emptyAdmissionProcessForm,
} from "@/modules/rh/person/collaborators/admission/lib/admission-process.mapper";
import {admissionprocessService} from "@/modules/rh/person/collaborators/admission/services/admission-process.service";
import {collaboratorKeys} from "@/modules/rh/person/collaborators/people/collaborator.query";
import {storageService} from "@/modules/storage/services/storage.service";
import {CrudFormShell} from "@/shared/components/crud/CrudFormShell";
import {useCrudScreen} from "@/shared/components/crud/CrudScreen";
import {useTrackedCrudFormDirty} from "@/shared/components/crud/useTrackedCrudFormDirty";
import {AddressFormSection} from "@/shared/components/form/AddressFormSection";
import {
    EntityAttachments,
    flushPendingAttachments,
    type PendingAttachment,
} from "@/shared/components/storage/EntityAttachments";
import {Button} from "@/shared/components/ui/Button";
import {FormSection} from "@/shared/components/ui/FormSection";
import {
    InputCheckbox,
    InputCNPJ,
    InputCPF,
    InputCurrency,
    InputDate,
    InputPhone,
    InputSelect,
    InputString,
} from "@/shared/components/ui/input";
import {ProfilePhotoField} from "@/shared/components/ui/ProfilePhotoField";
import { SkeletonStack } from "@/shared/components/ui/SkeletonStack";
import {ExceptionCapture} from "@/shared/exceptions";
import {digitsOnly} from "@/shared/lib/input/digits";
import {useSyncWorkspaceTabTitle} from "@/shared/workspace/useSyncWorkspaceTabTitle";

type AdmissionProcessFormClientProps = {
    /** Edita esta admissão dentro de outra aba (Pessoas), sem trocar o id do cadastro aberto. */
    admissionId?: string;
};

export function AdmissionProcessFormClient({admissionId}: AdmissionProcessFormClientProps = {}) {
    const crud = useCrudScreen();
    const editingId = admissionId ?? crud.editingId;
    const isEditing = admissionId ? true : crud.isEditing;
    const {goToList, showSavedRecord} = crud;
    const queryClient = useQueryClient();
    const [form, setForm] = useState<AdmissionProcessCreateDto>(emptyAdmissionProcessForm);
    const [error, setError] = useState<string | null>(null);
    const [stateLabel, setStateLabel] = useState("");
    const [cityLabel, setCityLabel] = useState("");
    const [pendingPhotoBlob, setPendingPhotoBlob] = useState<Blob | null>(null);
    const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
    const [pendingDocumentAttachments, setPendingDocumentAttachments] = useState<PendingAttachment[]>([]);
    const [pendingContractAttachments, setPendingContractAttachments] = useState<PendingAttachment[]>([]);
    const detailQuery = useQuery({
        queryKey: admissionprocessKeys.detail(editingId ?? ""),
        queryFn: () => admissionprocessService.getById(editingId!),
        enabled: isEditing && Boolean(editingId),
    });

    useSyncWorkspaceTabTitle(detailQuery.data ?? null);

    const workSchedulesQuery = useQuery({
        queryKey: workScheduleKeys.active,
        queryFn: () => workScheduleService.listActive(),
    });
    const workScheduleItems = useMemo(
        () =>
            (workSchedulesQuery.data ?? []).map((item) => ({
                value: item.id,
                label: item.weeklyTotalHours
                    ? `${item.name} (${item.weeklyTotalHours})`
                    : item.name,
            })),
        [workSchedulesQuery.data],
    );
    const clearPendingAttachments = useCallback(() => {
        setPendingDocumentAttachments([]);
        setPendingContractAttachments([]);
    }, []);
    const clearPendingPhoto = useCallback(() => {
        setPendingPreviewUrl((current) => {
            if (current) URL.revokeObjectURL(current);
            return null;
        });
        setPendingPhotoBlob(null);
    }, []);
    /** Mantém anexos pendentes ao continuar edição após save parcial (create ok, upload falhou). */
    const keepPendingAfterPartialRef = useRef(false);
    const update = <K extends keyof AdmissionProcessCreateDto>(field: K, value: AdmissionProcessCreateDto[K]) => {
        setForm((prev) => ({...prev, [field]: value}));
    };
    const updateExpectedStartDate = (value: string) => {
        setForm((prev) => ({
            ...prev,
            expectedStartDate: value,
            contractStartDate:
                !prev.contractStartDate || prev.contractStartDate === prev.expectedStartDate
                    ? value
                    : prev.contractStartDate,
        }));
    };
    useEffect(() => {
        if (!isEditing) {
            const prefill = consumeAdmissionCandidatePrefill();
            setForm(prefill ? {...emptyAdmissionProcessForm(), ...prefill} : emptyAdmissionProcessForm());
            setError(null);
            setStateLabel("");
            setCityLabel("");
            clearPendingPhoto();
            if (!keepPendingAfterPartialRef.current) {
                clearPendingAttachments();
            }
            return;
        }

        if (detailQuery.data) {
            setForm(admissionprocessToFormDto(detailQuery.data));
            setError(null);
            setStateLabel(detailQuery.data.stateCode ?? "");
            setCityLabel(detailQuery.data.cityName ?? "");
            clearPendingPhoto();
            if (keepPendingAfterPartialRef.current) {
                keepPendingAfterPartialRef.current = false;
            } else {
                clearPendingAttachments();
            }
        }
    }, [isEditing, detailQuery.data, clearPendingAttachments, clearPendingPhoto, editingId]);

    const handlePhotoCropComplete = useCallback((blob: Blob) => {
        setPendingPreviewUrl((current) => {
            if (current) URL.revokeObjectURL(current);
            return URL.createObjectURL(blob);
        });
        setPendingPhotoBlob(blob);
    }, []);
    const handlePhotoClear = useCallback(() => {
        clearPendingPhoto();
        update("photoObjectId", "");
    }, [clearPendingPhoto]);
    useTrackedCrudFormDirty({
        form,
        isEditing,
        detailData: detailQuery.data,
        toFormDto: admissionprocessToFormDto,
        getEmptyForm: () => emptyAdmissionProcessForm(),
    });

    const saveMutation = useMutation({
        mutationFn: async (dto: AdmissionProcessCreateDto) => {
            let payload = admissionFormToPayload(dto);
            if (pendingPhotoBlob) {
                const file = new File([pendingPhotoBlob], "profile-photo.jpg", {type: "image/jpeg"});
                const object = await storageService.upload(file);
                payload = {...payload, photoObjectId: object.id};
            }
            let savedId = editingId ?? null;
            let createdInThisRequest = false;
            if (!(isEditing && editingId)) {
                const created = await admissionprocessService.create(payload);
                savedId = created.id;
                createdInThisRequest = true;
            }

            if (!savedId) {
                throw new Error("Não foi possível identificar o registro salvo.");
            }
            try {
                await flushPendingAttachments({
                    entityType: "admission_process",
                    entityId: savedId,
                    linkRole: "DOCUMENT",
                    items: pendingDocumentAttachments,
                });
                await flushPendingAttachments({
                    entityType: "admission_process",
                    entityId: savedId,
                    linkRole: "CONTRACT",
                    items: pendingContractAttachments,
                });
            } catch (err: unknown) {
                if (!createdInThisRequest) {
                    keepPendingAfterPartialRef.current = true;
                }
                if (createdInThisRequest) {
                    const partialError = new Error("ADMISSION_PARTIAL_SAVE");
                    (partialError as Error & {cause?: unknown; partialAdmissionId?: string}).cause = err;
                    (partialError as Error & {partialAdmissionId?: string}).partialAdmissionId = savedId;
                    throw partialError;
                }
                throw err;
            }
            await admissionprocessService.update(savedId, payload);
            return savedId;
        },
        onSuccess: async (savedId) => {
            clearPendingPhoto();
            clearPendingAttachments();
            await queryClient.invalidateQueries({queryKey: admissionprocessKeys.all});
            await queryClient.invalidateQueries({queryKey: admissionprocessKeys.detail(savedId)});
            await queryClient.invalidateQueries({queryKey: ["storage-links", "admission_process", savedId]});
            toast.success(isEditing ? "Admissão atualizada" : "Admissão registrada");
            if (admissionId) {
                await queryClient.invalidateQueries({queryKey: collaboratorKeys.all});
            } else {
                void showSavedRecord(savedId);
            }
        },
        onError: async (err: unknown) => {
            const partialAdmissionId =
                err instanceof Error &&
                "partialAdmissionId" in err &&
                typeof err.partialAdmissionId === "string"
                    ? err.partialAdmissionId
                    : null;
            const rootError =
                err instanceof Error && "cause" in err && err.cause != null ? err.cause : err;
            const ex = ExceptionCapture.handle(rootError, {
                fallbackMessage: ADMISSION_CLIENT_MESSAGES.ADMISSION_SAVE_FAILED,
            });
            setError(ex.displayMessage);
            await queryClient.invalidateQueries({queryKey: admissionprocessKeys.all});
            if (partialAdmissionId) {
                keepPendingAfterPartialRef.current = true;
                if (!admissionId) {
                    void showSavedRecord(partialAdmissionId);
                }
                toast.info(ADMISSION_CLIENT_MESSAGES.ADMISSION_PARTIAL_SAVE_HINT);
                return;
            }
            if (!isEditing && ex.code === "ADMISSION_CPF_ALREADY_EXISTS") {
                toast.info(ADMISSION_CLIENT_MESSAGES.ADMISSION_CPF_EXISTS_HINT);
            }
        },
    });
    const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        saveMutation.mutate(form);
    };
    const isPj = isAdmissionPj(form.contractType);
    const {items: admissionDocumentTypeItems} = useDocumentTypeItems("ADMISSION_DOCUMENT");
    const {items: contractDocTypeItems} = useDocumentTypeItems(
        isPj ? "ADMISSION_CONTRACT_PJ" : "ADMISSION_CONTRACT",
    );

    if (isEditing && detailQuery.isLoading) {
        return (
            <SkeletonStack count={6} padded />
        );
    }

    if (isEditing && detailQuery.isError) {
        return (
            <div className="p-5">
                <p className="text-sm font-medium text-error">
                    {ExceptionCapture.displayMessage(
                        detailQuery.error,
                        ADMISSION_CLIENT_MESSAGES.ADMISSION_LOAD_FAILED,
                    )}
                </p>
                <Button variant="ghost" size="sm" className="mt-3" onClick={goToList}>
                    Voltar
                </Button>
            </div>
        );
    }

    return (
        <CrudFormShell
            onSubmit={handleSubmit}
            submitting={saveMutation.isPending}
            crudActions={{
                new: {label: "Nova admissão"},
                save: {label: isEditing ? "Salvar" : "Cadastrar admissão"},
            }}
        >
            <FormSection
                id="dados-basicos"
                title="Dados básicos"
                description="Tipo de contrato, identificação pessoal e contato do colaborador."
                bodyClassName="!block"
            >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
                    <div className="flex lg:w-44 lg:shrink-0 2xl:w-60">
                        <ProfilePhotoField
                            className="w-full flex-1"
                            photoObjectId={form.photoObjectId || undefined}
                            pendingPreviewUrl={pendingPreviewUrl}
                            onCropComplete={handlePhotoCropComplete}
                            onClear={handlePhotoClear}
                            displayName={form.fullName || "Colaborador"}
                            collaboratorCode={isEditing ? detailQuery.data?.collaboratorAccessCode : undefined}
                        />
                    </div>
                    <div className="grid min-w-0 flex-1 content-start gap-x-3 gap-y-2.5 2xl:gap-x-4 sm:grid-cols-12">
                        <InputSelect
                            label="Tipo de contrato"
                            items={CONTRACT_TYPE_ITEMS}
                            value={form.contractType ?? "CLT"}
                            wrapperClassName="sm:col-span-2"
                            onValueChange={(v) => {
                                const next = (v || "CLT") as AdmissionProcessCreateDto["contractType"];
                                setForm((prev) => {
                                    const cleared =
                                        next === "PJ"
                                            ? {
                                                  ...prev,
                                                  contractType: next,
                                                  workloadSchedule: "",
                                                  workScheduleId: "",
                                                  pisPasep: "",
                                              }
                                            : {
                                                  ...prev,
                                                  contractType: next,
                                                  providerCnpj: "",
                                                  providerLegalName: "",
                                                  providerTradeName: "",
                                              };
                                    return next === "CLT" ? cleared : {...cleared, experiencePeriod: undefined};
                                });
                            }}
                            required
                        />
                        <InputString
                            label="Nome completo"
                            value={form.fullName}
                            onValueChange={(v) => update("fullName", v)}
                            required
                            wrapperClassName="sm:col-span-6"
                        />
                        <InputString
                            label="Nome social"
                            value={form.socialName ?? ""}
                            onValueChange={(v) => update("socialName", v)}
                            wrapperClassName="sm:col-span-4"
                        />
                        {isPj ? (
                            <>
                                <InputCNPJ
                                    label="CNPJ"
                                    value={form.providerCnpj ?? ""}
                                    onValueChange={(v) => update("providerCnpj", v)}
                                    required
                                    wrapperClassName="sm:col-span-2"
                                />
                                <InputString
                                    label="Razão social"
                                    value={form.providerLegalName ?? ""}
                                    onValueChange={(v) => update("providerLegalName", v)}
                                    required
                                    wrapperClassName="sm:col-span-6"
                                />
                                <InputString
                                    label="Nome fantasia"
                                    value={form.providerTradeName ?? ""}
                                    onValueChange={(v) => update("providerTradeName", v)}
                                    wrapperClassName="sm:col-span-4"
                                />
                            </>
                        ) : null}
                        <InputString
                            label="Nome da mãe"
                            value={form.motherName ?? ""}
                            onValueChange={(v) => update("motherName", v)}
                            wrapperClassName="sm:col-span-6"
                        />
                        <InputString
                            label="Nome do pai"
                            value={form.fatherName ?? ""}
                            onValueChange={(v) => update("fatherName", v)}
                            wrapperClassName="sm:col-span-6"
                        />
                        <InputCPF
                            label="CPF"
                            value={form.cpf}
                            onValueChange={(v) => update("cpf", v)}
                            wrapperClassName="sm:col-span-2"
                            required
                        />
                        <InputString
                            label="RG"
                            value={form.rg ?? ""}
                            onValueChange={(v) => update("rg", digitsOnly(v).slice(0, 7))}
                            maxLength={7}
                            wrapperClassName="sm:col-span-2"
                        />
                        <InputString
                            label="Órgão emissor"
                            value={form.rgIssuer ?? ""}
                            onValueChange={(v) => update("rgIssuer", v)}
                            maxLength={4}
                            wrapperClassName="sm:col-span-2"
                        />
                        <InputString
                            label="UF emissão"
                            value={form.rgStateCode ?? ""}
                            onValueChange={(v) =>
                                update(
                                    "rgStateCode",
                                    v
                                        .toUpperCase()
                                        .replace(/[^A-Z]/g, "")
                                        .slice(0, 2),
                                )
                            }
                            maxLength={2}
                            wrapperClassName="sm:col-span-2"
                        />
                        <InputDate
                            label="Data de nascimento"
                            value={form.birthDate}
                            onValueChange={(v) => update("birthDate", v)}
                            wrapperClassName="sm:col-span-2"
                            required
                        />
                        <InputSelect
                            label="Gênero"
                            items={GENDER_ITEMS}
                            value={form.gender ?? ""}
                            onValueChange={(v) =>
                                update("gender", (v || undefined) as AdmissionProcessCreateDto["gender"])
                            }
                            placeholder="Não informado"
                            wrapperClassName="sm:col-span-2"
                            clearable
                        />
                        <InputSelect
                            label="Estado civil"
                            items={MARITAL_ITEMS}
                            value={form.maritalStatus ?? ""}
                            onValueChange={(v) =>
                                update("maritalStatus", (v || undefined) as AdmissionProcessCreateDto["maritalStatus"])
                            }
                            placeholder="Não informado"
                            wrapperClassName="sm:col-span-2"
                            clearable
                        />
                        <InputString
                            label="Nacionalidade"
                            value={form.nationality ?? ""}
                            onValueChange={(v) => update("nationality", v)}
                            wrapperClassName="sm:col-span-2"
                        />
                        {!isPj ? (
                            <InputString
                                label="PIS/PASEP"
                                value={form.pisPasep ?? ""}
                                onValueChange={(v) => update("pisPasep", v)}
                                wrapperClassName="sm:col-span-2"
                            />
                        ) : null}
                        <InputPhone
                            label="Telefone / WhatsApp"
                            value={form.phone ?? ""}
                            onValueChange={(v) => update("phone", v)}
                            wrapperClassName="sm:col-span-2"
                        />
                        <InputString
                            label="E-mail"
                            value={form.email ?? ""}
                            onValueChange={(v) => update("email", v)}
                            wrapperClassName="sm:col-span-4"
                        />
                    </div>
                </div>
            </FormSection>
            <FormSection
                id="contatos-emergencia"
                title="Contatos de emergência"
                description="Pessoas de referência em caso de urgência."
            >
                <AdmissionEmergencyContactsField
                    contacts={form.emergencyContacts ?? []}
                    onChange={(emergencyContacts) => update("emergencyContacts", emergencyContacts)}
                />
            </FormSection>
            <FormSection id="dados-complementares" title="Dados complementares">
                <InputSelect
                    label="Raça/cor"
                    items={[
                        { value: "BRANCA", label: "Branca" },
                        { value: "PRETA", label: "Preta" },
                        { value: "PARDA", label: "Parda" },
                        { value: "AMARELA", label: "Amarela" },
                        { value: "INDIGENA", label: "Indígena" },
                        { value: "NAO_INFORMADO", label: "Não informado" },
                    ]}
                    value={form.raceColor ?? ""}
                    onValueChange={(v) => update("raceColor", v)}
                    clearable
                    wrapperClassName="sm:col-span-3"
                />
                <InputSelect
                    label="Grau de instrução"
                    items={[
                        { value: "ANALFABETO", label: "Analfabeto" },
                        { value: "FUNDAMENTAL_INCOMPLETO", label: "Fundamental incompleto" },
                        { value: "FUNDAMENTAL_COMPLETO", label: "Fundamental completo" },
                        { value: "MEDIO_INCOMPLETO", label: "Médio incompleto" },
                        { value: "MEDIO_COMPLETO", label: "Médio completo" },
                        { value: "SUPERIOR_INCOMPLETO", label: "Superior incompleto" },
                        { value: "SUPERIOR_COMPLETO", label: "Superior completo" },
                        { value: "POS_GRADUACAO", label: "Pós-graduação" },
                    ]}
                    value={form.educationLevel ?? ""}
                    onValueChange={(v) => update("educationLevel", v)}
                    clearable
                    wrapperClassName="sm:col-span-3"
                />
                <div className="flex min-w-0 items-end sm:col-span-6 xl:col-span-3">
                    <InputCheckbox
                        size="xs"
                        label="Autodeclaração PCD"
                        checked={Boolean(form.pcdSelfDeclared)}
                        onCheckedChange={(checked) => update("pcdSelfDeclared", checked)}
                        className={clsx(
                            "gesint-choice-option gesint-choice-option--outlined w-full min-w-0",
                            form.pcdSelfDeclared && "gesint-choice-option--active text-primary",
                            !form.pcdSelfDeclared && "text-base-content/85",
                        )}
                        labelClassName={clsx(
                            "gesint-choice-option__label min-w-0",
                            form.pcdSelfDeclared ? "text-primary" : "text-base-content/75",
                        )}
                    />
                </div>
                <InputString
                    label="Informações PCD / deficiência"
                    value={form.disabilityNotes ?? ""}
                    onValueChange={(v) => update("disabilityNotes", v)}
                    wrapperClassName="sm:col-span-12"
                />
            </FormSection>
            <FormSection id="dados-bancarios" title="Dados bancários">
                <InputString
                    label="Banco"
                    value={form.bankCode ?? ""}
                    onValueChange={(v) => update("bankCode", v)}
                    wrapperClassName="sm:col-span-2"
                />
                <InputString
                    label="Agência"
                    value={form.bankAgency ?? ""}
                    onValueChange={(v) => update("bankAgency", v)}
                    wrapperClassName="sm:col-span-2"
                />
                <InputString
                    label="Conta"
                    value={form.bankAccount ?? ""}
                    onValueChange={(v) => update("bankAccount", v)}
                    wrapperClassName="sm:col-span-2"
                />
                <InputString
                    label="Dígito"
                    value={form.bankAccountDigit ?? ""}
                    onValueChange={(v) => update("bankAccountDigit", v)}
                    wrapperClassName="sm:col-span-1"
                />
                <InputSelect
                    label="Tipo de conta"
                    items={[
                        { value: "CHECKING", label: "Corrente" },
                        { value: "SAVINGS", label: "Poupança" },
                        { value: "SALARY", label: "Salário" },
                    ]}
                    value={form.bankAccountType ?? ""}
                    onValueChange={(v) => update("bankAccountType", v)}
                    clearable
                    wrapperClassName="sm:col-span-2"
                />
                <InputString
                    label="Chave Pix"
                    value={form.pixKey ?? ""}
                    onValueChange={(v) => update("pixKey", v)}
                    wrapperClassName="sm:col-span-3"
                />
            </FormSection>
            <FormSection id="dependentes" title="Dependentes">
                <AdmissionDependentsField
                    dependents={form.dependents ?? []}
                    onChange={(dependents) => update("dependents", dependents)}
                />
            </FormSection>
            <AddressFormSection
                id="endereco"
                title="Endereço"
                description="Residência principal informada na admissão. O CEP preenche os dados automaticamente. Se o CEP não for encontrado, o endereço pode ser informado manualmente."
                value={{
                    zipCode: form.zipCode,
                    stateId: form.stateId,
                    cityId: form.cityId,
                    street: form.street,
                    number: form.number,
                    district: form.district,
                    complement: form.complement,
                }}
                stateLabel={stateLabel}
                cityLabel={cityLabel}
                onChange={(address, labels) => {
                    setStateLabel(labels.stateLabel);
                    setCityLabel(labels.cityLabel);
                    setForm((prev) => ({ ...prev, ...address }));
                }}
            />
            <FormSection
                id="documentos"
                title="Documentos"
                description="Anexos pessoais vinculados ao processo de admissão."
                bodyClassName="!block"
            >
                <EntityAttachments
                    entityType="admission_process"
                    entityId={editingId}
                    linkRole="DOCUMENT"
                    documentTypeItems={admissionDocumentTypeItems}
                    sensitivePermission="admission:sensitive"
                    financialPermission="admission:financial"
                    deferUpload
                    pendingAttachments={pendingDocumentAttachments}
                    onPendingAttachmentsChange={setPendingDocumentAttachments}
                />
            </FormSection>
            <FormSection id="vinculo" title="Vínculo previsto" description="Contrato e alocação organizacional.">
                <InputDate
                    label="Data de início"
                    value={form.expectedStartDate}
                    onValueChange={updateExpectedStartDate}
                    wrapperClassName="sm:col-span-2"
                    required
                />
                <InputCurrency
                    label={isPj ? "Valor do contrato" : "Salário base"}
                    value={form.baseSalary != null ? String(form.baseSalary) : ""}
                    onValueChange={(v) => update("baseSalary", v)}
                    emitAsDecimal
                    wrapperClassName="sm:col-span-2"
                />
                {form.contractType === "CLT" ? (
                    <InputSelect
                        label="Período de experiência"
                        items={ADMISSION_EXPERIENCE_PERIOD_ITEMS}
                        value={form.experiencePeriod ?? ""}
                        onValueChange={(v) =>
                            update(
                                "experiencePeriod",
                                (v || undefined) as AdmissionProcessCreateDto["experiencePeriod"],
                            )
                        }
                        placeholder="Selecione"
                        wrapperClassName="sm:col-span-2"
                    />
                ) : null}
                {!isPj ? (
                    <>
                        <InputSelect
                            label="Carga horária"
                            items={WORKLOAD_SCHEDULE_ITEMS}
                            value={form.workloadSchedule ?? ""}
                            onValueChange={(v) => update("workloadSchedule", v)}
                            placeholder="Selecione"
                            wrapperClassName="sm:col-span-2"
                            required
                        />
                        <InputSelect
                            label="Escala"
                            items={workScheduleItems}
                            value={form.workScheduleId ?? ""}
                            onValueChange={(v) => update("workScheduleId", v)}
                            placeholder={
                                workSchedulesQuery.isLoading
                                    ? "Carregando escalas…"
                                    : "Selecione a escala vigente"
                            }
                            wrapperClassName="sm:col-span-2"
                        />
                    </>
                ) : null}
                {/*<InputString*/}
                {/*    label="ID empresa (opcional)"*/}
                {/*    value={form.companyId ?? ""}*/}
                {/*    onValueChange={(v) => update("companyId", v)}*/}
                {/*    wrapperClassName="sm:col-span-4"*/}
                {/*/>*/}
                <DepartmentPickerField
                    value={form.departmentId ?? ""}
                    onValueChange={(v) => {
                        update("departmentId", v);
                        update("jobPositionId", "");
                    }}
                    wrapperClassName="sm:col-span-4"
                />
                <JobPositionPickerField
                    value={form.jobPositionId ?? ""}
                    departmentId={form.departmentId}
                    onValueChange={(v) => update("jobPositionId", v)}
                    wrapperClassName="sm:col-span-4"
                />
            </FormSection>
            <FormSection
                id="contrato"
                title="Contrato"
                description="Datas do contrato e documentos assinados."
                bodyClassName="!block"
            >
                <div className="grid gap-4 sm:grid-cols-2 mb-3">
                    <InputDate
                        label="Data de início do contrato"
                        value={form.contractStartDate ?? ""}
                        onValueChange={(v) => update("contractStartDate", v)}
                        required
                    />
                    <InputDate
                        label="Fim do contrato"
                        value={form.contractEndDate ?? ""}
                        onValueChange={(v) => update("contractEndDate", v)}
                    />
                </div>
                <EntityAttachments
                    entityType="admission_process"
                    entityId={editingId}
                    linkRole="CONTRACT"
                    documentTypeItems={contractDocTypeItems}
                    sensitivePermission="admission:sensitive"
                    financialPermission="admission:financial"
                    emptyMessage="Nenhum documento de contrato anexado."
                    deferUpload
                    pendingAttachments={pendingContractAttachments}
                    onPendingAttachmentsChange={setPendingContractAttachments}
                />
            </FormSection>
            {isPj ? (
                <FormSection
                    id="recesso-contratual"
                    title="Recesso contratual"
                    description="Condição comercial prevista no contrato PJ; não corresponde a férias CLT."
                >
                    <InputSelect
                        label="O contrato prevê recesso?"
                        items={YES_NO_ITEMS}
                        value={String(form.recessEnabled ?? false)}
                        onValueChange={(v) => update("recessEnabled", v === "true")}
                        wrapperClassName="sm:col-span-2"
                    />
                    {form.recessEnabled ? (
                        <>
                            <InputString
                                label="Dias por ciclo"
                                value={String(form.recessTotalDaysPerCycle ?? "")}
                                onValueChange={(v) => update("recessTotalDaysPerCycle", v)}
                                required
                                wrapperClassName="sm:col-span-2"
                            />
                            <InputString
                                label="Duração do ciclo (meses)"
                                value={String(form.recessCycleMonths ?? "")}
                                onValueChange={(v) => update("recessCycleMonths", v)}
                                required
                                wrapperClassName="sm:col-span-2"
                            />
                            <InputString
                                label="Carência (meses)"
                                value={String(form.recessEligibilityAfterMonths ?? "")}
                                onValueChange={(v) => update("recessEligibilityAfterMonths", v)}
                                required
                                wrapperClassName="sm:col-span-2"
                            />
                            <InputSelect
                                label="Efeito no valor contratual"
                                items={RECESS_FINANCIAL_ITEMS}
                                value={form.recessFinancialMode ?? ""}
                                onValueChange={(v) =>
                                    update("recessFinancialMode", v as AdmissionProcessCreateDto["recessFinancialMode"])
                                }
                                required
                                wrapperClassName="sm:col-span-2"
                            />
                            {form.recessFinancialMode === "PROPORTIONAL" ? (
                                <InputString
                                    label="Percentual mantido"
                                    value={String(form.recessPaidPercentage ?? "")}
                                    onValueChange={(v) => update("recessPaidPercentage", v)}
                                    required
                                    wrapperClassName="sm:col-span-2"
                                />
                            ) : null}
                            <InputSelect
                                label="Permite fracionamento?"
                                items={YES_NO_ITEMS}
                                value={String(form.recessAllowSplit ?? false)}
                                onValueChange={(v) => update("recessAllowSplit", v === "true")}
                                wrapperClassName="sm:col-span-2"
                            />
                            {form.recessAllowSplit ? (
                                <>
                                    <InputString
                                        label="Máximo de parcelas"
                                        value={String(form.recessMaxSplitPeriods ?? "")}
                                        onValueChange={(v) => update("recessMaxSplitPeriods", v)}
                                        required
                                        wrapperClassName="sm:col-span-2"
                                    />
                                    <InputString
                                        label="Mínimo de dias por parcela"
                                        value={String(form.recessMinimumSplitDays ?? "")}
                                        onValueChange={(v) => update("recessMinimumSplitDays", v)}
                                        wrapperClassName="sm:col-span-2"
                                        required
                                    />
                                </>
                            ) : null}
                            <InputString
                                label="Antecedência mínima (dias)"
                                value={String(form.recessAdvanceNoticeDays ?? 0)}
                                onValueChange={(v) => update("recessAdvanceNoticeDays", v)}
                                wrapperClassName="sm:col-span-2"
                            />
                            <InputString
                                label="Cláusula ou observações"
                                value={form.recessNotes ?? ""}
                                onValueChange={(v) => update("recessNotes", v)}
                                wrapperClassName="sm:col-span-10"
                            />
                        </>
                    ) : null}
                </FormSection>
            ) : null}
            <FormSection
                id="observacoes"
                title="Observações"
                description="Notas internas sobre o processo de admissão."
            >
                <InputString
                    label="Observações internas"
                    value={form.notes ?? ""}
                    onValueChange={(v) => update("notes", v)}
                    wrapperClassName="sm:col-span-12"
                />
            </FormSection>
            {error ? <p className="text-sm font-medium text-error">{error}</p> : null}
        </CrudFormShell>
    );
}
