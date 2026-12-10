import type { AppRoute } from "@/modules/root/enum/ModuleEnum";
import { ROUTE_PUBLIC_FULL } from "@/shared/auth/route-access";
import { LayoutDashboard } from "@/shared/components/icons";

export const dashboardRoutes: AppRoute[] = [
    {
        id: "dashboard",
        href: "/dashboard",
        label: "Painel",
        icon: LayoutDashboard,
        ...ROUTE_PUBLIC_FULL,
    },
];
