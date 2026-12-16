import {SmartLink} from "@/components/SmartLink";
import {accessItems} from "@/lib/links";

type AccessItem = (typeof accessItems)[number];

/** Sem a Área do cliente: com sessão do hub, ela já está no cartão da conta. */
export const collaboratorAccessItems: readonly AccessItem[] = accessItems.filter((item) => item.href !== accessItems[0].href);

/**
 * Entradas do site (Área do cliente, Portal do Colaborador e Portal de Vagas) como linhas com descrição,
 * no menu do celular. No desktop elas ficam no "Acessar" (`AccessMenu`).
 */
export function AccessLinks({items = accessItems}: {items?: readonly AccessItem[]}) {
    return (
        <>
            {items.map((item) => (
                <SmartLink key={item.href} href={item.href} className="site-access-row">
                    <span className="site-access-row__label">{item.label}</span>
                    <span className="site-access-row__description">{item.description}</span>
                </SmartLink>
            ))}
        </>
    );
}
