import {Suspense} from "react";

import {JobBoardHeader, JobBoardHeaderFallback} from "@/components/job-board/JobBoardHeader";
import {SmartLink} from "@/components/SmartLink";
import {Container} from "@/components/ui";
import {links} from "@/lib/links";
import {fetchMe, readTalentSession} from "@/server/job-board/account";

/**
 * Portal de Vagas: área própria, como o Portal do Colaborador. Topo com o menu do candidato e rodapé curto,
 * sem o cabeçalho e o rodapé do site institucional.
 */
export default function JobBoardLayout({children}: LayoutProps<"/vagas">) {
    return (
        <div className="flex min-h-screen flex-1 flex-col bg-white">
            <Suspense fallback={<JobBoardHeaderFallback/>}>
                <Header/>
            </Suspense>
            <main className="flex flex-1 flex-col">{children}</main>
            <footer className="border-t border-line">
                <Container>
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5 text-small text-muted">
                        <p>Portal de Vagas Gesint · vagas de empresas que fazem a gestão de pessoas com o Gesint.</p>
                        <nav aria-label="Links do Portal de Vagas" className="flex flex-wrap gap-x-5 gap-y-1">
                            <SmartLink href={links.privacy} className="hover:text-ink">
                                Privacidade
                            </SmartLink>
                            <SmartLink href={links.terms} className="hover:text-ink">
                                Termos
                            </SmartLink>
                            <SmartLink href={links.home} className="hover:text-ink">
                                Gesint para empresas
                            </SmartLink>
                        </nav>
                    </div>
                </Container>
            </footer>
        </div>
    );
}

/** Conta do candidato no topo. Cookie de sessão vencida não conta: confere no backend. */
async function Header() {
    const session = await readTalentSession();
    const me = session ? await fetchMe(session).catch(() => null) : null;
    return me ? <JobBoardHeader person={{name: me.fullName, email: me.email}}/> : <JobBoardHeader/>;
}
