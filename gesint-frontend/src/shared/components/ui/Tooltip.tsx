"use client";

import clsx from "clsx";
import { AnimatePresence, motion, MotionConfig, type Transition } from "framer-motion";
import {
    type FocusEvent,
    type PointerEvent,
    type ReactNode,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
} from "react";
import { createPortal } from "react-dom";

import { POPOVER_EDGE } from "@/shared/components/ui/input/popover-placement";

export type TooltipPlacement = "top" | "bottom" | "left" | "right";

export type TooltipAlign = "center" | "start";

export type TooltipColor = "neutral" | "primary" | "secondary" | "accent" | "info" | "success" | "warning" | "error";

type TooltipProps = {
    children: ReactNode;
    /** Título do balão. Vazio não renderiza tooltip. */
    label: ReactNode;
    /** Texto de apoio abaixo do título, mais discreto. */
    description?: ReactNode;
    /** Atraso em ms, contado a partir da abertura, até a descrição se expandir. `0` mostra junto. */
    descriptionDelay?: number;
    /** Lado preferido. Se não couber na tela, troca para o oposto e depois para os laterais. */
    placement?: TooltipPlacement;
    /** Alinhamento no eixo do gatilho (só em `top`/`bottom`): `start` encosta o balão e a seta no início. */
    align?: TooltipAlign;
    color?: TooltipColor;
    /** Atraso em ms antes de abrir no hover. */
    delay?: number;
    /** Força aberto (`true`) ou fechado (`false`). Sem valor, abre por hover/foco. */
    open?: boolean;
    disabled?: boolean;
    /** Gatilho em bloco (`flex`), para envolver um campo de formulário sem herdar o recuo da linha. */
    block?: boolean;
    /** Classes do wrapper do gatilho. */
    className?: string;
};

/** Espaço entre gatilho e balão: `--tt-off` do DaisyUI (0.5rem). */
const TOOLTIP_OFFSET = 8;

/** Expansão da descrição: largura, altura e opacidade na curva padrão do Gesint. */
const REVEAL_TRANSITION: Transition = { duration: 0.28, ease: [0.22, 1, 0.36, 1] };
const REVEAL_FADE: Transition = { duration: 0.22, delay: 0.06, ease: [0.22, 1, 0.36, 1] };

/** Larguras naturais medidas fora do fluxo, para animar a largura do balão em px. */
type ContentWidths = { title: number; expanded: number };

const OPPOSITE: Record<TooltipPlacement, TooltipPlacement> = {
    top: "bottom",
    bottom: "top",
    left: "right",
    right: "left",
};

const PERPENDICULAR: Record<TooltipPlacement, [TooltipPlacement, TooltipPlacement]> = {
    top: ["right", "left"],
    bottom: ["right", "left"],
    left: ["top", "bottom"],
    right: ["top", "bottom"],
};

const PLACEMENT_CLASS: Record<TooltipPlacement, string> = {
    top: "tooltip-top",
    bottom: "tooltip-bottom",
    left: "tooltip-left",
    right: "tooltip-right",
};

/** Neutra usa o grafite do Gesint; as demais, as cores do DaisyUI. */
const COLOR_CLASS: Record<TooltipColor, string> = {
    neutral: "gesint-tooltip--neutral",
    primary: "tooltip-primary",
    secondary: "tooltip-secondary",
    accent: "tooltip-accent",
    info: "tooltip-info",
    success: "tooltip-success",
    warning: "tooltip-warning",
    error: "tooltip-error",
};

