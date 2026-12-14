import clsx from "clsx";
import { type ReactNode } from "react";

export type DetailFieldProps = {
    label: string;
    value?: string | null;
    className?: string;
    /** Conteúdo próprio no lugar do valor em texto (badges, listas). */
    children?: ReactNode;
    /** Ação ao lado do valor, como um `CopyButton`. */
    action?: ReactNode;
};

/** Rótulo e valor só para leitura, em caixa leve. Valor vazio aparece como "—". */
export function DetailField({ label, value, className, children, action }: DetailFieldProps) {
    return (
        <div
            className={clsx(
                "min-w-0 rounded-lg border border-base-content/8 bg-base-200/30 px-3 py-2",
                action && "flex items-center justify-between gap-gesint",
                className,
            )}
        >
            <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wide text-base-content/45">{label}</p>
                {children ?? <p className="mt-0.5 whitespace-pre-wrap text-sm text-base-content">{value || "—"}</p>}
            </div>
            {action}
        </div>
    );
}
