"use client";

import {AnimatePresence, motion} from "framer-motion";
import {useId, useLayoutEffect, useRef, useState, type ComponentProps, type FormEvent, type ReactNode} from "react";

import {Listbox} from "@/components/Listbox";
import {EASE} from "@/components/motion";
import {emailError, maskPhone, phoneError} from "@/lib/fields";

/** Mesma caixa dos campos do sistema: 50px, raio 5px, borda fina, foco azul. Fonte 16px no celular (o iOS não dá zoom). */
const fieldBox =
    "w-full rounded-control bg-white px-4 text-lead text-ink placeholder:text-muted/60 outline-none transition-[border-color,box-shadow] duration-300 md:text-body";
const fieldOk = "border border-line focus:border-brand focus:ring-4 focus:ring-brand/10";
const fieldBad = "border border-danger focus:border-danger focus:ring-4 focus:ring-danger/15";

function FieldShell({
    id,
    label,
    hint,
    error,
    errorId,
    children,
    className = "",
}: {
    id: string;
    label: string;
    hint?: ReactNode;
    error?: string;
    errorId?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={className}>
            <div className="flex items-baseline justify-between gap-4">
                <label htmlFor={id} className="text-small font-medium text-ink">
                    {label}
                </label>
                {hint}
            </div>
            <div className="relative mt-2">{children}</div>
            {error ? (
                <p id={errorId} className="mt-1.5 text-label text-danger">
                    {error}
                </p>
            ) : null}
        </div>
    );
}

type TextFieldProps = Omit<ComponentProps<"input">, "id"> & {label: string; hint?: ReactNode};

/**
 * Campo de texto. Senha mostra/oculta. E-mail valida. Telefone usa a máscara do sistema.
 * O erro só aparece depois de enviar o formulário (sair do campo não acusa nada); daí em diante acompanha a digitação.
 */
