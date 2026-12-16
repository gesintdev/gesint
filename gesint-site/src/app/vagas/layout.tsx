import {Suspense} from "react";

import {SiteFooter} from "@/components/home/SiteFooter";
import {JobBoardHeader, JobBoardHeaderFallback} from "@/components/job-board/JobBoardHeader";
import {fetchMe, readTalentSession} from "@/server/job-board/account";

/**
 * Portal de Vagas: área própria dentro do site, com a mesma carcaça (cabeçalho, fundo e rodapé). O cabeçalho
 * troca só o menu (Vagas / Minhas candidaturas) e a conta, que é a do candidato.
 */
export default function JobBoardLayout({children}: LayoutProps<"/vagas">) {
    return (
        <>
            <Suspense fallback={<JobBoardHeaderFallback/>}>
                <Header/>
            </Suspense>
            <main className="flex flex-1 flex-col">{children}</main>
            <SiteFooter/>
        </>
    );
}

/** Conta do candidato no topo. Cookie de sessão vencida não conta: confere no backend. */
async function Header() {
    const session = await readTalentSession();
    const me = session ? await fetchMe(session).catch(() => null) : null;
    return me ? <JobBoardHeader person={{name: me.fullName, email: me.email}}/> : <JobBoardHeader/>;
}
