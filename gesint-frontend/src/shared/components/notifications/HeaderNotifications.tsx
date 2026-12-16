"use client";

import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import clsx from "clsx";
import {AnimatePresence, motion} from "framer-motion";
import {useCallback, useEffect, useMemo, useRef, useState} from "react";

import type {SystemNotification} from "@/modules/cfg/settings/notification/dto/notification.dto";
import {notificationKeys} from "@/modules/cfg/settings/notification/notification.query";
import {systemNotificationService} from "@/modules/cfg/settings/notification/services/notification.service";
import {jobVacancyKeys} from "@/modules/rh/person/jobvacancy/jobvacancy.query";
import {jobVacancyApplicationKeys} from "@/modules/rh/person/jobvacancyapplication/job-vacancy-application.query";
import {useHasPermission} from "@/shared/auth/permissions";
import {ArrowUpRight, Bell, Check, CheckCheck, Clock, X} from "@/shared/components/icons";
import {Button} from "@/shared/components/ui/Button";
import {ExceptionCapture} from "@/shared/exceptions";
import {useWorkspaceLink} from "@/shared/workspace/WorkspaceLink";

import {useNotificationStream} from "./useNotificationStream";

/** Tela que resolve cada tipo de aviso (o clique abre direto no workspace). */
const NOTIFICATION_TARGET: Record<string, string> = {
    VACATION_DUE: "/leave",
    ATTENDANCE_ADJUSTMENT_REQUEST: "/attendance/requests",
    ATTENDANCE_HEALTH_SUMMARY: "/attendance/status",
    JOB_APPLICATION_RECEIVED: "/job-vacancy",
};

/** Listagens que mudam junto com o aviso em tempo real. */
const REFRESH_ON_SIGNAL: Record<string, readonly (readonly string[])[]> = {
    JOB_APPLICATION_RECEIVED: [jobVacancyKeys.all, jobVacancyApplicationKeys.all],
};

/** Avisos de ponto guardam o dia de referência (não um vencimento). */
const DAY_REFERENCE_TYPES = new Set([
    "ATTENDANCE_ADJUSTMENT_REQUEST",
    "ATTENDANCE_REQUEST_REVIEWED",
    "ATTENDANCE_HEALTH_DAY",
    "ATTENDANCE_HEALTH_SUMMARY",
    "ATTENDANCE_NEAR_10_HOURS",
    "ATTENDANCE_NEAR_6_HOURS_NO_BREAK",
]);

function formatDueDate(value?: string) {
    if (!value) return null;
    return new Intl.DateTimeFormat("pt-BR", {day: "2-digit", month: "2-digit", year: "numeric"}).format(
        new Date(`${value}T00:00:00`),
    );
}

