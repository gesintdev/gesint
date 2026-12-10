"use client";

import { useAccountPreferences } from "@/modules/cfg/account/hooks/useAccountPreferences";
import { useUpdateAccountPreference } from "@/modules/cfg/account/hooks/useUpdateAccountPreference";
import { DEFAULT_PDF_DELIVERY_MODE, type PdfDeliveryMode } from "@/modules/cfg/account/services/account.service";
import { Download, ExternalLink } from "@/shared/components/icons";
import { ChoiceCardGroup, type ChoiceCardOption } from "@/shared/components/ui/ChoiceCardGroup";
import { FormSection } from "@/shared/components/ui/FormSection";

const OPTIONS: ReadonlyArray<ChoiceCardOption<PdfDeliveryMode>> = [
    { value: "DOWNLOAD", label: "Baixar arquivo", description: "Salva o PDF no dispositivo", icon: Download },
    { value: "NEW_TAB", label: "Abrir em nova aba", description: "Exibe o PDF no navegador", icon: ExternalLink },
];

export function AccountPdfPreferenceSection() {
    const preferences = useAccountPreferences();
    const mutation = useUpdateAccountPreference("Preferência de relatórios atualizada");

    return (
        <FormSection title="Relatórios em PDF">
            <ChoiceCardGroup
                label="Como os relatórios em PDF abrem"
                options={OPTIONS}
                value={preferences.data?.reportPdfDeliveryMode ?? DEFAULT_PDF_DELIVERY_MODE}
                onChange={(reportPdfDeliveryMode) => mutation.mutate({ reportPdfDeliveryMode })}
                disabled={preferences.isLoading || mutation.isPending}
            />
        </FormSection>
    );
}
