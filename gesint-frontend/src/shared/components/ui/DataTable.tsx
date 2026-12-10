import clsx from "clsx";
import get from "lodash/get";
import type { MouseEvent, ReactNode } from "react";

import { CopyButton } from "@/shared/components/ui/CopyButton";
import { GESINT_SECONDARY_COLOR } from "@/shared/components/ui/input/InputColor";
import { ProfileAvatar } from "@/shared/components/ui/ProfileAvatar";
import { preventMultiClickSelection } from "@/shared/lib/dom/prevent-multi-click-selection";
import { badgeClassForStatus, formatBadgeCellValue, formatCellValue } from "@/shared/lib/table/format-cell-value";
import { balanceTone } from "@/shared/lib/time/duration-format";
import { type TableColumnConfig, TableDataType } from "@/shared/types/table.types";

export type DataTableRowActivateOn = "click" | "doubleclick";

export type DataTableProps<T extends object> = {
    data: T[];
    columns: TableColumnConfig[];
    rowKey?: string;
    emptyMessage?: string;
    compact?: boolean;
    striped?: boolean;
    stickyHeader?: boolean;
    /** Ação ao ativar a linha (ver `rowActivateOn`) */
    onRowActivate?: (_row: T) => void;
    /** `click` (padrão) ou `doubleclick` */
    rowActivateOn?: DataTableRowActivateOn;
    /** @deprecated Use `onRowActivate` + `rowActivateOn="click"` */
    onRowClick?: (_row: T) => void;
    /** @deprecated Use `onRowActivate` + `rowActivateOn="doubleclick"` */
    onRowDoubleClick?: (_row: T) => void;
    renderActions?: (_row: T) => ReactNode;
    actionsHeader?: string;
    actionsClassName?: string;
    /** Conteúdo na área de filtro do header da coluna Ações (ex.: Limpar filtros). */
    actionsFilterSlot?: ReactNode;
    /**
     * Força a coluna Ações mesmo sem `renderActions` (ex.: só o slot de limpar filtros).
     * Se omitido, a coluna aparece quando há `renderActions` ou `actionsFilterSlot`.
     */
    showActionsColumn?: boolean;
    renderColumnHeader?: (_column: TableColumnConfig) => ReactNode;
    getRowClassName?: (_row: T) => string | undefined;
};

function resolveRowInteraction<T extends object>(props: DataTableProps<T>) {
    const { onRowActivate, onRowClick, onRowDoubleClick, rowActivateOn } = props;
    const mode: DataTableRowActivateOn = rowActivateOn ?? (onRowDoubleClick && !onRowClick ? "doubleclick" : "click");
    const handler = onRowActivate ?? (mode === "doubleclick" ? onRowDoubleClick : onRowClick);
    return { mode, handler, interactive: Boolean(handler) };
}

function alignClass(align?: TableColumnConfig["align"]) {
    if (align === "center") return "text-center";
    if (align === "right") return "text-right";
    return "text-left";
}

