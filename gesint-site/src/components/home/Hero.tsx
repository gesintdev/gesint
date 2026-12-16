"use client";

import {motion, useReducedMotion, useScroll, useTransform} from "framer-motion";
import {useRef} from "react";

import {StageCanvas} from "@/components/home/StageCanvas";
import {Enter, LineReveal} from "@/components/motion";
import {ButtonLink, Container} from "@/components/ui";
import {links} from "@/lib/links";

/**
 * Topo da home: um palco navy na tela inteira (por trás do cabeçalho), com a luz líquida e o G de metal
 * (StageCanvas) e o título enorme em branco. Ao rolar, o palco encolhe e ganha cantos, como uma tela que
 * se afasta, e o site claro aparece em volta. `data-header-tone="dark"`: o cabeçalho fica claro sobre ele.
 */
export function Hero() {
    const sectionRef = useRef<HTMLElement>(null);
    const gRef = useRef<HTMLDivElement>(null);
    const reduce = useReducedMotion();
    const {scrollYProgress} = useScroll({target: sectionRef, offset: ["start start", "end start"]});
    const scale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 0.86]);
    const radius = useTransform(scrollYProgress, [0, 0.35], [0, reduce ? 0 : 36]);
    const contentY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -120]);
    const contentOpacity = useTransform(scrollYProgress, [0, 0.6], [1, reduce ? 1 : 0]);

    return (
        <section ref={sectionRef} data-header-tone="dark" className="relative -mt-header h-svh min-h-[640px] lg:-mt-header-lg">
            <motion.div
                style={{scale, borderRadius: radius}}
                className="relative size-full origin-top overflow-hidden bg-stage text-white"
            >
                <StageCanvas gRef={gRef} className="absolute inset-0"/>

                <motion.div style={{y: contentY, opacity: contentOpacity}} className="relative size-full">
                    <Container className="h-full">
                        {/* Celular: a altura do palco e o texto no centro (o pb-header compensa o cabeçalho em cima). */}
                        <div className="grid min-h-[max(100svh,640px)] content-center pt-header pb-header lg:min-h-0 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:content-normal lg:items-center lg:pt-header-lg lg:pb-0">
                            <div className="relative z-10 lg:self-center">
                                <Enter y={8}>
                                    <p className="stage-eyebrow">Gestão de DP e RH, com mais clareza</p>
                                </Enter>
                                <LineReveal
                                    lines={["Menos rotina.", "Mais espaço", "para pessoas."]}
                                    delay={0.15}
                                    className="stage-title mt-6"
                                />
                                <Enter delay={0.6}>
                                    <p className="mt-8 max-w-[520px] text-lead-lg font-light text-white/70 md:text-lead-xl">
                                        Conecte processos, organize informações e dê ao seu time a tranquilidade de cuidar
                                        do que realmente importa.
                                    </p>
                                </Enter>
                                <Enter delay={0.75} className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
                                    <ButtonLink href={links.contact} className="site-btn--stage">
                                        Conheça a Gesint  ↗
                                    </ButtonLink>
                                    <a href={links.solutions} className="group/link text-body font-medium text-white/80 transition-colors hover:text-white">
                                        Explore as soluções{" "}
                                        <span className="inline-block transition-transform duration-300 group-hover/link:translate-y-0.5">↓</span>
                                    </a>
                                </Enter>
                            </div>

                            {/* Lugar do G de metal (desenhado pelo StageCanvas). Só no desktop; no celular o palco é navy chapado. */}
                            <div
                                ref={gRef}
                                aria-hidden
                                className="pointer-events-none hidden aspect-[848/1264] lg:mx-auto lg:block lg:h-[min(84vh,780px)]"
                            />
                        </div>
                    </Container>
                </motion.div>

                <ScrollCue/>
            </motion.div>
        </section>
    );
}

/** Indicador de rolagem no pé do palco: um fio que desce em loop. */
function ScrollCue() {
    return (
        <div aria-hidden className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 lg:flex">
            <span className="text-caption tracking-[0.2em] text-white/50 uppercase">Role</span>
            <span className="stage-cue"/>
        </div>
    );
}
