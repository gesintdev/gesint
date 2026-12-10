import type { RoutePublicAccess } from "@/shared/auth/route-access";
import type { AppIcon } from "@/shared/components/icons";
import type { WorkspacePageLoader } from "@/shared/workspace/workspace-page.types";
// ─────────────────────────────────────────────
// Core navigation types (source-of-truth here,
// re-exported from @/config/routes for compat)
// ─────────────────────────────────────────────
export type AppRoute = {
    id: string;
    label: string;
    href?: string;
    icon: AppIcon;
    /** Required permission (`module:read`). Omit only with `publicAccess`. */
    permission?: string;
    /**
     * Access if the user has ANY of these permissions.
     * Useful for combined pages (e.g. ponto + notificações).
     * When set, takes precedence over `permission` for read access checks.
     */
    permissionsAny?: string[];
    /**
     * Route open without profile permission.
     * Without `permission` and `publicAccess`, route is denied by default.
     */
    publicAccess?: RoutePublicAccess;
    /** Short workspace tab title (from `tabbedCrudRoute`). */
    tabShortLabel?: string;
    children?: AppRoute[];
    /** Workspace page chunk (dynamic import). */
    workspaceLoader?: WorkspacePageLoader;
};

export type NavSection = {
    id: string;
    label: string;
    /** Abbreviation shown in the collapsed sidebar instead of the section rule. */
    shortLabel: string;
    routes: AppRoute[];
};

export type TModuleInfos = {
    /** Unique section id used in NavSection (e.g. "people") */
    id: string;
    /** Human-readable section label shown in the sidebar */
    name: string;
    /** Compact label for collapsed sidebar section headers */
    shortName: string;
    /** Optional display order when building NAV_SECTIONS */
    order?: number;
};

export type TModule = {
    infos: TModuleInfos;
    routes: AppRoute[];
};

export enum ModuleEnum {
    ROOT = "root",
    DASHBOARD = "dashboard",
    ORGANIZATION = "organization",
    PERSON = "person",
    PAYROLL = "payroll",
    PAYMENTS = "payments",
    INSIGHTS = "insights",
    REPORTS_DP = "reports-dp",
    REPORTS_RH = "reports-rh",
    SETTINGS = "settings",
    SETTINGS_ACCESS = "settings-access",
    SETTINGS_DP = "settings-dp",
    SETTINGS_RH = "settings-rh",
    SETTINGS_IMPORT = "settings-import",
    TIME_MANAGEMENT = "time-management",
    REPORTS_GP = "reports-gp",
    SETTINGS_GP = "settings-gp",
}

export interface IModuleHelper {
    /** Returns the full registry of module infos, keyed by ModuleEnum */
    getInfos(): Record<ModuleEnum, TModuleInfos>;
    /** Returns the infos for a single module by its enum key */
    getById(id: ModuleEnum): TModuleInfos;
    /**
     * Converts a TModule[] into the NavSection[] expected by the sidebar.
     * Modules are sorted by `infos.order` when present.
     */
    toNavSections(modules: TModule[]): NavSection[];
}

export class ModuleEnumHelper implements IModuleHelper {
    /**
     * Central registry — every module enum value MUST have an entry here.
     * Module files call `ModuleEnumHelper.getInfos()[ModuleEnum.X]` to
     * bind their TModule.infos without duplicating the metadata.
     */
    private static readonly registry: Record<ModuleEnum, TModuleInfos> = {
        [ModuleEnum.ROOT]: {
            id: "root",
            name: "Sistema",
            shortName: "SIS",
            order: 0,
        },
        [ModuleEnum.DASHBOARD]: {
            id: "overview",
            name: "Visão geral",
            shortName: "VG",
            order: 1,
        },
        [ModuleEnum.ORGANIZATION]: {
            id: "organization",
            name: "Organização",
            shortName: "ORG",
            order: 2,
        },
        [ModuleEnum.PERSON]: {
            id: "people",
            name: "Colaboradores e vínculos",
            shortName: "PES",
            order: 3,
        },
        [ModuleEnum.PAYROLL]: {
            id: "accounting",
            name: "Contabilidade",
            shortName: "CTB",
            order: 4,
        },
        [ModuleEnum.PAYMENTS]: {
            id: "payments",
            name: "Pagamentos",
            shortName: "PAG",
            order: 3,
        },
        [ModuleEnum.INSIGHTS]: {
            id: "insights",
            name: "Insights",
            shortName: "INS",
            order: 5,
        },
        [ModuleEnum.REPORTS_DP]: {
            id: "reports-dp",
            name: "Relatórios",
            shortName: "REL",
            order: 6,
        },
        [ModuleEnum.REPORTS_RH]: {
            id: "reports-rh",
            name: "Relatórios",
            shortName: "REL",
            order: 6,
        },
        [ModuleEnum.SETTINGS]: {
            id: "settings",
            name: "Configurações",
            shortName: "CFG",
            order: 99,
        },
        [ModuleEnum.SETTINGS_ACCESS]: {
            id: "settings-access",
            name: "Acesso",
            shortName: "AC",
            order: 1,
        },
        [ModuleEnum.SETTINGS_DP]: {
            id: "settings-dp",
            name: "Departamento Pessoal",
            shortName: "DP",
            order: 2,
        },
        [ModuleEnum.SETTINGS_RH]: {
            id: "settings-rh",
            name: "Recursos Humanos",
            shortName: "RH",
            order: 3,
        },
        [ModuleEnum.TIME_MANAGEMENT]: {
            id: "time-management",
            name: "Gestão de ponto",
            shortName: "PNT",
            order: 1,
        },
        [ModuleEnum.REPORTS_GP]: {
            id: "reports-gp",
            name: "Relatórios",
            shortName: "REL",
            order: 6,
        },
        [ModuleEnum.SETTINGS_GP]: {
            id: "settings-gp",
            name: "Configurações",
            shortName: "CFG",
            order: 7,
        },
        [ModuleEnum.SETTINGS_IMPORT]: {
            id: "settings-import",
            name: "Importação",
            shortName: "IMP",
            order: 4,
        },
    };
    // ── Static API (primary usage) ───────────────
    /** Returns the full registry keyed by ModuleEnum */
    static getInfos(): Record<ModuleEnum, TModuleInfos> {
        return ModuleEnumHelper.registry;
    }
    /** Returns the infos for a single module */
    static getById(id: ModuleEnum): TModuleInfos {
        return ModuleEnumHelper.registry[id];
    }
    /**
     * Converts TModule[] → NavSection[], sorted by `infos.order`.
     * This is what `routes.ts` uses to build NAV_SECTIONS.
     */
    static toNavSections(modules: TModule[]): NavSection[] {
        return [...modules]
            .sort((a, b) => (a.infos.order ?? 99) - (b.infos.order ?? 99))
            .map((m) => ({
                id: m.infos.id,
                label: m.infos.name,
                shortLabel: m.infos.shortName,
                routes: m.routes,
            }));
    }
    // ── Instance API (satisfies IModuleHelper) ───
    getInfos(): Record<ModuleEnum, TModuleInfos> {
        return ModuleEnumHelper.getInfos();
    }
    getById(id: ModuleEnum): TModuleInfos {
        return ModuleEnumHelper.getById(id);
    }
    toNavSections(modules: TModule[]): NavSection[] {
        return ModuleEnumHelper.toNavSections(modules);
    }
}
