import type { RoutePublicAccess } from "@/shared/auth/route-access";
import type { CrudScreenProps } from "@/shared/components/crud/CrudScreen";
import type { AppIcon } from "@/shared/components/icons";
import type { LazyComponent } from "@/shared/routing/resolve-lazy-component";

export type TabbedCrudExtraTabConfig = {
    id: string;
    label: string;
    content: LazyComponent;
    permission?: string;
    publicAccess?: RoutePublicAccess;
    /** Só exibe a aba quando há registro em edição. */
    visibleWhenEditing?: boolean;
};

export type TabbedCrudRouteConfig = {
    id: string;
    href: string;
    label: string;
    icon: AppIcon;
    permission?: string;
    publicAccess?: RoutePublicAccess;
    writePermission?: string;
    routeId: string;
    tabShortLabel: string;
    fieldTabName?: string;
    editOnly?: boolean;
    list: LazyComponent;
    form: LazyComponent;
    listPrimaryAction?: LazyComponent;
    extraTabs?: TabbedCrudExtraTabConfig[];
    workspace?: LazyComponent;
} & Pick<
    CrudScreenProps,
    | "showListToFormButton"
    | "listToolbar"
    | "formTabLabel"
    | "formTabLabelEdit"
    | "listToFormLabel"
    | "listContained"
>;
