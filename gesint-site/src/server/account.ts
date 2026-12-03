import "server-only";

import {cache} from "react";

import type {HeaderAccount} from "@/lib/header-account";
import {buyerHasContracts} from "@/server/contracts";
import {findHubUserById} from "@/server/hub";
import {readSessionUserId} from "@/server/session";

/** Conta do cabecalho. A consulta de contrato nao esconde a sessao se o Admin falhar. */
export const loadHeaderAccount = cache(async (): Promise<HeaderAccount | null> => {
    const userId = await readSessionUserId();
    if (!userId) return null;
    try {
        const user = await findHubUserById(userId);
        if (!user) return null;
        let buyer = false;
        try {
            buyer = await buyerHasContracts(user.email);
        } catch (error) {
            console.error("[hub] contratos", error);
        }
        return {name: user.name, email: user.email, buyer};
    } catch (error) {
        console.error("[hub] header", error);
        return null;
    }
});
