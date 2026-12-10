import type { AppRoute } from "@/modules/root/enum/ModuleEnum";
import { SlidersHorizontal } from "@/shared/components/icons";
import { customWorkspaceRoute } from "@/shared/routing";

/** Gestão de Ponto › Configurações (as escalas continuam em CFG). */
export const timeSettingsRoutes: AppRoute[] = [
    customWorkspaceRoute({
        id: "attendance-settings",
        href: "/attendance/settings",
        label: "Preferências de ponto",
        icon: SlidersHorizontal,
        permission: "attendancesettings:read",
        load: () => import("@/modules/gp/settings/components/TimeSettingsPage"),
    }),
];
