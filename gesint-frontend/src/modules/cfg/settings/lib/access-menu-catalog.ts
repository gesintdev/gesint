import { getNavSectionsForSystem, SETTINGS_NAV_SECTIONS } from "@/config/routes";
import type { AppRoute, NavSection } from "@/modules/root/enum/ModuleEnum";
import { SystemEnum, SystemEnumHelper } from "@/modules/root/enum/SystemEnum";
import type { AppIcon } from "@/shared/components/icons";
import { Settings } from "@/shared/components/icons";
import type { SelectItem } from "@/shared/components/ui/input/select-item.types";

const ROUTE_MODULE_MAP: Record<string, string> = {
    departments: "department",
    "job-positions": "jobposition",
    users: "user",
    roles: "role",
    permissions: "role",
    "collaborator-admission": "admission",
    "collaborator-people": "collaborator",
    performance: "performance",
    offboarding: "offboarding",
    "exit-interview": "exitinterview",
    attendance: "attendance",
    "attendance-requests": "attendancerequest",
    "hour-bank": "hourbank",
    timesheets: "timesheet",
    leave: "leave",
    "leave-absence": "leave",
    "leave-vacation": "leave",
    "payroll-run": "payroll",
    "payroll-event": "payrollevent",
    payslip: "payslip",
    "payment-period": "payment",
    "payment-batch": "payment",
    "benefit-plan": "benefit",
    "benefit-enrollment": "benefitenrollment",
    tax: "tax",
    companies: "company",
};

export function resolvePermissionModule(route: AppRoute): string | null {
    const modules = resolvePermissionModules(route);
    return modules[0] ?? null;
}

/** Módulos de permissão associados a uma rota (permission / permissionsAny / mapa legado). */
export function resolvePermissionModules(route: AppRoute): string[] {
    if (route.permission) {
        const permissionModule = route.permission.split(":")[0];
        return permissionModule ? [permissionModule] : [];
    }
    if (route.permissionsAny?.length) {
        return [
            ...new Set(
                route.permissionsAny
                    .map((permission) => permission.split(":")[0])
                    .filter((module): module is string => Boolean(module)),
            ),
        ];
    }
    const mapped = ROUTE_MODULE_MAP[route.id];
    return mapped ? [mapped] : [];
}

function filterPermissionRoutes(routes: AppRoute[]): AppRoute[] {
    const result: AppRoute[] = [];
    for (const route of routes) {
        if (route.children?.length) {
            const children = filterPermissionRoutes(route.children);
            if (children.length > 0) {
                result.push({ ...route, children });
            }
            continue;
        }

        if (resolvePermissionModules(route).length > 0) {
            result.push(route);
        }
    }
    return result;
}

export function getPermissionNavSections(scope: SystemScope): NavSection[] {
    const sections = scope === "CFG" ? SETTINGS_NAV_SECTIONS : getNavSectionsForSystem(systemEnumFromScope(scope));
    return sections
        .map((section) => ({
            ...section,
            routes: filterPermissionRoutes(section.routes),
        }))
        .filter((section) => section.routes.length > 0);
}

export function findFirstPermissionRoute(sections: NavSection[]): AppRoute | null {
    for (const section of sections) {
        const route = findFirstInRoutes(section.routes);
        if (route) return route;
    }
    return null;
}

function findFirstInRoutes(routes: AppRoute[]): AppRoute | null {
    for (const route of routes) {
        if (route.children?.length) {
            const nested = findFirstInRoutes(route.children);
            if (nested) return nested;
        } else if (resolvePermissionModules(route).length > 0) {
            return route;
        }
    }
    return null;
}

export function parentGroupIdsForRoute(sections: NavSection[], routeId: string): string[] {
    for (const section of sections) {
        const parents = findParentIds(section.routes, routeId, []);
        if (parents) return parents;
    }
    return [];
}

function findParentIds(routes: AppRoute[], routeId: string, ancestors: string[]): string[] | null {
    for (const route of routes) {
        if (route.id === routeId) {
            return ancestors;
        }

        if (route.children?.length) {
            const nested = findParentIds(route.children, routeId, [...ancestors, route.id]);
            if (nested) return nested;
        }
    }
    return null;
}

export type SystemScope = "CFG" | "DP" | "RH" | "CONTABILIDADE" | "PONTO";

export type SystemScopeInfos = {
    name: string;
    acronym: string;
    icon: AppIcon;
};

const SYSTEM_SCOPE_LABELS: Record<SystemScope, string> = {
    CFG: "Configurações (CFG)",
    DP: "Departamento Pessoal (DP)",
    RH: "Recursos Humanos (RH)",
    CONTABILIDADE: "Contabilidade (CTB)",
    PONTO: "Gestão de Ponto (GP)",
};

const SYSTEM_SCOPE_SHORT_LABELS: Record<SystemScope, string> = {
    CFG: "CFG",
    DP: "DP",
    RH: "RH",
    CONTABILIDADE: "CTB",
    PONTO: "GP",
};

export function systemScopeFromEnum(system: SystemEnum): SystemScope {
    if (system === SystemEnum.DP) return "DP";
    if (system === SystemEnum.CONTABILIDADE) return "CONTABILIDADE";
    if (system === SystemEnum.PONTO) return "PONTO";
    return "RH";
}

