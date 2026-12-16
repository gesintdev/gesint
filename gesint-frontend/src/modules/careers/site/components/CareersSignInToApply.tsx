"use client";

import { usePathname } from "next/navigation";

import { GesintAccountSignIn } from "@/modules/careers/portal/components/GesintAccountSignIn";
import { safeCandidateNext } from "@/modules/careers/portal/lib/candidate-next";

/**
 * Candidatura só com conta. Sem login, a vaga mostra aqui a entrada pela conta Gesint (popup do site); ao entrar,
 * o formulário de candidatura aparece no lugar, já com nome e e-mail da conta.
 */
export function CareersSignInToApply({ organization }: { organization: string }) {
    const pathname = usePathname();
    return (
        <section
            id="sua-candidatura"
            className="scroll-mt-20 rounded-[var(--careers-radius)] border border-base-content/10 bg-base-100 p-[26px] shadow-sm"
        >
            <h2 className="mb-2 text-[22px] font-extrabold text-base-content">Sua candidatura</h2>
            <p className="mb-6 max-w-xl text-sm leading-relaxed text-base-content/60">
                Entre ou crie sua conta para se candidatar na {organization}. Com ela você acompanha cada etapa da
                triagem desta vaga por aqui.
            </p>
            <div className="max-w-md">
                <GesintAccountSignIn organization={organization} next={safeCandidateNext(pathname)} />
            </div>
        </section>
    );
}
