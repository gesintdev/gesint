"use client";

import {AnimatePresence, LayoutGroup, motion, useInView, useReducedMotion} from "framer-motion";
import {useEffect, useLayoutEffect, useRef, useState} from "react";

import {EASE} from "@/components/motion";

/**
 * O que vem depois de "Mais", em ordem. Primeiro só a última palavra troca ("espaço para ..."), depois só o
 * trecho do meio ("... pessoas"), e por fim as frases curtas. Volta ao começo.
 */
const ENDINGS = [
    "espaço para pessoas.",
    "espaço para crescer.",
    "espaço para evoluir.",
    "espaço para cuidar.",
    "espaço para desenvolver.",
    "espaço para transformar.",
    "espaço para estratégias.",
    "espaço para resultados.",
    "espaço para talentos.",
    "espaço para o futuro.",
    "espaço para pessoas.",
    "tempo para pessoas.",
    "foco em pessoas.",
    "cuidado com pessoas.",
    "valor para pessoas.",
    "conexão entre pessoas.",
    "gestão inteligente.",
    "eficiência.",
];

/** Tempo de cada frase na tela; a primeira espera a entrada do título. */
const HOLD_MS = 2800;
const FIRST_HOLD_MS = 3600;

/**
 * Troca por desfoque: a palavra que sai perde a nitidez e some; a nova aparece saindo do desfoque, em azul
 * claro (o brand-light do palco), e clareia devagar até o branco. Sem máscara: nada é cortado, qualquer que
 * seja o tamanho da palavra. No Firefox (Zen), só opacidade: lá o desfoque animado pesa.
 */
const LIGHT = "#2da8f7";
const WHITE = "#ffffff";
const BLUR = typeof CSS !== "undefined" && CSS.supports("-moz-appearance", "none") ? "blur(0px)" : "blur(10px)";
const OUT = {duration: 0.4, ease: [0.4, 0, 1, 1] as const};
const IN = {duration: 0.7, ease: EASE};
const TO_WHITE = {duration: 2.6, ease: [0.4, 0, 0.2, 1] as const, delay: 0.3};
const SLIDE = {duration: 0.6, ease: EASE};

/**
 * Título do palco: "Menos rotina." fixo e o resto trocando entre as variações. Só as palavras que mudam
 * animam (desfoque e opacidade); as que ficam deslizam até o novo lugar quando a largura muda.
 * Leitores de tela ouvem só a frase original. Parado com "reduzir movimento" e fora da tela.
 */
export function RotatingTitle({className = ""}: {className?: string}) {
    const ref = useRef<HTMLHeadingElement>(null);
    const inView = useInView(ref, {amount: 0.3});
    const reduce = useReducedMotion();
    const [index, setIndex] = useState(0);
    // Até a primeira troca, as palavras entram junto com o título (mais devagar e depois de "Menos rotina.").
    const [cycled, setCycled] = useState(false);

    useEffect(() => {
        if (reduce || !inView) return;
        const timer = setTimeout(
            () => {
                setCycled(true);
                setIndex((current) => (current + 1) % ENDINGS.length);
            },
            cycled ? HOLD_MS : FIRST_HOLD_MS,
        );
        return () => clearTimeout(timer);
    }, [index, inView, reduce, cycled]);

    // Altura da frase mais alta na largura atual: as trocas não empurram o texto de baixo. Refeita ao redimensionar.
    const rotatingRef = useRef<HTMLSpanElement>(null);
    const [minHeight, setMinHeight] = useState<number>();
    useLayoutEffect(() => {
        const line = rotatingRef.current;
        if (!line) return;
        const measure = () => {
            const probe = document.createElement("span");
            probe.style.cssText = `position:absolute;visibility:hidden;left:0;top:0;width:${line.clientWidth}px`;
            probe.className = "block";
            line.parentElement?.appendChild(probe);
            let tallest = 0;
            for (const ending of new Set(ENDINGS)) {
                probe.textContent = `Mais ${ending}`;
                tallest = Math.max(tallest, probe.getBoundingClientRect().height);
            }
            probe.remove();
            setMinHeight(Math.ceil(tallest));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(line);
        return () => observer.disconnect();
    }, []);

    const words = ["Mais", ...ENDINGS[index].split(" ")];

    return (
        <h1 ref={ref} className={`relative ${className}`}>
            <span className="sr-only">Menos rotina. Mais espaço para pessoas.</span>
            <motion.span
                aria-hidden
                className="block"
                initial={{opacity: 0, filter: "blur(12px)"}}
                animate={{opacity: 1, filter: "blur(0px)"}}
                transition={{duration: 1, ease: EASE, delay: 0.15}}
            >
                Menos rotina.
            </motion.span>
            <span ref={rotatingRef} aria-hidden className="block" style={{minHeight}}>
                <LayoutGroup>
                    <AnimatePresence initial={false}>
                        {words.map((word, slot) => (
                            // Cada posição desliza quando as vizinhas mudam de largura; some com desfoque se a frase encurta.
                            <motion.span
                                key={slot}
                                layout="position"
                                transition={SLIDE}
                                exit={{opacity: 0, filter: BLUR, transition: OUT}}
                                className="inline-block whitespace-pre"
                            >
                                <AnimatePresence mode="wait">
                                    <motion.span
                                        key={word}
                                        className="inline-block"
                                        initial={cycled ? {opacity: 0, filter: BLUR, color: LIGHT} : {opacity: 0, filter: "blur(12px)", color: WHITE}}
                                        animate={{opacity: 1, filter: "blur(0px)", color: WHITE}}
                                        exit={{opacity: 0, filter: BLUR, transition: OUT}}
                                        transition={
                                            cycled
                                                ? {opacity: IN, filter: IN, color: TO_WHITE}
                                                : {duration: 1, ease: EASE, delay: 0.3 + slot * 0.08}
                                        }
                                    >
                                        {word}
                                    </motion.span>
                                </AnimatePresence>
                                {slot < words.length - 1 ? " " : ""}
                            </motion.span>
                        ))}
                    </AnimatePresence>
                </LayoutGroup>
            </span>
        </h1>
    );
}
