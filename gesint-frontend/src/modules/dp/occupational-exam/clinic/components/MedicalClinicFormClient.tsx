"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";

import type { MedicalClinicCreateDto } from "@/modules/dp/occupational-exam/clinic/dto/medical-clinic.dto";
import {
    emptyMedicalClinicForm,
    medicalClinicToFormDto,
    medicalClinicToRequestDto,
} from "@/modules/dp/occupational-exam/clinic/lib/medical-clinic.mapper";
import { medicalClinicKeys } from "@/modules/dp/occupational-exam/clinic/medical-clinic.query";
import { medicalClinicService } from "@/modules/dp/occupational-exam/clinic/services/medical-clinic.service";
import { OCCUPATIONAL_EXAM_CLIENT_MESSAGES } from "@/modules/dp/occupational-exam/exceptions/occupational-exam.messages";
import {CrudFormLoadError} from "@/shared/components/crud/CrudFormLoadError";
import { CrudFormShell } from "@/shared/components/crud/CrudFormShell";
import { useCrudScreen } from "@/shared/components/crud/CrudScreen";
import { useTrackedCrudFormDirty } from "@/shared/components/crud/useTrackedCrudFormDirty";
import { AddressFormSection } from "@/shared/components/form/AddressFormSection";
import { FormSection } from "@/shared/components/ui/FormSection";
import { InputCNPJ, InputDate, InputPhone, InputString } from "@/shared/components/ui/input/index";
import { SkeletonStack } from "@/shared/components/ui/SkeletonStack";
import { ExceptionCapture } from "@/shared/exceptions";
import { useCnpjLookup } from "@/shared/hooks/useCnpjLookup";
import { isValidCnpj } from "@/shared/lib/input/cnpj";
import type { CnpjLookup } from "@/shared/services/address.service";

