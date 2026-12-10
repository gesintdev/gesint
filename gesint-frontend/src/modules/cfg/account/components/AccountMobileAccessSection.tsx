"use client";

import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { Copy } from "@/shared/components/icons";
import { useOptionalAppBootstrap } from "@/shared/components/providers/AppBootstrapProvider";
import { Button } from "@/shared/components/ui/Button";
import { FormSection } from "@/shared/components/ui/FormSection";
import { apiFetch } from "@/shared/lib/api.client";

type TenantInfoResponse = {
    slug?: string;
    name?: string;
    mobileLoginCode?: string | null;
};

function AccessCodeRow({
    label,
    code,
    emptyMessage,
    loading,
}: {
    label: string;
    code: string | null;
    emptyMessage: string;
    loading?: boolean;
}) {
    const handleCopy = async () => {
        if (!code) return;
        try {
            await navigator.clipboard.writeText(code);
            toast.success("Código copiado");
        } catch {
            toast.error("Não foi possível copiar o código.");
        }
    };

    if (loading) {
        return <div className="skeleton-shimmer h-14 w-full rounded-xl" />;
    }

    return (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wide text-base-content/45">{label}</p>
                {code ? (
                    <p className="mt-1 break-all font-mono text-base font-semibold tracking-wider text-base-content">
                        {code}
                    </p>
                ) : (
                    <p className="mt-1 text-sm text-base-content/55">{emptyMessage}</p>
                )}
            </div>
            {code ? (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<Copy className="size-3.5" strokeWidth={2.25} />}
                    onClick={() => void handleCopy()}
                >
                    Copiar
                </Button>
            ) : null}
        </div>
    );
}

export function AccountMobileAccessSection() {
    const bootstrap = useOptionalAppBootstrap()?.bootstrap;
    const tenantQuery = useQuery({
        queryKey: ["account", "tenant-mobile-code"],
        queryFn: () => apiFetch<TenantInfoResponse | undefined>("/api/v1/auth/tenant"),
    });

    const employerCode = tenantQuery.data?.mobileLoginCode?.trim() || null;
    const collaboratorCode = bootstrap?.accessCode?.trim() || null;
    const collaboratorEmptyMessage = bootstrap?.collaboratorId
        ? "Código do colaborador ainda não disponível para sua conta."
        : "Código do colaborador não disponível. Seu usuário não está vinculado a um colaborador.";

    return (
        <FormSection title="Acesso pelo aplicativo">
            <div className="@container min-w-0 sm:col-span-12">
                <div className="flex flex-col gap-4 @xl:flex-row @xl:items-stretch">
                    <div className="min-w-0 flex-1">
                        <AccessCodeRow
                            label="Código do empregador"
                            code={employerCode}
                            emptyMessage="Código do empregador não disponível para este ambiente."
                            loading={tenantQuery.isLoading}
                        />
                    </div>
                    <div className="border-t border-(--gesint-border-subtle) @xl:border-t-0 @xl:border-l" />
                    <div className="min-w-0 flex-1">
                        <AccessCodeRow
                            label="Código do colaborador"
                            code={collaboratorCode}
                            emptyMessage={collaboratorEmptyMessage}
                        />
                    </div>
                </div>
            </div>
        </FormSection>
    );
}
