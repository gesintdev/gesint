import type { AppRoute } from "@/modules/root/enum/ModuleEnum";
import { Activity, FileText } from "@/shared/components/icons";
import { customWorkspaceRoute } from "@/shared/routing";

/** Gestão de Ponto › Relatórios. */
export const timeReportRoutes: AppRoute[] = [
    customWorkspaceRoute({
        id: "gp-reports",
        href: "/reports/gp",
        label: "Relatórios",
        icon: FileText,
        permission: "gpreport:read",
        load: () => import("@/modules/gp/report/components/GpReportsWorkspacePage"),
    }),
    customWorkspaceRoute({
        id: "attendance-status",
        href: "/attendance/status",
        label: "Status dos colaboradores",
        icon: Activity,
        permission: "attendancestatus:read",
        load: () => import("@/modules/gp/report/components/TimeStatusReportPage"),
    }),
];