function fitsInViewport(
    placement: TooltipPlacement,
    anchor: DOMRect,
    width: number,
    height: number,
    _align: TooltipAlign,
) {
    const maxX = window.innerWidth - POPOVER_EDGE;
    const maxY = window.innerHeight - POPOVER_EDGE;
    const centerY = anchor.top + anchor.height / 2;
    const fitsY = centerY - height / 2 >= POPOVER_EDGE && centerY + height / 2 <= maxY;

    // Em cima/embaixo o balão desliza na horizontal até caber (ver horizontalShift): basta caber na largura.
    const fitsWidth = width <= window.innerWidth - POPOVER_EDGE * 2;

    switch (placement) {
        case "top":
            return anchor.top - TOOLTIP_OFFSET - height >= POPOVER_EDGE && fitsWidth;
        case "bottom":
            return anchor.bottom + TOOLTIP_OFFSET + height <= maxY && fitsWidth;
        case "left":
            return anchor.left - TOOLTIP_OFFSET - width >= POPOVER_EDGE && fitsY;
        case "right":
            return anchor.right + TOOLTIP_OFFSET + width <= maxX && fitsY;
    }
}

/** Primeiro lado que cabe inteiro: preferido, oposto, laterais. Nenhum cabe: fica no preferido. */
function resolvePlacement(
    preferred: TooltipPlacement,
    anchor: DOMRect,
    width: number,
    height: number,
    align: TooltipAlign,
) {
    const candidates = [preferred, OPPOSITE[preferred], ...PERPENDICULAR[preferred]];
    return candidates.find((side) => fitsInViewport(side, anchor, width, height, align)) ?? preferred;
}

/** Quanto o balão de cima/embaixo precisa andar na horizontal para não sair da tela (a seta fica no gatilho). */
function horizontalShift(placement: TooltipPlacement, anchor: DOMRect, width: number, align: TooltipAlign) {
    if (placement !== "top" && placement !== "bottom") return 0;
    const left = align === "start" ? anchor.left : anchor.left + anchor.width / 2 - width / 2;
    const maxRight = window.innerWidth - POPOVER_EDGE;
    if (left < POPOVER_EDGE) return POPOVER_EDGE - left;
    if (left + width > maxRight) return Math.max(POPOVER_EDGE - left, maxRight - (left + width));
    return 0;
}

function hasContent(node: ReactNode) {
    return node !== null && node !== undefined && node !== false && node !== "";
}

type Layout = {
    rect: DOMRect;
    placement: TooltipPlacement;
    /** Deslocamento horizontal do balão para caber na tela. */
    shiftX: number;
    visible: boolean;
    /** `<dialog>` aberto do `Modal` (top layer) ou `body`. */
    container: HTMLElement;
};

/**
 * Tooltip sobre a casca do DaisyUI (`tooltip` + `tooltip-content`), com título e descrição
 * opcional no visual `gesint-tooltip` (globals.css).
 *
 * O balão vai por portal para o `body` (ou para o `<dialog>` aberto do `Modal`, que fica no
 * top layer) dentro de uma caixa fixa do tamanho do gatilho. Assim escapa de `overflow` dos
 * containers e o DaisyUI continua cuidando de seta, cores e animação de entrada.
 *
 * Com `descriptionDelay`, o título abre sozinho e a descrição se expande depois (Framer Motion):
 * a largura vai do título até a largura final medida, e a descrição cresce em altura e aparece.
 * O lado do balão é escolhido já pelo tamanho final, para não trocar de lado ao expandir.
 */
