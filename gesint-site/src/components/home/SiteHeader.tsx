import {Suspense} from "react";

import {AccessLinks, collaboratorAccessItems} from "@/components/AccessLinks";
import {AccountCard, AccountMark, AccountMenuItems} from "@/components/AccountCard";
import {AccessMenu} from "@/components/shell/AccessMenu";
import {SiteHeaderShell} from "@/components/shell/SiteHeaderShell";
import {ButtonLink} from "@/components/ui";
import type {HeaderAccount} from "@/lib/header-account";
import {links, navItems} from "@/lib/links";
import {loadHeaderAccount} from "@/server/account";

function ContactButton({className = ""}: {className?: string}) {
    return (
        <ButtonLink href={links.contact} className={className}>
            Fale com a Gesint
        </ButtonLink>
    );
}

function GuestActions() {
    return (
        <>
            <AccessMenu/>
            <ContactButton/>
        </>
    );
}

async function DesktopAccount() {
    const account = await loadHeaderAccount();
    if (!account) return <GuestActions/>;
    return (
        <>
            <AccessMenu items={collaboratorAccessItems}/>
            <ContactButton/>
            <span aria-hidden className="h-6 w-px bg-line"/>
            <AccountCard account={account}/>
        </>
    );
}

/** Fim do menu do celular: conta (ou os portais) e "Fale com a Gesint". */
function MobileFooter({account}: {account: HeaderAccount | null}) {
    return (
        <>
            {account ? (
                <div className="mt-1 border-t border-line pt-3">
                    <div className="flex items-center gap-2.5 px-2.5 pb-2">
                        <AccountMark name={account.name}/>
                        <span className="min-w-0">
                            <span className="block truncate text-ui font-medium leading-tight text-ink">{account.name}</span>
                            <span className="mt-0.5 block truncate text-label leading-snug text-muted">{account.email}</span>
                        </span>
                    </div>
                    <AccountMenuItems account={account}/>
                    <AccessLinks items={collaboratorAccessItems}/>
                </div>
            ) : (
                <div className="mt-1 border-t border-line pt-2">
                    <AccessLinks/>
                </div>
            )}
            <ContactButton className="mt-1 justify-center"/>
        </>
    );
}

async function MobileAccount() {
    return <MobileFooter account={await loadHeaderAccount()}/>;
}

/** Cabeçalho do site institucional: menu das seções da home, "Acessar" e "Fale com a Gesint". */
export function SiteHeader() {
    return (
        <SiteHeaderShell
            nav={navItems}
            actions={
                <Suspense fallback={<GuestActions/>}>
                    <DesktopAccount/>
                </Suspense>
            }
            mobile={
                <Suspense fallback={<MobileFooter account={null}/>}>
                    <MobileAccount/>
                </Suspense>
            }
        />
    );
}
