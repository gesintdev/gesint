"use client";

import {AnimatePresence, motion} from "framer-motion";
import {type ReactNode, useSyncExternalStore} from "react";

import {AccountLoading} from "@/components/account/AccountLoading";
import {accountInitials} from "@/components/AccountCard";
import {EASE} from "@/components/motion";
import {Logo} from "@/components/ui";

/** Para quem a conta está entrando: o Portal de Vagas ou a empresa que abriu o login. */
export type AccountAudience = {companyName: string | null};

/**
 * Cartão da conta Gesint: marca, título e apoio à esquerda; o formulário da etapa à direita (no popup e no
 * celular, uma coluna só). `stepKey` troca a etapa com um esmaecer curto (só opacidade e deslocamento).
 */
export function AccountPanel({
    stepKey,
    title,
    lead,
    audience,
    extra,
    children,
}: {
    stepKey: string;
    title: string;
    lead?: ReactNode;
    audience?: AccountAudience;
    /** Abaixo do apoio, à esquerda (ex.: o e-mail escolhido na etapa da senha). */
    extra?: ReactNode;
    children: ReactNode;
}) {
    // Até o React assumir a página o formulário não responde a clique nem a digitação: até lá, o spinner.
    const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);
    if (!hydrated) return <AccountLoading/>;
    return (
        <section className="account-card account-card--ready">
            <div className="account-card__aside">
                <Logo className="h-7"/>
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={stepKey}
                        initial={{opacity: 0, y: 6}}
                        animate={{opacity: 1, y: 0}}
                        exit={{opacity: 0, y: -4}}
                        transition={{duration: 0.25, ease: EASE}}
                        className="grid gap-3"
                    >
                        <h1 className="account-title">{title}</h1>
                        {lead && <p className="account-lead">{lead}</p>}
                        {audience && <AudienceLine audience={audience}/>}
                        {extra}
                    </motion.div>
                </AnimatePresence>
            </div>
            <AnimatePresence mode="wait" initial={false}>
                <motion.div
                    key={stepKey}
                    initial={{opacity: 0, x: 12}}
                    animate={{opacity: 1, x: 0}}
                    exit={{opacity: 0, x: -8}}
                    transition={{duration: 0.25, ease: EASE}}
                    className="account-card__body"
                >
                    {children}
                </motion.div>
            </AnimatePresence>
        </section>
    );
}

function subscribeNothing() {
    return () => {};
}

function AudienceLine({audience}: {audience: AccountAudience}) {
    return (
        <p className="text-body text-muted">
            para continuar {audience.companyName ? "em " : "no "}
            <strong className="font-medium text-ink">{audience.companyName ?? "Portal de Vagas"}</strong>
        </p>
    );
}

/** Pé do cartão: a ação secundária (texto) e a principal, à direita. */
export function AccountActions({children}: {children: ReactNode}) {
    return <div className="account-actions">{children}</div>;
}

/** Iniciais do nome, no círculo da conta. */
export function AccountAvatar({name, large = false}: {name: string; large?: boolean}) {
    return (
        <span aria-hidden className={`account-avatar ${large ? "account-avatar--lg" : ""}`}>
            {accountInitials(name)}
        </span>
    );
}

/** Separador entre o Google e o e-mail. */
export function OrDivider() {
    return (
        <div className="flex items-center gap-3 text-label text-muted" aria-hidden>
            <span className="h-px flex-1 bg-line"/>
            ou
            <span className="h-px flex-1 bg-line"/>
        </div>
    );
}
