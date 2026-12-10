"use client";

import { AccountAssistantPreferenceSection } from "@/modules/cfg/account/components/AccountAssistantPreferenceSection";
import { AccountMobileAccessSection } from "@/modules/cfg/account/components/AccountMobileAccessSection";
import { AccountPasswordSection } from "@/modules/cfg/account/components/AccountPasswordSection";
import { AccountPdfPreferenceSection } from "@/modules/cfg/account/components/AccountPdfPreferenceSection";
import { AccountProfileSection } from "@/modules/cfg/account/components/AccountProfileSection";
import { AccountThemeSection } from "@/modules/cfg/account/components/AccountThemeSection";
import { CrudFormDirtyProvider } from "@/shared/components/crud/CrudFormDirtyContext";
import { SettingsPage } from "@/shared/components/layout/SettingsPage";
import { useAppBootstrap } from "@/shared/components/providers/AppBootstrapProvider";

/** Configurações pessoais. Tema e preferências salvam no clique; a senha tem o próprio botão. */
export function AccountSettingsPage() {
    const { assistantEnabled } = useAppBootstrap();

    return (
        // A senha digitada e nao salva avisa antes de fechar a aba.
        <CrudFormDirtyProvider>
            <SettingsPage description="Preferências da sua conta, senha e aparência do sistema. As escolhas valem só para você e são salvas no clique.">
                <AccountProfileSection />
                <AccountMobileAccessSection />
                <AccountThemeSection />
                {assistantEnabled ? <AccountAssistantPreferenceSection /> : null}
                <AccountPdfPreferenceSection />
                <AccountPasswordSection />
            </SettingsPage>
        </CrudFormDirtyProvider>
    );
}

export default AccountSettingsPage;
