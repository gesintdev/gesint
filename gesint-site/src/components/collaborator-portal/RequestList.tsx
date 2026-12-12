"use client";

import {useState} from "react";

import {FilterChips} from "@/components/collaborator-portal/FilterChips";
import {requestStatus, requestTypeLabel} from "@/components/collaborator-portal/statuses";
import {StatusBadge} from "@/components/ui";
import {formatDateTime} from "@/collaborator-portal/format";
import type {PortalRequest, RequestStatus} from "@/collaborator-portal/types";

type Filter = "all" | RequestStatus;

/** Pedidos do colaborador com a situação de cada um e a resposta do RH. */
export function RequestList({requests}: {requests: PortalRequest[]}) {
    const [filter, setFilter] = useState<Filter>("all");
    const count = (status: RequestStatus) => requests.filter((request) => request.status === status).length;
    const visible = filter === "all" ? requests : requests.filter((request) => request.status === filter);

    return (
        <>
            <FilterChips
                label="Filtrar solicitações"
                value={filter}
                onChange={setFilter}
                options={[
                    {value: "all", label: "Todas", count: requests.length},
                    {value: "PENDING", label: "Em análise", count: count("PENDING")},
                    {value: "APPROVED", label: "Aprovadas", count: count("APPROVED")},
                    {value: "REJECTED", label: "Recusadas", count: count("REJECTED")},
                ]}
            />
            {visible.length === 0 ? <p className="cp-muted mt-6">Nenhuma solicitação aqui.</p> : null}
            <ul className="mt-5 flex flex-col gap-3">
                {visible.map((request) => {
                    const status = requestStatus[request.status];
                    return (
                        <li key={request.id} className="cp-card px-5 py-4 md:px-6">
                            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                                <div className="min-w-0">
                                    <p className="cp-kicker">{requestTypeLabel[request.type]}</p>
                                    <p className="mt-1 text-body font-medium text-ink">{request.title}</p>
                                </div>
                                <StatusBadge tone={status.tone} className="cp-badge">
                                    {status.label}
                                </StatusBadge>
                            </div>
                            <p className="mt-1.5 text-ui text-muted">{request.detail}</p>
                            {request.response ? (
                                <p className="mt-3 border-l-2 border-line pl-3 text-ui text-ink">
                                    <span className="font-medium">RH:</span> {request.response}
                                </p>
                            ) : null}
                            <p className="mt-3 text-label text-muted">Enviada em {formatDateTime(request.requestedAt)}</p>
                        </li>
                    );
                })}
            </ul>
        </>
    );
}
