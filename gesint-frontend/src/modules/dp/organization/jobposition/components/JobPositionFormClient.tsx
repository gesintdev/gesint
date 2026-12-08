"use client";

import {useMutation, useQueryClient} from "@tanstack/react-query";
import clsx from "clsx";
import {type SubmitEvent, useCallback, useEffect, useId, useState} from "react";
import {toast} from "sonner";

import {DepartmentPickerField} from "@/modules/dp/organization/department/components/DepartmentPickerField";
import {
    JobPositionBehavioralProfileSection
} from "@/modules/dp/organization/jobposition/behavioralprofile/components/JobPositionBehavioralProfileSection";
import type {
    JobPositionBehavioralTraitKey
} from "@/modules/dp/organization/jobposition/behavioralprofile/dto/job-position-behavioral-profile.dto";
import {
    emptyBehavioralTraits
} from "@/modules/dp/organization/jobposition/behavioralprofile/lib/job-position-behavioral-profile.options";
import {
    JobPositionCompetencySection
} from "@/modules/dp/organization/jobposition/competency/components/JobPositionCompetencySection";
import type {JobPositionCompetencyCreateDto} from "@/modules/dp/organization/jobposition/competency/dto/job-position-competency.dto";
import type {JobPositionCreateDto, JobPositionNature} from "@/modules/dp/organization/jobposition/dto/jobposition.dto";
import {JOBPOSITION_CLIENT_MESSAGES} from "@/modules/dp/organization/jobposition/exceptions/jobposition.messages";
import {jobpositionKeys} from "@/modules/dp/organization/jobposition/jobposition.query";
import {JOB_POSITION_NATURE_ITEMS} from "@/modules/dp/organization/jobposition/lib/job-position.options";
import {
    emptyJobPositionForm,
    jobpositionFormToRequest,
    jobpositionToFormDto,
} from "@/modules/dp/organization/jobposition/lib/jobposition.mapper";
import {
    JobPositionSalaryTableSection
} from "@/modules/dp/organization/jobposition/salarytable/components/JobPositionSalaryTableSection";
import type {JobPositionSalaryTableCreateDto} from "@/modules/dp/organization/jobposition/salarytable/dto/job-position-salary-table.dto";
import {cboOccupationService} from "@/modules/dp/organization/jobposition/services/cbo-occupation.service";
import {jobpositionService} from "@/modules/dp/organization/jobposition/services/jobposition.service";
import {BranchRecordScopeField} from "@/shared/components/crud/BranchRecordScopeField";
import {CrudFormShell} from "@/shared/components/crud/CrudFormShell";
import {useCrudScreen} from "@/shared/components/crud/CrudScreen";
import {useTrackedCrudFormDirty} from "@/shared/components/crud/useTrackedCrudFormDirty";
import {Button} from "@/shared/components/ui/Button";
import {FormSection} from "@/shared/components/ui/FormSection";
import {InputSelect, InputSelectAutocomplete, InputString} from "@/shared/components/ui/input/index";
import {fieldClass, InputFieldChrome} from "@/shared/components/ui/input/InputFieldChrome";
import {SkeletonStack} from "@/shared/components/ui/SkeletonStack";
import {useActiveBranch} from "@/shared/context/ActiveBranchContext";
import {ExceptionCapture} from "@/shared/exceptions";
import {useBranchScopedDetailQuery} from "@/shared/hooks/useBranchScopedDetailQuery";

type JobPositionTextareaProps = {
    label: string;
    value: string;
    onValueChange: (value: string) => void;
    wrapperClassName?: string;
};

function JobPositionTextarea({label, value, onValueChange, wrapperClassName}: JobPositionTextareaProps) {
    const autoId = useId();
    const id = `job-position-text-${autoId}`;

    return (
        <InputFieldChrome label={label} id={id} wrapperClassName={wrapperClassName}>
            <textarea
                id={id}
                rows={5}
                value={value}
                onChange={(event) => onValueChange(event.target.value)}
                className={clsx("gesint-field gesint-textarea w-full", fieldClass())}
            />
        </InputFieldChrome>
    );
}

