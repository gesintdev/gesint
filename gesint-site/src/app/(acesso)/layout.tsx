import {Suspense} from "react";

import {AccessShell} from "@/components/AccessShell";
import {AccountCard} from "@/components/AccountCard";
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
        <AccessShell
            aside={
                <Suspense fallback={null}>
                    <AccessAccount/>
                </Suspense>
            }
        >
            {children}
        </AccessShell>
    );
}
