import type { AppRoute } from "@/modules/root/enum/ModuleEnum";
import { Activity } from "@/shared/components/icons";
import { customWorkspaceRoute } from "@/shared/routing";

/** Gestão de Ponto › Relatórios. */
export const timeReportRoutes: AppRoute[] = [
    customWorkspaceRoute({
        id: "attendance-status",
        href: "/attendance/status",
        label: "Status dos colaboradores",
        icon: Activity,
        permission: "attendancestatus:read",
        load: () => import("@/modules/gp/report/components/TimeStatusReportPage"),
    }),
];
