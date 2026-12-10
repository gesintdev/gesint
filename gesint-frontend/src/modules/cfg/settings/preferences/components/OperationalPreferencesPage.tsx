"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { NotificationSettingsSection } from "@/modules/cfg/settings/notification/components/NotificationSettingsSection";
import { notificationKeys } from "@/modules/cfg/settings/notification/notification.query";
import { notificationSettingsService } from "@/modules/cfg/settings/notification/services/notification.service";
import { useHasPermission } from "@/shared/auth/permissions";
import { CrudFormDirtyProvider } from "@/shared/components/crud/CrudFormDirtyContext";
import { useCrudFormDirty } from "@/shared/components/crud/useCrudFormDirty";
import { useFormDirtyByComparison } from "@/shared/components/crud/useFormDirtyByComparison";
import { Save } from "@/shared/components/icons";
import { SettingsPage } from "@/shared/components/layout/SettingsPage";
import { Button } from "@/shared/components/ui/Button";
import { ExceptionCapture } from "@/shared/exceptions";

const DEFAULT_VACATION_DUE_NOTICE_DAYS = 30;

/**
 * Preferências operacionais do CFG (notificações do sistema). As preferências de ponto foram para
 * Gestão de Ponto › Configurações › Preferências de ponto.
 */
export function OperationalPreferencesPage() {
    return (
        <CrudFormDirtyProvider>
            <OperationalPreferencesForm />
        </CrudFormDirtyProvider>
    );
}

function OperationalPreferencesForm() {
    const queryClient = useQueryClient();
    const canWrite = useHasPermission("notification:write");
    const [vacationDueNoticeDays, setVacationDueNoticeDays] = useState<number | null>(
        DEFAULT_VACATION_DUE_NOTICE_DAYS,
    );
    const query = useQuery({
        queryKey: notificationKeys.settings,
        queryFn: () => notificationSettingsService.getSettings(),
    });

    useEffect(() => {
        if (query.data) setVacationDueNoticeDays(query.data.vacationDueNoticeDays);
    }, [query.data]);

    const baseline = useMemo(
        () => (query.data ? { vacationDueNoticeDays: query.data.vacationDueNoticeDays } : null),
        [query.data],
    );
    useCrudFormDirty(useFormDirtyByComparison({ vacationDueNoticeDays }, baseline));

    const save = useMutation({
        mutationFn: () =>
            notificationSettingsService.updateSettings({
                vacationDueNoticeDays: vacationDueNoticeDays ?? DEFAULT_VACATION_DUE_NOTICE_DAYS,
            }),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: notificationKeys.settings });
            await queryClient.invalidateQueries({ queryKey: notificationKeys.summary });
            toast.success("Preferências salvas");
        },
        onError: (error: unknown) =>
            ExceptionCapture.handle(error, { fallbackMessage: "Não foi possível salvar as preferências." }),
    });

    const disabled = !canWrite || query.isLoading;

    return (
        <SettingsPage
            description="Notificações do sistema. As regras de ponto ficam em Gestão de Ponto › Preferências de ponto."
            actions={
                canWrite ? (
                    <Button
                        variant="primary"
                        leftIcon={<Save className="size-4" />}
                        loading={save.isPending}
                        disabled={query.isLoading}
                        onClick={() => save.mutate()}
                    >
                        Salvar
                    </Button>
                ) : null
            }
        >
            <NotificationSettingsSection
                vacationDueNoticeDays={vacationDueNoticeDays}
                onVacationDueNoticeDaysChange={setVacationDueNoticeDays}
                disabled={disabled}
            />
        </SettingsPage>
    );
}

export default OperationalPreferencesPage;
