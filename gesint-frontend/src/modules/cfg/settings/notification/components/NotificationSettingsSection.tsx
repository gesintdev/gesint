"use client";

import { FormSection } from "@/shared/components/ui/FormSection";
import { InputNumber } from "@/shared/components/ui/input";

type NotificationSettingsSectionProps = {
    vacationDueNoticeDays: number | null;
    onVacationDueNoticeDaysChange: (_value: number | null) => void;
    disabled?: boolean;
};

/** Avisos operacionais exibidos no sino. O estado e o Salvar ficam na tela (`OperationalPreferencesPage`). */
export function NotificationSettingsSection({
    vacationDueNoticeDays,
    onVacationDueNoticeDaysChange,
    disabled = false,
}: NotificationSettingsSectionProps) {
    return (
        <FormSection title="Notificações" disabled={disabled}>
            <div className="grid gap-3 sm:col-span-12 sm:grid-cols-[12rem_1fr] sm:items-end">
                <InputNumber
                    label="Férias a vencer"
                    value={vacationDueNoticeDays}
                    onValueChange={onVacationDueNoticeDaysChange}
                    integer
                    decimalPlaces={0}
                    thousandSeparator={false}
                    suffix="dias"
                    align="left"
                    required
                    disabled={disabled}
                />
                <p className="gesint-time-help pb-1">
                    O sino avisa com essa antecedência que o período concessivo de férias de um colaborador vai vencer.
                </p>
            </div>
        </FormSection>
    );
}
