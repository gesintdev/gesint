import Link from "next/link";

/**
 * Candidatura so com a conta Gesint (e-mail confirmado). Sem login, a vaga mostra este convite no lugar do
 * formulario; a conta se cria na hora (Google ou e-mail com codigo) e o candidato volta para esta vaga.
 */
export function CareersSignInToApply({ organization, next }: { organization: string; next: string }) {
    const loginHref = `/careers/portal/login?next=${encodeURIComponent(next)}`;
    return (
        <div className="rounded-[var(--careers-radius)] border border-base-content/10 bg-base-100 px-6 py-12 text-center shadow-sm sm:py-14">
            <h2 className="mb-3 text-[22px] font-extrabold text-base-content">Sua candidatura</h2>
            <p className="mx-auto mb-7 max-w-md text-[15px] leading-relaxed text-base-content/55">
                Para se candidatar na {organization}, entre com a sua conta Gesint. Se ainda não tem, você cria na hora,
                com Google ou e-mail, e acompanha cada etapa do processo.
            </p>
            <Link
                href={loginHref}
                className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-content"
            >
                Entrar para se candidatar
            </Link>
        </div>
    );
}
