"use client";

import {useQueryClient} from "@tanstack/react-query";
import {useEffect, useRef} from "react";

import type {NotificationSummary, SystemNotification} from "@/modules/cfg/settings/notification/dto/notification.dto";
import {notificationKeys} from "@/modules/cfg/settings/notification/notification.query";
import {AppException} from "@/shared/exceptions/app.exception";
import {apiOpenEventStream} from "@/shared/lib/api.client";
import {readEventStream} from "@/shared/lib/event-stream";

const STREAM_PATH = "/api/v1/notifications/stream";
const RETRY_MIN_MS = 2_000;
const RETRY_MAX_MS = 60_000;

/**
 * Aviso em tempo real do sino. O backend manda só o tipo da notificação; aqui o sino é buscado de novo pela API
 * de sempre (que aplica permissão e filial) e `onNew` recebe o que apareceu de novo, não lido. O polling do sino
 * continua como garantia. Sem permissão ou sem o endpoint (backend antigo), desiste sem erro na tela.
 */
type StreamHandlers = {
    /** Itens novos, não lidos, que apareceram no sino depois do aviso. */
    onNew: (_items: SystemNotification[]) => void;
    /** Tipo avisado, antes de buscar o sino (ex.: atualizar a listagem afetada). */
    onSignal?: (_type: string) => void;
};

function readType(data: string): string {
    try {
        return String((JSON.parse(data) as {type?: unknown}).type ?? "");
    } catch {
        return "";
    }
}

export function useNotificationStream(enabled: boolean, handlers: StreamHandlers) {
    const queryClient = useQueryClient();
    const handlersRef = useRef(handlers);

    useEffect(() => {
        handlersRef.current = handlers;
    }, [handlers]);

    useEffect(() => {
        if (!enabled) return;
        const controller = new AbortController();
        let retryMs = RETRY_MIN_MS;

        const refreshAndDiff = async () => {
            const before = queryClient.getQueryData<NotificationSummary>(notificationKeys.summary);
            await queryClient.invalidateQueries({queryKey: notificationKeys.summary});
            const after = queryClient.getQueryData<NotificationSummary>(notificationKeys.summary);
            if (!before || !after) return;
            const known = new Set(before.notifications.map((item) => item.id));
            const fresh = after.notifications.filter((item) => !known.has(item.id) && !item.readAt);
            if (fresh.length) handlersRef.current.onNew(fresh);
        };

        const wait = (ms: number) =>
            new Promise<void>((resolve) => {
                const timer = window.setTimeout(resolve, ms);
                controller.signal.addEventListener("abort", () => {
                    window.clearTimeout(timer);
                    resolve();
                });
            });

        const run = async () => {
            while (!controller.signal.aborted) {
                try {
                    const response = await apiOpenEventStream(STREAM_PATH, controller.signal);
                    retryMs = RETRY_MIN_MS;
                    for await (const event of readEventStream(response)) {
                        if (event.name !== "notification") continue;
                        handlersRef.current.onSignal?.(readType(event.data));
                        await refreshAndDiff();
                    }
                    // O servidor fecha a cada 10 min: reconecta logo, já com o token atual.
                    await wait(1_000);
                } catch (error) {
                    if (controller.signal.aborted) return;
                    if (error instanceof AppException && [401, 403, 404].includes(error.status)) return;
                    await wait(retryMs);
                    retryMs = Math.min(retryMs * 2, RETRY_MAX_MS);
                }
            }
        };

        void run();
        return () => controller.abort();
    }, [enabled, queryClient]);
}
