import Link from "next/link";
import {Suspense} from "react";

import {AccountCard} from "@/components/AccountCard";
import {Divider, Logo} from "@/components/ui";
import {links} from "@/lib/links";
import {loadHeaderAccount} from "@/server/account";

async function AccessAccount() {
    const account = await loadHeaderAccount();
    if (!account) return null;
    return <AccountCard account={account} redirectTo={links.login}/>;
}

/** Páginas de acesso: uma coluna só, no centro, sem a vitrine do sistema. */
export default function AccessLayout({children}: LayoutProps<"/">) {
    return (
        <div className="flex min-h-screen flex-1 flex-col px-5 md:px-10">
            <header className="mx-auto flex h-[72px] w-full max-w-[1264px] items-center justify-between gap-3 lg:h-[95px]">
                <Link href={links.home} aria-label="Gesint — voltar ao início" className="shrink-0">
                    <Logo className="h-7 lg:h-[34px]"/>
                </Link>
                <div className="flex min-w-0 items-center gap-3 sm:gap-5">
                    <Link href={links.home} className="shrink-0 text-[14px] text-muted transition-colors hover:text-ink">
                        <span className="sm:hidden">← Voltar</span>
                        <span className="hidden sm:inline">← Voltar ao site</span>
                    </Link>
                    <Suspense fallback={null}>
                        <AccessAccount/>
                    </Suspense>
                </div>
            </header>
            <Divider className="mx-auto w-full max-w-[1264px]"/>
            <main className="mx-auto flex w-full max-w-[28.75rem] flex-1 flex-col py-10 sm:py-14 lg:py-16">{children}</main>
        </div>
    );
}
