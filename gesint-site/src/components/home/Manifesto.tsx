"use client";

import {motion, useReducedMotion, useScroll, useTransform, type MotionValue} from "framer-motion";
import {useRef} from "react";

import {Container, Eyebrow} from "@/components/ui";

/** O texto, em trechos; `accent` fica no azul da marca quando acende. */
const PARTS: {text: string; accent?: boolean}[] = [
    {text: "O Gesint junta o departamento pessoal, o RH e o ponto num lugar só. Menos planilha, menos retrabalho, menos prazo perdido. Mais tempo para o que nenhum sistema faz:"},
    {text: "cuidar de gente.", accent: true},
];

const WORDS = PARTS.flatMap((part) => part.text.split(" ").map((word) => ({word, accent: Boolean(part.accent)})));

/**
 * Manifesto logo depois do palco: um parágrafo grande em que as palavras acendem, uma a uma, conforme a
 * rolagem (do cinza claro à cor do texto). Com "reduzir movimento", o texto aparece inteiro.
 */
export function Manifesto() {
    const ref = useRef<HTMLParagraphElement>(null);
    const reduce = useReducedMotion();
    // Termina cedo: a última palavra acende com o fim do parágrafo ainda a 72% da altura da tela, para a frase
    // estar inteira quando chega à altura dos olhos (antes terminava a 45%, com o texto já no alto).
    const {scrollYProgress} = useScroll({target: ref, offset: ["start 0.92", "end 0.72"]});

    return (
        <section className="pt-28 pb-24 md:pt-40 md:pb-32">
            <Container>
                <Eyebrow>POR QUE O GESINT</Eyebrow>
                <p ref={ref} className="manifesto mt-8 md:mt-10">
                    {/* Leitores de tela leem a frase inteira; as palavras soltas são só visuais. */}
                    <span className="sr-only">{PARTS.map((part) => part.text).join(" ")}</span>
                    <span aria-hidden>
                        {WORDS.map(({word, accent}, index) => (
                            <Word
                                key={`${word}-${index}`}
                                progress={scrollYProgress}
                                range={[index / WORDS.length, (index + 1) / WORDS.length]}
                                accent={accent}
                                still={Boolean(reduce)}
                            >
                                {word}
                            </Word>
                        ))}
                    </span>
                </p>
            </Container>
        </section>
    );
}

function Word({
    children,
    progress,
    range,
    accent,
    still,
}: {
    children: string;
    progress: MotionValue<number>;
    range: [number, number];
    accent: boolean;
    still: boolean;
}) {
    const opacity = useTransform(progress, range, [0.14, 1]);
    return (
        <>
            <motion.span style={still ? undefined : {opacity}} className={accent ? "text-brand" : undefined}>
                {children}
            </motion.span>{" "}
        </>
    );
}
