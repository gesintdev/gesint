import { HugeiconsIcon, type HugeiconsIconProps, type IconSvgElement } from "@hugeicons/react";
import clsx from "clsx";
import { forwardRef, type ForwardRefExoticComponent, type RefAttributes } from "react";

export type AppIconProps = Omit<HugeiconsIconProps, "icon" | "altIcon" | "showAlt">;

/** Componente de ícone do app (substitui o `LucideIcon` nas tipagens de menu, rotas e cards). */
export type AppIcon = ForwardRefExoticComponent<AppIconProps & RefAttributes<SVGSVGElement>>;

/** Traço padrão do Hugeicons (desenhado para 1.5 no grid de 24px). */
const BASE_STROKE = 1.5;

/**
 * As telas foram escritas com a escala de traço do Lucide (2 = normal, 2.25 = ênfase).
 * O Hugeicons fica pesado com esses valores, então o traço pedido é reduzido 20%,
 * sem descer do padrão dele: 2 → 1.6, 2.25 → 1.8, 2.5 → 2.
 */
function resolveStroke(strokeWidth: number | undefined): number {
    if (strokeWidth == null) return BASE_STROKE;
    return Math.max(BASE_STROKE, Math.round(strokeWidth * 0.8 * 100) / 100);
}

export function createAppIcon(svg: IconSvgElement, displayName: string): AppIcon {
    const Icon = forwardRef<SVGSVGElement, AppIconProps>(function AppIconComponent(
        { className, strokeWidth, size = 24, color = "currentColor", ...rest },
        ref,
    ) {
        return (
            <HugeiconsIcon
                ref={ref}
                icon={svg}
                size={size}
                color={color}
                strokeWidth={resolveStroke(strokeWidth)}
                className={clsx("gesint-icon", className)}
                aria-hidden={rest["aria-label"] ? undefined : true}
                {...rest}
            />
        );
    });
    Icon.displayName = displayName;
    return Icon;
}