export function TextField({label, hint, className, type = "text", required, onBlur, onChange, value, defaultValue, ...props}: TextFieldProps) {
    const id = useId();
    const errorId = `${id}-error`;
    const inputRef = useRef<HTMLInputElement>(null);
    const [visible, setVisible] = useState(false);
    const [revealed, setRevealed] = useState(false);
    // `defaultValue` vira o valor inicial do rascunho: o campo é sempre controlado por aqui.
    const [draft, setDraft] = useState(defaultValue == null ? "" : String(defaultValue));
    const isPassword = type === "password";
    const isEmail = type === "email";
    const isPhone = type === "tel";
    const controlled = value !== undefined;
    const current = controlled ? String(value ?? "") : draft;
    const problem = isEmail ? emailError(current, Boolean(required)) : isPhone ? phoneError(current, Boolean(required)) : "";
    const message = revealed ? problem : "";

    useLayoutEffect(() => {
        const input = inputRef.current;
        if (!input) return;
        input.setCustomValidity(problem);
        const form = input.form;
        if (!form) return;
        const reveal = () => setRevealed(true);
        form.addEventListener("submit", reveal);
        return () => form.removeEventListener("submit", reveal);
    }, [problem]);

    return (
        <FieldShell id={id} label={label} hint={hint} error={message} errorId={errorId} className={className}>
            <input
                {...props}
                ref={inputRef}
                id={id}
                type={isPassword && visible ? "text" : type}
                required={required}
                value={isPhone ? maskPhone(current) : controlled ? value : draft}
                inputMode={isPhone ? props.inputMode ?? "tel" : props.inputMode}
                maxLength={isPhone ? 15 : props.maxLength}
                aria-invalid={message ? true : undefined}
                aria-describedby={message ? errorId : undefined}
                className={`${fieldBox} h-control ${message ? fieldBad : fieldOk} ${isPassword ? "pr-20" : ""}`}
                onBlur={onBlur}
                onChange={(event) => {
                    const next = isPhone ? maskPhone(event.target.value) : event.target.value;
                    event.target.value = next;
                    if (!controlled) setDraft(next);
                    onChange?.(event);
                }}
            />
            {isPassword && (
                <button
                    type="button"
                    onClick={() => setVisible((value) => !value)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded px-2 py-1 text-label font-medium text-muted transition-colors hover:text-ink"
                >
                    {visible ? "Ocultar" : "Mostrar"}
                </button>
            )}
        </FieldShell>
    );
}

/** Impede o envio quando e-mail ou telefone do formulário não passam na validação do campo. */
export function rejectInvalidForm(event: FormEvent<HTMLFormElement>): boolean {
    const fields = event.currentTarget.querySelectorAll<HTMLInputElement>("input[type='email'], input[type='tel']");
    return Array.from(fields).some((field) => !field.checkValidity());
}

/** Campo de escolha do site (`Listbox`, no lugar do `<select>` nativo), com o rótulo dos outros campos. */
export function SelectField({
    label,
    options,
    className,
    name,
    value,
    defaultValue,
    onValueChange,
    required,
    placeholder = "Selecione",
    columns,
}: {
    label: string;
    options: string[];
    className?: string;
    name?: string;
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    required?: boolean;
    placeholder?: string;
    columns?: number;
}) {
    const id = useId();
    return (
        <FieldShell id={id} label={label} className={className}>
            <Listbox
                id={id}
                name={name}
                options={options.map((option) => ({value: option, label: option}))}
                value={value}
                defaultValue={defaultValue}
                onValueChange={onValueChange}
                required={required}
                placeholder={placeholder}
                columns={columns}
            />
        </FieldShell>
    );
}

export function TextAreaField({label, className, ...props}: Omit<ComponentProps<"textarea">, "id"> & {label: string}) {
    const id = useId();
    return (
        <FieldShell id={id} label={label} className={className}>
            <textarea id={id} rows={4} className={`${fieldBox} ${fieldOk} resize-none py-3`} {...props}/>
        </FieldShell>
    );
}

export function Checkbox({label, ...props}: Omit<ComponentProps<"input">, "type"> & {label: ReactNode}) {
    return (
        <label className="inline-flex cursor-pointer items-start gap-2.5 text-small text-muted select-none">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-brand" {...props}/>
            <span>{label}</span>
        </label>
    );
}

const noticeTone = {
    warning: "bg-warning-bg text-warning-fg",
    success: "bg-brand-soft text-brand",
} as const;

/** Aviso animado abaixo do formulário. */
export function FormNotice({
    show,
    role = "status",
    tone = "warning",
    children,
}: {
    show: boolean;
    role?: "status" | "alert";
    tone?: keyof typeof noticeTone;
    children: ReactNode;
}) {
    return (
        <AnimatePresence>
            {show && (
                <motion.p
                    role={role}
                    initial={{opacity: 0, y: -6, height: 0}}
                    animate={{opacity: 1, y: 0, height: "auto"}}
                    exit={{opacity: 0, height: 0}}
                    transition={{duration: 0.4, ease: EASE}}
                    className="overflow-hidden"
                >
                    <span className={`block rounded-control px-4 py-3 text-small ${noticeTone[tone]}`}>{children}</span>
                </motion.p>
            )}
        </AnimatePresence>
    );
}

/**
 * Formulário só de vitrine: não envia nada a lugar nenhum. Ao enviar, mostra o aviso de "em desenvolvimento".
 * Recebe os campos e o botão como filhos.
 */
export function ShowcaseForm({notice, children, className = ""}: {notice: ReactNode; children: ReactNode; className?: string}) {
    const [sent, setSent] = useState(false);
    return (
        <form
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                if (rejectInvalidForm(event)) return;
                setSent(true);
            }}
            className={`flex flex-col gap-5 ${className}`}
        >
            {children}
            <FormNotice show={sent}>{notice}</FormNotice>
        </form>
    );
}
