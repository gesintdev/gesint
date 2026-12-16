"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";
import type {ReactNode} from "react";

import {BriefcaseIcon} from "@/components/collaborator-portal/icons";
import {PortalAccountMenu} from "@/components/PortalAccountMenu";
import {Logo} from "@/components/ui";
import {links} from "@/lib/links";

const NAV = [
    {label: "Vagas", href: links.jobs},
    {label: "Minhas candidaturas", href: links.myApplications},
] as const;

/** "Vagas" fica ativo na busca, na vaga e na página da empresa; o resto pelo próprio endereço. */
function isActive(pathname: string, href: string): boolean {
    if (href === links.jobs) {
        return (
            pathname.startsWith(links.jobs) &&
            !pathname.startsWith(links.myApplications) &&
            !pathname.startsWith(links.jobsSignIn) &&
            !pathname.startsWith(links.jobsSignUp)
        );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
}

/** Topo enquanto a conta carrega: sem item ativo e sem o lado direito (nada de piscar o "Entrar"). Não lê a URL. */
export function JobBoardHeaderFallback() {
    return <HeaderFrame pathname=""/>;
}

/** Topo do Portal de Vagas: marca, menu e conta do candidato (ou Entrar / Criar conta). */
export function JobBoardHeader({person}: {person?: {name: string; email: string}}) {
    const pathname = usePathname();
    const returnTo = pathname.startsWith(links.jobsSignIn) || pathname.startsWith(links.jobsSignUp) ? null : pathname;
    const withReturn = (href: string) => (returnTo ? `${href}?voltar=${encodeURIComponent(returnTo)}` : href);

    return (
        <HeaderFrame pathname={pathname}>
            {person ? (
                <PortalAccountMenu
                    person={{name: person.name, subtitle: person.email}}
                    items={[{href: links.myApplications, label: "Minhas candidaturas", icon: BriefcaseIcon}]}
                    logout={{endpoint: "/api/vagas/sair", redirectTo: links.jobs}}
                />
            ) : (
                <>
                    <Link href={withReturn(links.jobsSignIn)} className="text-ui font-medium text-ink hover:text-brand">
                        Entrar
                    </Link>
                    <Link href={withReturn(links.jobsSignUp)} className="site-btn site-btn--primary site-btn--sm">
                        Criar conta
                    </Link>
                </>
            )}
        </HeaderFrame>
    );
}

function HeaderFrame({pathname, children}: {pathname: string; children?: ReactNode}) {
    return (
        <header className="cp-header">
            <div className="cp-header__inner">
                <Link href={links.jobs} className="cp-brand" aria-label="Portal de Vagas — início">
                    <Logo className="h-6 md:h-7"/>
                    <span className="cp-brand__label">Vagas</span>
                </Link>

                <nav aria-label="Portal de Vagas" className="cp-nav">
                    {NAV.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={isActive(pathname, item.href) ? "page" : undefined}
                            className="cp-nav-link"
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>

                <div className="ml-auto flex min-h-11 items-center gap-4 lg:ml-0">
                    <Link href={links.home} className="hidden text-ui text-muted transition-colors hover:text-ink xl:inline">
                        Para empresas
                    </Link>
                    {children}
                </div>
            </div>
        </header>
    );
}
