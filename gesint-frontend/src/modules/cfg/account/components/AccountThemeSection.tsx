"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Monitor, Moon, Sun } from "@/shared/components/icons";
import { ChoiceCardGroup, type ChoiceCardOption } from "@/shared/components/ui/ChoiceCardGroup";
import { FormSection } from "@/shared/components/ui/FormSection";
import { nextThemeToPreference, persistThemePreference, type ThemePreference } from "@/shared/lib/theme-preference";

const OPTIONS: ReadonlyArray<ChoiceCardOption<ThemePreference>> = [
    { value: "light", label: "Claro", description: "Tema claro padrão do Gesint", icon: Sun },
    { value: "dark", label: "Escuro", description: "Ideal para ambientes com pouca luz", icon: Moon },
    { value: "system", label: "Dispositivo", description: "Segue o tema do sistema operacional", icon: Monitor },
];

export function AccountThemeSection() {
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    const [selected, setSelected] = useState<ThemePreference>("light");

    useEffect(() => {
        setMounted(true);
        setSelected(nextThemeToPreference(theme));
    }, [theme]);

    const handleSelect = (preference: ThemePreference) => {
        setSelected(preference);
        persistThemePreference(preference, setTheme);
        toast.success("Tema padrão atualizado");
    };

    return (
        <FormSection title="Tema">
            <ChoiceCardGroup
                label="Tema padrão da conta"
                options={OPTIONS}
                value={mounted ? selected : null}
                onChange={handleSelect}
            />
        </FormSection>
    );
}
