"use client";

import {useRouter} from "next/navigation";
import {useState, type ReactNode} from "react";

import {links} from "@/lib/links";

/** Encerra a sessao (do hub, por padrao, ou do Portal do Colaborador) e volta para uma pagina publica. */
export function LogoutButton({
    endpoint = "/api/hub/logout",
    redirectTo = links.home,
    className = "",
    role,
    children = "Sair",
}: {
    endpoint?: string;
    redirectTo?: string;
    className?: string;
    role?: string;
    children?: ReactNode;
}) {
    const router = useRouter();
    const [pending, setPending] = useState(false);

    async function logout() {
        setPending(true);
        await fetch(endpoint, {method: "POST"});
        router.replace(redirectTo);
        router.refresh();
    }

    return (
        <button type="button" role={role} onClick={logout} disabled={pending} className={`cursor-pointer disabled:opacity-60 ${className}`}>
            {pending ? "Saindo..." : children}
        </button>
    );
}
