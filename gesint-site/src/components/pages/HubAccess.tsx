"use client";

import {motion} from "framer-motion";

import {LogoutButton} from "@/components/LogoutButton";
import {EASE} from "@/components/motion";
import {links} from "@/lib/links";

export type HubClientCard = {
    name: string;
    legalName: string | null;
    slug: string;
    host: string;
    href: string;
};

/** Lista de empresas do hub. Cada clique abre o ERP da licenca em outra aba. */
export function HubAccess({email, clients, unavailable}: {email: string; clients: HubClientCard[]; unavailable: boolean}) {
    return (
        <div>
            {email ? <p className="text-small text-muted">Conta {email}</p> : null}
            {unavailable ? (
                <p className="mt-5 rounded-control bg-warning-bg px-4 py-3 text-small text-warning-fg">
                    Não foi possível carregar as empresas agora. Tente de novo em instantes.
                </p>
            ) : clients.length === 0 ? (
                <p className="mt-5 rounded-control border border-line bg-white px-4 py-4 text-ui leading-relaxed text-muted">
                    Nenhuma empresa encontrada para este e-mail. O acesso aparece quando a empresa cadastra este mesmo e-mail no Gesint.
                </p>
            ) : (
                <ul aria-label="Empresas com acesso" className="mt-5 flex flex-col gap-3">
                    {clients.map((client, index) => (
                        <motion.li
                            key={client.slug}
                            initial={{opacity: 0, y: 16}}
                            animate={{opacity: 1, y: 0}}
                            transition={{duration: 0.7, ease: EASE, delay: 0.06 * index}}
                        >
                            <a
                                href={client.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group flex items-center justify-between gap-4 rounded-control border border-line bg-white px-4 py-4 transition-colors duration-500 ease-gesint hover:border-brand hover:bg-brand-soft/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            >
                                <span className="min-w-0">
                                    <span className="block truncate text-lead text-ink">{client.name}</span>
                                    {client.legalName && client.legalName !== client.name ? (
                                        <span className="mt-0.5 block truncate text-small text-muted">{client.legalName}</span>
                                    ) : null}
                                    <span className="mt-1 block truncate text-label text-brand">{client.host}</span>
                                    <span className="sr-only">, abre em uma nova aba</span>
                                </span>
                                <span
                                    aria-hidden
                                    className="text-lead text-brand transition-transform duration-500 ease-gesint group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                                >
                                    ↗
                                </span>
                            </a>
                        </motion.li>
                    ))}
                </ul>
            )}
            <LogoutButton
                redirectTo={links.login}
                className="mt-8 text-ui text-muted transition-colors hover:text-ink"
            >
                Sair da conta do site
            </LogoutButton>
        </div>
    );
}
