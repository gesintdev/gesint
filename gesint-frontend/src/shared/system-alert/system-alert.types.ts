export type SystemAlertVariant = "warning" | "success" | "info" | "error";

export type SystemAlertKind = "confirm" | "alert";

export type SystemAlertRequest = {
    id: string;
    kind: SystemAlertKind;
    variant: SystemAlertVariant;
    title: string;
    message?: string;
    confirmLabel: string;
    cancelLabel: string;
    dismissLabel: string;
    destructive?: boolean;
    /** Segundos com o botão de confirmação travado (ação crítica). 0 ou ausente = liberado. */
    lockSeconds?: number;
    resolve: (confirmed: boolean) => void;
};

export type SystemAlertBaseOptions = {
    title: string;
    message?: string;
    variant?: SystemAlertVariant;
};

export type SystemAlertConfirmOptions = SystemAlertBaseOptions & {
    confirmLabel?: string;
    cancelLabel?: string;
    /** Destaca o botão de confirmação como ação destrutiva (ex.: exclusão). */
    destructive?: boolean;
};

export type SystemAlertAlertOptions = SystemAlertBaseOptions & {
    dismissLabel?: string;
};

/**
 * Ação crítica: o botão de confirmação só libera depois da contagem, para obrigar a leitura.
 * Use quando confirmar tem efeito amplo ou difícil de desfazer (ex.: exclusão que afeta usuários).
 */
export type SystemAlertCriticalOptions = SystemAlertConfirmOptions & {
    /** Padrão: 5 segundos. */
    lockSeconds?: number;
};
