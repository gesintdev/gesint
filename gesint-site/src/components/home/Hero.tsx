import {Enter, LineReveal, Reveal} from "@/components/motion";
import {Br, ButtonLink, Container, Divider, Eyebrow} from "@/components/ui";
import {links} from "@/lib/links";

export function Hero() {
    return (
        <section>
            <Container>
                <div className="grid gap-12 pt-10 md:pt-[50px] lg:grid-cols-[minmax(0,660fr)_minmax(0,584fr)] lg:gap-5">
                    <div>
                        <Enter y={8}>
                            <Eyebrow>GESTÃO DE DP E RH, COM MAIS CLAREZA</Eyebrow>
                        </Enter>
                        <LineReveal
                            lines={["Menos rotina.", "Mais espaço", "para pessoas."]}
                            delay={0.1}
                            className="mt-5 text-hero font-light leading-[1.05] tracking-[-0.046em] text-ink md:mt-[27px] md:text-hero-md xl:text-hero-lg"
                        />
                        <div className="md:pl-1">
                            <Enter delay={0.45}>
                                <p className="mt-6 max-w-[584px] text-lead-lg text-muted md:mt-[33px] md:text-lead-xl">
                                    Conecte processos, organize informações e dê ao seu
                                    <Br/> time a tranquilidade de cuidar do que realmente importa.
                                </p>
                            </Enter>
                            <Enter delay={0.55} className="mt-8 flex flex-wrap items-center gap-x-[27px] gap-y-4 md:mt-[42px]">
                                <ButtonLink href={links.contact}>Conheça a Gesint  ↗</ButtonLink>
                                <a href={links.solutions} className="group/link text-body font-medium text-ink hover:text-brand">
                                    Explore as soluções{" "}
                                    <span className="inline-block transition-transform duration-300 group-hover/link:translate-y-0.5">↓</span>
                                </a>
                            </Enter>
                            <Enter delay={0.65}>
                                <p className="mt-8 text-small text-muted md:mt-[39px]">
                                    Do departamento pessoal à gestão de pessoas.
                                    <Br/> Uma visão integrada para o dia a dia da sua empresa.
                                </p>
                            </Enter>
                        </div>
                    </div>

                    {/* Lugar do G de triângulos (GDustBackground). No celular, só o texto. */}
                    <div aria-hidden data-gdust="hero" className="hidden h-[480px] lg:block xl:h-[540px]"/>
                </div>

                <Reveal y={12}>
                    <Divider className="mt-12 md:mt-[68px]"/>
                    <p className="pt-[23px] pb-[26px] text-ui text-muted md:pl-1">
                        Mais organização para quem gere. Mais cuidado para quem faz parte.
                    </p>
                </Reveal>
            </Container>
        </section>
    );
}
