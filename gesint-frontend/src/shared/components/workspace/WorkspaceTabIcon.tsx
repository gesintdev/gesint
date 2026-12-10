"use client";

import { createElement } from "react";

import { FileText } from "@/shared/components/icons";
import type { WorkspaceTab } from "@/shared/workspace/workspace.types";
import { findRouteById } from "@/shared/workspace/workspace-routes";

function resolveTabIcon(tab: WorkspaceTab) {
    if (typeof tab.icon === "function") {
        return tab.icon;
    }
    const route = findRouteById(tab.routeId);
    return route?.icon ?? FileText;
}

export function WorkspaceTabIcon({ tab, className = "size-3.5 shrink-0" }: { tab: WorkspaceTab; className?: string }) {
    // O ícone vem da aba ou da rota (componentes estáveis, definidos fora daqui): createElement
    // deixa claro que nada é criado na renderização.
    return createElement(resolveTabIcon(tab), { className, strokeWidth: 2 });
}
