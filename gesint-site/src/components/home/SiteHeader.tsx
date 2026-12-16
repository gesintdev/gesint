import {Suspense} from "react";

import {SmartLink} from "@/components/SmartLink";

import {AccessLinks, collaboratorAccessItems} from "@/components/AccessLinks";
import {AccountCard} from "@/components/AccountCard";
import {MobileNav} from "@/components/home/MobileNav";
import {StickyHeader} from "@/components/motion";
import {ButtonLink, Container, Divider, Logo} from "@/components/ui";
import {links, navItems} from "@/lib/links";
import {loadHeaderAccount} from "@/server/account";

function ContactButton() {
    return <ButtonLink href={links.contact}>Fale com a Gesint</ButtonLink>;
}

function GuestActions() {
    return (
        <>
            <AccessLinks/>
            <ContactButton/>
        </>
    );
}

async function DesktopAccount() {
    const account = await loadHeaderAccount();
    if (!account) return <GuestActions/>;
    return (
        <>
            <AccessLinks items={collaboratorAccessItems}/>
            <ContactButton/>
            <span aria-hidden className="h-6 w-px bg-line"/>
            <AccountCard account={account}/>
        </>
    );
}

async function MobileAccount() {
    const account = await loadHeaderAccount();
    return <MobileNav account={account}/>;
}

export function SiteHeader() {
    return (
        <StickyHeader>
            <Container>
                <div className="flex h-header items-center justify-between gap-6 whitespace-nowrap lg:h-header-lg xl:grid xl:grid-cols-[300fr_612fr_352fr]">
                    <SmartLink href={links.home} aria-label="Gesint — início">
                        <Logo className="h-7 lg:h-[34px]"/>
                    </SmartLink>

                    <nav aria-label="Principal" className="hidden items-center gap-6 lg:flex xl:justify-center xl:gap-8">
                        {navItems.map((item) => (
                            <SmartLink
                                key={item.href}
                                href={item.href}
                                className={`site-nav-link group ${"wide" in item ? "max-xl:hidden" : ""}`}
                            >
                                {item.label}
                                {/* Filete que cresce da esquerda no hover. */}
                                <span aria-hidden className="site-nav-link__line"/>
                            </SmartLink>
                        ))}
                    </nav>

                    <div className="hidden items-center justify-end gap-4 lg:flex">
                        <Suspense fallback={<GuestActions/>}>
                            <DesktopAccount/>
                        </Suspense>
                    </div>

                    <Suspense fallback={<MobileNav account={null}/>}>
                        <MobileAccount/>
                    </Suspense>
                </div>
                <Divider/>
            </Container>
        </StickyHeader>
    );
}
