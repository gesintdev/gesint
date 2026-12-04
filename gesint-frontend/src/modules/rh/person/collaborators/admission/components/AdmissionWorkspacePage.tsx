"use client";

import { lazy, Suspense, useEffect, useMemo, useState } from "react";

import { admissionprocessKeys } from "@/modules/rh/person/collaborators/admission/admission.query";
import { admissionprocessService } from "@/modules/rh/person/collaborators/admission/services/admission-process.service";
import { SystemEnum } from "@/modules/root/enum/SystemEnum";
import {
    type CrudExtraTab,
    useCrudExtraTabs,
    useCrudScreen,
} from "@/shared/components/crud/CrudScreen";
import { TabbedCrudPage } from "@/shared/components/layout/TabbedCrudPage";
import { useActiveSystem } from "@/shared/context/ActiveSystemContext";
import { useBranchScopedDetailQuery } from "@/shared/hooks/useBranchScopedDetailQuery";
import { useWorkspaceTabOptional } from "@/shared/workspace/WorkspaceTabContext";

const List = lazy(() =>
    import("@/modules/rh/person/collaborators/admission/components/AdmissionProcessListClient").then((m) => ({
        default: m.AdmissionProcessListClient,
    })),
);
const Form = lazy(() =>
    import("@/modules/rh/person/collaborators/admission/components/AdmissionProcessFormClient").then((m) => ({
        default: m.AdmissionProcessFormClient,
    })),
);
const OccupationalExams = lazy(() =>
    import("@/modules/rh/person/collaborators/admission/components/AdmissionOccupationalExamTab").then((m) => ({
        default: m.AdmissionOccupationalExamTab,
    })),
);
const VacationHistory = lazy(() =>
    import("@/modules/rh/person/collaborators/admission/components/AdmissionVacationHistoryTab").then((m) => ({
        default: m.AdmissionVacationHistoryTab,
    })),
);
const AbsenceHistory = lazy(() =>
    import("@/modules/rh/person/collaborators/admission/components/AdmissionAbsenceHistoryTab").then((m) => ({
        default: m.AdmissionAbsenceHistoryTab,
    })),
);
const Pipeline = lazy(() =>
    import("@/modules/rh/person/collaborators/admission/components/AdmissionPipelineTab").then((m) => ({
        default: m.AdmissionPipelineTab,
    })),
);

function AdmissionHistoryExtraTabsController() {
    const { editingId } = useCrudScreen();
    const { activeSystem } = useActiveSystem();
    // Aba do DP: aberta com o rail no DP ou de outra tela já como DP (ex.: Admissão a partir do GP).
    const tabSystem = useWorkspaceTabOptional()?.tab.system;
    const openedInDp = activeSystem === SystemEnum.DP || tabSystem === SystemEnum.DP;
    // Se a aba de Admissao foi montada no DP, Acompanhamento permanece ao trocar o rail para RH.
    const [pipelineUnlocked, setPipelineUnlocked] = useState(() => openedInDp);
    useEffect(() => {
        if (openedInDp) {
            setPipelineUnlocked(true);
        }
    }, [openedInDp]);

    const admissionQuery = useBranchScopedDetailQuery(
        admissionprocessKeys.detail(editingId ?? ""),
        () => admissionprocessService.getById(editingId!),
        { enabled: Boolean(editingId) },
    );
    const collaboratorId = admissionQuery.data?.collaboratorId;

    const extraTabs = useMemo((): CrudExtraTab[] => {
        const tabs: CrudExtraTab[] = [];

        // Acompanhamento e tipicamente do DP; se a aba foi aberta no DP, permanece ao trocar para RH.
        if (pipelineUnlocked) {
            tabs.push({
                id: "pipeline",
                label: "Acompanhamento",
                placement: "leading",
                initial: true,
                permission: "admission:pipeline",
                content: (
                    <Suspense fallback={null}>
                        <Pipeline />
                    </Suspense>
                ),
            });
        }

        // Exames: aba de workspace (ao lado de Editar), nao passo do formulario.
        // Aparece assim que ha admissão em edição; o conteudo trata colaborador ausente.
        if (editingId) {
            tabs.push({
                id: "occupational-exams",
                label: "Exames",
                permission: "occupationalexam:read",
                visibleWhenEditing: true,
                content: (
                    <Suspense fallback={null}>
                        <OccupationalExams />
                    </Suspense>
                ),
            });
        }

        if (!editingId || !collaboratorId) return tabs;

        tabs.push({
            id: "vacation-history",
            label: "Férias",
            permission: "leave:read",
            content: (
                <Suspense fallback={null}>
                    <VacationHistory />
                </Suspense>
            ),
        });
        tabs.push({
            id: "absence-history",
            label: "Afastamento",
            permission: "leave:read",
            content: (
                <Suspense fallback={null}>
                    <AbsenceHistory />
                </Suspense>
            ),
        });
        return tabs;
    }, [pipelineUnlocked, collaboratorId, editingId]);

    useCrudExtraTabs(extraTabs);
    return null;
}

export function AdmissionWorkspacePage() {
    return (
        <TabbedCrudPage
            routeId="collaborator-admission"
            href="/collaborator/admission"
            routeLabel="Admissão"
            tabShortLabel="Adm"
            fieldTabName="fullName"
            list={
                <Suspense fallback={null}>
                    <List />
                </Suspense>
            }
            form={
                <Suspense fallback={null}>
                    <Form />
                </Suspense>
            }
            extraTabsController={<AdmissionHistoryExtraTabsController />}
        />
    );
}
