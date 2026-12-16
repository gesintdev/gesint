"use client";

import {type QueryKey,useMutation, useQueryClient} from "@tanstack/react-query";
import {toast} from "sonner";

import {ExceptionCapture} from "@/shared/exceptions";
import {SystemAlert} from "@/shared/system-alert";

type StatusService = {
    activate(id: string): Promise<void>;
    deactivate(id: string): Promise<void>;
};

type UseCrudStatusActionsOptions = {
    service: StatusService;
    queryKey: QueryKey;
    entityLabel?: string;
    /** Textos proprios da tela (ex.: vaga encerrada/reaberta); o padrao fala em inativar/reativar. */
    messages?: {
        activated?: string;
        deactivated?: string;
        confirmDeactivate?: () => Promise<boolean>;
    };
};

export function useCrudStatusActions({service, queryKey, entityLabel = "Registro", messages}: UseCrudStatusActionsOptions) {
    const queryClient = useQueryClient();

    const activateMutation = useMutation({
        mutationFn: (id: string) => service.activate(id),
        onSuccess: async () => {
            await queryClient.invalidateQueries({queryKey});
            toast.success(messages?.activated ?? `${entityLabel} reativado(a)`);
        },
        onError: (err: unknown) =>
            ExceptionCapture.handle(err, {fallbackMessage: `Não foi possível reativar o(a) ${entityLabel.toLowerCase()}.`}),
    });

    const deactivateMutation = useMutation({
        mutationFn: (id: string) => service.deactivate(id),
        onSuccess: async () => {
            await queryClient.invalidateQueries({queryKey});
            toast.success(messages?.deactivated ?? `${entityLabel} inativado(a)`);
        },
        onError: (err: unknown) =>
            ExceptionCapture.handle(err, {fallbackMessage: `Não foi possível inativar o(a) ${entityLabel.toLowerCase()}.`}),
    });

    const handleActivate = (id: string) => {
        activateMutation.mutate(id);
    };

    const handleDeactivate = async (id: string) => {
        const confirmed = messages?.confirmDeactivate
            ? await messages.confirmDeactivate()
            : await SystemAlert.confirmInactivate();
        if (!confirmed) return;
        deactivateMutation.mutate(id);
    };

    return {
        activateMutation,
        deactivateMutation,
        handleActivate,
        handleDeactivate,
    };
}
