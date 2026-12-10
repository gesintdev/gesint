import type { AppRoute } from "@/modules/root/enum/ModuleEnum";
import type { RoutePublicAccess } from "@/shared/auth/route-access";
import type { AppIcon } from "@/shared/components/icons";

export type RouteGroupConfig = {
    id: string;
    label: string;
    icon: AppIcon;
    /** Abreviação exibida antes do nome das abas dos filhos (ex.: "Recrut. › Vaga"). */
    tabShortLabel?: string;
    permission?: string;
    publicAccess?: RoutePublicAccess;
    children: AppRoute[];
};

export function routeGroup(config: RouteGroupConfig): AppRoute {
    return {
        id: config.id,
        label: config.label,
        icon: config.icon,
        tabShortLabel: config.tabShortLabel,
        permission: config.permission,
        publicAccess: config.publicAccess,
        children: config.children,
    };
}
