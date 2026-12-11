import Link from "next/link";
import type {ReactNode} from "react";

import {Divider, Logo} from "@/components/ui";
import {links} from "@/lib/links";

/**
 * Casca das páginas de entrada (Área do cliente e Portal do Colaborador): logo, "voltar ao site",
 * um espaço à direita (`aside`) e uma coluna só, no centro.
 */
export function AccessShell({aside, children}: {aside?: ReactNode; children: ReactNode}) {
    return (
        <div className="flex min-h-screen flex-1 flex-col px-5 md:px-10">
            <header className="mx-auto flex h-header w-full max-w-page items-center justify-between gap-3 lg:h-header-lg">
                <Link href={links.home} aria-label="Gesint — voltar ao início" className="shrink-0">
                    <Logo className="h-7 lg:h-[34px]"/>
                </Link>
                <div className="flex min-w-0 items-center gap-3 sm:gap-5">
                    <Link href={links.home} className="shrink-0 text-ui text-muted transition-colors hover:text-ink">
                        <span className="sm:hidden">← Voltar</span>
                        <span className="hidden sm:inline">← Voltar ao site</span>
                    </Link>
                    {aside}
                </div>
            </header>
            <Divider className="mx-auto w-full max-w-page"/>
            <main className="mx-auto flex w-full max-w-[28.75rem] flex-1 flex-col py-10 sm:py-14 lg:py-16">{children}</main>
        </div>
    );
}