export function Tooltip({
    children,
    label,
    description,
    descriptionDelay = 0,
    placement = "top",
    align = "center",
    color = "neutral",
    delay = 0,
    open,
    disabled = false,
    block = false,
    className,
}: TooltipProps) {
    const tooltipId = useId();
    const triggerRef = useRef<HTMLSpanElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    const revealRef = useRef<HTMLDivElement>(null);
    const measureTitleRef = useRef<HTMLSpanElement>(null);
    const measureDescriptionRef = useRef<HTMLSpanElement>(null);
    const delayTimer = useRef<number | undefined>(undefined);
    const [interactiveOpen, setInteractiveOpen] = useState(false);
    const [layout, setLayout] = useState<Layout | null>(null);
    const [widths, setWidths] = useState<ContentWidths | null>(null);
    const [delayElapsed, setDelayElapsed] = useState(false);

    const hasDescription = hasContent(description);
    const isOpen = hasContent(label) && !disabled && (open ?? interactiveOpen);
    const revealed = hasDescription && (descriptionDelay <= 0 || delayElapsed);

    const clearDelay = () => window.clearTimeout(delayTimer.current);

    const show = () => {
        clearDelay();
        if (delay > 0) {
            delayTimer.current = window.setTimeout(() => setInteractiveOpen(true), delay);
        } else {
            setInteractiveOpen(true);
        }
    };

    const hide = useCallback(() => {
        window.clearTimeout(delayTimer.current);
        setInteractiveOpen(false);
    }, []);

    useEffect(() => () => window.clearTimeout(delayTimer.current), []);

    // Conta o atraso da descrição a partir da abertura; fechar zera para a próxima vez.
    useEffect(() => {
        if (!isOpen || !hasDescription || descriptionDelay <= 0) {
            setDelayElapsed(false);
            return;
        }
        const timer = window.setTimeout(() => setDelayElapsed(true), descriptionDelay);
        return () => window.clearTimeout(timer);
    }, [isOpen, hasDescription, descriptionDelay]);

    const measure = useCallback(() => {
        const trigger = triggerRef.current;
        const content = contentRef.current;
        if (!trigger || !content) return;
        const rect = trigger.getBoundingClientRect();
        // offsetWidth/Height ignoram o transform da animação do DaisyUI.
        let width = content.offsetWidth;
        let height = content.offsetHeight;
        const body = bodyRef.current;
        const title = measureTitleRef.current;
        const descriptionBox = measureDescriptionRef.current;
        if (body && title && descriptionBox) {
            // Tamanho final, com a descrição já expandida, mesmo que ainda esteja animando.
            const chromeX = content.offsetWidth - body.offsetWidth;
            width = chromeX + Math.max(textWidth(title), textWidth(descriptionBox));
            height = height - (revealRef.current?.offsetHeight ?? 0) + descriptionBox.offsetHeight;
        }
        const side = resolvePlacement(placement, rect, width, height, align);
        const shiftX = horizontalShift(side, rect, width, align);
        setLayout((current) => (current ? { ...current, rect, placement: side, shiftX } : current));
    }, [placement, align]);

    // 1º render: balão invisível na posição do gatilho, só para medir.
    useLayoutEffect(() => {
        if (!isOpen) {
            setLayout(null);
            setWidths(null);
            return;
        }
        const trigger = triggerRef.current;
        if (!trigger) return;
        setLayout({
            rect: trigger.getBoundingClientRect(),
            placement,
            shiftX: 0,
            visible: false,
            container: trigger.closest<HTMLElement>("dialog[open]") ?? document.body,
        });
    }, [isOpen, placement]);

    // 2º passo: mede larguras e lado, e liga `tooltip-open` no frame seguinte para animar a entrada.
    const hasLayout = layout !== null;
    useLayoutEffect(() => {
        if (!isOpen || !hasLayout) return;
        const title = measureTitleRef.current;
        const descriptionBox = measureDescriptionRef.current;
        if (title && descriptionBox) {
            const titleWidth = textWidth(title);
            setWidths({ title: titleWidth, expanded: Math.max(titleWidth, textWidth(descriptionBox)) });
        } else {
            setWidths(null);
        }
        measure();
        const frame = window.requestAnimationFrame(() =>
            setLayout((current) => (current ? { ...current, visible: true } : current)),
        );
        return () => window.cancelAnimationFrame(frame);
    }, [isOpen, hasLayout, label, description, measure]);

    useEffect(() => {
        if (!isOpen) return;
        // Scroll move o gatilho: no modo interativo fecha; aberto à força, acompanha.
        const onScroll = open === undefined ? hide : measure;
        window.addEventListener("resize", measure);
        window.addEventListener("scroll", onScroll, true);
        return () => {
            window.removeEventListener("resize", measure);
            window.removeEventListener("scroll", onScroll, true);
        };
    }, [isOpen, open, hide, measure]);

    const onPointerEnter = (event: PointerEvent) => {
        if (event.pointerType !== "touch") show();
    };

    const onFocus = (event: FocusEvent) => {
        if ((event.target as HTMLElement).matches(":focus-visible")) show();
    };

    return (
        <>
            <span
                ref={triggerRef}
                className={clsx(block ? "flex" : "inline-flex", className)}
                aria-describedby={layout ? tooltipId : undefined}
                onPointerEnter={onPointerEnter}
                onPointerLeave={hide}
                onPointerDown={hide}
                onFocus={onFocus}
                onBlur={hide}
                onKeyDown={(event) => {
                    if (event.key === "Escape") hide();
                }}
            >
                {children}
            </span>

            {layout
                ? createPortal(
                      <MotionConfig reducedMotion="user">
                          <div
                              className={clsx(
                                  "tooltip gesint-tooltip pointer-events-none",
                                  PLACEMENT_CLASS[layout.placement],
                                  COLOR_CLASS[color],
                                  hasDescription && "gesint-tooltip--rich",
                                  align === "start" && "gesint-tooltip--start",
                                  layout.visible && "tooltip-open",
                              )}
                              style={{
                                  position: "fixed",
                                  zIndex: 90,
                                  left: layout.rect.left,
                                  top: layout.rect.top,
                                  width: layout.rect.width,
                                  height: layout.rect.height,
                              }}
                          >
                              <div
                                  ref={contentRef}
                                  id={tooltipId}
                                  role="tooltip"
                                  className="tooltip-content"
                                  style={layout.shiftX ? { marginLeft: layout.shiftX } : undefined}
                              >
                                  <motion.div
                                      ref={bodyRef}
                                      className="gesint-tooltip__body"
                                      initial={false}
                                      animate={{
                                          width: widths ? (revealed ? widths.expanded : widths.title) : "auto",
                                      }}
                                      transition={REVEAL_TRANSITION}
                                  >
                                      <span className="gesint-tooltip__title">{label}</span>
                                      <AnimatePresence initial={false}>
                                          {revealed ? (
                                              <motion.div
                                                  ref={revealRef}
                                                  key="description"
                                                  className="gesint-tooltip__reveal"
                                                  initial={{ height: 0, opacity: 0 }}
                                                  animate={{
                                                      height: "auto",
                                                      opacity: 1,
                                                      transition: { height: REVEAL_TRANSITION, opacity: REVEAL_FADE },
                                                  }}
                                                  exit={{ height: 0, opacity: 0, transition: REVEAL_TRANSITION }}
                                              >
                                                  {/* Largura final fixa: o texto não requebra enquanto o balão alarga. */}
                                                  <span
                                                      className="gesint-tooltip__description"
                                                      style={widths ? { width: widths.expanded } : undefined}
                                                  >
                                                      {description}
                                                  </span>
                                              </motion.div>
                                          ) : null}
                                      </AnimatePresence>
                                  </motion.div>

                                  {hasDescription ? (
                                      // Cópia invisível em largura natural: base das medidas acima.
                                      <div className="gesint-tooltip__measure" aria-hidden>
                                          <span ref={measureTitleRef} className="gesint-tooltip__title">
                                              {label}
                                          </span>
                                          <span ref={measureDescriptionRef} className="gesint-tooltip__description">
                                              {description}
                                          </span>
                                      </div>
                                  ) : null}
                              </div>
                          </div>
                      </MotionConfig>,
                      layout.container,
                  )
                : null}
        </>
    );
}

/** Largura de texto arredondada para cima: arredondar para baixo quebraria a linha. */
function textWidth(element: HTMLElement) {
    return Math.ceil(element.getBoundingClientRect().width);
}
