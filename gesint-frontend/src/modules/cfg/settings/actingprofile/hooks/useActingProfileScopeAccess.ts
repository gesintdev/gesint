"use client";

import { useMemo } from "react";

import { useProfileScopeAccess, type ProfileScopeAccess } from "@/modules/cfg/settings/profile/hooks/useProfileScopeAccess";

/** Atuações não incluem Configurações. Perfis de menus e ações continuam com CFG. */
export function useActingProfileScopeAccess(branchId?: string | null): ProfileScopeAccess {
    const access = useProfileScopeAccess(branchId);
    const scopes = useMemo(
        () => access.scopes.filter((scope) => scope !== "CFG"),
        [access.scopes],
    );
    return { ...access, scopes };
}
