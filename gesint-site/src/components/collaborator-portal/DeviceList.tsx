"use client";

import {useRouter} from "next/navigation";
import {useState} from "react";

import {FormNotice} from "@/components/forms";
import {portalAction} from "@/collaborator-portal/api";
import {formatDateTime} from "@/collaborator-portal/format";
import type {ConnectedDevice} from "@/collaborator-portal/types";

/** Aparelhos com sessão aberta; os outros podem ser desconectados daqui. */
export function DeviceList({devices}: {devices: ConnectedDevice[]}) {
    const router = useRouter();
    const [removing, setRemoving] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function disconnect(id: string) {
        setRemoving(id);
        setError(null);
        const result = await portalAction(`/aparelhos/${id}`, {method: "DELETE"});
        setRemoving(null);
        if (!result.ok) return setError(result.message);
        router.refresh();
    }

    return (
        <>
            <ul>
                {devices.map((device) => (
                    <li key={device.id} className="cp-row">
                        <span className="min-w-0 flex-1">
                            <span className="block text-ui text-ink">{device.label}</span>
                            <span className="block text-small text-muted">
                                {device.current ? "Este aparelho" : `Último acesso ${formatDateTime(device.lastUsedAt)}`}
                            </span>
                        </span>
                        {device.current ? null : (
                            <button
                                type="button"
                                disabled={removing === device.id}
                                onClick={() => disconnect(device.id)}
                                className="cp-link cursor-pointer text-danger hover:text-ink disabled:opacity-60"
                            >
                                {removing === device.id ? "Desconectando…" : "Desconectar"}
                            </button>
                        )}
                    </li>
                ))}
            </ul>
            <div className="mt-3">
                <FormNotice show={Boolean(error)} role="alert">
                    {error}
                </FormNotice>
            </div>
        </>
    );
}
