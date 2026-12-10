import {useCallback, useEffect, useMemo, useState} from "react";

import {ChevronLeft, ChevronRight, Loader2, Plus, Search} from "@/shared/components/icons";
import {Button} from "@/shared/components/ui/Button";
import {DataTable} from "@/shared/components/ui/DataTable";
import {InputString} from "@/shared/components/ui/input/InputString";
import type {SelectItem} from "@/shared/components/ui/input/select-item.types";
import { LineContainer } from "@/shared/components/ui/line-container/LineContainer";
import {Modal} from "@/shared/components/ui/Modal";
import {ExceptionCapture} from "@/shared/exceptions/exception-capture";
import type {
    EntityPickerAdvancedSearch,
    EntityPickerFilterField,
    EntityPickerSearchParams,
} from "@/shared/types/entity-picker.types";

type EntitySearchModalProps<T extends object> = {
    open: boolean;
    config: EntityPickerAdvancedSearch<T>;
    onClose: () => void;
    onSelect: (item: SelectItem) => void;
    /** Filtros fixos aplicados a toda busca (ex.: departmentId) */
    fixedFilters?: Record<string, string>;
};

function emptyFilters(fields: EntityPickerFilterField[]): Record<string, string> {
    return Object.fromEntries(fields.map((field) => [field.id, ""]));
}

function hasFilledFilter(filters: Record<string, string>): boolean {
    return Object.values(filters).some((value) => value.trim().length > 0);
}

export function EntitySearchModal<T extends object>({
                                                        open,
                                                        config,
                                                        onClose,
                                                        onSelect,
                                                        fixedFilters,
                                                    }: EntitySearchModalProps<T>) {
    const pageSize = config.pageSize ?? 10;
    const [filters, setFilters] = useState<Record<string, string>>(() => emptyFilters(config.filters));
    const [appliedFilters, setAppliedFilters] = useState<Record<string, string>>(() => emptyFilters(config.filters));
    const [page, setPage] = useState(0);
    const [rows, setRows] = useState<T[]>([]);
    const [totalPages, setTotalPages] = useState(0);
    const [totalElements, setTotalElements] = useState(0);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    const mergedFilters = useMemo(() => ({...appliedFilters, ...fixedFilters}), [appliedFilters, fixedFilters]);
    const actionLabel = hasFilledFilter(filters) ? "Buscar" : "Listar todos";

    const runSearch = useCallback(
        async (nextPage: number, nextFilters: Record<string, string>) => {
            setLoading(true);
            setSearched(true);
            try {
                const params: EntityPickerSearchParams = {
                    page: nextPage,
                    size: pageSize,
                    filters: {...nextFilters, ...fixedFilters},
                };
                const result = await config.search(params);
                setRows(result.content);
                setPage(result.page);
                setTotalPages(result.totalPages);
                setTotalElements(result.totalElements);
            } catch (error) {
                ExceptionCapture.handle(error, {
                    fallbackMessage: "Não foi possível carregar os resultados.",
                });
                setRows([]);
                setPage(0);
                setTotalPages(0);
                setTotalElements(0);
            } finally {
                setLoading(false);
            }
        },
        [config, fixedFilters, pageSize],
    );

    useEffect(() => {
        if (!open) return;
        const initial = emptyFilters(config.filters);
        setFilters(initial);
        setAppliedFilters(initial);
        setPage(0);
        setRows([]);
        setTotalPages(0);
        setTotalElements(0);
        setLoading(false);
        setSearched(false);
    }, [open, config.filters]);

    const handleApplyFilters = () => {
        setAppliedFilters({...filters});
        void runSearch(0, filters);
    };
    const handleSelectRow = (row: T) => {
        onSelect(config.toSelectItem(row));
        onClose();
    };

    return (
        <Modal
            open={open}
            onClose={onClose}
            title={config.title}
            subtitle={config.selectHint ?? "Dê duplo clique na linha para selecionar"}
            size="2xl"
            padded={false}
            scroll={false}
            bodyClassName="flex flex-col overflow-hidden"
            footer={
                <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-base-content/45">
                        {totalElements > 0
                            ? `${totalElements} registro(s) · página ${page + 1} de ${Math.max(totalPages, 1)}`
                            : searched
                                ? "Nenhum resultado"
                                : "Nenhuma busca executada"}
                    </p>
                    <LineContainer wrap={false}>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={loading || !searched || page <= 0}
                            leftIcon={<ChevronLeft className="size-3.5"/>}
                            onClick={() => void runSearch(page - 1, mergedFilters)}
                        >
                            Anterior
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={loading || !searched || page + 1 >= totalPages}
                            leftIcon={<ChevronRight className="size-3.5"/>}
                            onClick={() => void runSearch(page + 1, mergedFilters)}
                        >
                            Próxima
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                            Cancelar
                        </Button>
                    </LineContainer>
                </div>
            }
        >
            <div
                    role="search"
                    className="border-b border-base-content/8 px-5 py-4"
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            e.preventDefault();
                            handleApplyFilters();
                        }
                    }}
                >
                    <div className="grid gap-3 sm:grid-cols-2">
                        {config.filters.map((field) => (
                            <InputString
                                key={field.id}
                                label={field.label}
                                placeholder={field.placeholder}
                                value={filters[field.id] ?? ""}
                                onValueChange={(value) => setFilters((prev) => ({...prev, [field.id]: value}))}
                            />
                        ))}
                    </div>
                    <div className="mt-3 flex justify-end gap-2">
                        {/* Temporariamente oculto — createHref permanece nas configs dos pickers. */}
                        {false && config.createHref ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                leftIcon={<Plus className="size-3.5"/>}
                                onClick={() => {
                                    window.open(config.createHref, "_blank", "noopener,noreferrer");
                                }}
                            >
                                {config.createLabel ?? "Cadastrar"}
                            </Button>
                        ) : null}
                        <Button
                            type="button"
                            size="sm"
                            leftIcon={<Search className="size-3.5"/>}
                            loading={loading}
                            onClick={handleApplyFilters}
                        >
                            {actionLabel}
                        </Button>
                    </div>
                </div>
                <div className="min-h-0 flex-1 overflow-auto px-5 py-4">
                    {loading && rows.length === 0 ? (
                        <div className="flex items-center justify-center py-16 text-sm text-base-content/45">
                            <Loader2 className="me-2 size-4 animate-spin"/>
                            Carregando...
                        </div>
                    ) : (
                        <DataTable<T>
                            data={rows}
                            columns={config.columns}
                            rowKey="id"
                            emptyMessage={
                                searched
                                    ? config.emptyMessage ?? "Nenhum registro encontrado."
                                    : "Informe filtros e clique em buscar."
                            }
                            onRowActivate={handleSelectRow}
                            rowActivateOn="doubleclick"
                            stickyHeader={false}
                        />
                    )}
                </div>
        </Modal>
    );
}
