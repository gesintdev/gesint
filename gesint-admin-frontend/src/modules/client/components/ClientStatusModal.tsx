"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import type { Client, ClientStatusAction, ClientStatusEvent } from "@/modules/client/dto/client.dto";
import {
    CLIENT_STATUS_ACTION_LABELS,
    formatIsoDate,
    todayIsoDate,
} from "@/modules/client/lib/client.mapper";
import { clientService } from "@/modules/client/services/client.service";
import { AdminBtn } from "@/shared/components/ui/admin/AdminBtn";
import { AdminInput, AdminTextarea } from "@/shared/components/ui/admin/AdminField";
import { AdminModal } from "@/shared/components/ui/admin/AdminModal";
import { AdminFormGrid } from "@/shared/components/ui/admin/AdminSection";
import { ExceptionCapture } from "@/shared/exceptions/exception-capture";

/** Eixo da ação: acesso (bloquear/desbloquear) ou atividade (inativar/ativar). */
export type ClientStatusAxis = "access" | "activity";

const ACTION_COPY: Record<ClientStatusAction, { title: string; confirm: string; help: string }> = {
    BLOCK: {
        title: "Bloquear cliente",
        confirm: "Bloquear",
        help: "Durante o bloqueio ninguém do cliente acessa o sistema: login, app de ponto, Portal do Colaborador e carreiras param. Com data fim, o acesso volta sozinho no dia seguinte.",
    },
    UNBLOCK: {
        title: "Desbloquear cliente",
        confirm: "Desbloquear",
        help: "O acesso volta a partir da data início. Com data fim, o bloqueio anterior volta a valer no dia seguinte.",
    },
    INACTIVATE: {
        title: "Inativar cliente",
        confirm: "Inativar",
        help: "Cliente inativo não acessa o sistema e não recebe rotinas automáticas. Com data fim, ele volta a ficar ativo no dia seguinte.",
    },
    ACTIVATE: {
        title: "Ativar cliente",
        confirm: "Ativar",
        help: "O cliente volta a ficar ativo a partir da data início. Com data fim, a inativação anterior volta a valer no dia seguinte.",
    },
};

export function clientStatusActionFor(client: Client, axis: ClientStatusAxis): ClientStatusAction {
    if (axis === "access") return client.blocked ? "UNBLOCK" : "BLOCK";
    return client.inactive ? "ACTIVATE" : "INACTIVATE";
}

const AXIS_ACTIONS: Record<ClientStatusAxis, ClientStatusAction[]> = {
    access: ["BLOCK", "UNBLOCK"],
    activity: ["INACTIVATE", "ACTIVATE"],
};