export function systemEnumFromScope(scope: SystemScope): SystemEnum {
    if (scope === "DP") return SystemEnum.DP;
    if (scope === "CONTABILIDADE") return SystemEnum.CONTABILIDADE;
    if (scope === "PONTO") return SystemEnum.PONTO;
    return SystemEnum.RH;
}

/** Escopos atribuíveis a perfis/usuários: CFG + sistemas de domínio do rail. */
export const ASSIGNABLE_SYSTEM_SCOPES: SystemScope[] = [
    "CFG",
    ...SystemEnumHelper.getSortedSystems().map(systemScopeFromEnum),
];

export function systemScopeLabel(scope: SystemScope): string {
    return SYSTEM_SCOPE_LABELS[scope];
}

export function systemScopeShortLabel(scope: SystemScope): string {
    return SYSTEM_SCOPE_SHORT_LABELS[scope];
}

export function systemScopeInfos(scope: SystemScope): SystemScopeInfos {
    if (scope === "CFG") {
        return {
            name: "Configurações",
            acronym: "CFG",
            icon: Settings,
        };
    }
    const infos = SystemEnumHelper.getById(systemEnumFromScope(scope));
    return {
        name: infos.name,
        acronym: infos.acronym,
        icon: infos.icon,
    };
}

export function assignableSystemSelectItems(): SelectItem[] {
    return ASSIGNABLE_SYSTEM_SCOPES.map((scope) => ({
        value: scope,
        label: systemScopeLabel(scope),
    }));
}

export function assignableSystemFilterItems(): Array<{ value: SystemScope | "ALL"; label: string }> {
    return [
        { value: "ALL", label: "Todos" },
        ...ASSIGNABLE_SYSTEM_SCOPES.map((scope) => ({
            value: scope as SystemScope | "ALL",
            label: systemScopeShortLabel(scope),
        })),
    ];
}

export function routeHasMarkedPermissions(route: AppRoute, markedModules: ReadonlySet<string>): boolean {
    if (route.children?.length) {
        return route.children.some((child) => routeHasMarkedPermissions(child, markedModules));
    }
    return resolvePermissionModules(route).some((permissionModule) => markedModules.has(permissionModule));
}

export function collectMarkedRouteIds(sections: NavSection[], markedModules: ReadonlySet<string>): Set<string> {
    const ids = new Set<string>();
    const walk = (routes: AppRoute[]) => {
        for (const route of routes) {
            if (route.children?.length) {
                walk(route.children);
                if (routeHasMarkedPermissions(route, markedModules)) {
                    ids.add(route.id);
                }
                continue;
            }
            if (resolvePermissionModules(route).some((permissionModule) => markedModules.has(permissionModule))) {
                ids.add(route.id);
            }
        }
    };
    for (const section of sections) {
        walk(section.routes);
    }
    return ids;
}

/** Menus folha (com módulos de permissão) sob uma rota ou árvore. */
export function collectPermissionLeafRoutes(routes: AppRoute[]): AppRoute[] {
    const leaves: AppRoute[] = [];
    const walk = (items: AppRoute[]) => {
        for (const route of items) {
            if (route.children?.length) {
                walk(route.children);
                continue;
            }
            if (resolvePermissionModules(route).length > 0) {
                leaves.push(route);
            }
        }
    };
    walk(routes);
    return leaves;
}

export function collectPermissionLeafRoutesFromSections(sections: NavSection[]): AppRoute[] {
    return collectPermissionLeafRoutes(sections.flatMap((section) => section.routes));
}

/** Módulos de permissão cobertos por uma rota (incluindo filhos). */
export function resolvePermissionModulesForRouteTree(route: AppRoute): string[] {
    if (route.children?.length) {
        return [
            ...new Set(route.children.flatMap((child) => resolvePermissionModulesForRouteTree(child))),
        ];
    }
    return resolvePermissionModules(route);
}

/**
 * Menu sem permissão própria: aparece para quem tem qualquer uma de `permissionsAny`
 * (ex.: Importação Excel, Relatórios). No cadastro de perfil ele não concede nada; o acesso
 * vem das permissões dos outros menus.
 */
export function isDerivedAccessRoute(route: AppRoute): boolean {
    return !route.children?.length && !route.permission && Boolean(route.permissionsAny?.length);
}

/** Authorities que liberam um menu de acesso derivado. */
export function derivedAccessAuthorities(route: AppRoute): string[] {
    return isDerivedAccessRoute(route) ? [...(route.permissionsAny ?? [])] : [];
}

/**
 * Módulos que marcar o menu concede no cadastro de perfil (incluindo filhos). Menus de acesso
 * derivado não concedem módulo nenhum: marcar Importação Excel não pode dar Admissão inteira.
 */
export function resolveGrantModulesForRouteTree(route: AppRoute): string[] {
    if (route.children?.length) {
        return [...new Set(route.children.flatMap((child) => resolveGrantModulesForRouteTree(child)))];
    }
    return isDerivedAccessRoute(route) ? [] : resolvePermissionModules(route);
}
