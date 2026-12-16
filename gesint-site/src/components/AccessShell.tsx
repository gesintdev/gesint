import Link from "next/link";
import type {ReactNode} from "react";

import {AccessStage, type AccessStageContent} from "@/components/AccessStage";
import {Logo} from "@/components/ui";
import {links} from "@/lib/links";

/**
 * Casca das páginas de entrada (Área do cliente e Portal do Colaborador).
 * Desktop: tela dividida, com o painel navy da área (`stage`, AccessStage) fixo à esquerda e o formulário
 * no centro da metade direita. Celular: logo, "voltar ao site" e o formulário numa coluna só.
 * `aside` fica no topo da coluna do formulário (a conta do site, quando há).
 */
export function AccessShell({stage, aside, children}: {stage: AccessStageContent; aside?: ReactNode; children: ReactNode}) {
    return (
        <div className="flex min-h-svh flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
            <div className="hidden lg:block">
                <div className="sticky top-0 h-svh p-3">
                    <AccessStage {...stage}/>
                </div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col px-5 md:px-10">
                <header className="flex h-header items-center justify-between gap-3 border-b border-line lg:h-header-lg lg:justify-end lg:border-0">
                    <Link href={links.home} aria-label="Gesint — voltar ao início" className="shrink-0 lg:hidden">
                        <Logo className="h-6"/>
                    </Link>
                    <div className="flex min-w-0 items-center gap-3 sm:gap-5">
                        <Link href={links.home} className="shrink-0 text-ui text-muted transition-colors hover:text-ink">
                            <span className="sm:hidden">← Voltar</span>
                            <span className="hidden sm:inline">← Voltar ao site</span>
                        </Link>
                        {aside}
                    </div>
                </header>
                <main className="mx-auto flex w-full max-w-[28.75rem] flex-1 flex-col justify-center py-10 sm:py-14 lg:py-12 short:py-6">
                    {children}
                </main>
            </div>
        </div>
    );
}