export function ClientStatusModal({
    client,
    axis,
    onClose,
    onChanged,
}: {
    /** Cliente da ação; `null` fecha o modal. */
    client: Client | null;
    axis: ClientStatusAxis;
    onClose: () => void;
    onChanged: (client: Client) => void | Promise<void>;
}) {
    const [reason, setReason] = useState("");
    const [startDate, setStartDate] = useState(todayIsoDate());
    const [endDate, setEndDate] = useState("");
    const [saving, setSaving] = useState(false);
    const [events, setEvents] = useState<ClientStatusEvent[]>([]);
    const [loadingEvents, setLoadingEvents] = useState(false);

    const clientId = client?.id;

    useEffect(() => {
        setReason("");
        setStartDate(todayIsoDate());
        setEndDate("");
        setEvents([]);
        if (!clientId) return;
        let cancelled = false;
        setLoadingEvents(true);
        void clientService
            .getStatusEvents(clientId)
            .then((data) => {
                if (!cancelled) setEvents(data);
            })
            .catch((err) => {
                if (!cancelled) ExceptionCapture.handle(err, { fallbackMessage: "Falha ao carregar o histórico." });
            })
            .finally(() => {
                if (!cancelled) setLoadingEvents(false);
            });
        return () => {
            cancelled = true;
        };
    }, [clientId, axis]);

    if (!client) return null;

    const action = clientStatusActionFor(client, axis);
    const copy = ACTION_COPY[action];
    const axisEvents = events.filter((event) => AXIS_ACTIONS[axis].includes(event.action));
    const restrictive = action === "BLOCK" || action === "INACTIVATE";

    const submit = async () => {
        const trimmed = reason.trim();
        if (!trimmed) {
            toast.error("Informe o motivo.");
            return;
        }
        if (endDate && startDate && endDate < startDate) {
            toast.error("A data fim não pode ser anterior à data início.");
            return;
        }
        setSaving(true);
        try {
            const updated = await clientService.changeStatus(client.id, {
                action,
                reason: trimmed,
                startDate: startDate || undefined,
                endDate: endDate || undefined,
            });
            toast.success(`${CLIENT_STATUS_ACTION_LABELS[action]} registrado.`);
            await onChanged(updated);
            onClose();
        } catch (err) {
            ExceptionCapture.handle(err, { fallbackMessage: "Falha ao registrar a ação." });
        } finally {
            setSaving(false);
        }
    };

    return (
        <AdminModal open onClose={saving ? () => undefined : onClose} title={`${copy.title}: ${client.name}`}>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <p style={{ margin: 0, fontSize: 12, color: "var(--ga-text-muted)", lineHeight: 1.5 }}>
                    {copy.help}
                </p>

                <AdminTextarea
                    label="Motivo"
                    value={reason}
                    onChange={setReason}
                    placeholder="Explique o motivo. Fica registrado no histórico do cliente."
                    required
                    rows={3}
                    maxLength={2000}
                />

                <AdminFormGrid cols={2}>
                    <AdminInput label="Data início" type="date" value={startDate} onChange={setStartDate} />
                    <AdminInput label="Data fim (opcional)" type="date" value={endDate} onChange={setEndDate} />
                </AdminFormGrid>

                <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                    <AdminBtn variant="secondary" onClick={onClose} disabled={saving}>
                        Cancelar
                    </AdminBtn>
                    <AdminBtn
                        variant={restrictive ? "danger" : "primary"}
                        onClick={() => void submit()}
                        disabled={saving}
                    >
                        {saving ? "Salvando..." : copy.confirm}
                    </AdminBtn>
                </div>

                <div style={{ borderTop: "1px solid var(--ga-border)", paddingTop: 12 }}>
                    <div
                        style={{
                            fontSize: 11,
                            fontWeight: 600,
                            textTransform: "uppercase",
                            letterSpacing: "0.04em",
                            color: "var(--ga-text-muted)",
                            marginBottom: 8,
                        }}
                    >
                        Histórico
                    </div>
                    {loadingEvents ? (
                        <div style={{ fontSize: 12, color: "var(--ga-text-subtle)" }}>Carregando histórico...</div>
                    ) : axisEvents.length === 0 ? (
                        <div style={{ fontSize: 12, color: "var(--ga-text-subtle)" }}>Nenhum registro.</div>
                    ) : (
                        <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                            {axisEvents.map((event) => (
                                <li
                                    key={event.id}
                                    style={{
                                        border: "1px solid var(--ga-border)",
                                        borderRadius: "var(--ga-radius-sm)",
                                        padding: "8px 10px",
                                        fontSize: 12,
                                        color: "var(--ga-text)",
                                    }}
                                >
                                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                                        <strong>{CLIENT_STATUS_ACTION_LABELS[event.action]}</strong>
                                        <span style={{ color: "var(--ga-text-muted)" }}>
                                            {formatIsoDate(event.startDate)}
                                            {event.endDate ? ` até ${formatIsoDate(event.endDate)}` : " sem data fim"}
                                        </span>
                                    </div>
                                    <div style={{ marginTop: 4, whiteSpace: "pre-wrap", lineHeight: 1.45 }}>
                                        {event.reason}
                                    </div>
                                    {event.createdByName || event.createdAt ? (
                                        <div style={{ marginTop: 4, fontSize: 11, color: "var(--ga-text-subtle)" }}>
                                            {[
                                                event.createdByName,
                                                event.createdAt ? formatIsoDate(event.createdAt) : null,
                                            ]
                                                .filter(Boolean)
                                                .join(" · ")}
                                        </div>
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </AdminModal>
    );
}
