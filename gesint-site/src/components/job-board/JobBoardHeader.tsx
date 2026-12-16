"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";

import {BriefcaseIcon, LogoutIcon} from "@/components/collaborator-portal/icons";
import {LogoutButton} from "@/components/LogoutButton";
import {PortalAccountMenu} from "@/components/PortalAccountMenu";
import {SiteHeaderShell, type HeaderNavItem} from "@/components/shell/SiteHeaderShell";
import {initials} from "@/collaborator-portal/format";
import {links} from "@/lib/links";

type Person = {name: string; email: string};

const AREA = {label: "Vagas", href: links.jobs, ariaLabel: "Portal de Vagas — início"};
const LOGOUT = {endpoint: "/api/vagas/sair", redirectTo: links.jobs};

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

function navFor(pathname: string): HeaderNavItem[] {
    return [
        {label: "Vagas", href: links.jobs},
        {label: "Minhas candidaturas", href: links.myApplications},
    ].map((item) => ({...item, current: isActive(pathname, item.href)}));
}

/** Topo enquanto a conta carrega: sem item ativo e sem a conta (nada de piscar o "Entrar"). Não lê a URL. */
export function JobBoardHeaderFallback() {
    return (
        <SiteHeaderShell
            area={AREA}
            nav={navFor("")}
            navLabel="Portal de Vagas"
            actions={null}
            mobile={null}
        />
    );
}

/**
 * Topo do Portal de Vagas: o mesmo cabeçalho do site, com o menu do portal e, à direita, só a conta do
 * candidato (ou Entrar / Criar conta). Sem atalho para a Área do cliente e o Portal do Colaborador.
 */
export function JobBoardHeader({person}: {person?: Person}) {
    const pathname = usePathname();
    const returnTo = pathname.startsWith(links.jobsSignIn) || pathname.startsWith(links.jobsSignUp) ? null : pathname;
    const withReturn = (href: string) => (returnTo ? `${href}?voltar=${encodeURIComponent(returnTo)}` : href);
    const signIn = withReturn(links.jobsSignIn);
    const signUp = withReturn(links.jobsSignUp);

    return (
        <SiteHeaderShell
            area={AREA}
            nav={navFor(pathname)}
            navLabel="Portal de Vagas"
            actions={
                <>
                    {person ? (
                        <>
                            <PortalAccountMenu
                                person={{name: person.name, subtitle: person.email}}
                                items={[{href: links.myApplications, label: "Minhas candidaturas", icon: BriefcaseIcon}]}
                                logout={LOGOUT}
                            />
                        </>
                    ) : (
                        <>
                            <Link href={signIn} className="site-nav-link">
                                Entrar
                            </Link>
                            <Link href={signUp} className="site-btn site-btn--primary">
                                Criar conta
                            </Link>
                        </>
                    )}
                </>
            }
            mobile={
                <>
                    {person ? (
                        <div className="mt-1 border-t border-line pt-3">
                            <div className="flex items-center gap-2.5 px-2.5 pb-2">
                                <span aria-hidden className="cp-avatar">{initials(person.name)}</span>
                                <span className="min-w-0">
                                    <span className="block truncate text-ui font-medium leading-tight text-ink">{person.name}</span>
                                    <span className="mt-0.5 block truncate text-label leading-snug text-muted">{person.email}</span>
                                </span>
                            </div>
                            <LogoutButton endpoint={LOGOUT.endpoint} redirectTo={LOGOUT.redirectTo} className="site-menu-row site-menu-row--danger w-full">
                                <LogoutIcon className="size-[18px]"/>
                                Sair
                            </LogoutButton>
                        </div>
                    ) : null}
                    {person ? null : (
                        <div className="mt-1 grid grid-cols-2 gap-2 border-t border-line pt-3">
                            <Link href={signIn} className="site-btn site-btn--outline justify-center">
                                Entrar
                            </Link>
                            <Link href={signUp} className="site-btn site-btn--primary justify-center">
                                Criar conta
                            </Link>
                        </div>
                    )}
                </>
            }
        />
    );
}

