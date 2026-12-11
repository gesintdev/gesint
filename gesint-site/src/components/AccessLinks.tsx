import {SmartLink} from "@/components/SmartLink";
import {accessItems} from "@/lib/links";

type AccessItem = (typeof accessItems)[number];

/** Só o Portal do Colaborador: com sessão do hub, a área do cliente já está no cartão da conta. */
export const collaboratorAccessItems: readonly AccessItem[] = accessItems.filter((item) => item.href !== accessItems[0].href);

/**
 * Entradas do site (Área do cliente e Portal do Colaborador).
 * `inline`: links de texto lado a lado no cabeçalho. `menu`: linhas com descrição no menu do celular.
 */
export function AccessLinks({
    items = accessItems,
    variant = "inline",
    onNavigate,
}: {
    items?: readonly AccessItem[];
    variant?: "inline" | "menu";
    onNavigate?: () => void;
}) {
    if (variant === "menu") {
        return (
            <>
                {items.map((item) => (
                    <SmartLink key={item.href} href={item.href} onClick={onNavigate} className="site-access-row">
                        <span className="site-access-row__label">{item.label}</span>
                        <span className="site-access-row__description">{item.description}</span>
                    </SmartLink>
                ))}
            </>
        );
    }
    return (
        <nav aria-label="Entrar" className="site-access-links">
            {items.map((item) => (
                <SmartLink key={item.href} href={item.href} onClick={onNavigate} className="site-access-link">
                    {item.label}
                </SmartLink>
            ))}
        </nav>
    );
}
