/**
 * "Entrar com Google". Link comum para o Route Handler (não `next/link`: é uma rota de API que redireciona
 * ao Google). `voltar` é conferido no servidor: só páginas do Portal de Vagas.
 */
export function GoogleSignInButton({returnTo, label = "Entrar com Google", className = ""}: {returnTo?: string; label?: string; className?: string}) {
    const href = returnTo ? `/api/vagas/google?voltar=${encodeURIComponent(returnTo)}` : "/api/vagas/google";
    return (
        <a href={href} className={`jb-google-btn ${className}`} rel="nofollow">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/google-g.svg" alt="" width={18} height={18}/>
            {label}
        </a>
    );
}
