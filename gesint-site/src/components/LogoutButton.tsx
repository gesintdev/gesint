"use client";

import {useRouter} from "next/navigation";
import {useState, type ReactNode} from "react";

import {links} from "@/lib/links";

/** Encerra a sessao do hub e volta para uma pagina publica. */
export function LogoutButton({
    redirectTo = links.home,
    className = "",
    children = "Sair",
}: {
    redirectTo?: string;
    className?: string;
    children?: ReactNode;
}) {
    const router = useRouter();
    const [pending, setPending] = useState(false);

    async function logout() {
        setPending(true);
        await fetch("/api/hub/logout", {method: "POST"});
        router.replace(redirectTo);
        router.refresh();
    }

    return (
        <button type="button" onClick={logout} disabled={pending} className={`cursor-pointer disabled:opacity-60 ${className}`}>
            {pending ? "Saindo..." : children}
        </button>
    );
}