function NotificationRow({
                             notification,
                             onRead,
                             onOpen,
                             loading,
                         }: {
    notification: SystemNotification;
    onRead: (_id: string) => void;
    onOpen?: () => void;
    loading: boolean;
}) {
    const dueDate = formatDueDate(notification.referenceDueDate);
    const unread = !notification.readAt;

    return (
        <div className="grid gap-2 rounded-lg px-3 py-2.5 transition-colors hover:bg-base-200/60">
            <div className="flex items-start gap-2.5">
                <span
                    className={clsx("mt-1 size-2 shrink-0 rounded-full", unread ? "bg-error" : "bg-base-content/18")}
                />
                <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[13px] font-semibold text-base-content">
                        <span className="truncate">{notification.title}</span>
                        {notification.personal ? (
                            <span className="gesint-badge gesint-badge--info shrink-0 py-0! text-[10.5px]">Para você</span>
                        ) : null}
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-base-content/58">{notification.message}</p>
                    {dueDate ? (
                        <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-base-content/45">
                            <Clock className="size-3" strokeWidth={2}/>
                            {DAY_REFERENCE_TYPES.has(notification.notificationType) ? "Referente a" : "Vencimento em"} {dueDate}
                        </span>
                    ) : null}
                </div>
            </div>
            {unread || onOpen ? (
                <div className="flex justify-end gap-1">
                    {onOpen ? (
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            leftIcon={<ArrowUpRight className="size-3.5" strokeWidth={2}/>}
                            onClick={onOpen}
                        >
                            Abrir
                        </Button>
                    ) : null}
                    {unread ? (
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        loading={loading}
                        leftIcon={<Check className="size-3.5" strokeWidth={2}/>}
                        onClick={() => onRead(notification.id)}
                    >
                        Marcar como lida
                    </Button>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}

/** Painel de notificacoes novas embaixo do sino: quanto tempo fica aberto e quantas mostra. */
const PEEK_DURATION_MS = 10_000;
const PEEK_MAX = 4;

/**
 * Balao discreto de notificacao nova, logo abaixo da linha do header. Mostra so a mais nova; as anteriores ficam
 * empilhadas atras (camadas e contador), sem crescer para baixo. Clique abre a tela do aviso. Fecha sozinho depois
 * de {@link PEEK_DURATION_MS} da ultima chegada; com o mouse em cima, espera.
 */
function NotificationPeek({
    items,
    arrivedAt,
    onActivate,
    onClose,
}: {
    items: SystemNotification[];
    arrivedAt: number;
    onActivate: (_notification: SystemNotification) => void;
    onClose: () => void;
}) {
    const [hovered, setHovered] = useState(false);
    const latest = items[0];
    const layers = Math.min(items.length - 1, 2);

    useEffect(() => {
        if (!items.length || hovered) return;
        const timer = window.setTimeout(onClose, PEEK_DURATION_MS);
        return () => window.clearTimeout(timer);
    }, [items.length, arrivedAt, hovered, onClose]);

    return (
        <AnimatePresence>
            {latest ? (
                <motion.div
                    role="status"
                    aria-live="polite"
                    initial={{opacity: 0, y: -4}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -4}}
                    transition={{duration: 0.18, ease: [0.22, 1, 0.36, 1]}}
                    onMouseEnter={() => setHovered(true)}
                    onMouseLeave={() => setHovered(false)}
                    className="absolute top-[calc(100%+0.25rem)] right-0 z-50 w-64"
                >
                    {Array.from({length: layers}, (_, index) => (
                        <span
                            key={index}
                            aria-hidden="true"
                            className="surface-popover absolute inset-x-0 top-0 h-full"
                            style={{
                                transform: `translateY(${(index + 1) * 3}px) scaleX(${1 - (index + 1) * 0.04})`,
                                opacity: 0.7 - index * 0.25,
                                zIndex: -1 - index,
                            }}
                        />
                    ))}
                    <AnimatePresence mode="popLayout" initial={false}>
                        <motion.div
                            key={latest.id}
                            initial={{opacity: 0, y: -6}}
                            animate={{opacity: 1, y: 0}}
                            exit={{opacity: 0, y: 4}}
                            transition={{duration: 0.2, ease: [0.22, 1, 0.36, 1]}}
                            className="surface-popover relative flex items-start gap-2 px-2.5 py-1.5"
                        >
                            <button
                                type="button"
                                onClick={() => onActivate(latest)}
                                className="flex min-w-0 flex-1 items-start gap-2 text-left"
                            >
                                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-error"/>
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-base-content">
                                        <span className="truncate">{latest.title}</span>
                                        {items.length > 1 ? (
                                            <span className="shrink-0 text-[10.5px] font-medium text-base-content/45">
                                                +{items.length - 1}
                                            </span>
                                        ) : null}
                                    </span>
                                    <span className="block truncate text-[11px] leading-4 text-base-content/60">
                                        {latest.message}
                                    </span>
                                </span>
                            </button>
                            <button
                                type="button"
                                aria-label="Fechar aviso"
                                onClick={onClose}
                                className="-mr-1 mt-0.5 shrink-0 rounded p-0.5 text-base-content/40 transition-colors hover:text-base-content"
                            >
                                <X className="size-3" strokeWidth={2}/>
                            </button>
                        </motion.div>
                    </AnimatePresence>
                </motion.div>
            ) : null}
        </AnimatePresence>
    );
}

export function HeaderNotifications() {
    const queryClient = useQueryClient();
    const canReadNotifications = useHasPermission("notification:read");
    const [open, setOpen] = useState(false);
    const [ringing, setRinging] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const summaryQuery = useQuery({
        queryKey: notificationKeys.summary,
        queryFn: () => systemNotificationService.getSummary(),
        enabled: canReadNotifications,
        refetchInterval: 60_000,
        staleTime: 30_000,
    });
    const unreadCount = summaryQuery.data?.unreadCount ?? 0;
    const notifications = summaryQuery.data?.notifications ?? [];
    const {navigate} = useWorkspaceLink();
    const [peek, setPeek] = useState<{items: SystemNotification[]; arrivedAt: number}>({items: [], arrivedAt: 0});
    // Novas por cima; as que ja estavam descem. Cada chegada reinicia o tempo do painel.
    const announce = useCallback((items: SystemNotification[]) => {
        setPeek((current) => {
            const fresh = new Set(items.map((item) => item.id));
            return {
                items: [...items, ...current.items.filter((item) => !fresh.has(item.id))].slice(0, PEEK_MAX),
                arrivedAt: Date.now(),
            };
        });
    }, []);
    const closePeek = useCallback(() => setPeek({items: [], arrivedAt: 0}), []);
    const handlers = useMemo(
        () => ({
            onNew: announce,
            onSignal: (type: string) => {
                for (const queryKey of REFRESH_ON_SIGNAL[type] ?? []) {
                    void queryClient.invalidateQueries({queryKey});
                }
            },
        }),
        [announce, queryClient],
    );
    useNotificationStream(canReadNotifications, handlers);
    const markAllMutation = useMutation({
        mutationFn: () => systemNotificationService.markAllAsRead(),
        onSuccess: async () => {
            await queryClient.invalidateQueries({queryKey: notificationKeys.summary});
        },
        onError: (err: unknown) => {
            ExceptionCapture.handle(err, {fallbackMessage: "Não foi possível marcar as notificações como lidas."});
        },
    });
    const markReadMutation = useMutation({
        mutationFn: (id: string) => systemNotificationService.markAsRead(id),
        onSuccess: async () => {
            await queryClient.invalidateQueries({queryKey: notificationKeys.summary});
        },
        onError: (err: unknown) => {
            ExceptionCapture.handle(err, {fallbackMessage: "Não foi possível atualizar a notificação."});
        },
    });
    /** Abre a tela que resolve o aviso (sino e painel de novas usam o mesmo). */
    const openerFor = (notification: SystemNotification) => {
        const target = notification.personal ? undefined : NOTIFICATION_TARGET[notification.notificationType];
        if (!target) return undefined;
        return () => {
            if (!notification.readAt) markReadMutation.mutate(notification.id);
            setOpen(false);
            closePeek();
            navigate(target);
        };
    };

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (event: MouseEvent) => {
            if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setOpen(false);
        };
        document.addEventListener("mousedown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("mousedown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [open]);

    useEffect(() => {
        if (!canReadNotifications || unreadCount <= 0) {
            setRinging(false);
            return;
        }
        const interval = window.setInterval(() => {
            setRinging(true);
            window.setTimeout(() => setRinging(false), 820);
        }, 2000);
        return () => window.clearInterval(interval);
    }, [canReadNotifications, unreadCount]);

    if (!canReadNotifications) {
        return null;
    }

    return (
        <div ref={rootRef} className="relative inline-flex items-center">
            <button
                type="button"
                aria-label="Notificações"
                aria-expanded={open}
                aria-haspopup="menu"
                className={clsx(
                    "gesint-btn gesint-btn--ghost gesint-btn--icon-only relative",
                    open && "bg-primary/8 text-primary",
                )}
                onClick={() => {
                    closePeek();
                    setOpen((value) => !value);
                }}
            >
                <motion.span className="relative inline-flex size-4 items-center justify-center">
                    <AnimatePresence>
                        {ringing ? (
                            <>
                                <motion.span
                                    aria-hidden="true"
                                    initial={{opacity: 0, x: 0, scale: 0.7, rotate: -18}}
                                    animate={{opacity: [0, 0.65, 0], x: [-2, -6, -9], scale: [0.7, 1, 1.12]}}
                                    exit={{opacity: 0}}
                                    transition={{duration: 0.52, ease: "easeOut"}}
                                    className="pointer-events-none absolute -left-0.5 top-1 h-2 w-1 rounded-l-full border-y border-l border-current"
                                />
                                <motion.span
                                    aria-hidden="true"
                                    initial={{opacity: 0, x: 0, scale: 0.7, rotate: -18}}
                                    animate={{opacity: [0, 0.65, 0], x: [-2, -6, -9], scale: [0.7, 1, 1.12]}}
                                    exit={{opacity: 0}}
                                    transition={{duration: 0.52, ease: "easeOut", delay: 0.22}}
                                    className="pointer-events-none absolute -left-0.5 top-1 h-2 w-1 rounded-l-full border-y border-l border-current"
                                />
                                <motion.span
                                    aria-hidden="true"
                                    initial={{opacity: 0, x: 0, scale: 0.7, rotate: 18}}
                                    animate={{opacity: [0, 0.65, 0], x: [2, 6, 9], scale: [0.7, 1, 1.12]}}
                                    exit={{opacity: 0}}
                                    transition={{duration: 0.52, ease: "easeOut"}}
                                    className="pointer-events-none absolute -right-0.5 top-1 h-2 w-1 rounded-r-full border-y border-r border-current"
                                />
                                <motion.span
                                    aria-hidden="true"
                                    initial={{opacity: 0, x: 0, scale: 0.7, rotate: 18}}
                                    animate={{opacity: [0, 0.65, 0], x: [2, 6, 9], scale: [0.7, 1, 1.12]}}
                                    exit={{opacity: 0}}
                                    transition={{duration: 0.52, ease: "easeOut", delay: 0.22}}
                                    className="pointer-events-none absolute -right-0.5 top-1 h-2 w-1 rounded-r-full border-y border-r border-current"
                                />
                            </>
                        ) : null}
                    </AnimatePresence>
                    <motion.span
                        animate={
                            ringing
                                ? {
                                    rotate: [0, -18, 17, -14, 11, -7, 4, 0],
                                    scale: [1, 1.26, 1.18, 1.22, 1.13, 1.08, 1.03, 1],
                                }
                                : {rotate: 0, scale: 1}
                        }
                        transition={{duration: 0.78, ease: [0.34, 1.56, 0.64, 1]}}
                        className="inline-flex origin-[50%_20%]"
                    >
                        <Bell className="header-notifications-bell size-4" strokeWidth={2.25} aria-hidden />
                    </motion.span>
                </motion.span>
                {unreadCount > 0 ? (
                    <span
                        className="absolute -right-1 -top-0.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-error px-1 text-[9px] font-semibold leading-none text-white">
                        {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                ) : null}
            </button>
            <AnimatePresence>
                {open ? (
                    <motion.div
                        role="menu"
                        aria-label="Notificações"
                        initial={{opacity: 0, y: -5, scale: 0.97}}
                        animate={{opacity: 1, y: 0, scale: 1}}
                        exit={{opacity: 0, y: -5, scale: 0.97}}
                        transition={{duration: 0.18, ease: [0.22, 1, 0.36, 1]}}
                        className="surface-popover absolute top-[calc(100%+0.375rem)] right-0 z-50 flex max-h-112 w-88 origin-top-right flex-col overflow-hidden p-1.5"
                    >
                        <div className="flex items-center justify-between gap-3 px-3 py-2">
                            <div>
                                <p className="text-[13px] font-semibold text-base-content">Notificações</p>
                                <p className="text-[11px] text-base-content/45">
                                    {unreadCount > 0
                                        ? `${unreadCount} não ${unreadCount === 1 ? "lida" : "lidas"}`
                                        : "Tudo em dia"}
                                </p>
                            </div>
                            {unreadCount > 0 ? (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    loading={markAllMutation.isPending}
                                    leftIcon={<CheckCheck className="size-3.5" strokeWidth={2}/>}
                                    onClick={() => markAllMutation.mutate()}
                                >
                                    Marcar todas
                                </Button>
                            ) : null}
                        </div>
                        <div className="h-px bg-base-content/8"/>
                        <div className="min-h-0 overflow-auto py-1">
                            {summaryQuery.isLoading ? (
                                <div className="grid gap-2 p-3">
                                    {Array.from({length: 3}).map((_, index) => (
                                        <div key={index} className="skeleton-shimmer h-12 rounded-lg"/>
                                    ))}
                                </div>
                            ) : notifications.length > 0 ? (
                                notifications.map((notification) => (
                                    <NotificationRow
                                        key={notification.id}
                                        notification={notification}
                                        loading={markReadMutation.isPending}
                                        onRead={(id) => markReadMutation.mutate(id)}
                                        onOpen={openerFor(notification)}
                                    />
                                ))
                            ) : (
                                <p className="px-3 py-8 text-center text-sm text-base-content/45">
                                    Nenhuma notificação por enquanto.
                                </p>
                            )}
                        </div>
                    </motion.div>
                ) : null}
            </AnimatePresence>
            {!open ? (
                <NotificationPeek
                    items={peek.items}
                    arrivedAt={peek.arrivedAt}
                    onActivate={(notification) => {
                        const open = openerFor(notification);
                        if (open) {
                            open();
                            return;
                        }
                        // Sem tela propria: abre o sino, onde o aviso fica com as acoes.
                        closePeek();
                        setOpen(true);
                    }}
                    onClose={closePeek}
                />
            ) : null}
        </div>
    );
}