export function JobPositionFormClient() {
    const {editingId, isEditing, goToList, showSavedRecord} = useCrudScreen();
    const {activeBranchId} = useActiveBranch();
    const queryClient = useQueryClient();
    const [form, setForm] = useState<JobPositionCreateDto>(() => emptyJobPositionForm(activeBranchId));
    const [cboLabel, setCboLabel] = useState("");
    const [error, setError] = useState<string | null>(null);
    const detailQuery = useBranchScopedDetailQuery(
        jobpositionKeys.detail(editingId ?? ""),
        () => jobpositionService.getById(editingId!),
        {enabled: isEditing && Boolean(editingId)},
    );

    useEffect(() => {
        if (!isEditing) {
            setForm(emptyJobPositionForm(activeBranchId));
            setCboLabel("");
            setError(null);
            return;
        }

        if (detailQuery.data) {
            const nextForm = jobpositionToFormDto(detailQuery.data);
            setForm(nextForm);
            setCboLabel(nextForm.cboCode ?? "");
            setError(null);
        }
    }, [isEditing, detailQuery.data, activeBranchId]);

    useEffect(() => {
        const code = form.cboCode?.trim() ?? "";
        if (!code) {
            setCboLabel("");
            return;
        }

        let cancelled = false;
        void cboOccupationService.findByCode(code).then((option) => {
            if (cancelled) return;
            setCboLabel(option ? cboOccupationService.formatLabel(option) : code);
        });
        return () => {
            cancelled = true;
        };
    }, [form.cboCode]);
    useTrackedCrudFormDirty({
        form,
        isEditing,
        detailData: detailQuery.data,
        toFormDto: jobpositionToFormDto,
        getEmptyForm: () => emptyJobPositionForm(activeBranchId),
    });

    const saveMutation = useMutation({
        mutationFn: async (dto: JobPositionCreateDto) => {
            if (isEditing && editingId) return jobpositionService.update(editingId, dto);
            return jobpositionService.create(dto);
        },
        onSuccess: async (saved) => {
            toast.success(isEditing ? "Cargo atualizado(a)" : "Cargo cadastrado(a)");
            await queryClient.invalidateQueries({queryKey: jobpositionKeys.all});
            void showSavedRecord(saved.id, saved);
        },
        onError: (err: unknown) => {
            const ex = ExceptionCapture.handle(err, {
                fallbackMessage: JOBPOSITION_CLIENT_MESSAGES.JOBPOSITION_SAVE_FAILED,
            });
            setError(ex.displayMessage);
        },
    });
    const update = <K extends keyof JobPositionCreateDto>(field: K, value: JobPositionCreateDto[K]) => {
        setForm((prev) => ({...prev, [field]: value}));
    };
    // Estável: o arraste do range chama a cada pixel e a seção (memo) depende dessa referência.
    const updateCompetencies = useCallback((competencies: JobPositionCompetencyCreateDto[]) => {
        setForm((prev) => ({...prev, competencies}));
    }, []);
    const updateSalaryTable = useCallback((salaryTable: JobPositionSalaryTableCreateDto | null) => {
        setForm((prev) => ({...prev, salaryTable}));
    }, []);
    const updateBehavioralTrait = useCallback((key: JobPositionBehavioralTraitKey, value: number) => {
        setForm((prev) => ({
            ...prev,
            behavioralProfile: {...(prev.behavioralProfile ?? emptyBehavioralTraits()), [key]: value},
        }));
    }, []);
    const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        saveMutation.mutate(jobpositionFormToRequest(
            form,
            Boolean(detailQuery.data?.behavioralProfile),
            !isEditing,
        ));
    };

    if (isEditing && detailQuery.isLoading) {
        return (
            <SkeletonStack count={4} padded/>
        );
    }

    if (isEditing && detailQuery.isError && !saveMutation.isPending) {
        return (
            <div className="p-5">
                <p className="text-sm font-medium text-error">
                    {ExceptionCapture.displayMessage(
                        detailQuery.error,
                        JOBPOSITION_CLIENT_MESSAGES.JOBPOSITION_LOAD_FAILED,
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
        >
            <FormSection id="cadastro" title="Cargo">
                <InputString
                    label="Título do cargo"
                    value={form.title ?? ""}
                    onValueChange={(v) => update("title", v)}
                    required
                    wrapperClassName="sm:col-span-12"
                />
                <BranchRecordScopeField
                    companyId={form.companyId}
                    onChange={(companyId) => update("companyId", companyId)}
                    wrapperClassName="sm:col-span-6"
                />
                <DepartmentPickerField
                    value={form.departmentId ?? ""}
                    onValueChange={(v) => update("departmentId", v || undefined)}
                    wrapperClassName="sm:col-span-6"
                />
                <InputSelect
                    label="Natureza do cargo"
                    items={JOB_POSITION_NATURE_ITEMS}
                    value={form.nature ?? ""}
                    onValueChange={(v) => update("nature", (v || undefined) as JobPositionNature | undefined)}
                    wrapperClassName="sm:col-span-6"
                />
                <InputSelectAutocomplete
                    label="Código CBO"
                    value={form.cboCode ?? ""}
                    selectedLabel={cboLabel}
                    onSearch={(query, page) => cboOccupationService.search(query, page)}
                    onValueChange={(value, item) => {
                        update("cboCode", value || undefined);
                        setCboLabel(item?.label ?? value);
                    }}
                    remoteMinChars={0}
                    placeholder="Busque por código ou ocupação..."
                    wrapperClassName="sm:col-span-6"
                />
                <JobPositionTextarea
                    label="Responsabilidades e atribuições"
                    value={form.responsibilities ?? ""}
                    onValueChange={(v) => update("responsibilities", v)}
                    wrapperClassName="sm:col-span-6"
                />
                <JobPositionTextarea
                    label="Requisitos do cargo"
                    value={form.requirements ?? ""}
                    onValueChange={(v) => update("requirements", v)}
                    wrapperClassName="sm:col-span-6"
                />
            </FormSection>

            <JobPositionCompetencySection
                jobPositionId={isEditing ? editingId : null}
                pendingItems={form.competencies}
                onPendingItemsChange={updateCompetencies}
            />

            <JobPositionBehavioralProfileSection
                value={form.behavioralProfile ?? emptyBehavioralTraits()}
                onTraitChange={updateBehavioralTrait}
                disabled={saveMutation.isPending}
            />

            <JobPositionSalaryTableSection
                jobPositionId={isEditing ? editingId : null}
                pendingTable={form.salaryTable}
                onPendingTableChange={updateSalaryTable}
            />

            {error ? <p className="text-sm font-medium text-error">{error}</p> : null}
        </CrudFormShell>
    );
}
