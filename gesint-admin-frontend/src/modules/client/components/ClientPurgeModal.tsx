"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import type { Client } from "@/modules/client/dto/client.dto";
import { clientService } from "@/modules/client/services/client.service";
import { AdminBtn } from "@/shared/components/ui/admin/AdminBtn";
import { AdminInput } from "@/shared/components/ui/admin/AdminField";
import { AdminModal } from "@/shared/components/ui/admin/AdminModal";
import { ExceptionCapture } from "@/shared/exceptions/exception-capture";

type PurgeStep = "warning" | "slug" | "password";

const STEP_ORDER: PurgeStep[] = ["warning", "slug", "password"];

const textStyle = { margin: 0, fontSize: 13, color: "var(--ga-text)", lineHeight: 1.5 } as const;

/**
 * Exclusão física do cliente em três camadas: aviso com aceite, slug digitado e senha do operador.
 * O backend confere slug e senha de novo antes de apagar.
 */
export function ClientPurgeModal({
    client,
    databaseSchema,
    open,
    onClose,
    onPurged,
}: {
    client: Client;
    /** Schema configurado no ambiente do cliente; `public` muda o aviso (banco local de dev). */
    databaseSchema?: string;
    open: boolean;
    onClose: () => void;
    onPurged: () => void | Promise<void>;
}) {
    const [step, setStep] = useState<PurgeStep>("warning");
    const [understood, setUnderstood] = useState(false);
    const [typedSlug, setTypedSlug] = useState("");
    const [password, setPassword] = useState("");
    const [purging, setPurging] = useState(false);

    useEffect(() => {
        if (!open) return;
        setStep("warning");
        setUnderstood(false);
        setTypedSlug("");
        setPassword("");
    }, [open]);

    const schema = databaseSchema?.trim() ?? "";
    const isPublicSchema = schema.toLowerCase() === "public";
    const slugMatches = typedSlug.trim().toLowerCase() === client.slug.trim().toLowerCase();
    const stepNumber = STEP_ORDER.indexOf(step) + 1;

    const close = () => {
        if (!purging) onClose();
    };

    const purge = async () => {
        if (!password) {
            toast.error("Informe sua senha.");
            return;
        }
        setPurging(true);
        try {
            await clientService.purge(client.id, { confirmationSlug: typedSlug.trim(), password });
            toast.success("Cliente excluído definitivamente.");
            await onPurged();
        } catch (err) {
            setPassword("");
            ExceptionCapture.handle(err, { fallbackMessage: "Falha ao excluir o cliente." });
        } finally {
            setPurging(false);
        }
    };

    return (
        <AdminModal open={open} onClose={close} title={`Excluir cliente: etapa ${stepNumber} de 3`}>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {step === "warning" ? (
                    <>
                        <div className="ga-callout-error">
                            Esta ação apaga <strong>{client.name}</strong> e todos os dados dele de forma
                            definitiva. Não há como desfazer nem recuperar pelo sistema.
                        </div>
                        <div style={textStyle}>
                            Serão apagados:
                            <ul style={{ margin: "6px 0 0", paddingLeft: 18, listStyle: "disc" }}>
                                <li>
                                    {isPublicSchema ? (
                                        <>
                                            <strong>Todo o schema public do banco local</strong> (todas as
                                            empresas, colaboradores, usuários e movimentos que estiverem nele)
                                        </>
                                    ) : schema || databaseSchema === undefined ? (
                                        <>
                                            {schema ? <>O schema <code>{schema}</code> inteiro</> : "Todo o ambiente do cliente"}:
                                            colaboradores, folha, ponto, férias, documentos, usuários e histórico
                                        </>
                                    ) : (
                                        "Nenhum schema foi provisionado para este cliente"
                                    )}
                                </li>
                                <li>Cadastro, contatos, filiais, sistemas contratados, planos e pagamentos</li>
                                <li>Usuários do cliente no Admin e histórico de bloqueio e inativação</li>
                            </ul>
                        </div>
                        {isPublicSchema ? (
                            <div className="ga-callout-error">
                                Este cliente usa o schema <code>public</code>, que só existe em desenvolvimento.
                                O banco local será limpo. Os dados padrão (permissões, perfis, cidades, CBO,
                                tabelas do eSocial e usuário admin) voltam na próxima subida do gesint-backend,
                                pelas migrations. O que foi cadastrado à mão não volta.
                            </div>
                        ) : null}
                        <div style={{ ...textStyle, fontSize: 12, color: "var(--ga-text-muted)" }}>
                            Arquivos enviados (documentos, selfies do ponto, anexos) guardados no Cloudflare R2 são
                            apagados junto. Os que estiverem no disco do servidor continuam lá.
                        </div>
                        <label style={{ display: "flex", gap: 8, alignItems: "flex-start", ...textStyle, cursor: "pointer" }}>
                            <input
                                type="checkbox"
                                checked={understood}
                                onChange={(e) => setUnderstood(e.target.checked)}
                                style={{ marginTop: 3 }}
                            />
                            Entendo que os dados serão apagados definitivamente e que não há como desfazer.
                        </label>
                        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                            <AdminBtn variant="secondary" onClick={close}>
                                Cancelar
                            </AdminBtn>
                            <AdminBtn variant="danger" onClick={() => setStep("slug")} disabled={!understood}>
                                Continuar
                            </AdminBtn>
                        </div>
                    </>
                ) : null}

                {step === "slug" ? (
                    <>
                        <p style={textStyle}>
                            Para confirmar, digite o slug do cliente: <code>{client.slug}</code>
                        </p>
                        <AdminInput
                            label="Slug do cliente"
                            value={typedSlug}
                            onChange={setTypedSlug}
                            placeholder={client.slug}
                            autoComplete="off"
                            required
                        />
                        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                            <AdminBtn variant="secondary" onClick={() => setStep("warning")}>
                                Voltar
                            </AdminBtn>
                            <AdminBtn variant="danger" onClick={() => setStep("password")} disabled={!slugMatches}>
                                Continuar
                            </AdminBtn>
                        </div>
                    </>
                ) : null}

                {step === "password" ? (
                    <>
                        <p style={textStyle}>
                            Informe a sua senha do Admin para excluir <strong>{client.name}</strong> definitivamente.
                        </p>
                        <AdminInput
                            label="Sua senha"
                            type="password"
                            value={password}
                            onChange={setPassword}
                            blockAutofill
                            required
                            disabled={purging}
                        />
                        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                            <AdminBtn variant="secondary" onClick={() => setStep("slug")} disabled={purging}>
                                Voltar
                            </AdminBtn>
                            <AdminBtn
                                variant="danger"
                                onClick={() => void purge()}
                                disabled={purging || !password || !slugMatches}
                            >
                                {purging ? "Excluindo..." : "Excluir definitivamente"}
                            </AdminBtn>
                        </div>
                    </>
                ) : null}
            </div>
        </AdminModal>
    );
}
