"use client";

import {motion, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue} from "framer-motion";
import {useRef, useState} from "react";

import {CountUp, Reveal, RevealGroup, RevealItem} from "@/components/motion";
import {Br, Container, SectionHeader} from "@/components/ui";

/** As etapas da esteira de admissão, na ordem do sistema. */
const steps = [
    {title: "Pré-admissão", description: "A pessoa recebe um código e preenche os dados pelo portal."},
    {title: "Documentos", description: "RG, CPF, CTPS e comprovantes enviados direto, sem papel."},
    {title: "ASO", description: "Exame admissional agendado e acompanhado até o resultado."},
    {title: "Contrato", description: "Cargo, salário e jornada conferidos antes da assinatura."},
    {title: "Registro", description: "Cadastro completo do colaborador, pronto para o DP."},
    {title: "eSocial", description: "Evento S-2200 com o certificado digital da empresa."},
    {title: "Integração", description: "Primeiro dia preparado, com o time sabendo quem chega."},
];

const facts = [
    {value: 7, label: "etapas acompanhadas, do convite ao primeiro dia"},
    {value: 19, label: "tipos de afastamento já previstos no sistema"},
    {value: 3, label: "áreas conectadas: DP, RH e gestão"},
];

function Step({index, title, description, lit}: {index: number; title: string; description: string; lit: boolean}) {
    return (
        <>
            <span data-lit={lit || undefined} className="admission-step__dot">
                {String(index + 1).padStart(2, "0")}
            </span>
            <div>
                <p data-lit={lit || undefined} className="admission-step__title lg:mt-5">{title}</p>
                <p className="mt-1.5 text-ui text-white/55">{description}</p>
            </div>
        </>
    );
}

/** Trilho de luz: o fio fica aceso até o ponto da rolagem, com uma cabeça brilhante na ponta. */
function LightLine({progress, axis, className}: {progress: MotionValue<number>; axis: "x" | "y"; className: string}) {
    const horizontal = axis === "x";
    const position = useTransform(progress, (value) => `${value * 100}%`);
    return (
        <div aria-hidden className={`bg-white/10 ${className}`}>
            <motion.span
                className={`absolute inset-0 ${horizontal ? "origin-left bg-linear-to-r" : "origin-top bg-linear-to-b"} from-brand/40 to-brand-light`}
                style={horizontal ? {scaleX: progress} : {scaleY: progress}}
            />
            <motion.span
                className={`admission-pulse ${horizontal ? "top-1/2 -translate-y-1/2" : "left-1/2 -translate-x-1/2"}`}
                style={horizontal ? {left: position} : {top: position}}
            />
        </div>
    );
}

/**
 * Admissão digital, um capítulo escuro (navy do palco): um pulso de luz corre pelas 7 etapas conforme a
 * rolagem e cada etapa acende quando ele passa. No celular, o mesmo trilho na vertical.
 */
export function AdmissionFlow() {
    const trackRef = useRef<HTMLDivElement>(null);
    const {scrollYProgress} = useScroll({target: trackRef, offset: ["start 80%", "end 40%"]});
    const progress = useSpring(scrollYProgress, {stiffness: 120, damping: 30, restDelta: 0.001});
    const [reached, setReached] = useState(-1);

    useMotionValueEvent(progress, "change", (latest) => {
        // Etapa i acende quando o pulso chega no círculo dela (0, 1/6, 2/6...).
        const next = Math.floor(latest * (steps.length - 1) + 0.02);
        setReached((current) => (current === next ? current : next));
    });

    return (
        <section id="admissao" data-header-tone="dark" className="scroll-mt-24 px-3 md:px-5">
            <div className="site-dark site-chapter">
                <Container>
                    <div className="pt-20 pb-16 md:pt-28 md:pb-24">
                        <Reveal>
                            <SectionHeader
                                eyebrow="ADMISSÃO DIGITAL"
                                title={["Do convite ao primeiro dia.", "Sem papel, sem prazo perdido."]}
                                aside={
                                    <>
                                        O sistema avisa antes de cada prazo
                                        <Br/> legal vencer e mostra o que falta.
                                    </>
                                }
                            />
                        </Reveal>

                        <div ref={trackRef}>
                            {/* Desktop: o trilho horizontal passa pelo centro dos círculos. */}
                            <div className="relative mt-[84px] hidden lg:block">
                                {/* Do centro do 1º círculo ao centro do 7º: 6 passos de (largura + gap) / 7. */}
                                <LightLine progress={progress} axis="x" className="absolute top-[19px] left-5 h-px w-[calc((100%+20px)*6/7)]"/>
                                <ol className="relative grid grid-cols-7 gap-5">
                                    {steps.map((step, index) => (
                                        <li key={step.title}>
                                            <Step index={index} lit={index <= reached} {...step}/>
                                        </li>
                                    ))}
                                </ol>
                            </div>

                            {/* Celular e tablet: o mesmo trilho, na vertical. */}
                            <div className="relative mt-12 lg:hidden">
                                <LightLine progress={progress} axis="y" className="absolute top-2 bottom-8 left-[19px] w-px"/>
                                <ol className="relative flex flex-col gap-7">
                                    {steps.map((step, index) => (
                                        <li key={step.title} className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-5">
                                            <Step index={index} lit={index <= reached} {...step}/>
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        </div>

                        <div aria-hidden className="mt-16 h-px bg-white/12 lg:mt-24"/>
                        <RevealGroup as="ul" className="grid gap-8 pt-10 sm:grid-cols-3 sm:gap-5">
                            {facts.map((fact) => (
                                <RevealItem as="li" key={fact.label}>
                                    <p className="text-display-sm leading-none font-extralight text-brand-light md:text-[88px]">
                                        <CountUp value={fact.value}/>
                                    </p>
                                    <p className="mt-4 max-w-[260px] text-ui text-white/60">{fact.label}</p>
                                </RevealItem>
                            ))}
                        </RevealGroup>
                    </div>
                </Container>
            </div>
        </section>
    );
}
