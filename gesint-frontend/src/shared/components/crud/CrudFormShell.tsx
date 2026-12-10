"use client";

import clsx from "clsx";
import type {ReactNode, SubmitEvent} from "react";

import {useCrudScreen} from "@/shared/components/crud/CrudScreen";
import {Button, type ButtonVariant} from "@/shared/components/ui/Button";
import {FormReadOnlyProvider} from "@/shared/components/ui/FormReadOnly";
import { LineContainer } from "@/shared/components/ui/line-container/LineContainer";

export type TAction = {
    type?: "submit" | "reset" | "button";
    variant?: ButtonVariant;
    label?: string;
    onClick?: () => void | Promise<void>;
    loading?: boolean;
    disabled?: boolean;
};

/** `false` esconde o botão. Objeto parcial sobrescreve rótulo, variante, clique ou loading. */
export type CrudActions = {
    cancel?: TAction | false;
    cancelAndClose?: TAction | false;
    new?: TAction | false;
    save?: TAction | false;
};

type CrudFormShellProps = {
    children: ReactNode;
    onSubmit: (_event: SubmitEvent<HTMLFormElement>) => void;
    className?: string;
    bodyClassName?: string;
    formId?: string;
    /** Conteúdo extra na faixa. Os botões do cadastro não passam por aqui. */
    header?: ReactNode;
    /**
     * Ajustes do conjunto padrão (Cancelar, Cancelar e Fechar, Novo cadastro, Salvar/Cadastrar).
     * Chave omitida mantém o padrão. `false` esconde o botão.
     */
    crudActions?: CrudActions;
    /** Botões da tela, entre "Novo cadastro" e o salvar. */
    otherActions?: Array<TAction | false | null | undefined>;
    /** Loading do botão salvar, quando a tela não passou `crudActions.save.loading`. */
    submitting?: boolean;
};

function pickAction(base: TAction, override: TAction | false | undefined): TAction | false {
    if (override === false) return false;
    if (!override) return base;
    return {...base, ...override};
}

function ToolbarButton({action}: {action: TAction}) {
    return (
        <Button
            type={action.type ?? "button"}
            variant={action.variant}
            onClick={action.onClick ? () => void action.onClick?.() : undefined}
            loading={action.loading}
            disabled={action.disabled}
        >
            {action.label}
        </Button>
    );
}

export function CrudFormShell({
    children,
    header,
    onSubmit,
    className,
    bodyClassName,
    formId,
    crudActions,
    otherActions,
    submitting,
}: CrudFormShellProps) {
    const {isEditing, readOnly, goToList, cancelAndClose, startCreate} = useCrudScreen();
    // Consulta: sem Novo cadastro e sem Salvar, por mais que a tela peca.
    const overrides: CrudActions = readOnly ? {...crudActions, new: false, save: false} : (crudActions ?? {});

    const cancel = pickAction(
        {type: "button", variant: "ghost", label: "Cancelar", onClick: () => void goToList()},
        overrides.cancel,
    );
    const cancelAndCloseAction = pickAction(
        {type: "button", variant: "secondary", label: "Cancelar e Fechar", onClick: () => void cancelAndClose()},
        overrides.cancelAndClose,
    );
    const create = pickAction(
        {type: "button", variant: "outline", label: "Novo cadastro", onClick: () => void startCreate()},
        overrides.new,
    );
    const save = pickAction(
        {
            type: "submit",
            variant: "primary",
            label: isEditing ? "Salvar" : "Cadastrar",
            loading: submitting,
        },
        overrides.save,
    );

    const extras = (otherActions ?? []).filter((action): action is TAction => Boolean(action));

    return (
        <form id={formId} onSubmit={onSubmit} className={clsx("crud-form-shell", className)}>
            <div className="crud-list-toolbar flex flex-wrap items-center justify-end gap-(--gesint-space) border-b px-4 py-1.5">
                {header}
                <LineContainer>
                {cancel !== false ? <ToolbarButton key="cancel" action={cancel}/> : null}
                {cancelAndCloseAction !== false ? (
                    <ToolbarButton key="cancel-and-close" action={cancelAndCloseAction}/>
                ) : null}
                {create !== false ? <ToolbarButton key="new" action={create}/> : null}
                {extras.map((action, index) => (
                    <ToolbarButton key={`${action.label ?? "acao"}-${index}`} action={action}/>
                ))}
                {save !== false ? <ToolbarButton action={save}/> : null}
                </LineContainer>
            </div>
            <div className={clsx("crud-form-shell__body", bodyClassName)}>
                <FormReadOnlyProvider readOnly={readOnly}>{children}</FormReadOnlyProvider>
            </div>
        </form>
    );
}
