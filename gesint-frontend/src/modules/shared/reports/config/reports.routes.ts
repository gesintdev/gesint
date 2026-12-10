import type { AppRoute } from "@/modules/root/enum/ModuleEnum";
import { FileText } from "@/shared/components/icons";
import { customWorkspaceRoute } from "@/shared/routing";

export const dpReportRoutes: AppRoute[] = [
    customWorkspaceRoute({
        id: "dp-reports",
        href: "/reports/dp",
        label: "Relatórios",
        icon: FileText,
        permission: "dpreport:read",
        load: async () => import("@/modules/dp/report/components/DpReportsWorkspacePage"),
    }),
];

export const rhReportRoutes: AppRoute[] = [
    customWorkspaceRoute({
        id: "rh-reports",
        href: "/reports/rh",
        label: "Relatórios",
        icon: FileText,
        permission: "rhreport:read",
        load: async () => import("@/modules/rh/report/components/RhReportsWorkspacePage"),
    }),
];
