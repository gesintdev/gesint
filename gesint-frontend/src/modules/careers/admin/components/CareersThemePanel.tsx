"use client";

import clsx from "clsx";

import { CareersImageField } from "@/modules/careers/admin/components/CareersImageField";
import { CareersPanelSection } from "@/modules/careers/admin/components/CareersPanelSection";
import type { CareersPageTheme } from "@/modules/careers/admin/dto/careers-page.dto";
import { CAREERS_COLOR_PRESETS } from "@/modules/careers/admin/lib/careers-editor";
import type { CareersCornerStyle, CareersFontStyle } from "@/modules/careers/shared/dto/careers.dto";
import { CAREERS_SOCIAL_NETWORKS } from "@/modules/careers/shared/lib/careers-labels";
import {
    CAREERS_CORNER_STYLE_OPTIONS,
    CAREERS_FONT_STYLE_OPTIONS,
    contrastRatio,
} from "@/modules/careers/shared/lib/careers-theme";
import { AlertTriangle } from "@/shared/components/icons";
import { InputCheckbox, InputColor, InputSelect, InputString } from "@/shared/components/ui/input/index";

type CareersThemePanelProps = {
    theme: CareersPageTheme;
    organizationName: string;
    disabled?: boolean;
    onChange: (_patch: Partial<CareersPageTheme>) => void;
};

function ContrastWarning({ color }: { color?: string | null }) {
    if (!color || contrastRatio(color) >= 4.5) return null;
    return (
        <p className="-mt-1 flex items-center gap-1.5 text-xs text-base-content/70">
            <AlertTriangle className="size-3.5 shrink-0 text-warning" strokeWidth={2} />
            Contraste baixo com o texto — pode dificultar a leitura.
        </p>
    );
}

export function CareersThemePanel({ theme, organizationName, disabled, onChange }: CareersThemePanelProps) {
    return (
        <div className="grid gap-5">
            <CareersPanelSection title="Identidade" description="Nome e logomarca no topo da página.">
                <InputString
                    label="Nome exibido"
                    placeholder={organizationName}
                    value={theme.displayName ?? ""}
                    maxLength={200}
                    disabled={disabled}
                    onValueChange={(value) => onChange({ displayName: value })}
                />
                <CareersImageField
                    label="Logomarca (opcional)"
                    hint="Prefira PNG com fundo transparente (SVG: converta para PNG)."
                    value={theme.logoObjectId}
                    fit="contain"
                    aspectRatio="3 / 1"
                    disabled={disabled}
                    onChange={(objectId) => onChange({ logoObjectId: objectId || null })}
                />
            </CareersPanelSection>

            <CareersPanelSection title="Cores" description="Aplicadas na capa, nos botões e nos destaques.">
                <div>
                    <span className="gesint-label">Paletas prontas</span>
                    <div className="flex flex-wrap gap-2">
                        {CAREERS_COLOR_PRESETS.map((preset) => {
                            const active =
                                (theme.primaryColor ?? "") === preset.primary &&
                                (theme.accentColor ?? "") === preset.accent;
                            return (
                                <button
                                    key={preset.label}
                                    type="button"
                                    disabled={disabled}
                                    aria-pressed={active}
                                    onClick={() => onChange({ primaryColor: preset.primary, accentColor: preset.accent })}
                                    className={clsx(
                                        "flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                                        active
                                            ? "border-primary bg-primary/5 text-base-content"
                                            : "border-(--gesint-border-subtle) text-base-content/70 hover:bg-base-200",
                                    )}
                                >
                                    <span
                                        className="size-3.5 rounded-full border border-base-content/10"
                                        style={{ background: preset.primary || "var(--gesint-primary)" }}
                                    />
                                    {preset.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
                <InputColor
                    label="Cor principal"
                    hint="Capa, botões e destaques. Vazio: azul do Gesint."
                    value={theme.primaryColor ?? ""}
                    disabled={disabled}
                    onValueChange={(value) => onChange({ primaryColor: value })}
                />
                <ContrastWarning color={theme.primaryColor} />
                <InputColor
                    label="Cor de apoio"
                    hint="Usada em detalhes e selos."
                    value={theme.accentColor ?? ""}
                    disabled={disabled}
                    onValueChange={(value) => onChange({ accentColor: value })}
                />
            </CareersPanelSection>

            <CareersPanelSection title="Estilo" description="Fonte do texto e arredondamento de cards e botões.">
                <InputSelect
                    label="Tipografia"
                    items={CAREERS_FONT_STYLE_OPTIONS}
                    value={theme.fontStyle ?? "MODERN"}
                    disabled={disabled}
                    onValueChange={(value) => onChange({ fontStyle: value as CareersFontStyle })}
                />
                <InputSelect
                    label="Cantos"
                    items={CAREERS_CORNER_STYLE_OPTIONS}
                    value={theme.cornerStyle ?? "ROUNDED"}
                    disabled={disabled}
                    onValueChange={(value) => onChange({ cornerStyle: value as CareersCornerStyle })}
                />
                <InputCheckbox
                    size="sm"
                    checked={theme.showSalary}
                    disabled={disabled}
                    onCheckedChange={(checked) => onChange({ showSalary: checked })}
                    label="Mostrar faixa salarial nas vagas (quando cadastrada)"
                    labelClassName="text-[13px] text-base-content/80"
                />
            </CareersPanelSection>

            <CareersPanelSection title="Redes sociais" description="Links no rodapé da página. Os vazios não aparecem.">
                {CAREERS_SOCIAL_NETWORKS.map((network) => (
                    <InputString
                        key={network.value}
                        label={network.label}
                        placeholder={network.placeholder}
                        value={theme.socialLinks[network.value] ?? ""}
                        disabled={disabled}
                        onValueChange={(value) =>
                            onChange({ socialLinks: { ...theme.socialLinks, [network.value]: value } })
                        }
                    />
                ))}
            </CareersPanelSection>
        </div>
    );
}
