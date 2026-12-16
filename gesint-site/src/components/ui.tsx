import Image from "next/image";
import {LineReveal} from "@/components/motion";
import {SmartLink} from "@/components/SmartLink";
import type {ComponentProps, ReactNode} from "react";

/** Largura útil do Figma: 1264px com 88px de margem em 1440px; em telas largas, 1440px (`.site-page-width`). */
export function Container({className = "", children}: {className?: string; children: ReactNode}) {
    return (
        <div className={`px-5 md:px-10 xl:px-page-x ${className}`}>
            <div className="site-page-width mx-auto w-full">{children}</div>
        </div>
    );
}

/** Logo oficial (símbolo + "gesint"), o mesmo arquivo de `gesint-frontend/public/brand`. A altura vem do className. */
export function Logo({className = ""}: {className?: string}) {
    return (
        <Image
            src="/brand/gesint-logo-blue.svg"
            alt="Gesint"
            width={307}
            height={100}
            preload
            className={`w-auto ${className}`}
        />
    );
}

/** Fio divisor; no capítulo escuro (`.site-dark`) fica translúcido pelo CSS. */
export function Divider({className = ""}: {className?: string}) {
    return <div aria-hidden className={`site-divider ${className}`}/>;
}

export function Eyebrow({className = "", children}: {className?: string; children: ReactNode}) {
    return <p className={`site-eyebrow ${className}`}>{children}</p>;
}

/** Título de seção (48px Light no desktop): uma linha por item, que entram em sequência ao aparecer na tela. */
export function SectionTitle({className = "", lines}: {className?: string; lines: string[]}) {
    return <LineReveal as="h2" inView lines={lines} className={`site-section-title ${className}`}/>;
}

/** Quebra de linha do Figma: só vale em telas largas; abaixo disso o texto quebra sozinho. */
export function Br() {
    return <br className="hidden xl:inline"/>;
}

const buttonBase = "site-btn";

/** Variantes do botão; a aparência de cada uma fica em `globals.css` (`.site-btn--*`). */
const buttonVariants = {
    primary: "site-btn--primary",
    outline: "site-btn--outline",
} as const;

type ButtonVariant = keyof typeof buttonVariants;

/** Botão que navega (rota interna ou âncora da home, via `SmartLink`). */
export function ButtonLink({
    className = "",
    variant = "primary",
    children,
    ...props
}: ComponentProps<typeof SmartLink> & {variant?: ButtonVariant}) {
    return (
        <SmartLink className={`${buttonBase} ${buttonVariants[variant]} ${className}`} {...props}>
            {children}
        </SmartLink>
    );
}

export function Button({className = "", variant = "primary", type = "button", ...props}: ComponentProps<"button"> & {variant?: ButtonVariant}) {
    return <button type={type} className={`${buttonBase} justify-center ${buttonVariants[variant]} ${className}`} {...props}/>;
}

/** Link de texto com seta (padrão "Fale com a Gesint ↗"). */
export function ArrowLink({href, children, className = ""}: {href: string; children: ReactNode; className?: string}) {
    return (
        <SmartLink href={href} className={`group/arrow inline-flex items-center gap-1.5 text-body font-medium text-brand hover:text-brand-hover ${className}`}>
            {children}
            <span aria-hidden className="transition-transform duration-500 ease-gesint group-hover/arrow:-translate-y-0.5 group-hover/arrow:translate-x-0.5">
                ↗
            </span>
        </SmartLink>
    );
}

/**
 * Cabeçalho de seção no padrão do site: rótulo em caixa alta, título leve e um apoio à direita no desktop.
 * Dentro de um capítulo escuro (`.site-dark`), as cores se invertem pelo CSS.
 */
export function SectionHeader({
    eyebrow,
    title,
    aside,
    className = "",
}: {
    eyebrow: string;
    title: string[];
    aside?: ReactNode;
    className?: string;
}) {
    return (
        <div className={`flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between ${className}`}>
            <div>
                <Eyebrow>{eyebrow}</Eyebrow>
                <SectionTitle className="mt-4 md:mt-[18px]" lines={title}/>
            </div>
            {aside && <div className="site-section-aside lg:mb-[15px] lg:w-[340px]">{aside}</div>}
        </div>
    );
}

/** Card branco padrão do site. */
export function Panel({className = "", children}: {className?: string; children: ReactNode}) {
    return <div className={`site-panel ${className}`}>{children}</div>;
}

const badgeTones = {
    success: "bg-success-bg text-success-fg",
    warning: "bg-warning-bg text-warning-fg",
    info: "bg-info-bg text-info-fg",
    neutral: "bg-surface text-muted",
    danger: "bg-danger-soft text-danger",
} as const;

export function StatusBadge({
    tone,
    className = "",
    children,
}: {
    tone: keyof typeof badgeTones;
    className?: string;
    children: ReactNode;
}) {
    return <span className={`inline-flex items-center rounded font-medium ${badgeTones[tone]} ${className}`}>{children}</span>;
}
