import { useSession } from "next-auth/react";

import { readPermissionsFromAccessToken } from "@/auth/access-token-claims";
import type { SystemScope } from "@/modules/cfg/settings/lib/access-menu-catalog";
import { systemScopeFromEnum } from "@/modules/cfg/settings/lib/access-menu-catalog";
import type { SystemEnum } from "@/modules/root/enum/SystemEnum";
import { moduleCoveredBySystemAdmin } from "@/shared/auth/permission-module-catalog";
import { useOptionalAppBootstrap } from "@/shared/components/providers/AppBootstrapProvider";

export function deriveWritePermission(readPermission?: string): string | undefined {
    if (!readPermission) return undefined;
    return readPermission.endsWith(":read") ? `${readPermission.slice(0, -":read".length)}:write` : undefined;
}

export function deriveDeletePermission(readPermission?: string): string | undefined {
    if (!readPermission) return undefined;
    return readPermission.endsWith(":read") ? `${readPermission.slice(0, -":read".length)}:delete` : undefined;
}

export function deriveExportPermission(readPermission?: string): string | undefined {
    if (!readPermission) return undefined;
    const moduleKey = readPermission.includes(":")
        ? readPermission.slice(0, readPermission.indexOf(":"))
        : readPermission;
    return moduleKey ? `${moduleKey}:export` : undefined;
}

export function hasPermission(granted: readonly string[] | null | undefined, permission?: string): boolean {
    if (!permission) return true;
    if (!granted?.length) return false;
    if (granted.includes("*")) return true;
    if (granted.includes(permission)) return true;
    // Perfil ADMIN do sistema (ADM:DP etc.): acesso total aos modulos daquele sistema.
    return moduleCoveredBySystemAdmin(granted, permission);
}

export function useSessionPermissions(): readonly string[] {
    const bootstrap = useOptionalAppBootstrap();
    const { data: session } = useSession();
    if (bootstrap?.bootstrap) {
        return bootstrap.bootstrap.permissions ?? [];
    }
    return session?.user?.permissions ?? readPermissionsFromAccessToken(session?.accessToken) ?? [];
}

export function useSessionSystemPermissions(): Record<string, string[]> | null {
    const bootstrap = useOptionalAppBootstrap();
    return bootstrap?.systemPermissions ?? null;
}

/**
 * Authorities concedidas por perfil do sistema (ou CFG). Sem claim no bootstrap, usa o flat.
 */
export function permissionsForSystemScope(
    flat: readonly string[],
    systemPermissions: Record<string, string[]> | null | undefined,
    scope: SystemScope,
): readonly string[] {
    if (!systemPermissions) {
        return flat;
    }
    return systemPermissions[scope] ?? [];
}

export function permissionsForSystem(
    flat: readonly string[],
    systemPermissions: Record<string, string[]> | null | undefined,
    system: SystemEnum | "CFG",
): readonly string[] {
    const scope: SystemScope = system === "CFG" ? "CFG" : systemScopeFromEnum(system);
    return permissionsForSystemScope(flat, systemPermissions, scope);
}

export function usePermissionsForSystem(system: SystemEnum | "CFG"): readonly string[] {
    const flat = useSessionPermissions();
    const systemPermissions = useSessionSystemPermissions();
    return permissionsForSystem(flat, systemPermissions, system);
}

export function useHasPermission(permission?: string): boolean {
    const permissions = useSessionPermissions();
    return hasPermission(permissions, permission);
}
