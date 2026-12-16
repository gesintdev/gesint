import {type AccountTarget, targetFields} from "@/account/target";

/**
 * "Continuar com Google". Link comum para o Route Handler (não `next/link`: é uma rota de API que redireciona ao
 * Google). O destino (Portal de Vagas ou empresa) vai junto e é conferido de novo no servidor.
 */
export function GoogleButton({target, label = "Continuar com Google"}: {target: AccountTarget; label?: string}) {
    const href = `/api/vagas/google?${new URLSearchParams(targetFields(target)).toString()}`;
    return (
        <a href={href} className="account-google" rel="nofollow">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/google-g.svg" alt="" width={18} height={18}/>
            {label}
        </a>
    );
}
