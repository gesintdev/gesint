"use client";

import {useEffect, useRef, useState} from "react";

/** Quantos pixels o G anda quando o cursor atravessa o painel inteiro. */
const PARALLAX = 44;
/** Até onde o G pode se afastar da posição original, somando todas as passagens do cursor. */
const MAX_OFFSET = 36;
/** Duração da entrada em fumaça (igual à animação `login-mark-in` do CSS, com folga). */
const SMOKE_MS = 3400;

/**
 * O "G" metálico do painel da marca. Entra como fumaça: um filtro SVG (turbulência que deforma +
 * desfoque) vai de forte a zero enquanto a opacidade sobe; terminada a entrada, o filtro sai.
 *
 * Com o cursor no painel da marca, o G anda relativo ao ponto onde o cursor entrou (não pula até ele);
 * ao sair, fica onde está e essa posição vira a base da próxima passagem. O deslocamento vai na
 * propriedade `translate`, separada do `transform` da flutuação, então os dois somam.
 * Com "reduzir movimento" fica parado.
 */
export function LoginMark() {
    const ref = useRef<HTMLDivElement>(null);
    const smokeRef = useRef<SVGSVGElement>(null);
    const [settled, setSettled] = useState(false);

    useEffect(() => {
        // O relógio das animações SVG conta desde o carregamento do documento; zera quando o G monta,
        // para a fumaça andar junto com a opacidade do CSS.
        smokeRef.current?.setCurrentTime(0);
        const timer = window.setTimeout(() => setSettled(true), SMOKE_MS);
        return () => window.clearTimeout(timer);
    }, []);

    useEffect(() => {
        const node = ref.current;
        const panel = node?.closest<HTMLElement>(".login-brand");
        if (!node || !panel || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        const pos = {x: 0, y: 0, tx: 0, ty: 0};
        let frame = 0;

        const step = () => {
            pos.x += (pos.tx - pos.x) * 0.06;
            pos.y += (pos.ty - pos.y) * 0.06;
            node.style.translate = `${pos.x.toFixed(2)}px ${pos.y.toFixed(2)}px`;
            frame = Math.abs(pos.tx - pos.x) + Math.abs(pos.ty - pos.y) > 0.05 ? requestAnimationFrame(step) : 0;
        };

        const clamp = (value: number) => Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, value));
        // Ponto de entrada do cursor e onde o G estava nesse momento.
        let anchor: { x: number; y: number; baseX: number; baseY: number } | null = null;

        const onEnter = (event: PointerEvent) => {
            anchor = {x: event.clientX, y: event.clientY, baseX: pos.tx, baseY: pos.ty};
        };
        const onMove = (event: PointerEvent) => {
            const rect = panel.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            if (!anchor) anchor = {x: event.clientX, y: event.clientY, baseX: pos.tx, baseY: pos.ty};
            pos.tx = clamp(anchor.baseX + ((event.clientX - anchor.x) / rect.width) * PARALLAX);
            pos.ty = clamp(anchor.baseY + ((event.clientY - anchor.y) / rect.height) * PARALLAX);
            if (!frame) frame = requestAnimationFrame(step);
        };
        // Ao sair, o alvo continua o último: o G termina o movimento e fica ali.
        const onLeave = () => {
            anchor = null;
        };

        panel.addEventListener("pointerenter", onEnter);
        panel.addEventListener("pointermove", onMove, {passive: true});
        panel.addEventListener("pointerleave", onLeave);
        return () => {
            panel.removeEventListener("pointerenter", onEnter);
            panel.removeEventListener("pointermove", onMove);
            panel.removeEventListener("pointerleave", onLeave);
            cancelAnimationFrame(frame);
        };
    }, []);

    return (
        <>
            {settled ? null : (
                <svg ref={smokeRef} className="login-stage__smoke" aria-hidden="true" focusable="false">
                    <filter id="login-mark-smoke" x="-40%" y="-40%" width="180%" height="180%">
                        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="2" seed="7" result="noise">
                            <animate attributeName="baseFrequency" values="0.02 0.03;0.008 0.014" dur="3s" fill="freeze"/>
                        </feTurbulence>
                        <feDisplacementMap in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" result="warp">
                            <animate attributeName="scale" values="220;0" dur="3s" calcMode="spline" keyTimes="0;1"
                                     keySplines="0.22 1 0.36 1" fill="freeze"/>
                        </feDisplacementMap>
                        <feGaussianBlur in="warp" stdDeviation="0">
                            <animate attributeName="stdDeviation" values="22;0" dur="2.6s" calcMode="spline" keyTimes="0;1"
                                     keySplines="0.3 0.6 0.4 1" fill="freeze"/>
                        </feGaussianBlur>
                    </filter>
                </svg>
            )}
            <div ref={ref} className="login-stage__mark" data-settled={settled ? "" : undefined}/>
        </>
    );
}
