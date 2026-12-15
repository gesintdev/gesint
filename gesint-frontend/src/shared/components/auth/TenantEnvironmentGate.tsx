"use client";

import { type ReactNode, useEffect, useState } from "react";

import { LoginShell } from "@/shared/components/auth/LoginShell";
import { AppLoadingScreen } from "@/shared/components/layout/AppLoadingScreen";
import { AppException } from "@/shared/exceptions";
import { apiFetch } from "@/shared/lib/api.client";
import { isProductionHostWithoutTenant, resolveTenantSlugFromHostname } from "@/shared/lib/tenant";

type GateState =
    | { status: "checking" }
    | { status: "ok" }
    | { status: "missing" }
    | { status: "error"; title: string; message: string; tenantSlug: string | null };

/**
 * Em hosts com subdomínio (ex.: posto-sjb.localhost), confirma que o tenant existe
 * antes de exibir login/definir-senha.
 *
 * Tenant inexistente não chega aqui: o proxy responde 404 vazio e o navegador
 * mostra a página nativa. Se esta checagem ainda vir 404, não desenha tela.
 *
 * O estado inicial é sempre "checking" (igual no SSR e no primeiro paint do cliente)
 * para evitar mismatch de hidratação — o host só é lido no useEffect.
 */
export function TenantEnvironmentGate({ children }: { children: ReactNode }) {
    const [state, setState] = useState<GateState>({ status: "checking" });

    useEffect(() => {
        const tenantSlug = resolveTenantSlugFromHostname();
        if (!tenantSlug) {
            if (isProductionHostWithoutTenant()) {
                setState({
                    status: "error",
                    title: "Nenhum ambiente neste endereço",
                    message:
                        "O sistema de cada empresa abre no endereço dela, com o nome da empresa na frente de gesint.com.br.",
                    tenantSlug: null,
                });
                return;
            }
            setState({ status: "ok" });
            return;
        }

        let cancelled = false;

        void (async () => {
            try {
                await apiFetch("/api/v1/auth/tenant", {
                    skipAuth: true,
                    skipAuthRetry: true,
                });
                if (!cancelled) {
                    setState({ status: "ok" });
                }
            } catch (error) {
                if (cancelled) {
                    return;
                }
                const code = error instanceof AppException ? error.code : undefined;
                const status = error instanceof AppException ? error.status : undefined;
                if (status === 404 || code === "TENANT_NOT_FOUND") {
                    setState({ status: "missing" });
                    return;
                }
                if (code === "TENANT_NOT_READY") {
                    setState({
                        status: "error",
                        title: "Ambiente ainda não está pronto",
                        message: "O ambiente deste cliente ainda está sendo provisionado. Tente novamente em instantes.",
                        tenantSlug,
                    });
                    return;
                }
                if (code === "TENANT_BLOCKED") {
                    setState({
                        status: "error",
                        title: "Acesso bloqueado",
                        message: "O acesso deste cliente foi bloqueado. Fale com o administrador da sua empresa ou com a Gesint.",
                        tenantSlug,
                    });
                    return;
                }
                if (code === "TENANT_INACTIVE") {
                    setState({
                        status: "error",
                        title: "Cliente inativo",
                        message: "Este cliente está inativo. Fale com o administrador da sua empresa ou com a Gesint.",
                        tenantSlug,
                    });
                    return;
                }
                if (code === "TENANT_SUSPENDED") {
                    setState({
                        status: "error",
                        title: "Ambiente suspenso",
                        message: "A licença deste cliente está suspensa ou cancelada.",
                        tenantSlug,
                    });
                    return;
                }
                setState({
                    status: "error",
                    title: "Não foi possível validar o ambiente",
                    message: "Tente novamente em instantes. Se o problema continuar, contate o suporte.",
                    tenantSlug,
                });
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    if (state.status === "missing") {
        return null;
    }

    if (state.status === "ok") {
        return children;
    }

    if (state.status === "checking") {
        return <AppLoadingScreen />;
    }

    return (
        <LoginShell>
            <div className="login-form mt-2 text-left">
                <h1 className="text-lg font-semibold text-base-content">{state.title}</h1>
                <p className="mt-2 text-sm text-base-content/60">{state.message}</p>
                {state.tenantSlug ? (
                    <p className="mt-3 text-xs text-base-content/40">Endereço: {state.tenantSlug}</p>
                ) : null}
            </div>
        </LoginShell>
    );
}
