import { apiFetchBlob } from "@/shared/lib/api.client";

/** Sistema no endpoint do catálogo de relatórios do backend. */
export type ReportApiSystem = "dp" | "rh" | "gp";

export type PeriodReportFilter = {
    startDate: string;
    endDate: string;
    /** Só nos relatórios que aceitam um colaborador. Vazio = todos. */
    collaboratorId?: string;
};

class ReportService {
    /** PDF de um relatório do catálogo: `/api/v1/reports/{sistema}/{relatório}`. */
    generate(system: ReportApiSystem, key: string, filter?: PeriodReportFilter): Promise<Blob> {
        const params = new URLSearchParams();
        if (filter) {
            params.set("startDate", filter.startDate);
            params.set("endDate", filter.endDate);
            if (filter.collaboratorId) params.set("collaboratorId", filter.collaboratorId);
        }
        const search = params.size > 0 ? `?${params.toString()}` : "";
        return apiFetchBlob(`/api/v1/reports/${system}/${encodeURIComponent(key)}${search}`);
    }
}

export const reportService = new ReportService();
