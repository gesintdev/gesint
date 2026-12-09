"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { accountPreferencesQueryKey } from "@/modules/cfg/account/account-preferences.query";
import {
    type AccountPreferences,
    accountService,
    DEFAULT_ASSISTANT_OPEN_MODE,
    DEFAULT_PDF_DELIVERY_MODE,
} from "@/modules/cfg/account/services/account.service";

/**
 * Salva uma preferência da conta mantendo as demais: o endpoint recebe o objeto inteiro, então o que não
 * muda vem do cache (ou do padrão).
 */
export function useUpdateAccountPreference(successMessage: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (change: Partial<AccountPreferences>) => {
            const current = queryClient.getQueryData<AccountPreferences>(accountPreferencesQueryKey);
            return accountService.updatePreferences({
                reportPdfDeliveryMode: current?.reportPdfDeliveryMode ?? DEFAULT_PDF_DELIVERY_MODE,
                assistantOpenMode: current?.assistantOpenMode ?? DEFAULT_ASSISTANT_OPEN_MODE,
                ...change,
            });
        },
        onSuccess: (data) => {
            queryClient.setQueryData<AccountPreferences>(accountPreferencesQueryKey, data);
            toast.success(successMessage);
        },
        onError: () => toast.error("Não foi possível atualizar a preferência"),
    });
}
