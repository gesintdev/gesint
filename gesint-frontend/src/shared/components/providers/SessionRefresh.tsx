"use client";

import { usePathname } from "next/navigation";
import { getSession, useSession } from "next-auth/react";
import { useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";

import { systemModuleGroups } from "@/config/routes";
import { SystemEnumHelper } from "@/modules/root/enum/SystemEnum";
import { useSessionPermissions } from "@/shared/auth/permissions";
import { isPublicAppPath } from "@/shared/auth/public-app-path";
import { canAccessRoute } from "@/shared/auth/route-access";
import { isSessionDeadCode } from "@/shared/auth/session-dead-codes";
import { useContractedSystemKeys } from "@/shared/hooks/useContractedSystemKeys";
import { setAuthToken } from "@/shared/lib/api.client";
import {
    isPlatformAdminWithoutTenant,
    isSystemContracted,
    resolveContractedSystems,
} from "@/shared/lib/contracted-systems";
import { signOutToTenantLogin } from "@/shared/lib/sign-out.client";
import { useWorkspaceStore } from "@/shared/workspace/workspace.store";
import { findRouteById } from "@/shared/workspace/workspace-routes";

/** Sessão ociosa: a API já derruba token morto no próximo clique. Isto só cobre quem ficou parado. */
const SESSION_CHECK_INTERVAL_MS = 5 * 60_000;

/** Mantém o token em memória sincronizado e reage a falha de refresh / FORCE_LOGOUT */
export function SessionRefresh() {
    const { data: session, status } = useSession();
    const pathname = usePathname();
    const onPublicPath = isPublicAppPath(pathname);
    const { keys: contractedKeys, ready: contractedReady } = useContractedSystemKeys();
    const permissions = useSessionPermissions();
    const closeAllTabs = useWorkspaceStore((s) => s.closeAllTabs);
    const retainTabsByRouteIds = useWorkspaceStore((s) => s.retainTabsByRouteIds);
    const previousUserRef = useRef<string | null>(null);
    const signingOutRef = useRef(false);
    const userKey = useMemo(
        () => (session?.user ? `${session.user.email ?? ""}|${session.user.name ?? ""}` : null),
        [session?.user],
    );
    const contractedSystems = useMemo(() => resolveContractedSystems(contractedKeys), [contractedKeys]);
    // Dep estável (booleano): o refresh token fica só no servidor (S11) e a conferência roda em /api/auth/session-check.
    const hasRefreshSession = !onPublicPath && status === "authenticated" && Boolean(session?.accessToken);

    useEffect(() => {
        if (onPublicPath) {
            return;
        }
        if (session?.accessToken) {
            setAuthToken(session.accessToken);
        }
    }, [onPublicPath, session?.accessToken]);

    useEffect(() => {
        if (onPublicPath) {
            return;
        }
        if (session?.error === "RefreshAccessTokenError" || session?.error === "RefreshTokenMissing") {
            if (signingOutRef.current) {
                return;
            }
            signingOutRef.current = true;
            setAuthToken(null);
            toast.error("Sessão expirada. Faça login novamente.");
            void signOutToTenantLogin();
        }
    }, [onPublicPath, session?.error]);

    useEffect(() => {
        if (!hasRefreshSession) {
            return;
        }

        let cancelled = false;
        let inFlight = false;

        const checkSession = async () => {
            if (cancelled || signingOutRef.current || inFlight) {
                return;
            }
            inFlight = true;
            try {
                // Sessão mais recente (o jwt callback renova o access token se preciso).
                // broadcast:false evita o SessionProvider re-buscar via BroadcastChannel.
                const latest = await getSession({ broadcast: false });
                if (!latest || cancelled || signingOutRef.current) {
                    return;
                }
                if (latest.error === "RefreshAccessTokenError" || latest.error === "RefreshTokenMissing") {
                    return;
                }
                if (latest.accessToken) {
                    setAuthToken(latest.accessToken);
                }
                // O servidor confere com o refresh token do cookie httpOnly (S11).
                const response = await fetch("/api/auth/session-check", {
                    method: "POST",
                    credentials: "same-origin",
                });
                if (response.ok) {
                    return;
                }
                const payload = (await response.json().catch(() => null)) as { code?: string } | null;
                // Só código de sessão encerrada derruba; 5xx, timeout e 401 genérico são transitórios.
                if (cancelled || signingOutRef.current || !isSessionDeadCode(payload?.code)) {
                    return;
                }
                signingOutRef.current = true;
                setAuthToken(null);
                toast.error("Sessão encerrada. Faça login novamente.");
                void signOutToTenantLogin();
            } catch {
                // Rede fora: transitório, tenta de novo no próximo ciclo.
            } finally {
                inFlight = false;
            }
        };

        let timer = 0;

        const arm = () => {
            window.clearInterval(timer);
            if (document.visibilityState !== "visible") return;
            void checkSession();
            timer = window.setInterval(() => {
                if (document.visibilityState !== "visible") return;
                void checkSession();
            }, SESSION_CHECK_INTERVAL_MS);
        };

        const onVisibility = () => arm();

        arm();
        document.addEventListener("visibilitychange", onVisibility);

        return () => {
            cancelled = true;
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [hasRefreshSession]);

    useEffect(() => {
        if (!userKey) return;
        if (previousUserRef.current && previousUserRef.current !== userKey) {
            closeAllTabs();
        }
        previousUserRef.current = userKey;
    }, [closeAllTabs, userKey]);

    useEffect(() => {
        if (onPublicPath || !contractedReady) {
            return;
        }
        const noCommercialFilter = isPlatformAdminWithoutTenant({
            platformAdmin: session?.platformAdmin,
            tenantSlug: session?.tenantSlug,
            contractedSystemKeys: contractedKeys,
        });
        const unrestrictedPlatformAdmin = Boolean(session?.platformAdmin && noCommercialFilter);
        const allowedRouteIds = new Set(
            useWorkspaceStore
                .getState()
                .tabs.map((tab) => tab.routeId)
                .filter((routeId) => {
                    if (unrestrictedPlatformAdmin) {
                        return true;
                    }
                    const route = findRouteById(routeId);
                    if (!canAccessRoute(route, permissions)) {
                        return false;
                    }
                    if (noCommercialFilter) {
                        return true;
                    }
                    const systems = SystemEnumHelper.findSystemsForRouteId(routeId, systemModuleGroups);
                    if (systems.length === 0) {
                        return true;
                    }
                    return systems.some((system) => isSystemContracted(system, contractedSystems));
                }),
        );
        retainTabsByRouteIds(allowedRouteIds);
    }, [
        contractedKeys,
        contractedReady,
        contractedSystems,
        onPublicPath,
        permissions,
        retainTabsByRouteIds,
        session?.platformAdmin,
        session?.tenantSlug,
    ]);

    return null;
}