export function MedicalClinicFormClient() {
    const { editingId, isEditing, goToList, showSavedRecord } = useCrudScreen();
    const queryClient = useQueryClient();
    const [form, setForm] = useState<MedicalClinicCreateDto>(emptyMedicalClinicForm);
    const [stateLabel, setStateLabel] = useState("");
    const [cityLabel, setCityLabel] = useState("");
    const [error, setError] = useState<string | null>(null);

    // Cadastro novo: o CNPJ completo traz razão social, contato e endereço da base pública.
    const cnpjLookup = useCnpjLookup({
        onFound: (result: CnpjLookup) => {
            setForm((prev) => ({
                ...prev,
                corporateName: result.legalName || prev.corporateName,
                phone: result.phones[0] || prev.phone,
                email: result.contactEmail || prev.email,
                zipCode: result.zipCode || prev.zipCode,
                street: result.street || prev.street,
                number: result.number || prev.number,
                complement: result.complement || prev.complement,
                district: result.district || prev.district,
                stateId: result.stateId || prev.stateId,
                cityId: result.cityId || prev.cityId,
            }));
            if (result.stateId && result.cityId) {
                setStateLabel(result.stateCode ?? "");
                setCityLabel(result.cityName ?? "");
            }
        },
        onNotFound: (cnpj) => {
            setForm({ ...emptyMedicalClinicForm(), cnpj });
            setStateLabel("");
            setCityLabel("");
        },
    });

    const detailQuery = useQuery({
        queryKey: medicalClinicKeys.detail(editingId ?? ""),
        queryFn: () => medicalClinicService.getById(editingId!),
        enabled: isEditing && Boolean(editingId),
    });

    const resetCnpjLookup = cnpjLookup.reset;

    useEffect(() => {
        if (!isEditing) {
            setForm(emptyMedicalClinicForm());
            resetCnpjLookup();
            setStateLabel("");
            setCityLabel("");
            setError(null);
            return;
        }
        if (detailQuery.data) {
            setForm(medicalClinicToFormDto(detailQuery.data));
            setStateLabel(detailQuery.data.stateCode ?? "");
            setCityLabel(detailQuery.data.cityName ?? "");
            setError(null);
        }
    }, [isEditing, detailQuery.data, resetCnpjLookup]);
    useTrackedCrudFormDirty({
        form,
        isEditing,
        detailData: detailQuery.data,
        toFormDto: medicalClinicToFormDto,
        getEmptyForm: () => emptyMedicalClinicForm(),
    });

    const saveMutation = useMutation({
        mutationFn: async (dto: MedicalClinicCreateDto) => {
            const payload = medicalClinicToRequestDto(dto);
            if (isEditing && editingId) return medicalClinicService.update(editingId, payload);
            return medicalClinicService.create(payload);
        },
        onSuccess: async (saved) => {
            await queryClient.invalidateQueries({ queryKey: medicalClinicKeys.all });
            if (editingId) {
                await queryClient.invalidateQueries({ queryKey: medicalClinicKeys.detail(editingId) });
            }
            toast.success(isEditing ? "Clinica atualizada" : "Clinica cadastrada");
            void showSavedRecord(saved.id, saved);
        },
        onError: (err: unknown) => {
            const ex = ExceptionCapture.handle(err, {
                fallbackMessage: OCCUPATIONAL_EXAM_CLIENT_MESSAGES.CLINIC_SAVE_FAILED,
            });
            setError(ex.displayMessage);
        },
    });

    const update = <K extends keyof MedicalClinicCreateDto>(field: K, value: MedicalClinicCreateDto[K]) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        if (!form.corporateName.trim()) {
            setError("Informe a razao social.");
            return;
        }
        if (!isValidCnpj(form.cnpj)) {
            setError("Informe um CNPJ valido.");
            return;
        }
        saveMutation.mutate(form);
    };

    if (isEditing && detailQuery.isLoading) {
        return (
            <SkeletonStack count={4} padded />
        );
    }

    if (isEditing && detailQuery.isError) {
        return (
            <CrudFormLoadError message={ExceptionCapture.displayMessage(
                        detailQuery.error,
                        OCCUPATIONAL_EXAM_CLIENT_MESSAGES.CLINIC_LOAD_FAILED,
                    )} onBack={goToList} />
        );
    }

    return (
        <CrudFormShell
            onSubmit={handleSubmit}
            submitting={saveMutation.isPending}
        >
            <FormSection id="dados" title="Dados da clínica" description="Cadastro da clínica credenciada para exames.">
                <InputCNPJ
                    label="CNPJ"
                    value={form.cnpj}
                    onValueChange={(v) => {
                        update("cnpj", v);
                        if (!isEditing) void cnpjLookup.lookup(v);
                    }}
                    loading={cnpjLookup.loading}
                    hint={isEditing ? undefined : cnpjLookup.loading ? "Consultando CNPJ..." : "Busca os dados da clínica automaticamente."}
                    required
                    wrapperClassName="sm:col-span-4"
                />
                <InputString
                    label="Razao social"
                    value={form.corporateName}
                    onValueChange={(v) => update("corporateName", v)}
                    required
                    wrapperClassName="sm:col-span-8"
                />
                <InputPhone
                    label="Telefone"
                    value={form.phone ?? ""}
                    onValueChange={(v) => update("phone", v)}
                    wrapperClassName="sm:col-span-4"
                />
                <InputString
                    label="E-mail"
                    value={form.email ?? ""}
                    onValueChange={(v) => update("email", v)}
                    wrapperClassName="sm:col-span-4"
                />
                <InputDate
                    label="Credenciamento valido ate"
                    value={form.accreditationValidUntil ?? ""}
                    onValueChange={(v) => update("accreditationValidUntil", v)}
                    wrapperClassName="sm:col-span-4"
                />
                <InputString
                    label="Exames oferecidos"
                    value={form.examsOffered ?? ""}
                    onValueChange={(v) => update("examsOffered", v)}
                    wrapperClassName="sm:col-span-12"
                />
            </FormSection>
            <AddressFormSection
                id="endereco"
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
                disabled={saveMutation.isPending}
                onChange={(address, labels) => {
                    setStateLabel(labels.stateLabel);
                    setCityLabel(labels.cityLabel);
                    setForm((prev) => ({ ...prev, ...address }));
                }}
            />
            {error ? <p className="text-sm font-medium text-error">{error}</p> : null}
        </CrudFormShell>
    );
}
