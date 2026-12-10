import type { AppRoute } from "@/modules/root/enum/ModuleEnum";
import type { RoutePublicAccess } from "@/shared/auth/route-access";
import type { AppIcon } from "@/shared/components/icons";
import type { WorkspacePageLoader } from "@/shared/workspace/workspace-page.types";

export type CustomWorkspaceRouteConfig = {
    id: string;
    href: string;
    label: string;
    icon: AppIcon;
    permission?: string;
    permissionsAny?: string[];
    publicAccess?: RoutePublicAccess;
    load: WorkspacePageLoader;
};

export function customWorkspaceRoute(config: CustomWorkspaceRouteConfig): AppRoute {
    return {
        id: config.id,
        href: config.href,
        label: config.label,
        icon: config.icon,
        permission: config.permission,
        permissionsAny: config.permissionsAny,
        publicAccess: config.publicAccess,
        workspaceLoader: config.load,
    };
}