function normalizeProfileTags(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

/** Texto que o botão de copiar leva — o mesmo que a célula mostra. `null` quando não há o que copiar. */
function cellCopyText(value: unknown, dataType: TableDataType | undefined, col: TableColumnConfig): string | null {
    if (value == null || value === "") return null;
    if (dataType === TableDataType.AVATAR_PROFILE || dataType === TableDataType.EMAIL) return String(value);
    if (dataType === TableDataType.BADGE) return formatBadgeCellValue(value, col.badgeLabels);
    if (dataType === TableDataType.COLOR) {
        const raw = typeof value === "string" ? value.trim() : "";
        return /^#[0-9A-Fa-f]{6}$/.test(raw) ? raw.toUpperCase() : null;
    }
    const formatted = formatCellValue(value, dataType);
    return formatted === "—" ? null : formatted;
}

function renderCellContent(
    value: unknown,
    dataType: TableDataType | undefined,
    row: object,
    col: TableColumnConfig,
): ReactNode {
    if (dataType === TableDataType.AVATAR_PROFILE) {
        const name = value != null && value !== "" ? String(value) : "—";
        const photoObjectId = col.avatarImageField ? (get(row, col.avatarImageField) as string | undefined) : undefined;
        const subtitle = col.avatarSubtitleField ? get(row, col.avatarSubtitleField) : undefined;
        const tags = col.avatarTagsField ? normalizeProfileTags(get(row, col.avatarTagsField)) : [];
        const avatarSize = col.avatarSize ?? "xs";
        const subtitleText =
            subtitle != null && subtitle !== "" ? formatCellValue(subtitle, TableDataType.CPF) : null;
        return (
            <div className="gesint-table-avatar-profile">
                <ProfileAvatar name={name} photoObjectId={photoObjectId} size={avatarSize} shape="squircle" />
                <div className="gesint-table-avatar-profile__text">
                    <span className="gesint-table-avatar-profile__name">{name}</span>
                    {subtitleText ? (
                        <>
                            <span className="gesint-table-avatar-profile__sep" aria-hidden>
                                ·
                            </span>
                            <span className="gesint-table-avatar-profile__subtitle tabular-nums">{subtitleText}</span>
                        </>
                    ) : null}
                </div>
                {tags.length > 0 ? (
                    <span className="gesint-table-avatar-profile__tags">
                        {tags.map((tag) => (
                            <span
                                key={tag}
                                className={clsx(
                                    "gesint-table-avatar-profile__tag",
                                    col.avatarTagClassNames?.[tag] ??
                                        "border-base-content/10 bg-base-content/5 text-base-content/55",
                                )}
                            >
                                {col.avatarTagLabels?.[tag] ?? tag}
                            </span>
                        ))}
                    </span>
                ) : null}
            </div>
        );
    }

    if (dataType === TableDataType.EMAIL && value) {
        const email = String(value);
        return (
            <a href={`mailto:${email}`} className="text-primary underline-offset-2 hover:underline">
                {email}
            </a>
        );
    }

    if (dataType === TableDataType.BADGE && value != null && value !== "") {
        return (
            <span
                className={clsx(
                    "gesint-badge",
                    col.badgeClassNames?.[String(value)] ?? col.badgeClassNames?.["*"] ?? badgeClassForStatus(value, col.badgeLabels),
                )}
            >
                {formatBadgeCellValue(value, col.badgeLabels)}
            </span>
        );
    }

    if (dataType === TableDataType.COLOR) {
        const raw = typeof value === "string" ? value.trim() : "";
        const hex = /^#[0-9A-Fa-f]{6}$/.test(raw) ? raw.toUpperCase() : null;
        const swatch = hex ?? GESINT_SECONDARY_COLOR;
        return (
            <span className="inline-flex items-center gap-2">
                <span
                    className="inline-block size-3.5 shrink-0 rounded-sm border border-base-content/15"
                    style={{ backgroundColor: swatch }}
                    title={hex ?? `Padrão (${GESINT_SECONDARY_COLOR})`}
                    aria-hidden
                />
                <span className="text-[0.78125rem] tabular-nums text-base-content/70">
                    {hex ?? "Padrão"}
                </span>
            </span>
        );
    }

    if (dataType === TableDataType.BALANCE) {
        return (
            <span className={clsx("gesint-balance", `gesint-balance--${balanceTone(Number(value))}`)}>
                {formatCellValue(value, dataType)}
            </span>
        );
    }

    const formatted = formatCellValue(value, dataType);
    const isNumeric =
        dataType === TableDataType.DURATION ||
        dataType === TableDataType.INTEGER ||
        dataType === TableDataType.DECIMAL ||
        dataType === TableDataType.FLOAT ||
        dataType === TableDataType.MONEY ||
        dataType === TableDataType.CURRENCY ||
        dataType === TableDataType.PERCENT ||
        dataType === TableDataType.CPF ||
        dataType === TableDataType.CNPJ ||
        dataType === TableDataType.CEP ||
        dataType === TableDataType.PHONE;
    // Tamanho herdado da tabela (14px, igual às células do ClickUp).
    return <span className={clsx(isNumeric && "tabular-nums")}>{formatted}</span>;
}

export function DataTable<T extends object>({
    data,
    columns,
    rowKey = "id",
    emptyMessage = "Nenhum registro encontrado.",
    compact = true,
    striped = false,
    stickyHeader = true,
    onRowActivate,
    rowActivateOn,
    onRowClick,
    onRowDoubleClick,
    renderActions,
    actionsHeader = "Ações",
    actionsClassName,
    actionsFilterSlot,
    showActionsColumn,
    renderColumnHeader,
    getRowClassName,
}: DataTableProps<T>) {
    const { mode, handler, interactive } = resolveRowInteraction({
        data,
        columns,
        onRowActivate,
        rowActivateOn,
        onRowClick,
        onRowDoubleClick,
    });
    const hasActionsColumn =
        showActionsColumn ?? (Boolean(renderActions) || actionsFilterSlot != null);
    const colSpan = columns.length + (hasActionsColumn ? 1 : 0);
    const stopRowClick = (e: MouseEvent) => e.stopPropagation();

    return (
        <div className="gesint-table-scroll">
            <table
                className={clsx("gesint-table", compact && "gesint-table--compact", striped && "gesint-table--striped")}
            >
                <thead>
                    <tr>
                        {columns.map((col) => (
                            <th
                                key={col.id}
                                className={clsx(
                                    stickyHeader && "sticky top-0 z-[1]",
                                    "text-left",
                                    col.headerClassName,
                                )}
                            >
                                {renderColumnHeader?.(col) ?? (
                                    <span className="gesint-table-col-title">{col.columnName}</span>
                                )}
                            </th>
                        ))}
                        {hasActionsColumn && (
                            <th
                                className={clsx(
                                    stickyHeader && "sticky top-0 z-[1]",
                                    "text-right",
                                    actionsClassName,
                                )}
                            >
                                {actionsFilterSlot !== undefined ? (
                                    <div className="flex min-w-30 flex-col items-end gap-1.5">
                                        <span className="gesint-table-col-title">{actionsHeader}</span>
                                        <div
                                            className="gesint-column-filter-host w-full"
                                            onClick={stopRowClick}
                                            onDoubleClick={stopRowClick}
                                        >
                                            {actionsFilterSlot}
                                        </div>
                                    </div>
                                ) : (
                                    <span className="gesint-table-col-title">{actionsHeader}</span>
                                )}
                            </th>
                        )}
                    </tr>
                </thead>
                <tbody>
                    {data.length === 0 ? (
                        <tr>
                            <td colSpan={colSpan} className="py-16 text-center text-sm text-base-content/38">
                                {emptyMessage}
                            </td>
                        </tr>
                    ) : (
                        data.map((row, index) => {
                            const key = String(get(row, rowKey) ?? index);
                            const clickRow = interactive && mode === "click";
                            const doubleClickRow = interactive && mode === "doubleclick";
                            return (
                                <tr
                                    key={key}
                                    onClick={clickRow ? () => handler?.(row) : undefined}
                                    onDoubleClick={doubleClickRow ? () => handler?.(row) : undefined}
                                    onMouseDown={doubleClickRow ? preventMultiClickSelection : undefined}
                                    className={clsx(
                                        interactive && "cursor-pointer",
                                        clickRow && "gesint-table-row--click",
                                        getRowClassName?.(row),
                                    )}
                                >
                                    {columns.map((col) => {
                                        const raw = get(row, col.fieldValue);
                                        const copyText =
                                            clickRow && !col.renderCell ? cellCopyText(raw, col.dataType, col) : null;
                                        const isPrimary = col.fieldValue === columns[0]?.fieldValue;
                                        return (
                                            <td
                                                key={col.id}
                                                className={clsx(
                                                    alignClass(col.align),
                                                    col.dataType !== TableDataType.AVATAR_PROFILE &&
                                                        isPrimary &&
                                                        "font-medium text-base-content",
                                                    col.dataType !== TableDataType.AVATAR_PROFILE &&
                                                        !isPrimary &&
                                                        "text-base-content/70",
                                                    col.className,
                                                )}
                                            >
                                                {col.renderCell ? (
                                                    <div
                                                        className="gesint-table-cell-custom"
                                                        onClick={stopRowClick}
                                                        onDoubleClick={stopRowClick}
                                                    >
                                                        {col.renderCell(row)}
                                                    </div>
                                                ) : copyText != null ? (
                                                    <span className="gesint-table-cell-copy">
                                                        {renderCellContent(raw, col.dataType, row, col)}
                                                        <CopyButton value={copyText} label={col.columnName} />
                                                    </span>
                                                ) : (
                                                    renderCellContent(raw, col.dataType, row, col)
                                                )}
                                            </td>
                                        );
                                    })}
                                    {hasActionsColumn && (
                                        <td className={clsx("text-right", actionsClassName)}>
                                            {renderActions ? (
                                                <div
                                                    className="gesint-table-actions"
                                                    onClick={stopRowClick}
                                                    onDoubleClick={stopRowClick}
                                                >
                                                    {renderActions(row)}
                                                </div>
                                            ) : null}
                                        </td>
                                    )}
                                </tr>
                            );
                        })
                    )}
                </tbody>
            </table>
        </div>
    );
}
